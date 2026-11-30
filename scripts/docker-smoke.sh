#!/usr/bin/env bash
# Keyless Docker smoke test for Unform. Run from the repository root:
#   UNFORM_PORT=3300 scripts/docker-smoke.sh
# Env: UNFORM_PORT (host port, default 3000), KEEP_RUNNING=1 (skip final down),
#      REMOVE_VOLUME=1 (final down also deletes the unform-data volume).
# Requires: docker (compose v2), curl, jq.
set -euo pipefail

cd "$(dirname "$0")/.."
export UNFORM_PORT="${UNFORM_PORT:-3000}"
BASE="http://localhost:${UNFORM_PORT}"
ORIGIN="$BASE"
JAR="$(mktemp -t unform-cookies.XXXXXX)"
trap 'rm -f "$JAR"' EXIT

step() { printf '\n==> %s\n' "$*"; }
fail() { printf 'FAIL: %s\n' "$*" >&2; exit 1; }

for bin in docker curl jq; do command -v "$bin" >/dev/null || fail "$bin is required"; done

# Keyless means keyless: compose interpolates .env and the shell environment.
if [ -e .env ]; then fail ".env exists; compose would read it. Move it away for a keyless run."; fi
unset GEMINI_API_KEY GEMINI_MODEL SARVAM_API_KEY SARVAM_TTS_MODEL SARVAM_SPEAKER \
  SUPABASE_URL SUPABASE_SECRET_KEY SUPABASE_SERVICE_ROLE_KEY SESSION_SIGNING_SECRET \
  UNFORM_MODE UNFORM_DATA_DIR

wait_healthy() {
  local id status i
  for i in $(seq 1 90); do
    id="$(docker compose ps -q unform)"
    status="$( [ -n "$id" ] && docker inspect -f '{{.State.Health.Status}}' "$id" 2>/dev/null || echo starting)"
    [ "$status" = healthy ] && { echo "container healthy after ~$((i * 2))s"; return 0; }
    sleep 2
  done
  docker compose logs --tail 50 unform
  fail "container did not become healthy (last status: $status)"
}

expect_200() {
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' "$BASE$1")"
  echo "GET $1 -> $code"
  [ "$code" = 200 ] || fail "GET $1 returned $code"
}

session_revision() {
  curl -sf -b "$JAR" "$BASE/api/session" | jq -r '.revision'
}

step "docker compose up -d --build (port $UNFORM_PORT)"
docker compose up -d --build
wait_healthy

step "health and pages"
curl -sf "$BASE/api/health" | jq '{status, mode, inference, tts, storage, sessionSigning, problems}'
expect_200 /api/health
expect_200 /
expect_200 /experience

step "API flow: POST /api/session, POST /api/turn"
SESSION_JSON="$(curl -sf -c "$JAR" -b "$JAR" -X POST "$BASE/api/session" \
  -H 'content-type: application/json' -H "origin: $ORIGIN" -d '{}')"
SESSION_ID="$(jq -r '.sessionId' <<<"$SESSION_JSON")"
echo "sessionId=$SESSION_ID revision=$(jq -r '.revision' <<<"$SESSION_JSON") mode=$(jq -r '.mode' <<<"$SESSION_JSON")"
TURN_BODY="$(jq -n --arg s "$SESSION_ID" --arg t "smoke-$(date +%s)-$RANDOM" '{
  sessionId: $s, turnId: $t, expectedRevision: 0, locale: "auto",
  transcript: "Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho"}')"
TURN_JSON="$(curl -sf -c "$JAR" -b "$JAR" -X POST "$BASE/api/turn" \
  -H 'content-type: application/json' -H "origin: $ORIGIN" -d "$TURN_BODY")" || fail "POST /api/turn failed"
jq '{revision, mode, locale, inference, speechText, componentTypes: [.ui[].type]}' <<<"$TURN_JSON"
[ "$(jq -r '.revision' <<<"$TURN_JSON")" = 1 ] || fail "turn did not advance revision to 1"

step "restart container; session must survive (volume + persisted signing secret)"
docker compose restart unform
wait_healthy
REV="$(session_revision)"; echo "GET /api/session revision after restart -> $REV"
[ "$REV" = 1 ] || fail "session lost after restart"

step "docker compose down (keep volume), then docker compose up without --build"
docker compose down
docker compose up -d
wait_healthy
expect_200 /api/health
REV="$(session_revision)"; echo "GET /api/session revision after down/up -> $REV"
[ "$REV" = 1 ] || fail "session lost after down/up"

step "runtime user and image secrets check"
echo "container uid: $(docker compose exec -T unform id -u) user: $(docker compose exec -T unform id -un)"
[ "$(docker compose exec -T unform id -u)" != 0 ] || fail "container runs as root"
IMAGE="$(docker compose images -q unform | head -1)"
docker image inspect "$IMAGE" --format 'image user: {{.Config.User}}'
docker image inspect "$IMAGE" --format '{{range .Config.Env}}{{println .}}{{end}}'
if docker history --no-trunc --format '{{.CreatedBy}}' "$IMAGE" \
  | grep -Eiq 'GEMINI|SARVAM|SUPABASE|SIGNING_SECRET|API_KEY'; then
  fail "image history mentions a provider/secret variable"
fi
if docker image inspect "$IMAGE" --format '{{range .Config.Env}}{{println .}}{{end}}' \
  | grep -Eiq 'GEMINI|SARVAM|SUPABASE|SECRET|KEY'; then
  fail "image env contains a provider/secret variable"
fi
echo "no provider keys or secrets in image history or image env"

if [ "${KEEP_RUNNING:-0}" != 1 ]; then
  if [ "${REMOVE_VOLUME:-0}" = 1 ]; then step "docker compose down -v"; docker compose down -v
  else step "docker compose down (volume kept)"; docker compose down; fi
fi
printf '\nSMOKE OK\n'
