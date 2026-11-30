# Running Unform with Docker Compose

Docker is the keyless local/evaluation setup. Production runs on Vercel with Supabase (see the README); this image is not a production deployment.

## Quick start (no keys, no `.env`)

```bash
docker compose up --build        # first run: builds the image
docker compose up                # later runs: reuses the built image
```

Open http://localhost:3000 (landing) and http://localhost:3000/experience (demo).
If port 3000 is taken on your machine, pick another host port:

```bash
UNFORM_PORT=3300 docker compose up -d --build
curl -s http://localhost:3300/api/health
```

With no keys the app runs in **Local demo mode**: the rule-based parser handles intents, sessions and simulated orders go to a JSON file store, and TTS is off (the speech text stays visible). The UI labels this mode. After the image is built, the container needs no outbound network; it also works under `docker run --network none`.

## What the image contains

- Multi-stage build on `node:24.22.3-alpine3.24`. `npm ci` runs from `package-lock.json`, including the `packages/*` workspaces.
- `next build` runs with `UNFORM_STANDALONE=1`, which switches `next.config.ts` to `output: "standalone"`. The runtime stage holds only `.next/standalone`, `.next/static` and `public`.
- The build needs network access to npm and to Google Fonts (`next/font/google` downloads fonts at build time).
- The server runs as the non-root `node` user (uid 1000) with `HOSTNAME=0.0.0.0`, `PORT=3000`, `NODE_ENV=production` and `NEXT_TELEMETRY_DISABLED=1`. App files are root-owned and read-only. Only `/app/data` and `/app/.next/cache` are writable.
- `UNFORM_DATA_DIR=/app/data` is backed by the named volume `unform-data`. It holds `unform-store.json` (the local store) and `signing-secret`, a session signing key generated on first start (mode 600). Because both live in the volume, sessions survive `docker compose restart` and `down`/`up`.
- A `HEALTHCHECK` calls `GET /api/health` with Node's `fetch`. The endpoint returns 200 when storage is OK and 503 otherwise.
- No build args or secrets. `.dockerignore` keeps `.env*`, `.git`, `node_modules`, `.next`, `.data`, `.packs` and test output out of the build context.

## Optional configuration

`compose.yaml` passes each variable through as `${VAR:-}`, so none is required. The values come from your shell or from a `.env` file next to `compose.yaml`. Compose reads that file automatically for interpolation. Start from `.env.example`:

```bash
cp .env.example .env   # fill in only what you have; never commit it
docker compose up -d   # no rebuild needed: keys are read at request time
```

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini inference. Set both. Verify the model ID at https://ai.google.dev/gemini-api/docs/models |
| `SARVAM_API_KEY`, `SARVAM_TTS_MODEL`, `SARVAM_SPEAKER` | Sarvam Bulbul TTS (`bulbul:v3` or `bulbul:v4-flash`, per https://docs.sarvam.ai/api-reference-docs/text-to-speech/convert) |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (alias `SUPABASE_SERVICE_ROLE_KEY`) | Supabase persistence instead of the JSON store |
| `SESSION_SIGNING_SECRET` | Fixed signing secret (32+ chars). If unset, the one generated in the volume is used |
| `UNFORM_MODE` | `auto` (default), `local` or `connected` |
| `UNFORM_DATA_DIR` | Defaults to `/app/data` (the volume). Leave it alone unless you also change the mount |
| `UNFORM_PORT` | Host port only (compose interpolation, not passed to the app). Default `3000` |

All values are server-only and never reach the browser. `GET /api/health` reports which providers are active and lists configuration problems, without showing secret values.

## Smoke test

`scripts/docker-smoke.sh` performs the full keyless check. It refuses to run if a `.env` file exists and unsets provider variables from the shell. Then it:

1. runs `docker compose up -d --build` and waits for the container to report healthy;
2. checks that `/api/health`, `/` and `/experience` return 200;
3. calls `POST /api/session` (with a cookie jar and a same-host `Origin`) and then `POST /api/turn` with a Hinglish phone query, and prints the returned component types;
4. runs `docker compose restart` and checks that `GET /api/session` still returns revision 1;
5. runs `docker compose down` followed by `docker compose up` without `--build`, then repeats the health and session checks;
6. confirms that the container runs as a non-root user and that the image env and `docker history` contain no provider or secret variables;
7. runs `docker compose down`. The volume is kept unless you pass `REMOVE_VOLUME=1`. Pass `KEEP_RUNNING=1` to leave the container up.

```bash
UNFORM_PORT=3300 scripts/docker-smoke.sh
```

To verify a committed tree in isolation:

```bash
git clone <repo> /tmp/unform-clean && cd /tmp/unform-clean
UNFORM_PORT=3300 scripts/docker-smoke.sh
cd / && rm -rf /tmp/unform-clean
```

## Housekeeping

```bash
docker compose logs -f unform     # server logs
docker compose down               # stop, keep local data
docker compose down -v            # stop and delete the unform-data volume (sessions, orders, signing secret)
```
