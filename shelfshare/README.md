# Shelfshare

Photograph your bookshelves, get a browsable virtual library, share it with a link, and lend
books to friends and neighbors through a small credit system.

- **Scan** — take (or upload) a photo of a shelf; it's read into a list of books.
- **Review** — confirm, edit, or drop what was detected before it joins your library.
- **Library** — a shelf view (books as spines on a shelf) or a grid view, searchable and
  filterable.
- **Share** — every library gets a public link (`/l/<token>`) that opens with no account
  required.
- **Borrow** — a visitor can request to borrow any lendable book; that opens a chat between the
  two of you to work out logistics.
- **Credits** — earn a credit the first time you mark a book lendable; spend a credit to request
  a borrow; the credit settles to the lender when the book is returned.

It's a mobile-first, installable PWA — built to be used from a phone, on the couch, photographing
a shelf.

## Getting started

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. That's it — **no environment variables are required.** With no
`ANTHROPIC_API_KEY` set, book recognition uses a deterministic offline mock recognizer (seeded
with this very repo's own book collection), so the whole app — scanning, review, sharing,
borrowing, chat, credits — works with zero network access.

## Using real book recognition

Copy `.env.example` to `.env.local` and set:

```bash
ANTHROPIC_API_KEY=sk-ant-...
BOOK_VISION_PROVIDER=anthropic
```

With a key present, `BOOK_VISION_PROVIDER` defaults to `anthropic` automatically — the explicit
setting above is just to be unambiguous. Recognition uses Claude's vision capability
(`claude-opus-5`) with a tool call that forces structured `{title, author, confidence}` output;
see `lib/vision/providers/anthropic.ts`.

## Scripts

| command | what it does |
|---|---|
| `npm run dev` | start the dev server |
| `npm run build` / `npm start` | production build and start |
| `npm test` | unit tests (`node:test`) — credit engine, mock recognizer, share access control |
| `npm run test:e2e` | Playwright end-to-end test of the full two-user flow |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:migrate` | apply `lib/db/schema.sql` explicitly (also applied lazily on first use) |

## How it's built

- **Next.js 15** App Router + TypeScript, Tailwind CSS v4, mobile-first throughout.
- **SQLite** via Node's built-in `node:sqlite` driver — no native module to compile. The database
  file lives at `data/shelfshare.db` (gitignored) and is created automatically.
- **Auth**: email/password, scrypt-hashed, signed httpOnly session cookies — no third-party
  auth service.
- **Recognition**: a pluggable `lib/vision` module — `anthropic` (Claude vision) or `mock`
  (offline, deterministic) — selected automatically based on whether `ANTHROPIC_API_KEY` is set.
- **Uploaded photos** are always re-encoded through `sharp` before being written to disk: this
  validates the file is really an image, auto-rotates and strips EXIF (including any embedded
  GPS location) before it's ever shown on a public share page, and caps dimensions server-side
  regardless of what the client sent.
- **PWA**: installable manifest + an app-shell service worker (`public/sw.js`) that never
  intercepts `/api/*` or non-GET requests — only static shell caching.
- **Covers**: every book gets a deterministic procedural cover (a hash of title+author picks a
  hue), so the library looks complete even without a real cover image — cover art never depends
  on the network.

## Data model

See `lib/db/schema.sql`. Roughly: `users` → `libraries` (one each, with a random share token) →
`books` (from a `scan`) → `borrow_requests` (between a requester and the owner) → `messages`
(the chat thread) and `credit_ledger` (an append-only audit trail — `users.credits` is always
the sum of a user's ledger rows; see `test/credits.test.ts`).
