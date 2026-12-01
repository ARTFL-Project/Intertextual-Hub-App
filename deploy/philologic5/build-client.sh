#!/bin/sh
# The PhiloLogic 5 client of the Hub's seven databases, built in the image's philologic5-client
# stage: the Hub's theme applied to PhiloLogic's app/ source (/theme holds this script and
# deploy/philologic5-theme/, once the frontend track has delivered it), PhiloLogic's own
# front-end tests on the themed source, the build, and a check that the build names no host
# of the Hub's: a staging client must not call production.
set -eu
src=$1
if [ -f /theme/apply.py ]; then
  /opt/python/bin/python3 /theme/apply.py "$src"
  echo "philologic5-client: themed (deploy/philologic5-theme/)"
elif [ "$(ls -A /theme)" != "build-client.sh" ]; then
  echo "philologic5-client: deploy/philologic5-theme/ has no apply.py" >&2
  exit 1
else
  echo "philologic5-client: no theme yet, stock PhiloLogic 5.2.12"
fi
cd "$src/app"
npm ci --no-audit --no-fund
# Node 25 and later define a localStorage of their own, unusable without --localstorage-file,
# which hides jsdom's from PhiloLogic's tests (4 of 304 fail on node:26 without this). Off for
# the tests only; the build and the browser never see it.
NODE_OPTIONS=--no-experimental-webstorage npx vitest run
npx vite build
test -f dist/index.html
if grep -rqE 'https?://intertextual-hub(-dev)?\.uchicago\.edu' dist; then
  echo "philologic5-client: the build names a Hub origin" >&2
  exit 1
fi
