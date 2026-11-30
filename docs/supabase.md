# Supabase persistence

Unform uses Supabase Postgres as its durable store in production (Vercel).
Docker and keyless local runs do not need it; they use the local file store.

The server talks to Supabase with `@supabase/supabase-js` and the **secret
(service_role) key only**. That key bypasses RLS, so the app checks the signed
session token (ownership) and validates every action before it queries the
database. The browser never sees a Supabase URL or key.

## What is in the database

Schema: `supabase/migrations/20261130100553_init.sql`.

| Table      | Purpose |
|------------|---------|
| `products` | Fictional demo catalog (typed spec columns, `is_demo` is forced `true`). Seeded from `fixtures/products.json`. |
| `sessions` | Anonymous session state (`state jsonb`) with an optimistic `revision`. |
| `turns`    | Per-turn idempotency: `unique (session_id, turn_id)` plus the stored response so a retried turn replays exactly. |
| `orders`   | Simulated orders only. `confirmation_id` is unique, `lines` is an immutable snapshot (UPDATE is blocked by a trigger), `status` must be `simulated`. |

Every write for a turn goes through one RPC, `public.unform_commit(...)`. In a
single transaction it:

1. returns `duplicate_turn` with the stored response if the turn was already committed,
2. returns `not_found` if the session does not exist,
3. returns `conflict` with the current revision if `expected_revision` is stale,
4. otherwise writes the new state with `revision + 1`, inserts the simulated
   order if one is given (a retried `confirmation_id` returns the existing order
   with `order_created = false`), records the turn, and returns `ok`.

Security:

- RLS is enabled on all four tables and **no policies exist**, so the anon /
  publishable key gets nothing even if a grant is added by mistake.
- Table privileges and `EXECUTE` on the functions are revoked from `public`,
  `anon` and `authenticated` and granted only to `service_role`.
- Functions are `SECURITY INVOKER` with `search_path = ''`.
- No payment details, addresses or voice recordings are stored. Turn responses
  contain the shown UI and speech text; the state keeps a bounded list of
  recent transcripts (max 12).

## Setup

### 1. Create a project

In the [Supabase dashboard](https://supabase.com/dashboard) create a new
project. Choose a region near the users and the Vercel deployment (for India,
`ap-south-1` Mumbai). Save the database password in your password manager.

### 2. Apply the migration

Pick one option.

**SQL editor (no CLI):** open *SQL Editor → New query*, paste the full
contents of `supabase/migrations/20261130100553_init.sql`, and run it once.

**Supabase CLI:**

```sh
supabase login
supabase link --project-ref <your-project-ref>
supabase db push --dry-run      # shows the migration that will run
supabase db push --include-seed # applies the migration and supabase/seed.sql
```

### 3. Seed the catalog

Skip this if you used `--include-seed` above. Otherwise paste
`supabase/seed.sql` into the SQL editor and run it. It upserts on `id`, so it
is safe to re-run.

`seed.sql` is generated from `fixtures/products.json`, so the Supabase
catalog matches the local catalog. After changing the fixture:

```sh
node scripts/gen-supabase-seed.mjs          # regenerate supabase/seed.sql
node scripts/gen-supabase-seed.mjs --check  # fails if seed.sql is stale
```

Then re-run the seed. Products removed from the fixture are not deleted by
the upsert; delete them by hand if needed.

Check the result in the SQL editor:

```sql
select count(*), bool_and(is_demo) from public.products;  -- expect 34, true
```

### 4. Configure server-only environment variables

From *Project Settings → API Keys*, copy the project URL and a **secret** key
(`sb_secret_...`). The legacy `service_role` JWT also works.

| Variable | Value |
|----------|-------|
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SECRET_KEY` | the secret key (`SUPABASE_SERVICE_ROLE_KEY` is accepted as an alias) |

Set them in Vercel under *Settings → Environment Variables* (or in a local
`.env.local` that is never committed). Never prefix them with `NEXT_PUBLIC_`,
never put them in client code, and never paste them into logs, screenshots or
the demo video. The publishable/anon key is not used by Unform.

### 5. Verify

Deploy (or run `npm run dev` with the variables set) and open `/api/health`;
it should report Supabase storage as reachable. If the URL or key is wrong,
the repository raises `StorageUnavailableError` instead of silently falling
back to another store.

## Reset, deletion and retention

- **Reset one session:** the app's reset action calls
  `deleteSession(id)`, which deletes the `sessions` row. Its turns and
  simulated orders are removed by `on delete cascade`.
- **Retention:** sessions idle for N days (default 14) can be purged with

  ```sql
  select public.unform_purge_sessions(14);  -- returns number of sessions deleted
  ```

  To run it daily, enable the `pg_cron` extension (*Database → Extensions*)
  and schedule it:

  ```sql
  select cron.schedule('unform-retention', '17 3 * * *', $$select public.unform_purge_sessions(14)$$);
  ```

- **Wipe all demo activity** (keeps the catalog):

  ```sql
  truncate public.sessions cascade;  -- also clears turns and orders
  ```

- Free-tier projects pause after a period of inactivity. Open the dashboard and
  resume the project before a judging window.

## Running the integration test

`tests/integration/supabase.test.ts` exercises `SupabaseRepository` end to end
(catalog equals the fixture, commit/conflict/duplicate turn, idempotent
order, delete cascade, concurrent commits, anon denial). It is skipped unless
these variables are set:

| Variable | Value |
|----------|-------|
| `SUPABASE_TEST_URL` | API URL of a **non-production** project or local stack |
| `SUPABASE_TEST_KEY` | secret / service_role key for it |
| `SUPABASE_TEST_ANON_KEY` | optional publishable / anon key; enables the "anon is denied" check |

Against a throwaway local stack (requires Docker and the Supabase CLI). The
local stack uses fixed, publicly documented development keys that
`supabase status` prints; they are not secrets.

```sh
supabase start -x gotrue,imgproxy,vector,supavisor,postgres-meta,mailpit,studio,realtime,storage-api,edge-runtime,logflare
# applies supabase/migrations and supabase/seed.sql
SUPABASE_TEST_URL=http://127.0.0.1:54321 \
SUPABASE_TEST_KEY=<local secret key> \
SUPABASE_TEST_ANON_KEY=<local publishable key> \
npx vitest run tests/integration/supabase.test.ts
supabase stop --no-backup
```

If another local Supabase project already uses ports 54321-54329, copy
`supabase/` into a temporary directory, change `project_id` and the
`[api]`/`[db]` ports in its `config.toml`, and run the commands there.
