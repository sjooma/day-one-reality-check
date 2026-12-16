# Saved memos for demo mode

`atlanta.json`, `johns-creek.json` and `south-fulton.json` are real runs of the app (real county, HUD and Census data, memo written by the model and checked by the critic), saved by `npm run eval:samples` on 2026-12-16 and trimmed to what the memo page needs. They hold no parcel owner names.

Two of the three ended with the "review found a problem" warning after three attempts. That is kept as it happened, so the demo shows the warning behaviour too.

`DEMO_MODE=1 npm run dev` replays them with no API keys. See `src/lib/memo/demo.ts`.
