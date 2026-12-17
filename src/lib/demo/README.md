# Saved memos for demo mode

`atlanta.json`, `johns-creek.json` and `south-fulton.json` are real runs of the app (real county, HUD and Census data, memo written by the model and checked by the critic), saved by `npm run eval:samples` on 2026-12-16 and trimmed to what the memo page needs. They hold no parcel owner names.

Two of the three ended with the "review found a problem" warning after three attempts. That is kept as it happened, so the demo shows the warning behaviour too.

`DEMO_MODE=1 npm run dev` replays them with no API keys. See `src/lib/memo/demo.ts`.

One edit after saving: the HUD source link in these memos was changed from HUD's key-protected data address to HUD's public Small Area Fair Market Rent page (the address a reader can open). Nothing else in them was edited. The same change was made in `samples/`.

A second edit after saving: the owner-decision defaults (down payment, rate, term, repairs, capex, management, closing costs, the two targets and the case definitions) had no web page. Each now links to `src/lib/defaults.ts` in the public repo, pinned to commit `8174ad7`, where the approved value and date are written down. Nothing else in them was edited.
