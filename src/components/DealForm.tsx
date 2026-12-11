"use client";

import { useState, type FormEvent } from "react";
import { DEAL_DEFAULTS } from "@/lib/defaults";
import { formatUsd } from "@/lib/format";

const inputClass =
  "mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 shadow-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";
const labelClass = "block text-sm font-medium text-zinc-800 dark:text-zinc-200";
const hintClass = "mt-1 text-xs text-zinc-500 dark:text-zinc-400";

export default function DealForm() {
  const [price, setPrice] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const priceNumber = Number(price);
  const showPricePreview = price !== "" && Number.isFinite(priceNumber) && priceNumber > 0;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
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
        <p className={hintClass}>Fulton County, GA only for now.</p>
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

      {submitted && (
        <p
          role="status"
          className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
        >
          Coming soon. The reality check isn&apos;t built yet, and nothing you entered was sent
          anywhere.
        </p>
      )}
    </form>
  );
}
