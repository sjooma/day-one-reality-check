# Day-One Reality Check

An AI underwriting assistant for single-family rental investors in Fulton County, GA. Given an address and an asking price, it will rebuild the numbers a seller hands you (post-purchase property tax, rent, insurance, debt cost) from public records and say whether the deal still works.

Stack: Next.js (App Router), TypeScript, Tailwind, Vitest. See @AGENTS.md for Next.js notes.

## Rules

- All financial math lives in plain TypeScript functions with unit tests, never in LLM output.
- Every number shown to a user carries a source URL and a retrieval date.
- Never use tenant, applicant or protected-class data.
- The owner is new to coding: explain every change in plain English in the pull request.

## Also

- Never commit real keys. Secrets live in `.env.local` (ignored by git) and in Vercel environment variables. `.env.example` lists names only.
- Commands: `npm run lint`, `npm run typecheck`, `npm test`, `npm run dev`.
