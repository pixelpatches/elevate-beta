#!/usr/bin/env bash
# Promote the Vercel production build for one commit, once it is ready.
#
# With "auto-assign custom domains" off (infra/envs/shared), a push to main
# builds a *staged* production deployment that serves nothing yet. This script
# waits for that build and then points production traffic at it.
#
# Needs: VERCEL_TOKEN, VERCEL_PROJECT_ID, VERCEL_TEAM_ID, COMMIT_SHA.
set -euo pipefail

: "${VERCEL_TOKEN:?}" "${VERCEL_PROJECT_ID:?}" "${VERCEL_TEAM_ID:?}" "${COMMIT_SHA:?}"

api="https://api.vercel.com"
auth=(-H "Authorization: Bearer ${VERCEL_TOKEN}")
query="projectId=${VERCEL_PROJECT_ID}&teamId=${VERCEL_TEAM_ID}&target=production&sha=${COMMIT_SHA}&limit=1"

deployment_id=""
for attempt in $(seq 1 60); do # up to ~20 minutes
  resp="$(curl -fsS "${auth[@]}" "${api}/v7/deployments?${query}")"
  deployment_id="$(jq -r '.deployments[0].uid // empty' <<<"$resp")"
  state="$(jq -r '.deployments[0].readyState // .deployments[0].state // empty' <<<"$resp")"
  echo "attempt ${attempt}: deployment=${deployment_id:-none} state=${state:-none}"
  case "$state" in
    READY) break ;;
    ERROR | CANCELED)
      echo "::error::Vercel build for ${COMMIT_SHA} ended in ${state}"
      exit 1
      ;;
  esac
  sleep 20
done

if [[ "$state" != "READY" ]]; then
  echo "::error::Timed out waiting for the Vercel production build of ${COMMIT_SHA}"
  exit 1
fi

curl -fsS -X POST "${auth[@]}" \
  "${api}/v10/projects/${VERCEL_PROJECT_ID}/promote/${deployment_id}?teamId=${VERCEL_TEAM_ID}" >/dev/null
echo "Promoted ${deployment_id} (${COMMIT_SHA}) to production."
