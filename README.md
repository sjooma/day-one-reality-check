# day-one-reality-check

AI underwriting assistant for single-family rental investors in Fulton County, GA.

Given an address and an asking price, it will rebuild the numbers a seller hands you (post-purchase property tax, rent, insurance and debt cost) from public records and say whether the deal still works. Every number will carry its source.

**Status:** early scaffold. The form is in place; the analysis is not built yet.

## Run it on your computer

```bash
npm install
cp .env.example .env.local   # then fill in your keys
npm run dev
```

Open http://localhost:3000.

## Checks

```bash
npm run lint
npm run typecheck
npm test
```

These also run automatically on every pull request.

Not legal, tax or financial advice.
