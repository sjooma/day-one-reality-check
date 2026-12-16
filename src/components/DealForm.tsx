"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DEAL_DEFAULTS, UNDERWRITING_DEFAULTS } from "@/lib/defaults";
import { formatUsd } from "@/lib/format";
import { lookupMillage } from "@/lib/millage/lookup";
import type { Parcel, ParcelLookupResult } from "@/lib/parcel/schema";

const inputClass =
  "mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-3 text-base text-zinc-900 shadow-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";
const labelClass = "block text-sm font-medium text-zinc-800 dark:text-zinc-200";
const hintClass = "mt-1 text-xs text-zinc-500 dark:text-zinc-400";
const primaryButton =
  "w-full rounded-md bg-zinc-900 px-4 py-3 text-base font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 sm:w-auto";
const secondaryButton = "w-full rounded-md border border-zinc-300 px-4 py-3 text-base font-medium dark:border-zinc-700 sm:w-auto";

function Steps({ current }: { current: 1 | 2 }) {
  const steps = ["The deal", "Confirm the property", "Your memo"];
  return (
    <ol className="mb-6 flex items-center gap-2 text-xs" aria-label="Steps">
      {steps.map((label, i) => (
        <li key={label} aria-current={i + 1 === current ? "step" : undefined} className={`flex items-center gap-1 ${i + 1 === current ? "font-semibold text-zinc-900 dark:text-zinc-50" : "text-zinc-500 dark:text-zinc-400"}`}>
          <span className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] ${i + 1 === current ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900" : "border-zinc-400"}`}>{i + 1}</span>
          {label}
          {i < steps.length - 1 && <span aria-hidden="true" className="ml-1 text-zinc-300">›</span>}
        </li>
      ))}
    </ol>
  );
}

export default function DealForm() {
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [price, setPrice] = useState("");
  const [bedrooms, setBedrooms] = useState(String(DEAL_DEFAULTS.bedrooms));
  const [zip, setZip] = useState("");
  const [insuranceQuote, setInsuranceQuote] = useState("");
  const [lookup, setLookup] = useState<
    | { status: "idle" }
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "done"; result: ParcelLookupResult }
  >({ status: "idle" });

  const priceNumber = Number(price);
  const showPricePreview = price !== "" && Number.isFinite(priceNumber) && priceNumber > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLookup({ status: "loading" });
    try {
      const response = await fetch(`/api/parcels?q=${encodeURIComponent(address)}`);
      const body = await response.json();
      if (!response.ok) {
        setLookup({ status: "error", message: body.error ?? "Parcel lookup failed." });
        return;
      }
      setLookup({ status: "done", result: body as ParcelLookupResult });
    } catch {
      setLookup({ status: "error", message: "Could not reach the server. Please try again." });
    }
  }

  /** Step 3: go to the memo page, which starts the run. */
  function confirmParcel(parcel: Parcel) {
    const params = new URLSearchParams({ parcelId: parcel.parcelId, price: String(priceNumber), bedrooms });
    if (zip.trim()) params.set("zip", zip.trim());
    if (insuranceQuote.trim()) params.set("insuranceQuote", insuranceQuote.trim());
    router.push(`/memo?${params.toString()}`);
  }

  if (lookup.status === "done") {
    const { parcels, truncated } = lookup.result;
    return (
      <section aria-label="Confirm the property" className="space-y-4">
        <Steps current={2} />
        {parcels.length === 0 ? (
          <div role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-4 text-base text-amber-950 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-100">
            <p className="font-semibold">We couldn&apos;t find that parcel.</p>
            <p className="mt-1 text-sm">Fulton County has no parcel matching &ldquo;{address}&rdquo;. Check the house number and street, or paste the parcel ID from the assessor&apos;s site.</p>
          </div>
        ) : (
          <>
            <h2 className="text-lg font-semibold">
              {parcels.length === 1 ? "We found one parcel. Is this the property?" : `We found ${parcels.length}${truncated ? "+" : ""} parcels. Pick yours.`}
            </h2>
            <ul className="space-y-3">
              {parcels.map((parcel) => (
                <li key={parcel.parcelId} className="rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800">
                  <ParcelDetails parcel={parcel} />
                  <button type="button" onClick={() => confirmParcel(parcel)} className={`mt-4 ${primaryButton}`}>
                    Yes, this is the property
                  </button>
                </li>
              ))}
            </ul>
            <p className={hintClass}>Next we pull the tax, rent and costs and write the memo. It can take up to 2 minutes and uses one of today&apos;s memos.</p>
          </>
        )}
        <button type="button" onClick={() => setLookup({ status: "idle" })} className={secondaryButton}>
          Search again
        </button>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Steps current={1} />
      <div>
        <label htmlFor="address" className={labelClass}>
          Property address <span className="text-red-600">*</span>
        </label>
        <input
          id="address"
          name="address"
          type="text"
          required
          autoComplete="street-address"
          placeholder="123 Main St NW, Atlanta, GA"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          className={inputClass}
        />
        <p className={hintClass}>
          Fulton County, GA only for now. If the address doesn&apos;t match, paste the parcel ID from
          the assessor&apos;s site instead.
        </p>
      </div>

      <div>
        <label htmlFor="price" className={labelClass}>
          Asking price (USD) <span className="text-red-600">*</span>
        </label>
        <input
          id="price"
          name="price"
          type="number"
          required
          min={1}
          step="any"
          inputMode="decimal"
          placeholder="300000"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          className={inputClass}
        />
        {showPricePreview && <p className={hintClass}>{formatUsd(priceNumber)}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bedrooms" className={labelClass}>
            Bedrooms <span className="text-red-600">*</span>
          </label>
          <input
            id="bedrooms"
            name="bedrooms"
            type="number"
            required
            min={0}
            max={10}
            step={1}
            inputMode="numeric"
            value={bedrooms}
            onChange={(event) => setBedrooms(event.target.value)}
            className={inputClass}
          />
          <p className={hintClass}>The county record has no bedroom count. Used for the rent range. Default: {DEAL_DEFAULTS.bedrooms}</p>
        </div>
        <div>
          <label htmlFor="zip" className={labelClass}>
            ZIP code (optional)
          </label>
          <input
            id="zip"
            name="zip"
            type="text"
            inputMode="numeric"
            pattern="\d{5}"
            maxLength={5}
            placeholder="30303"
            value={zip}
            onChange={(event) => setZip(event.target.value)}
            className={inputClass}
          />
          <p className={hintClass}>If blank, we look it up from the address with the Census Geocoder.</p>
        </div>
      </div>

      <details className="rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
        <summary className="cursor-pointer py-1 text-sm font-medium text-zinc-800 dark:text-zinc-200">Advanced (optional)</summary>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="insuranceQuote" className={labelClass}>
              Insurance quote (USD per year)
            </label>
            <input
              id="insuranceQuote"
              name="insuranceQuote"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              placeholder="Leave blank to use our estimate"
              value={insuranceQuote}
              onChange={(event) => setInsuranceQuote(event.target.value)}
              className={inputClass}
            />
            <p className={hintClass}>If you have a real quote, it replaces our estimate of {formatUsd(UNDERWRITING_DEFAULTS.insuranceEstimate.value)} a year.</p>
          </div>
          <div className="text-sm text-zinc-700 dark:text-zinc-300">
            <p className="font-medium">Loan terms we use (set by the owner)</p>
            <p className="mt-1">
              {DEAL_DEFAULTS.downPaymentPercent}% down, {DEAL_DEFAULTS.interestRatePercent}% interest, {DEAL_DEFAULTS.loanTermYears}-year loan. The memo prints every assumption and who set it.
            </p>
          </div>
        </div>
      </details>

      <button type="submit" disabled={lookup.status === "loading"} className={`${primaryButton} disabled:opacity-60`}>
        {lookup.status === "loading" ? "Looking up the parcel…" : "Find the property"}
      </button>

      {lookup.status === "error" && (
        <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100">
          {lookup.message}
        </p>
      )}
    </form>
  );
}

function ParcelDetails({ parcel }: { parcel: Parcel }) {
  const millage = lookupMillage(parcel.taxDistrict);
  return (
    <div>
      <p className="font-medium text-zinc-900 dark:text-zinc-50">{parcel.address}</p>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-zinc-700 dark:text-zinc-300">
        <dt>Parcel ID</dt>
        <dd>{parcel.parcelId}</dd>
        <dt>Tax district</dt>
        <dd>{parcel.taxDistrict ?? "unknown"}</dd>
        <dt>Property class</dt>
        <dd>{parcel.propertyClass ?? "unknown"}</dd>
        <dt>Living units</dt>
        <dd>{parcel.livingUnits ?? "unknown"}</dd>
        <dt>Exemption code</dt>
        <dd>{parcel.exemptionCode ?? "none"}</dd>
        <dt>Tax rate ({millage?.year ?? "n/a"})</dt>
        <dd>{millage ? `${millage.totalMills.toFixed(3)} mills (${millage.jurisdiction})` : "Not available for this tax district"}</dd>
        <dt>Appraised value{parcel.valueTaxYear ? ` (${parcel.valueTaxYear})` : ""}</dt>
        <dd>{parcel.appraisedValue !== null ? formatUsd(parcel.appraisedValue) : "Not available"}</dd>
        <dt>Assessed value{parcel.valueTaxYear ? ` (${parcel.valueTaxYear})` : ""}</dt>
        <dd>{parcel.assessedValue !== null ? formatUsd(parcel.assessedValue) : "Not available"}</dd>
      </dl>
      <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
        Source:{" "}
        <a href={parcel.sourceUrl} className="underline" target="_blank" rel="noreferrer">
          Fulton County Tax Parcels
        </a>
        {parcel.valuesSourceUrl && (
          <>
            {" and "}
            <a href={parcel.valuesSourceUrl} className="underline" target="_blank" rel="noreferrer">
              Fulton County value history
            </a>
          </>
        )}
        , retrieved {new Date(parcel.retrievedAt).toLocaleDateString("en-US")}. These are the
        seller&apos;s current county values, not what the bill will be after you buy.
      </p>
    </div>
  );
}
