import DealForm from "@/components/DealForm";
import { Suspense } from "react";
import DemoBanner from "@/components/DemoBanner";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:px-6 sm:py-12">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Day-One Reality Check</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Check what a Fulton County, GA rental will really cost you to own, before you make an
        offer.
      </p>
      <Suspense fallback={null}>
        <DemoBanner />
      </Suspense>
      <div className="mt-8">
        <DealForm />
      </div>
      <p className="mt-10 text-xs text-zinc-500 dark:text-zinc-400">
        Not legal, tax or financial advice.
      </p>
    </main>
  );
}
