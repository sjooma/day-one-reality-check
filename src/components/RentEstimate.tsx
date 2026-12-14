"use client";

import { useEffect, useState } from "react";
import { formatUsd } from "@/lib/format";
import type { RentEstimate as Estimate, RentSource } from "@/lib/rent/schema";

type State = { status: "loading" } | { status: "error"; message: string } | { status: "done"; estimate: Estimate };

function SourceLinks({ sources }: { sources: RentSource[] }) {
  return (
    <>
      {sources.map((s, i) => (
        <span key={s.url}>
          {i > 0 && "; "}
          <a href={s.url} className="underline" target="_blank" rel="noreferrer">
            {s.name}
          </a>{" "}
          ({s.dataYear}, retrieved {new Date(s.retrievedAt).toLocaleDateString("en-US")})
        </span>
      ))}
    </>
  );
}

/** Monthly rent range for a confirmed parcel. Fetches from /api/rent. */
export default function RentEstimate({ address, zip, bedrooms }: { address: string; zip: string; bedrooms: string }) {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    const query = new URLSearchParams({ bedrooms, address });
    if (zip.trim()) query.set("zip", zip.trim());
    fetch(`/api/rent?${query.toString()}`)
      .then(async (response) => {
        const body = await response.json();
        if (cancelled) return;
        setState(response.ok ? { status: "done", estimate: body as Estimate } : { status: "error", message: body.error ?? "Rent lookup failed." });
      })
      .catch(() => !cancelled && setState({ status: "error", message: "Could not reach the server." }));
    return () => {
      cancelled = true;
    };
  }, [address, zip, bedrooms]);

  if (state.status === "loading") return <p className="mt-3 text-xs">Looking up rents&hellip;</p>;
  if (state.status === "error") {
    return <p className="mt-3 text-sm text-red-700 dark:text-red-400">Rent: {state.message}</p>;
  }
  const e = state.estimate;
  return (
    <div className="mt-3 space-y-2 border-t border-green-300 pt-3 dark:border-green-700">
      <p className="font-medium">
        Rent: {formatUsd(e.low.monthly)}–{formatUsd(e.high.monthly)} a month{" "}
        <span className="font-normal">(middle {formatUsd(e.mid.monthly)}; {e.bedrooms} bedrooms, ZIP {e.zip})</span>
      </p>
      <p className="text-xs">{e.howBuilt}</p>
      <ul className="list-disc space-y-1 pl-5 text-xs">
        <li>Low: <SourceLinks sources={e.low.sources} /></li>
        <li>Middle: <SourceLinks sources={e.mid.sources} /></li>
        <li>High: <SourceLinks sources={e.high.sources} /></li>
      </ul>
      {e.caveats.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-xs">
          {e.caveats.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
