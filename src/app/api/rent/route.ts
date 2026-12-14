import { getRentEstimate } from "@/lib/rent/estimate";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const rawBedrooms = params.get("bedrooms");
  const bedrooms = rawBedrooms === null || rawBedrooms.trim() === "" ? Number.NaN : Number(rawBedrooms);
  const zip = params.get("zip") ?? undefined;
  const address = params.get("address") ?? undefined;
  if ((address ?? "").length > 200 || (zip ?? "").length > 10) {
    return Response.json({ error: "Input too long." }, { status: 400 });
  }
  try {
    const result = await getRentEstimate(
      { zip, address, bedrooms },
      { hudToken: process.env.HUD_API_TOKEN, censusKey: process.env.CENSUS_API_KEY },
    );
    return result.ok ? Response.json(result.estimate) : Response.json({ error: result.reason }, { status: 422 });
  } catch {
    return Response.json({ error: "Rent lookup failed. Please try again." }, { status: 502 });
  }
}
