import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { flattenFacts } from "@/lib/memo/facts";
import { examples } from "@/lib/memo/fixtures/examples";
import { baseMemo, controlWriter } from "@/lib/memo/fixtures/planted";
import { STAGES } from "@/lib/memo/events";
import { errorFor } from "@/lib/memo/job";
import { DISCLAIMER_LINE } from "@/lib/memo/schema";
import { assumptionRows, caseTable, formatDate, primarySourceId, segmentsOf, sourcesShown, whoSet } from "@/lib/memo/view";
import MemoView from "./MemoView";
import RunError from "./RunError";
import RunProgress, { initialStages } from "./RunProgress";

const html = (failures: { check: string; where: string; detail: string }[] = []) =>
  renderToStaticMarkup(<MemoView memo={baseMemo} writer={controlWriter} failures={failures} />);

describe("the memo page", () => {
  it("shows the verdict and maximum offer at the top, before the key points", () => {
    const h = html();
    expect(h).toContain("Verdict: pass");
    expect(h).toContain("Maximum offer");
    expect(h).toContain("$120,000");
    expect(h.indexOf("Maximum offer")).toBeLessThan(h.indexOf("Key points"));
    expect(h.indexOf("Key points")).toBeLessThan(h.indexOf("The three cases"));
  });
  it("lays the three cases out as a table with all three columns", () => {
    const h = html();
    expect(h).toContain("<table");
    for (const name of ["base", "conservative", "downside"]) expect(h).toContain(name);
    expect(h).toContain("0.36x");
    expect(h).toContain("-$19,471");
    expect(caseTable(baseMemo).every((row) => row.cells.length === 3 && row.cells.every((c) => c !== null))).toBe(true);
  });
  it("lists flags, assumptions with who set each one, and a Sources list", () => {
    const h = html();
    expect(h).toContain("Flags");
    expect(h).toContain("Who set each assumption");
    expect(h).toContain("Sources");
    expect(h).toContain("Owner, decided Dec 14, 2026");
  });
  it("links every number to a source that is on the page, with its retrieval date", () => {
    const h = html();
    const hrefs = [...h.matchAll(/href="#src-([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThan(30);
    for (const id of new Set(hrefs)) expect(h, `source ${id} is linked but not listed`).toContain(`id="src-${id}"`);
    expect(h).toContain("Retrieved Dec 14, 2026");
    // sources that have a web page link out to it
    expect(h).toContain("https://gismaps.fultoncountyga.gov/");
  });
  it("shows the disclaimer on every memo", () => {
    expect(html()).toContain(DISCLAIMER_LINE);
    for (const e of examples) expect(renderToStaticMarkup(<MemoView memo={e.memo} writer={e.writer} failures={[]} />)).toContain(DISCLAIMER_LINE);
  });
  it("shows a visible warning only when the review failed", () => {
    expect(html()).not.toContain("did not pass our review");
    const h = html([{ check: "llm-review", where: "flags[0]", detail: "unsupported claim" }]);
    expect(h).toContain("did not pass our review");
    expect(h).toContain("unsupported claim");
  });
  it("marks every figure with the path it came from", () => {
    expect(html()).toContain('data-path="maxOffer.price"');
  });
});

describe("memo page helpers", () => {
  const facts = flattenFacts(baseMemo);
  it("splits a sentence into text and linked figures", () => {
    const segs = segmentsOf("Max {{maxOffer.price}} at {{nope}}.", facts);
    expect(segs.map((s) => (s.kind === "fig" ? `[${s.shown}]` : s.text)).join("")).toBe("Max [$120,000] at [unknown figure].");
  });
  it("points calculated numbers at the calculation and others at their first web source", () => {
    expect(primarySourceId(facts.get("maxOffer.price")!.sources, baseMemo.sources)).toBe("calc");
    expect(primarySourceId(facts.get("rent.mid")!.sources, baseMemo.sources)).toBe("rent-0");
    expect(primarySourceId([], baseMemo.sources)).toBeNull();
  });
  it("says who set each assumption", () => {
    const rows = Object.fromEntries(assumptionRows(baseMemo).map((r) => [r.path, r.who]));
    expect(rows["assumptions.loan.annualRate"]).toBe("Owner, decided Dec 14, 2026");
    expect(rows["assumptions.costs.vacancyPct"]).toBe("Owner, decided Dec 14, 2026");
    expect(whoSet(["user"], baseMemo.sources)).toBe("You");
    expect(whoSet(["x"], { x: { label: "x", url: null, retrievedAt: null, kind: "default", note: "proposed, awaiting owner decision, 2026-12-14." } })).toContain("awaiting the owner");
    expect(whoSet(["missing"], {})).toBe("Not recorded");
  });
  it("lists only sources a shown number uses", () => {
    const ids = sourcesShown(baseMemo, controlWriter);
    expect(ids).toContain("calc");
    expect(ids).toContain("rent-0");
    for (const id of ids) expect(baseMemo.sources[id]).toBeDefined();
  });
  it("formats dates the same everywhere", () => {
    expect(formatDate("2026-12-14T12:58:33.816Z")).toBe("Dec 14, 2026");
    expect(formatDate(null)).toBe("date not recorded");
  });
});

describe("progress and errors", () => {
  it("shows all six steps while a run works, and says it can take up to 2 minutes", () => {
    const h = renderToStaticMarkup(<RunProgress stages={initialStages()} />);
    for (const s of STAGES) expect(h).toContain(s.label);
    expect(h).toContain("up to 2 minutes");
    expect(h).toContain('role="progressbar"');
  });
  it("shows what happened and what to try, with a retry for outages only", () => {
    const outage = renderToStaticMarkup(<RunError error={errorFor("service_down", "The Fulton County parcel service didn't answer.")} onRetry={() => {}} />);
    expect(outage).toContain("What happened");
    expect(outage).toContain("What to try");
    expect(outage).toContain("Try again");
    const noParcel = renderToStaticMarkup(<RunError error={errorFor("no_parcel")} onRetry={() => {}} />);
    expect(noParcel).not.toContain("Try again");
    expect(noParcel).toContain("Back to the form");
  });
});
