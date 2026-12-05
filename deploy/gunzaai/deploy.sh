#!/usr/bin/env bash
# Deploy origin/main of chrismangunza/openreply to gunzaai.
#
# Run from Chris's Windows PC (Git Bash) in a checkout of the fork:
#   bash deploy/gunzaai/deploy.sh
#
# 1. Builds the image on the Attendee VPS (2 vCPU, Docker) because gunzaai is
#    too small to run a Next.js build next to members.ngunza.com. Refuses to
#    build while an Attendee recording bot is busy.
# 2. Streams the image to gunzaai with docker save | docker load.
# 3. Copies compose.yml to /opt/openreply, pins OPENREPLY_TAG in its .env and
#    restarts the stack. Migrations run when the web container starts.
# 4. Waits for /api/health and prunes the build host.
#
# One-time box setup (nginx site, certbot, .env) is in docs/self-host-gunzaai.md.
set -euo pipefail

BUILD_HOST="${BUILD_HOST:-attendee-vps}"
APP_HOST="${APP_HOST:-root@45.55.57.97}"
APP_KEY="${APP_KEY:-$HOME/.ssh/gunzaai_do}"
REPO="https://github.com/chrismangunza/openreply.git"
HERE="$(cd "$(dirname "$0")" && pwd)"

app() { ssh -i "$APP_KEY" -o BatchMode=yes "$APP_HOST" "$@"; }
build() { ssh -o BatchMode=yes "$BUILD_HOST" "$@"; }

git fetch -q origin main
TAG="$(git rev-parse --short=12 origin/main)"
echo "deploying origin/main $TAG"

busy="$(build "docker stats --no-stream --format '{{.Name}} {{.CPUPerc}}' | awk '/bots/ {gsub(\"%\",\"\",\$2); if (\$2+0 > 20) print \$1}'")"
if [ -n "$busy" ]; then
  echo "Attendee bot looks busy ($busy). Retry after the recording." >&2
  exit 1
fi

build "set -e
  if [ -d ~/openreply-build/.git ]; then cd ~/openreply-build && git fetch -q origin; else git clone -q $REPO ~/openreply-build && cd ~/openreply-build; fi
  git checkout -q --detach $TAG
  docker build -q -t openreply-app:$TAG . >/dev/null
  echo built openreply-app:$TAG"

echo "shipping image to gunzaai"
build "docker save openreply-app:$TAG | gzip -1" | app "gunzip | docker load -q"

app "mkdir -p /opt/openreply"
scp -q -i "$APP_KEY" "$HERE/compose.yml" "$APP_HOST:/opt/openreply/compose.yml"

app "set -e
  cd /opt/openreply
  test -f .env || { echo '/opt/openreply/.env is missing (see docs/self-host-gunzaai.md)' >&2; exit 1; }
  if grep -q '^OPENREPLY_TAG=' .env; then sed -i 's/^OPENREPLY_TAG=.*/OPENREPLY_TAG=$TAG/' .env; else echo 'OPENREPLY_TAG=$TAG' >> .env; fi
  docker compose up -d --remove-orphans
  for i in \$(seq 1 60); do
    code=\$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3170/api/health || true)
    [ \"\$code\" = 200 ] && break
    sleep 3
  done
  echo \"health: \$code\"
  curl -s http://127.0.0.1:3170/api/health; echo
  docker images openreply-app --format '{{.Tag}}' | grep -vx '$TAG' | sed 's/^/openreply-app:/' | xargs -r docker rmi -f >/dev/null 2>&1 || true"

build "docker rmi -f openreply-app:$TAG >/dev/null 2>&1; docker builder prune -af >/dev/null 2>&1; true"
echo "done: https://reply.gunzaai.com ($TAG)"
