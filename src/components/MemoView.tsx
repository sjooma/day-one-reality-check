import { flattenFacts, type Fact } from "@/lib/memo/facts";
import { DISCLAIMER_LINE, type Failure, type WriterOutput } from "@/lib/memo/schema";
import { assumptionRows, caseTable, CASE_NAMES, formatDate, primarySourceId, segmentsOf, sourcesShown } from "@/lib/memo/view";
import type { Memo } from "@/lib/underwriting/memo";

type Props = { memo: Memo; writer: WriterOutput; failures: Failure[]; onStartOver?: () => void };

const heading = "mt-8 text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50";

/** One number from the memo. It links to its source in the Sources list at the bottom. */
function Fig({ memo, path, shown, sourceIds, formula }: { memo: Memo; path: string; shown: string; sourceIds: string[]; formula?: string }) {
  const id = primarySourceId(sourceIds, memo.sources);
  const label = id ? memo.sources[id]?.label : undefined;
  const title = [formula ? `How: ${formula}.` : null, label ? `Source: ${label}${sourceIds.length > 1 ? ` (and ${sourceIds.length - 1} more)` : ""}.` : null].filter(Boolean).join(" ");
  if (!id) return <span>{shown}</span>;
  return (
    <a href={`#src-${id}`} data-path={path} title={title} className="font-medium text-blue-800 underline decoration-dotted underline-offset-4 dark:text-blue-300">
      {shown}
    </a>
  );
}

/** A sentence from the writer with each placeholder replaced by a linked figure. */
function Sentence({ memo, facts, text }: { memo: Memo; facts: Map<string, Fact>; text: string }) {
  return (
    <>
      {segmentsOf(text, facts).map((seg, i) =>
        seg.kind === "text" ? <span key={i}>{seg.text}</span> : <Fig key={i} memo={memo} path={seg.path} shown={seg.shown} sourceIds={seg.sourceIds} formula={seg.formula} />,
      )}
    </>
  );
}

export default function MemoView({ memo, writer, failures, onStartOver }: Props) {
  const facts = flattenFacts(memo);
  const price = facts.get("price");
  const maxOffer = facts.get("maxOffer.price");
  const isPass = writer.verdict.action === "pass";
  const table = caseTable(memo);
  const rows = assumptionRows(memo);
  const sourceIds = sourcesShown(memo, writer);
  const calc = memo.sources["calc"];
  const inputIds = sourceIds.filter((id) => id !== "calc");
  const figFor = (f: Fact | undefined, path: string) => (f ? <Fig memo={memo} path={path} shown={segmentsOf(`{{${path}}}`, facts).map((s) => (s.kind === "fig" ? s.shown : "")).join("")} sourceIds={f.sources} formula={f.formula} /> : null);

  return (
    <article className="space-y-2" aria-label="Deal memo">
      <header>
        <p className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Deal memo</p>
        <h1 className="text-2xl font-semibold tracking-tight">{memo.parcel.address}</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Parcel {memo.parcel.parcelId} · asking price {figFor(price, "price")} · {memo.bedrooms.value} bedrooms · generated {formatDate(memo.generatedAt)}
        </p>
      </header>

      {failures.length > 0 && (
        <section role="alert" className="mt-4 rounded-md border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-100">
          <p className="font-semibold">This memo did not pass our review. Read it with care.</p>
          <p className="mt-1">The automatic checks still found a problem after the writer tried again. What they found:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {failures.map((f, i) => (
              <li key={i}>
                <span className="font-medium">{f.where}:</span> {f.detail}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Verdict" className={`mt-4 rounded-lg border p-4 ${isPass ? "border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950" : "border-green-300 bg-green-50 dark:border-green-800 dark:bg-green-950"}`}>
        <p className={`text-xs font-semibold uppercase tracking-wide ${isPass ? "text-red-800 dark:text-red-200" : "text-green-800 dark:text-green-200"}`}>{isPass ? "Verdict: pass" : "Verdict: an offer can work"}</p>
        <p className="mt-1 text-base leading-snug text-zinc-900 dark:text-zinc-50">
          <Sentence memo={memo} facts={facts} text={writer.verdict.text} />
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-zinc-600 dark:text-zinc-400">Maximum offer</dt>
            <dd className="text-2xl font-semibold">{maxOffer ? figFor(maxOffer, "maxOffer.price") : "None"}</dd>
          </div>
          <div>
            <dt className="text-zinc-600 dark:text-zinc-400">Asking price</dt>
            <dd className="text-2xl font-semibold">{figFor(price, "price")}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-400">
          {maxOffer
            ? `The highest price at which the conservative case meets both targets${memo.maxOffer.limitedBy.length ? ` (limited by ${memo.maxOffer.limitedBy.join(" and ")})` : ""}.`
            : memo.maxOffer.reason ?? "No price meets both targets."}
        </p>
      </section>

      <h2 className={heading}>Key points</h2>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-base leading-snug">
        {writer.keyPoints.map((t, i) => (
          <li key={i}>
            <Sentence memo={memo} facts={facts} text={t} />
          </li>
        ))}
      </ul>

      <h2 className={heading}>The three cases</h2>
      <div className="mt-2 overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
        <table className="w-full min-w-[22rem] border-collapse text-sm">
          <thead className="bg-zinc-100 text-left dark:bg-zinc-900">
            <tr>
              <th scope="col" className="px-2 py-2 font-medium">
                <span className="sr-only">Measure</span>
              </th>
              {CASE_NAMES.map((n) => (
                <th key={n} scope="col" className="px-2 py-2 text-right font-medium capitalize">
                  {n}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.map((row) => (
              <tr key={row.label} className="border-t border-zinc-200 dark:border-zinc-800">
                <th scope="row" className="px-2 py-2 text-left font-normal text-zinc-700 dark:text-zinc-300">
                  {row.label}
                </th>
                {row.cells.map((c, i) => (
                  <td key={i} className="px-2 py-2 text-right tabular-nums">
                    {c ? <Fig memo={memo} path={c.path} shown={c.shown} sourceIds={c.sourceIds} formula={c.formula} /> : "n/a"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Targets: debt service coverage {figFor(facts.get("assumptions.targets.dscr"), "assumptions.targets.dscr")} or more, cash-on-cash return {figFor(facts.get("assumptions.targets.cashOnCash"), "assumptions.targets.cashOnCash")} or more.
      </p>
      <ul className="mt-3 space-y-3 text-base leading-snug">
        {CASE_NAMES.map((n) => (
          <li key={n}>
            <span className="font-semibold capitalize">{n}: </span>
            <Sentence memo={memo} facts={facts} text={writer.cases[n]} />
          </li>
        ))}
      </ul>
      <details className="mt-2 text-sm text-zinc-700 dark:text-zinc-300">
        <summary className="cursor-pointer py-2 font-medium">What changes in each case</summary>
        <ul className="space-y-2 pb-2">
          {CASE_NAMES.map((n) => (
            <li key={n}>
              <span className="font-medium capitalize">{n}: </span>
              {memo.cases[n].changes.length ? memo.cases[n].changes.join(" ") : "Uses the middle rent and the default loan terms."}
            </li>
          ))}
        </ul>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          The cases were set by the owner. See <a className="underline" href="#src-default-cases">the case definitions</a>.
        </p>
      </details>

      {writer.flags.length > 0 && (
        <>
          <h2 className={heading}>Flags</h2>
          <ul className="mt-2 space-y-2 text-base leading-snug">
            {writer.flags.map((t, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden="true">⚑</span>
                <span>
                  <Sentence memo={memo} facts={facts} text={t} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className={heading}>Assumptions</h2>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-base leading-snug">
        {writer.assumptions.map((t, i) => (
          <li key={i}>
            <Sentence memo={memo} facts={facts} text={t} />
          </li>
        ))}
      </ul>
      <h3 className="mt-5 text-sm font-semibold text-zinc-800 dark:text-zinc-200">Who set each assumption</h3>
      <div className="mt-2 overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
        <table className="w-full min-w-[22rem] border-collapse text-sm">
          <thead className="bg-zinc-100 text-left dark:bg-zinc-900">
            <tr>
              <th scope="col" className="px-2 py-2 font-medium">Assumption</th>
              <th scope="col" className="px-2 py-2 text-right font-medium">Value</th>
              <th scope="col" className="px-2 py-2 font-medium">Set by</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.path} className="border-t border-zinc-200 align-top dark:border-zinc-800">
                <th scope="row" className="px-2 py-2 text-left font-normal text-zinc-700 dark:text-zinc-300">{r.label}</th>
                <td className="px-2 py-2 text-right tabular-nums">
                  <Fig memo={memo} path={r.path} shown={r.shown} sourceIds={r.sourceIds} />
                </td>
                <td className="px-2 py-2 text-zinc-700 dark:text-zinc-300">{r.who}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className={heading} id="sources">Sources</h2>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Tap any number above to jump to where it came from.</p>
      <ol className="mt-3 space-y-3 text-sm">
        {sourceIds.map((id) => {
          const s = memo.sources[id];
          if (!s) return null;
          return (
            <li key={id} id={`src-${id}`} className="scroll-mt-4 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="font-medium text-zinc-900 dark:text-zinc-50">{s.label}</p>
              <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">
                {s.url ? (
                  <a href={s.url} target="_blank" rel="noreferrer" className="break-all underline">
                    {s.url.length > 70 ? `${s.url.slice(0, 70)}…` : s.url}
                  </a>
                ) : (
                  <span>No web page ({s.kind})</span>
                )}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">Retrieved {formatDate(s.retrievedAt)}</p>
              {s.note && <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">{s.note}</p>}
              {id === "calc" && calc && (
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  Built from:{" "}
                  {inputIds.map((x, i) => (
                    <span key={x}>
                      {i > 0 && ", "}
                      <a className="underline" href={`#src-${x}`}>{memo.sources[x]?.label ?? x}</a>
                    </span>
                  ))}
                  .
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <p className="mt-8 border-t border-zinc-200 pt-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400" data-testid="disclaimer">
        {DISCLAIMER_LINE}
      </p>
      {onStartOver && (
        <button type="button" onClick={onStartOver} className="mt-4 w-full rounded-md border border-zinc-300 px-4 py-3 text-base font-medium dark:border-zinc-700">
          Check another property
        </button>
      )}
    </article>
  );
}
