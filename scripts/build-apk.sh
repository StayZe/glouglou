#!/usr/bin/env bash
# Compile l'APK de release signée : dist/glouglou-<version>.apk
#
# Prérequis : SDK Android (ANDROID_HOME), un JDK (JAVA_HOME), et un fichier
# de signature (par défaut ~/.glouglou/signing.env) qui définit :
#   GLOUGLOU_KEYSTORE, GLOUGLOU_KEY_ALIAS, GLOUGLOU_KEYSTORE_PASSWORD
set -euo pipefail
cd "$(dirname "$0")/.."

: "${ANDROID_HOME:=$HOME/Library/Android/sdk}"
export ANDROID_HOME
SIGNING_ENV="${SIGNING_ENV:-$HOME/.glouglou/signing.env}"
# shellcheck disable=SC1090
set -a; source "$SIGNING_ENV"; set +a

VERSION=$(node -p "require('./app.json').expo.version")
BUILD_TOOLS=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
OUT="dist/glouglou-$VERSION.apk"

npx expo prebuild --platform android --clean --no-install
# Pour rester sous 30 Mo (limite IzzyOnDroid) : seulement les processeurs ARM des
# téléphones, bibliothèques natives compressées et ressources inutilisées retirées.
(cd android && ./gradlew assembleRelease \
  -PreactNativeArchitectures=armeabi-v7a,arm64-v8a \
  -Pexpo.useLegacyPackaging=true \
  -Pandroid.enableShrinkResourcesInReleaseBuilds=true)

mkdir -p dist
"$BUILD_TOOLS/apksigner" sign \
  --ks "$GLOUGLOU_KEYSTORE" --ks-key-alias "$GLOUGLOU_KEY_ALIAS" \
  --ks-pass env:GLOUGLOU_KEYSTORE_PASSWORD --key-pass env:GLOUGLOU_KEYSTORE_PASSWORD \
  --out "$OUT" android/app/build/outputs/apk/release/app-release.apk
"$BUILD_TOOLS/apksigner" verify "$OUT"
rm -f "$OUT.idsig"
echo "APK : $OUT ($(du -h "$OUT" | cut -f1))"
