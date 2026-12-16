/**
 * One memo run, start to finish, reporting progress as it goes.
 *   take today's slot -> find the parcel -> tax rate -> rent -> costs and cases -> write the memo -> check the memo
 * Everything it calls is passed in, so tests run it with fakes and the page can show each step as it happens.
 * Errors come back as plain-English events (what happened, what to try), never as raw exceptions.
 */
import type { MillageResult } from "@/lib/millage/lookup";
import { ParcelLookupError } from "@/lib/parcel/lookup";
import type { Parcel, ParcelLookupResult } from "@/lib/parcel/schema";
import type { RentInput } from "@/lib/rent/estimate";
import type { RentResult } from "@/lib/rent/schema";
import type { Memo, MemoResult } from "@/lib/underwriting/memo";
import type { RunError, RunErrorCode, RunEvent, Stage } from "./events";
export { STAGES, type RunError, type RunErrorCode, type RunEvent, type RunResult, type Stage } from "./events";
import type { MemoInput } from "./input";
import type { MemoRun, Progress } from "./pipeline";
import type { Reservation } from "./cap";

export type JobDeps = {
  reserve: () => Promise<Reservation>;
  lookupParcels: (query: string) => Promise<ParcelLookupResult>;
  lookupMillage: (taxDistrict: string | null | undefined) => MillageResult | null;
  getRentEstimate: (input: RentInput) => Promise<RentResult>;
  buildMemo: (args: { parcel: Parcel; price: number; bedrooms: number; millage: MillageResult | null; rent: Extract<RentResult, { ok: true }>["estimate"]; insuranceQuote: number | null }) => MemoResult;
  generateMemo: (memo: Memo, onProgress: (p: Progress) => void) => Promise<MemoRun>;
  now?: () => number;
};

const DAILY_RESET = "The count starts again at midnight Eastern time.";

export function errorFor(code: RunErrorCode, detail = "", extra: { cap?: number } = {}): RunError {
  switch (code) {
    case "no_parcel":
      return {
        code,
        title: "We couldn't find that parcel",
        what: "Fulton County's records have no parcel with that ID.",
        tryThis: "Go back and search again. Check the house number and street, or paste the parcel ID from the county assessor's site.",
      };
    case "ambiguous_parcel":
      return {
        code,
        title: "More than one parcel matched",
        what: "The parcel ID matched several county records, so we can't tell which property you mean.",
        tryThis: "Go back, search by street address, and pick the right one from the list.",
      };
    case "no_tax_rate":
      return {
        code,
        title: "We don't have a tax rate for this tax district",
        what: `The county puts this property in tax district ${detail || "(unknown)"}, which isn't in our tax-rate table yet. Without a rate we can't estimate the property tax, and the memo depends on it.`,
        tryThis: "This usually means the property is in a part of Fulton County we don't cover yet. Try a property in Atlanta, Johns Creek or another covered city. This attempt didn't use up today's limit.",
      };
    case "tax_unavailable":
      return {
        code,
        title: "We couldn't estimate the property tax",
        what: detail || "The county record is missing something the tax estimate needs.",
        tryThis: "Try again later. If it keeps happening, the county record for this parcel may be incomplete. This attempt didn't use up today's limit.",
      };
    case "rent_unavailable":
      return {
        code,
        title: "We couldn't find rent figures",
        what: detail || "No rent data came back for this ZIP code and bedroom count.",
        tryThis: "Go back and type the property's 5-digit ZIP code, or check the bedroom count, then try again. This attempt didn't use up today's limit.",
      };
    case "service_down":
      return {
        code,
        title: "A data service isn't answering",
        what: detail || "One of the public data services we rely on didn't answer.",
        tryThis: "Wait a minute and press Try again. If it keeps failing, the county or HUD site may be down; try again later. This attempt didn't use up today's limit.",
      };
    case "writer_unavailable":
      return {
        code,
        title: "The memo writer couldn't be reached",
        what: detail || "The numbers were worked out, but the AI service that writes the memo didn't answer.",
        tryThis: "Press Try again in a minute. If it keeps failing, tell the site owner: the AI account may need attention. This attempt didn't use up today's limit.",
      };
    case "credits_spent":
      return {
        code,
        title: "Memo writing is paused: the AI credits are spent",
        what: "The numbers were worked out, but this app's prepaid AI credits have been spent, so it can't write memos until the site owner adds more.",
        tryThis: "Trying again won't help right now. Please check back later. This attempt didn't use up today's limit.",
      };
    case "cap_reached":
      if (extra.cap === 0) {
        return { code, title: "Memo writing is paused", what: "The site owner has set the daily memo limit to zero, so no memos are being written right now.", tryThis: "Please check back later." };
      }
      return {
        code,
        title: "Today's memos are used up",
        what: `To keep costs down, this app writes at most ${extra.cap ?? "a fixed number of"} memos a day, and today's are gone.`,
        tryThis: `Please come back tomorrow. ${DAILY_RESET}`,
      };
    case "cap_unavailable":
      return {
        code,
        title: "We can't check today's limit right now",
        what: "The counter that keeps track of the daily memo limit didn't answer, so we didn't start a memo.",
        tryThis: "Try again in a few minutes.",
      };
    case "invalid_input":
      return { code, title: "Something in the form isn't right", what: detail, tryThis: "Go back and check the form." };
    default:
      return {
        code: "unexpected",
        title: "Something went wrong",
        what: "The run stopped because of a problem on our side.",
        tryThis: "Press Try again. If it keeps happening, tell the site owner.",
      };
  }
}

/** Which service a thrown error most likely came from, in words a person can use. */
const serviceDown = (service: string, error: unknown) =>
  errorFor("service_down", `${service} didn't answer${error instanceof Error && error.message ? ` (${error.message.slice(0, 160)})` : ""}.`);

export async function runMemoJob(input: MemoInput, deps: JobDeps, emit: (event: RunEvent) => void): Promise<void> {
  const now = deps.now ?? (() => Date.now());
  const started = now();
  const stage = (s: Stage, state: "pending" | "active" | "done", detail?: string) => emit({ type: "stage", stage: s, state, ...(detail ? { detail } : {}) });

  let reservation: Reservation;
  try {
    reservation = await deps.reserve();
  } catch {
    emit({ type: "error", error: errorFor("cap_unavailable") });
    return;
  }
  if (!reservation.ok) {
    emit({ type: "error", error: errorFor("cap_reached", "", { cap: reservation.cap }) });
    return;
  }

  /** Only give today's slot back if no model time was spent. */
  let modelStarted = false;
  const fail = async (error: RunError) => {
    if (!modelStarted && reservation.ok) await reservation.release().catch(() => {});
    emit({ type: "error", error });
  };

  try {
    // 1. Parcel
    stage("parcel", "active");
    let parcel: Parcel;
    try {
      const found = await deps.lookupParcels(input.parcelId);
      if (found.parcels.length === 0) return await fail(errorFor("no_parcel"));
      if (found.parcels.length > 1) return await fail(errorFor("ambiguous_parcel"));
      parcel = found.parcels[0];
    } catch (error) {
      if (error instanceof ParcelLookupError && error.kind === "input") return await fail(errorFor("invalid_input", error.message));
      return await fail(serviceDown("The Fulton County parcel service", error));
    }
    stage("parcel", "done", parcel.address);

    // 2. Tax rate
    stage("tax", "active");
    const millage = deps.lookupMillage(parcel.taxDistrict);
    if (!millage) return await fail(errorFor("no_tax_rate", parcel.taxDistrict ?? ""));
    stage("tax", "done", `${millage.totalMills.toFixed(3)} mills, ${millage.jurisdiction}`);

    // 3. Rent
    stage("rent", "active");
    let rent: RentResult;
    try {
      rent = await deps.getRentEstimate({ zip: input.zip, address: parcel.address, bedrooms: input.bedrooms });
    } catch (error) {
      return await fail(serviceDown("The rent data services (HUD and Census)", error));
    }
    if (!rent.ok) {
      const reason = rent.reason;
      return await fail(/unavailable|did not answer|HTTP/i.test(reason) ? errorFor("service_down", reason) : errorFor("rent_unavailable", reason));
    }
    stage("rent", "done");

    // 4. Costs and cases (plain code, no model)
    stage("costs", "active");
    let built: MemoResult;
    try {
      built = deps.buildMemo({ parcel, price: input.price, bedrooms: input.bedrooms, millage, rent: rent.estimate, insuranceQuote: input.insuranceQuote });
    } catch (error) {
      return await fail(errorFor("tax_unavailable", error instanceof Error ? error.message : ""));
    }
    if (!built.ok) return await fail(errorFor("tax_unavailable", built.reason));
    stage("costs", "done");

    // 5 and 6. Write and check (the model)
    stage("writing", "active");
    stage("checking", "pending");
    modelStarted = true;
    let run: MemoRun;
    try {
      run = await deps.generateMemo(built.memo, (p) => {
        if (p.step === "write" && p.phase === "start") {
          stage("writing", "active", p.attempt > 1 ? `Trying again after a problem (try ${p.attempt} of ${p.maxAttempts})` : undefined);
          stage("checking", "pending");
        } else if (p.step === "write") {
          stage("writing", "done");
          stage("checking", "active", "Checking every figure and its source");
        } else if (p.phase === "start") {
          stage("checking", "active", "Reading each sentence against the data");
        }
      });
    } catch {
      modelStarted = false; // the model never answered, so no model time was spent
      return await fail(errorFor("writer_unavailable"));
    }

    if (run.writer === null) {
      // Nothing was written at all. The model never produced text, so this is not a memo that failed review.
      modelStarted = false;
      const why = run.failures.map((f) => f.detail).join(" ");
      const creditsSpent = /credit balance|billing|purchase credits|insufficient (credit|fund)/i.test(why);
      if (creditsSpent) return await fail(errorFor("credits_spent"));
      const noAccess = /api key|authentication|unauthori[sz]ed|\b40[13]\b/i.test(why);
      const busy = /rate limit|overloaded|\b429\b|\b50[0-9]\b|timed? ?out|ECONN|fetch failed/i.test(why);
      const what = noAccess
        ? "The numbers were worked out, but the AI service that writes the memo refused the request. Its access key may be missing or its account may need attention."
        : busy
          ? "The numbers were worked out, but the AI service that writes the memo is busy or didn't answer in time."
          : "The numbers were worked out, but the AI service didn't give us a usable memo.";
      return await fail(errorFor("writer_unavailable", what));
    }
    stage("writing", "done");
    stage("checking", "done", run.passed ? "Passed" : "Needs care: see the warning at the top");
    emit({
      type: "result",
      result: { memo: built.memo, writer: run.writer, passed: run.passed, failures: run.failures, attempts: run.attempts, seconds: Math.round((now() - started) / 100) / 10 },
    });
  } catch {
    await fail(errorFor("unexpected"));
  }
}
