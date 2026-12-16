import { demoEnabled, runDemo } from "@/lib/memo/demo";
import { lookupMillage } from "@/lib/millage/lookup";
import { looksLikeParcelId, lookupParcels, ParcelLookupError } from "@/lib/parcel/lookup";
import { getRentEstimate } from "@/lib/rent/estimate";
import { createAnthropicLlm } from "@/lib/memo/llm";
import { dailyCapFromEnv, reserveMemo, storeFromEnv } from "@/lib/memo/cap";
import { parseMemoInput } from "@/lib/memo/input";
import { runMemoJob, type RunEvent } from "@/lib/memo/job";
import { generateMemo } from "@/lib/memo/pipeline";
import { buildMemo } from "@/lib/underwriting/memo";

/**
 * How long this route may run on Vercel, in seconds.
 * Measured with the real model on 2026-12-16: the writing and checking step took 24.8 s and 42.6 s for the two examples
 * (the slowest single model call was 11.4 s; the worst case of 3 write attempts and 3 reviews is about 60 s), and the
 * data steps (county, HUD, Census) add a few seconds. The brief's worst case is 2 minutes, so this is set above that.
 * Vercel's limits depend on the plan; 180 s is within what every plan allows with Fluid Compute.
 */
export const maxDuration = 180;

/**
 * GET /api/memo?parcelId=14 001700030389&price=450000[&bedrooms=3][&zip=30308][&insuranceQuote=1800]
 * Returns the whole underwriting result as JSON, every number with its source. No model, so no daily limit.
 */
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const parsed = parseMemoInput((key) => p.get(key));
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const { parcelId, price, bedrooms, zip, insuranceQuote } = parsed.input;
  if (!looksLikeParcelId(parcelId)) return Response.json({ error: "parcelId must be a Fulton County parcel ID." }, { status: 400 });

  try {
    const found = await lookupParcels(parcelId);
    if (found.parcels.length !== 1) {
      return Response.json({ error: found.parcels.length === 0 ? "No Fulton County parcel matched that ID." : "More than one parcel matched that ID." }, { status: 422 });
    }
    const parcel = found.parcels[0];

    const rent = await getRentEstimate(
      { zip, address: parcel.address, bedrooms },
      { hudToken: process.env.HUD_API_TOKEN, censusKey: process.env.CENSUS_API_KEY },
    );
    if (!rent.ok) return Response.json({ error: rent.reason }, { status: 422 });

    const result = buildMemo({ parcel, price, bedrooms, millage: lookupMillage(parcel.taxDistrict), rent: rent.estimate, insuranceQuote });
    return result.ok ? Response.json(result.memo) : Response.json({ error: result.reason }, { status: 422 });
  } catch (error) {
    if (error instanceof ParcelLookupError) return Response.json({ error: error.message }, { status: 400 });
    return Response.json({ error: "Memo failed. Please try again." }, { status: 502 });
  }
}

/**
 * POST /api/memo  with a JSON body {parcelId, price, bedrooms?, zip?, insuranceQuote?}
 * Runs the whole flow and streams one JSON object per line (application/x-ndjson): progress events, then either
 * a "result" or an "error". Counts against MEMO_DAILY_CAP (default 10 memos a day for the whole app).
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const raw: unknown = await request.json();
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error("not an object");
    body = raw as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Send a JSON body with parcelId and price." }, { status: 400 });
  }
  const parsed = parseMemoInput((key) => (body[key] === undefined || body[key] === null ? null : String(body[key])));
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  const cap = dailyCapFromEnv(process.env.MEMO_DAILY_CAP);
  const { store } = storeFromEnv();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: RunEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          // The reader went away. The run carries on to the end so the daily count stays honest.
        }
      };
      if (demoEnabled(process.env.DEMO_MODE)) {
        await runDemo(parsed.input, emit);
      } else await runMemoJob(
        parsed.input,
        {
          reserve: () => reserveMemo(store, cap),
          lookupParcels: (query) => lookupParcels(query),
          lookupMillage,
          getRentEstimate: (input) => getRentEstimate(input, { hudToken: process.env.HUD_API_TOKEN, censusKey: process.env.CENSUS_API_KEY }),
          buildMemo,
          generateMemo: (memo, onProgress) => generateMemo(memo, createAnthropicLlm(), { onProgress }),
        },
        emit,
      );
      try {
        controller.close();
      } catch {
        // already closed
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}
