import type { Metadata } from "next";
import { Suspense } from "react";
import MemoRunner from "@/components/MemoRunner";
import RunError from "@/components/RunError";
import { errorFor } from "@/lib/memo/job";
import { parseMemoInput } from "@/lib/memo/input";

export const metadata: Metadata = { title: "Memo | Day-One Reality Check" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function MemoContent({ searchParams }: { searchParams: PageProps<"/memo">["searchParams"] }) {
  const params = await searchParams;
  const parsed = parseMemoInput((key) => first(params[key]));
  if (!parsed.ok) return <RunError error={errorFor("invalid_input", parsed.error)} />;
  return <MemoRunner input={parsed.input} />;
}

export default function MemoPage(props: PageProps<"/memo">) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:px-6 sm:py-12">
      <Suspense fallback={<p className="text-sm text-zinc-600 dark:text-zinc-400">Loading&hellip;</p>}>
        <MemoContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
