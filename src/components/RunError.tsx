import type { RunError as RunErrorInfo } from "@/lib/memo/events";

/** A failed run: what happened and what to try, with a way to try again or start over. */
export default function RunError({ error, onRetry, backHref = "/" }: { error: RunErrorInfo; onRetry?: () => void; backHref?: string }) {
  const canRetry = onRetry && !["cap_reached", "credits_spent", "no_parcel", "ambiguous_parcel", "no_tax_rate", "invalid_input"].includes(error.code);
  return (
    <section role="alert" aria-label="Problem" className="space-y-4">
      <div className="rounded-lg border border-red-300 bg-red-50 p-4 dark:border-red-800 dark:bg-red-950">
        <h1 className="text-xl font-semibold text-red-900 dark:text-red-100">{error.title}</h1>
        <p className="mt-3 text-sm font-semibold uppercase tracking-wide text-red-800 dark:text-red-200">What happened</p>
        <p className="mt-1 text-base text-zinc-900 dark:text-zinc-50">{error.what}</p>
        <p className="mt-3 text-sm font-semibold uppercase tracking-wide text-red-800 dark:text-red-200">What to try</p>
        <p className="mt-1 text-base text-zinc-900 dark:text-zinc-50">{error.tryThis}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        {canRetry && (
          <button type="button" onClick={onRetry} className="w-full rounded-md bg-zinc-900 px-4 py-3 text-base font-medium text-white dark:bg-zinc-100 dark:text-zinc-900 sm:w-auto">
            Try again
          </button>
        )}
        <a href={backHref} className="w-full rounded-md border border-zinc-300 px-4 py-3 text-center text-base font-medium dark:border-zinc-700 sm:w-auto">
          Back to the form
        </a>
      </div>
    </section>
  );
}
