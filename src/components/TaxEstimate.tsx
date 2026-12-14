import { formatUsd } from "@/lib/format";
import { lookupMillage } from "@/lib/millage/lookup";
import type { Parcel } from "@/lib/parcel/schema";
import { getRule, type RuleId } from "@/lib/tax/rules/georgia";
import { estimateTax } from "@/lib/tax/worker";

function RuleItem({ id }: { id: string }) {
  const rule = getRule(id as RuleId);
  return (
    <li>
      <span className="font-medium">{rule.id}:</span> {rule.statement}{" "}
      <span className="opacity-80">
        ({rule.citation}; retrieved {new Date(rule.retrievedOn + "T00:00:00").toLocaleDateString("en-US")}
        {rule.status === "unverified" ? "; UNVERIFIED" : ""})
      </span>{" "}
      <a href={rule.sourceUrl} className="underline" target="_blank" rel="noreferrer">
        source
      </a>
      {rule.alsoSupportedBy?.map((link) => (
        <span key={link.url}>
          {" · "}
          <a href={link.url} className="underline" target="_blank" rel="noreferrer">
            {link.label}
          </a>
        </span>
      ))}
    </li>
  );
}

export default function TaxEstimate({ parcel, price }: { parcel: Parcel; price: number | null }) {
  if (price === null) return null;
  const millage = lookupMillage(parcel.taxDistrict);
  const estimate = estimateTax(parcel, price, millage);

  if (estimate.unavailableReason || estimate.high === null) {
    return <p className="mt-3">{estimate.unavailableReason}</p>;
  }

  const range =
    estimate.low !== null && estimate.low !== estimate.high
      ? `${formatUsd(estimate.low)}–${formatUsd(estimate.high)}`
      : formatUsd(estimate.high);

  return (
    <div className="mt-3 space-y-2 border-t border-green-300 pt-3 dark:border-green-700">
      <p className="font-medium">
        Tax after you buy: {range} a year <span className="font-normal">(underwrite the high end)</span>
      </p>
      <p className="text-xs">
        High: {formatUsd(estimate.high)}
        {estimate.low !== null && estimate.low !== estimate.high ? ` · Low: ${formatUsd(estimate.low)}` : ""}
        {estimate.sellerTaxBeforeExemptions !== null
          ? ` · On the seller's ${parcel.valueTaxYear} assessed value, before any exemption: ${formatUsd(estimate.sellerTaxBeforeExemptions)}`
          : ""}
        . Based on your asking price of {formatUsd(price)} and {estimate.mills?.toFixed(3)} mills. This is an
        estimate, not a bill.
      </p>

      {estimate.separateCityTaxHigh !== null && estimate.countyBillHigh !== null && (
        <p className="text-xs">
          Of the high figure, about {formatUsd(estimate.countyBillHigh)} is on your Fulton County bill and about{" "}
          {formatUsd(estimate.separateCityTaxHigh)} is city tax you pay the city directly.
        </p>
      )}

      <details open className="text-xs">
        <summary className="cursor-pointer font-medium">Why</summary>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          {estimate.ruleIds.map((id) => (
            <RuleItem key={id} id={id} />
          ))}
        </ul>
        {estimate.notAppliedRuleIds.length > 0 && (
          <>
            <p className="mt-2 font-medium">Not applied</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {estimate.notAppliedRuleIds.map((id) => (
                <RuleItem key={id} id={id} />
              ))}
            </ul>
          </>
        )}
        <p className="mt-2 font-medium">Things to know</p>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          {estimate.caveats.map((caveat) => (
            <li key={caveat}>{caveat}</li>
          ))}
        </ul>
      </details>

      {millage && (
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
            Rates are for tax year {millage.year}, retrieved{" "}
            {new Date(millage.retrievedOn + "T00:00:00").toLocaleDateString("en-US")}.
          </p>
        </details>
      )}
    </div>
  );
}
