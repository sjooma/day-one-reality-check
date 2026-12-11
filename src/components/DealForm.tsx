"use client";

import { useState, type FormEvent } from "react";
import { DEAL_DEFAULTS } from "@/lib/defaults";
import { formatUsd } from "@/lib/format";
import { compareTax, lookupMillage } from "@/lib/millage/lookup";
import type { Parcel, ParcelLookupResult } from "@/lib/parcel/schema";

const inputClass =
  "mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 shadow-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";
const labelClass = "block text-sm font-medium text-zinc-800 dark:text-zinc-200";
const hintClass = "mt-1 text-xs text-zinc-500 dark:text-zinc-400";

export default function DealForm() {
  const [price, setPrice] = useState("");
  const [lookup, setLookup] = useState<
    | { status: "idle" }
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "done"; result: ParcelLookupResult }
  >({ status: "idle" });
  const [confirmed, setConfirmed] = useState<Parcel | null>(null);

  const priceNumber = Number(price);
  const showPricePreview = price !== "" && Number.isFinite(priceNumber) && priceNumber > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = String(new FormData(event.currentTarget).get("address") ?? "");
    setConfirmed(null);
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

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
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

      <details className="rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
        <summary className="cursor-pointer text-sm font-medium text-zinc-800 dark:text-zinc-200">
          Advanced (optional)
        </summary>
        <p className={hintClass}>
          Leave these alone to use the defaults shown. Every default will be printed on your
          results.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bedrooms" className={labelClass}>
              Bedrooms
            </label>
            <input
              id="bedrooms"
              name="bedrooms"
              type="number"
              min={0}
              step={1}
              defaultValue={DEAL_DEFAULTS.bedrooms}
              className={inputClass}
            />
            <p className={hintClass}>Default: {DEAL_DEFAULTS.bedrooms}</p>
          </div>

          <div>
            <label htmlFor="downPayment" className={labelClass}>
              Down payment (%)
            </label>
            <input
              id="downPayment"
              name="downPayment"
              type="number"
              min={0}
              max={100}
              step="any"
              defaultValue={DEAL_DEFAULTS.downPaymentPercent}
              className={inputClass}
            />
            <p className={hintClass}>Default: {DEAL_DEFAULTS.downPaymentPercent}%</p>
          </div>

          <div>
            <label htmlFor="interestRate" className={labelClass}>
              Interest rate (%)
            </label>
            <input
              id="interestRate"
              name="interestRate"
              type="number"
              min={0}
              step="any"
              defaultValue={DEAL_DEFAULTS.interestRatePercent}
              className={inputClass}
            />
            <p className={hintClass}>Default: {DEAL_DEFAULTS.interestRatePercent}%</p>
          </div>

          <div>
            <label htmlFor="loanTerm" className={labelClass}>
              Loan term (years)
            </label>
            <input
              id="loanTerm"
              name="loanTerm"
              type="number"
              min={1}
              step={1}
              defaultValue={DEAL_DEFAULTS.loanTermYears}
              className={inputClass}
            />
            <p className={hintClass}>Default: {DEAL_DEFAULTS.loanTermYears} years</p>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="insuranceQuote" className={labelClass}>
              Insurance quote (USD per year)
            </label>
            <input
              id="insuranceQuote"
              name="insuranceQuote"
              type="number"
              min={0}
              step="any"
              placeholder="Leave blank to use our estimate"
              className={inputClass}
            />
            <p className={hintClass}>Default: our estimate (added in a later step)</p>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="listingText" className={labelClass}>
              Pasted listing text
            </label>
            <textarea
              id="listingText"
              name="listingText"
              rows={4}
              placeholder="Paste the listing description if you want us to compare the seller's claims with public records."
              className={inputClass}
            />
          </div>
        </div>
      </details>

      <button
        type="submit"
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
      >
        Run reality check
      </button>

      {lookup.status === "loading" && (
        <p role="status" className={hintClass}>
          Looking up the parcel&hellip;
        </p>
      )}

      {lookup.status === "error" && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {lookup.message}
        </p>
      )}

      {lookup.status === "done" && !confirmed && (
        <section aria-label="Matching parcels" className="space-y-3">
          {lookup.result.parcels.length === 0 ? (
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              No Fulton County parcel matched that. Check the house number and street, or paste the
              parcel ID.
            </p>
          ) : (
            <>
              <h2 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                {lookup.result.parcels.length === 1
                  ? "We found one parcel. Is this the property?"
                  : `We found ${lookup.result.parcels.length}${lookup.result.truncated ? "+" : ""} parcels. Pick yours.`}
              </h2>
              <ul className="space-y-3">
                {lookup.result.parcels.map((parcel) => (
                  <li
                    key={parcel.parcelId}
                    className="rounded-md border border-zinc-200 p-4 text-sm dark:border-zinc-800"
                  >
                    <ParcelDetails parcel={parcel} />
                    <button
                      type="button"
                      onClick={() => setConfirmed(parcel)}
                      className="mt-3 rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
                    >
                      Yes, this is the property
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {confirmed && (
        <section
          role="status"
          className="rounded-md border border-green-300 bg-green-50 p-4 text-sm text-green-900 dark:border-green-700 dark:bg-green-950 dark:text-green-100"
        >
          <p className="font-medium">Property confirmed.</p>
          <ParcelDetails parcel={confirmed} />
          <TaxEstimate parcel={confirmed} price={showPricePreview ? priceNumber : null} />
          <p className="mt-3">
            Coming soon: the rent, loan and maximum-offer numbers aren&apos;t built yet. Nothing you
            entered has been saved.
          </p>
        </section>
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

function TaxEstimate({ parcel, price }: { parcel: Parcel; price: number | null }) {
  const millage = lookupMillage(parcel.taxDistrict);
  if (!millage) {
    return (
      <p className="mt-3">
        We don&apos;t have a tax rate for district {parcel.taxDistrict ?? "(unknown)"}, so we can&apos;t estimate the
        tax. We won&apos;t guess.
      </p>
    );
  }
  if (price === null) return null;
  const c = compareTax(price, parcel.assessedValue, millage.totalMills);
  return (
    <div className="mt-3 space-y-2 border-t border-green-300 pt-3 dark:border-green-700">
      <p className="font-medium">Property tax after you buy (estimate)</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5">
        <dt>At your asking price of {formatUsd(price)}</dt>
        <dd className="font-medium">{formatUsd(c.postPurchaseTax)} a year</dd>
        {c.sellerTaxBeforeExemptions !== null && (
          <>
            <dt>On the seller&apos;s {parcel.valueTaxYear} assessed value, before any exemption</dt>
            <dd>{formatUsd(c.sellerTaxBeforeExemptions)} a year</dd>
            <dt>Difference</dt>
            <dd>
              {c.difference !== null && c.difference >= 0 ? "+" : ""}
              {formatUsd(c.difference ?? 0)} a year
            </dd>
          </>
        )}
      </dl>
      <p className="text-xs">
        Assumes the county reassesses at your price (assessed value = 40%) and a rental gets no homestead
        exemption. If the seller has an exemption{parcel.exemptionCode ? ` (code ${parcel.exemptionCode})` : ""}, their
        real bill is lower and your jump is bigger. This is an estimate, not a bill.
      </p>
      <details className="text-xs">
        <summary className="cursor-pointer">How the {millage.totalMills.toFixed(3)} mills are built</summary>
        <ul className="mt-1 list-disc pl-5">
          {millage.components.map((component) => (
            <li key={component.name}>
              {component.name}: {component.mills.toFixed(3)} (
              <a href={component.source.url} className="underline" target="_blank" rel="noreferrer">
                source
              </a>
              )
            </li>
          ))}
        </ul>
        <p className="mt-1">
          {millage.confidence === "confirmed-by-published-total"
            ? "Matches the Tax Commissioner's published total."
            : millage.confidence === "disputed"
              ? "Sources disagree on this rate; treat the estimate with extra care."
              : "From the state report only."}{" "}
          Rates are for tax year {millage.year}, retrieved {new Date(millage.retrievedOn + "T00:00:00").toLocaleDateString("en-US")}.
        </p>
        {millage.caveats.map((caveat) => (
          <p key={caveat} className="mt-1">
            {caveat}
          </p>
        ))}
      </details>
    </div>
  );
}
