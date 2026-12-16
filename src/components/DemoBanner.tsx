import { connection } from "next/server";
import { demoChoices, demoEnabled } from "@/lib/memo/demo";

/** Shown only when DEMO_MODE is on. Reads the setting per request (not at build time), so one build serves both modes. */
export default async function DemoBanner() {
  await connection();
  if (!demoEnabled(process.env.DEMO_MODE)) return null;
  return (
    <div className="mt-6 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
      <p className="font-medium">Demo mode: saved memos, no API keys, no model cost.</p>
      <p className="mt-1">Enter one of these exactly to see a saved memo (the parcel lookup still asks the county&apos;s free public data):</p>
      <ul className="mt-1 list-disc pl-5">
        {demoChoices().map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </div>
  );
}
