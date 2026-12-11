import { lookupParcels, ParcelLookupError } from "@/lib/parcel/lookup";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (q.trim().length < 3 || q.length > 200) {
    return Response.json({ error: "Enter a street address or parcel ID." }, { status: 400 });
  }
  try {
    return Response.json(await lookupParcels(q));
  } catch (error) {
    if (error instanceof ParcelLookupError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ error: "Parcel lookup failed. Please try again." }, { status: 502 });
  }
}
