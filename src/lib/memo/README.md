# Memo writer and critic

Plain English: code does all the math (`src/lib/underwriting`). A language model (Claude Sonnet 5.5) only writes the words around the numbers, and a second pass checks its work.

1. **Writer** (`llm.ts`): reads the JSON from `/api/memo` and returns a verdict, 3-5 key points, the three cases, flags and assumptions. It may not type a digit. It writes `{{maxOffer.price}}`-style placeholders (the dotted path of a number in the JSON) and code (`facts.ts`) fills in the formatted figure.
2. **Critic, code layer** (`checks.ts`, runs in `npm test`): placeholders exist; no typed numbers; no unit written twice ("30 years years"); every number has a source id with a retrieval date and (where one can exist) a URL; no tenant/applicant/protected-class words; no rent-setting advice; no guarantees or "you should"; the verdict agrees with the data; the memo ends with the disclaimer.
3. **Critic, LLM layer** (`llm.ts`, runs only in `npm run eval:critic` and in real memo runs): a pass/fail with a reason for every sentence.
4. **Retry** (`pipeline.ts`): on a failure the reasons go back to the writer, at most 2 retries. If it still fails the memo is shown with a visible warning listing what failed.
5. **Cost log** (`usage.ts`): every memo logs input tokens, output tokens, dollars and total time.

Commands: `npm run eval:critic` (paid, needs `ANTHROPIC_API_KEY` in `.env.local`), `npm run write-memo -- memo.json` (paid).
The eval scores strictly: the LLM critic gets credit only if it fails the planted sentence itself, and any failed sentence on the clean control memo is a false alarm.
Planted-error fixtures: `fixtures/planted.ts`. Example memos: `examples/`.

## The page flow (Day 5)
Form (`/`) -> confirm the parcel (same page, step 2) -> memo page (`/memo?parcelId=...&price=...`).
The memo page calls `POST /api/memo`, which streams one JSON line per event (`events.ts`): six progress stages
(parcel, tax, rent, costs, writing, checking), then a `result` or an `error` that says what happened and what to try.
`job.ts` runs the steps in order; `cap.ts` keeps the daily count (`MEMO_DAILY_CAP`, default 10, resets at midnight Eastern;
the count is kept in Upstash Redis when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set, otherwise in server memory).
A slot is taken before any work and given back if no memo was written (no parcel, no tax rate, a data service down, the writer unreachable).
`view.ts` and `src/components/MemoView.tsx` lay the memo out; every figure links to its entry in the Sources list.
`export const maxDuration = 180` in `src/app/api/memo/route.ts` is the Vercel time limit for this route.
