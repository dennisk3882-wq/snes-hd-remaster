#!/bin/bash
set -euo pipefail
sdk="${ANDROID_HOME:?}"
tools="$sdk/build-tools/35.0.0"
jar="$sdk/platforms/android-35/android.jar"
mkdir -p out/{classes,dex,assets}
cp web/{app.js,art.js,scenery.js,leaves.png,lagoon.png,light.js,valley.png,index.html,meadow.js,meadow.png,pipes.js,core.js,core.wasm,style.css,demo.js,LICENSE.txt} out/assets/
"$tools/aapt2" compile --dir android/res -o out/res.zip
"$tools/aapt2" link -I "$jar" --manifest android/AndroidManifest.xml -A out/assets -o out/base.apk out/res.zip
javac --release 11 -cp "$jar" -d out/classes android/*.java
"$tools/d8" --min-api 29 --lib "$jar" --output out/dex out/classes/de/sneshd/player/*.class
(cd out/dex && zip -q ../base.apk classes.dex)
"$tools/zipalign" -f 4 out/base.apk out/player.apk
"$tools/aapt" dump badging out/player.apk | head -30 || true
