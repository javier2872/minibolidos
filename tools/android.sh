#!/usr/bin/env bash
# Genera android/ con Capacitor y aplica los ajustes propios. Uso: tools/android.sh <número de versión>
set -euo pipefail
VERSION="$1"
rm -rf android
npx cap add android
cp mobile/MainActivity.java android/app/src/main/java/com/javier2872/minibolidos/MainActivity.java
RES=android/app/src/main/res
rm -f "$RES"/mipmap-*/ic_launcher*          # fuera el icono de serie de Capacitor
cp -r mobile/res/. "$RES"/
cat mobile/signing.gradle >> android/app/build.gradle
sed -i -E "s/versionCode 1$/versionCode ${VERSION}/; s/versionName \"1.0\"/versionName \"0.1.${VERSION}\"/" android/app/build.gradle
grep -q "versionCode ${VERSION}$" android/app/build.gradle
