# Ticked: to-do lists with accounts

A small to-do list web app with user accounts, built for the ATF AI Challenge warm-up exercise.

- **Live app:** https://todo.trackedincorp.org
  (the same deployment is also at https://atf-warmup-todo.vercel.app, but some networks can't reach `*.vercel.app` addresses; use the first link if that one doesn't load)
- **Repository:** https://github.com/AnseiZero/atf-warmup-todo
- **Test account:** shared privately with the ATF judges (it has two lists with a mix of done and open items).

## What it does

**Accounts**
- Sign up with an email and password, then log in and log out.
- Sessions last 30 days and survive page refreshes. Logging out ends the session on the server, not just in the browser.
- Signed-out visitors are redirected to `/login` from every page. The API returns `401` and no data.
- Clear errors for empty fields, an invalid email, a short password, an account that already exists, and a wrong email or password.

**Lists**
- Create a list with a name, rename it, and delete it after a confirmation dialog.
- The lists page shows only your own lists, each with its number of **open** items.

**Items**
- Add items, edit their text (pencil button or double-click), tick them done or not done, and delete them.
- Done items are struck through, greyed out and moved to the bottom.
- The list header shows open, done and total counts.

**Extras (stretch goals)**
- Filter a list by All, Open or Done, plus a "Clear completed" button.
- Dark mode follows your system setting.
- Keyboard use and screen-reader labels: every control has an accessible name, Esc cancels edits and closes dialogs, and there is a skip link.
- CI: GitHub Actions runs a typecheck, a production build, and an end-to-end API test suite against a real Postgres on every push.

## Stack and hosting

| Part | Choice |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router, React 19, TypeScript) |
| Database | PostgreSQL. [Neon](https://neon.tech) serverless Postgres in production, via the Vercel integration |
| DB client | [`postgres`](https://github.com/porsager/postgres) (postgres.js), using parameterised tagged-template queries |
| Auth | Built into the app: `bcryptjs` password hashes (cost 12) and server-side sessions |
| Hosting | [Vercel](https://vercel.com) (HTTPS everywhere), on the custom domain `todo.trackedincorp.org` |

### How data isolation works

One user must never read or change another user's data, so isolation is enforced on the server, in every database query:

- Every API route first resolves the user from the session cookie (`lib/http.ts → requireUser`). The client never says who it is.
- Every list query includes `AND user_id = <session user>`. Item queries join through their list and check `lists.user_id = <session user>`. Adding an item is an `INSERT … SELECT` that only produces a row if the list belongs to the caller.
- Someone else's list or item gives the same `404` as one that doesn't exist, so ids can't be probed. Ids are random UUIDs.
- Any `user_id` or `id` sent in a request body is ignored.
- `tests/api.test.mjs` signs up two users and checks that user B gets a `404` on every read, rename, delete, add-item, edit-item and delete-item request against user A's ids, and that A's data is unchanged afterwards.

### Other security details

- Passwords are hashed with bcrypt and never stored or logged in plain text. Unknown emails are checked against a dummy hash, so response timing doesn't reveal which accounts exist.
- The session token is 32 random bytes in an `httpOnly`, `Secure`, `SameSite=Lax` cookie. Only its SHA-256 hash is stored in the `sessions` table.
- State-changing requests from another origin are rejected (`403`).
- Security headers: HSTS, `X-Frame-Options: DENY`, `nosniff`, and a referrer policy.
- No secrets in the repository: the only secret, `DATABASE_URL`, comes from environment variables (`.env.local` locally, Vercel project settings in production).

## Run it locally

Prerequisites: Node.js 20 or newer, and either Docker or a local PostgreSQL 14+.

```bash
git clone https://github.com/AnseiZero/atf-warmup-todo.git
cd atf-warmup-todo
npm install

# 1. Start Postgres (or use your own and change DATABASE_URL)
docker run -d --name todo-pg -e POSTGRES_USER=todo -e POSTGRES_PASSWORD=todo -e POSTGRES_DB=todo \
  -p 54329:5432 postgres:16-alpine

# 2. Configure: the example values match the docker command above
cp .env.example .env.local

# 3. Create the tables
npm run db:migrate

# 4. (optional) Create a demo account with sample lists
SEED_EMAIL=demo@example.com SEED_PASSWORD='choose-a-password' npm run db:seed

# 5. Run
npm run dev            # http://localhost:3000
```

### Tests

With the app running (`npm run dev`, or `npm run build && npm start`):

```bash
BASE_URL=http://localhost:3000 npm run test:e2e
```

This runs the auth, CRUD and isolation checks described above. It creates throwaway `@example.test` users in whatever database the server uses.

`npm run lint` runs the TypeScript typecheck.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server (the build also applies the schema if `DATABASE_URL` is set) |
| `npm run db:migrate` | Applies `db/schema.sql`. Idempotent, safe to re-run |
| `npm run db:seed` | Creates or resets the account in `SEED_EMAIL`/`SEED_PASSWORD` with sample data (direct database access) |
| `npm run db:seed:api` | Same, but through a deployment's public API (`BASE_URL`), so it needs no database credentials. This is how the live test account was created |
| `npm run test:e2e` | End-to-end API tests against `BASE_URL` |

## Deploying to Vercel

1. Import the GitHub repo into Vercel. No build settings need changing.
2. In the project's **Storage** tab, add a **Neon** Postgres database and connect it to the project. This sets `DATABASE_URL`.
3. Redeploy. `npm run build` applies `db/schema.sql` before building. The schema is idempotent, so every deploy brings the database up to date without a separate migration step.

## Project layout

```
app/
  api/auth/{signup,login,logout,me}/route.ts   auth endpoints
  api/lists/route.ts                           GET (mine) / POST
  api/lists/[listId]/route.ts                  GET / PATCH (rename) / DELETE
  api/lists/[listId]/items/route.ts            POST (add item)
  api/items/[itemId]/route.ts                  PATCH (text/done) / DELETE
  login, signup, lists, lists/[listId]         pages (server-rendered, redirect when signed out)
components/                                    client UI (forms, list view, confirm dialog)
lib/auth.ts                                    sessions + cookie handling
lib/http.ts                                    requireUser, origin check, JSON helpers
lib/queries.ts                                 user-scoped read queries
db/schema.sql                                  tables and indexes
scripts/                                       migrate + seed
tests/api.test.mjs                             end-to-end API tests
```

## Known issues and limitations

- **No password reset or email verification.** Accounts are created immediately, without confirming the email address.
- **No login rate limiting.** bcrypt slows down guessing, but repeated attempts aren't throttled or locked out.
- **No real-time sync.** A change made on another device shows up after a page refresh, not live.
- **"Clear completed" sends one delete request per item.** That's fine for normal list sizes. If some requests fail, those items are put back and an error is shown.
- The live database also holds a few throwaway `@example.test` accounts, left behind when the end-to-end tests ran against production.
- Some networks (seen from a Nigerian ISP) time out on the default `*.vercel.app` address while other Vercel addresses work, which is why the app is served from a custom domain.
- Items keep the order they were added in (open first, then done). There's no drag-and-drop reordering.
