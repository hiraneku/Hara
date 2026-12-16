#!/usr/bin/env bash
# Dijalankan oleh .github/workflows/apk.yml. Semua logika build ada di sini
# supaya file workflow tidak perlu diubah lagi di GitHub.
set -o pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="${RUNNER_TEMP:-/tmp}/hara-out"
mkdir -p "$OUT"
LOG="$OUT/build-log.txt"
: > "$LOG"

RILIS_URL="https://github.com/hiraneku/Hara/releases/download/web-latest"

echo "== Versi isi ==" | tee -a "$LOG"
VERSI="$(echo "${GITHUB_SHA:-local}" | cut -c1-7)-${GITHUB_RUN_NUMBER:-0}"
printf '{"versi":"%s","dibuat":"%s","url":"%s/hara-web.zip"}\n' \
  "$VERSI" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$RILIS_URL" > "$ROOT/docs/version.json"
echo "versi: $VERSI" | tee -a "$LOG"

# Paket & terbitkan bundel OTA web-latest TERLEBIH DAHULU (sebelum Gradle),
# sehingga APK yang sudah terpasang langsung mendapat pembaruan otomatis dalam hitungan detik!
python3 - "$ROOT/docs" "$OUT/hara-web.zip" <<'PY'
import os, sys, zipfile
src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as z:
    for d, _, fs in os.walk(src):
        for f in fs:
            p = os.path.join(d, f)
            z.write(p, os.path.relpath(p, src))
PY
cp "$ROOT/docs/version.json" "$OUT/version.json"
echo "web bundle: $(du -h "$OUT/hara-web.zip" | cut -f1)" | tee -a "$LOG"

if { [ "${GITHUB_REF:-}" = "refs/heads/arena/64023162-hara" ] || [ "${GITHUB_REF:-}" = "refs/heads/main" ]; } && [ -n "${GH_TOKEN:-}" ]; then
  echo "== Terbit OTA web-latest ==" | tee -a "$LOG"
  NOTE="Dibangun dari commit ${GITHUB_SHA::7} (run #${GITHUB_RUN_NUMBER}). Dipakai APK untuk pembaruan isi otomatis di dalam aplikasi."
  TAG=web-latest
  gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --target "$GITHUB_SHA" --prerelease --title "Isi web Hara (pembaruan APK)" --notes "$NOTE"
  gh release edit "$TAG" --notes "$NOTE" --prerelease
  # Unggah zip dulu, baru version.json (supaya versi baru tidak muncul sebelum zip-nya siap).
  gh release upload "$TAG" "$OUT/hara-web.zip" --clobber 2>&1 | tee -a "$LOG"
  gh release upload "$TAG" "$OUT/version.json" --clobber 2>&1 | tee -a "$LOG"
fi

# Salin ulang docs/ (termasuk version.json) ke proyek Android.
npx cap sync android 2>&1 | tee -a "$LOG"

echo "== Keystore ==" | tee -a "$LOG"
if [ -n "${HARA_SEED:-}" ]; then
  FORGE="${RUNNER_TEMP:-/tmp}/forge"
  mkdir -p "$FORGE"
  (cd "$FORGE" && npm init -y >/dev/null && npm install --no-audit --no-fund node-forge@1.3.1 >/dev/null) 2>&1 | tee -a "$LOG"
  FORGE_DIR="$FORGE" node "$ROOT/android/scripts/buat-kunci.cjs" "$OUT/hara.p12" 2>&1 | tee -a "$LOG"
  test -s "$OUT/hara.p12" || { echo "Keystore gagal dibuat"; exit 1; }
  export HARA_KS_PATH="$OUT/hara.p12"
  export HARA_KS_PASS="$(echo -n "pw:$HARA_SEED" | sha256sum | cut -c1-64)"
  export HARA_KEY_PASS="$HARA_KS_PASS"
  export HARA_KEY_ALIAS=hara
  echo "Signing: keystore tetap" | tee -a "$LOG"
else
  echo "::warning::Secret HARA_SEED belum diisi. APK ditandatangani debug dan TIDAK bisa diperbarui di atas instalasi sebelumnya." | tee -a "$LOG"
fi

export HARA_VERSION_CODE="${GITHUB_RUN_NUMBER:-1}"
export HARA_VERSION_NAME="1.0.${GITHUB_RUN_NUMBER:-1}"

echo "== Siapkan llama.cpp Native ARM64 (Fase 4) ==" | tee -a "$LOG"
LLAMA_DIR="$ROOT/android/app/src/main/cpp/llama.cpp"
SDK_PRE="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ ! -f "$LLAMA_DIR/CMakeLists.txt" ] && [ -n "$SDK_PRE" ] && [ -d "$SDK_PRE/ndk" ]; then
  if [ -d "$SDK_PRE/cmake/3.22.1" ] || command -v cmake >/dev/null 2>&1; then
    echo "Mengunduh sumber llama.cpp (v1.1.1) untuk kompilasi libhara_llama.so ARM64..." | tee -a "$LOG"
    if git clone --depth 1 --branch v1.1.1 https://github.com/ggml-org/llama.cpp.git "$LLAMA_DIR" 2>&1 | tee -a "$LOG"; then
      echo "llama.cpp v1.1.1 siap dikompilasi oleh Gradle CMake." | tee -a "$LOG"
    else
      echo "::warning::Gagal mengunduh llama.cpp; APK tetap dibangun tanpa biner JNI native." | tee -a "$LOG"
      rm -rf "$LLAMA_DIR"
    fi
  else
    echo "CMake 3.22.1 tidak ditemukan di runner; lewati kompilasi JNI llama.cpp." | tee -a "$LOG"
  fi
fi

echo "== Gradle ==" | tee -a "$LOG"
cd "$ROOT/android"
chmod +x gradlew
if [ -n "${HARA_KS_PATH:-}" ]; then
  TASK=assembleRelease; APK=app/build/outputs/apk/release/app-release.apk
else
  TASK=assembleDebug; APK=app/build/outputs/apk/debug/app-debug.apk
fi
GRADLE_FLAGS=(
  --no-daemon
  --stacktrace
  -Dorg.gradle.internal.http.connectionTimeout=60000
  -Dorg.gradle.internal.http.socketTimeout=60000
)
GRADLE_LOG="$OUT/gradle-attempt.txt"
BACKOFFS=(15 30 45)
RC=1
for ATTEMPT in 1 2 3 4; do
  : > "$GRADLE_LOG"
  EXTRA=()
  if [ "$ATTEMPT" -eq 4 ]; then
    EXTRA+=(--refresh-dependencies)
  fi
  ./gradlew "${GRADLE_FLAGS[@]}" "${EXTRA[@]}" "$TASK" 2>&1 | tee "$GRADLE_LOG" | tee -a "$LOG"
  RC=${PIPESTATUS[0]}
  [ "$RC" -eq 0 ] && break
  if [ "$ATTEMPT" -le 3 ] && grep -qE "Could not get resource|Could not find|Could not resolve|Connection reset|Read timed out|UnknownHostException|Received status code 50|EOF" "$GRADLE_LOG"; then
    WAIT_S="${BACKOFFS[$((ATTEMPT - 1))]}"
    echo "Terdeteksi gangguan jaringan Maven sementara (percobaan ${ATTEMPT}/4) — mencoba ulang Gradle dalam ${WAIT_S}s..." | tee -a "$LOG"
    sleep "$WAIT_S"
  else
    break
  fi
done
rm -f "$GRADLE_LOG"
if [ "$RC" -ne 0 ]; then
  echo "Gradle gagal (exit $RC). Lihat build-log.txt di artifact." | tee -a "$LOG"
  # Kirim inti error sebagai anotasi supaya bisa dibaca lewat API GitHub.
  DETAIL="$(grep -n -E -B2 -A12 'uses-sdk:|Manifest merger failed|What went wrong|FAILURE: Build failed|error:|Caused by' "$LOG" | head -140 | tr -d '\r' | sed -e 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
  echo "::error title=Gradle gagal::${DETAIL:-lihat log}"
  exit "$RC"
fi

cp "$APK" "$OUT/Hara-raw.apk"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
BUILD_TOOLS_DIR="$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1)"
ZIPALIGN="${BUILD_TOOLS_DIR:+$BUILD_TOOLS_DIR/zipalign}"
AAPT2="${BUILD_TOOLS_DIR:+$BUILD_TOOLS_DIR/aapt2}"
APKSIGNER="${BUILD_TOOLS_DIR:+$BUILD_TOOLS_DIR/apksigner}"

# Pastikan APK selaras & bertanda tangan v1 + v2 + v3.
# Utamakan APK murni hasil AGP 8+ jika sudah lulus zipalign + v1/v2/v3 tanpa
# di-repack ulang. Hanya hapus tanda tangan lama dengan `zip -d` (tanpa
# mengutak-atik kompresi/atribut entri APK) bila ada skema yang kurang.
SUDAH_VALID=0
if [ -n "${HARA_KS_PATH:-}" ] && [ -x "$ZIPALIGN" ] && [ -x "$APKSIGNER" ]; then
  if "$ZIPALIGN" -c -p 4 "$OUT/Hara-raw.apk" >/dev/null 2>&1 \
     && "$APKSIGNER" verify --verbose --min-sdk-version 21 "$OUT/Hara-raw.apk" > "$OUT/verifikasi-raw.txt" 2>&1 \
     && grep -q "Verified using v1 scheme (JAR signing): true" "$OUT/verifikasi-raw.txt" \
     && grep -q "Verified using v2 scheme (APK Signature Scheme v2): true" "$OUT/verifikasi-raw.txt" \
     && grep -q "Verified using v3 scheme (APK Signature Scheme v3): true" "$OUT/verifikasi-raw.txt"; then
    echo "== APK murni AGP sudah lulus zipalign + v1/v2/v3 — tidak di-repack ==" | tee -a "$LOG"
    mv "$OUT/Hara-raw.apk" "$OUT/Hara.apk"
    SUDAH_VALID=1
  fi
fi

if [ "$SUDAH_VALID" -eq 0 ] && [ -n "${HARA_KS_PATH:-}" ] && [ -x "$ZIPALIGN" ] && [ -x "$APKSIGNER" ]; then
  echo "== Zipalign & Re-sign bersih (v1 + v2 + v3) tanpa Python repack ==" | tee -a "$LOG"
  cp "$OUT/Hara-raw.apk" "$OUT/Hara-unsigned.apk"
  SIG_ENTRIES="$(python3 - "$OUT/Hara-unsigned.apk" <<'PY'
import sys, zipfile
with zipfile.ZipFile(sys.argv[1], 'r') as z:
    for name in z.namelist():
        if name.startswith('META-INF/') and name.endswith(('.SF', '.RSA', '.DSA', '.EC', 'MANIFEST.MF')):
            print(name)
PY
)"
  if [ -n "$SIG_ENTRIES" ]; then
    mapfile -t SIG_LIST <<< "$SIG_ENTRIES"
    if command -v zip >/dev/null 2>&1; then
      zip -q -d "$OUT/Hara-unsigned.apk" "${SIG_LIST[@]}" 2>&1 | tee -a "$LOG"
      if [ "${PIPESTATUS[0]}" -ne 0 ]; then
        echo "::error title=zip -d gagal::Gagal membersihkan tanda tangan lama"
        exit 1
      fi
    else
      python3 - "$OUT/Hara-raw.apk" "$OUT/Hara-unsigned.apk" <<'PY' 2>&1 | tee -a "$LOG"
import sys, zipfile
src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(src, 'r') as zin, zipfile.ZipFile(dst, 'w') as zout:
    for item in zin.infolist():
        if item.filename.startswith('META-INF/') and item.filename.endswith(('.SF', '.RSA', '.DSA', '.EC', 'MANIFEST.MF')):
            continue
        zout.writestr(item, zin.read(item.filename))
PY
    fi
  fi
  "$ZIPALIGN" -f -p 4 "$OUT/Hara-unsigned.apk" "$OUT/Hara-aligned.apk" 2>&1 | tee -a "$LOG"
  if [ "${PIPESTATUS[0]}" -ne 0 ]; then
    echo "::error title=zipalign gagal::Gagal menyelaraskan APK"
    exit 1
  fi
  "$APKSIGNER" sign \
    --ks "$HARA_KS_PATH" \
    --ks-type PKCS12 \
    --ks-key-alias "$HARA_KEY_ALIAS" \
    --ks-pass "env:HARA_KS_PASS" \
    --key-pass "env:HARA_KEY_PASS" \
    --v1-signing-enabled true \
    --v2-signing-enabled true \
    --v3-signing-enabled true \
    --min-sdk-version 21 \
    --out "$OUT/Hara.apk" \
    "$OUT/Hara-aligned.apk" 2>&1 | tee -a "$LOG"
  if [ "${PIPESTATUS[0]}" -ne 0 ]; then
    echo "::error title=apksigner sign gagal::Gagal menandatangani APK dengan v1+v2+v3"
    exit 1
  fi
  rm -f "$OUT/Hara-raw.apk" "$OUT/Hara-unsigned.apk" "$OUT/Hara-aligned.apk" "$OUT/Hara.apk.idsig"
elif [ "$SUDAH_VALID" -eq 0 ]; then
  mv "$OUT/Hara-raw.apk" "$OUT/Hara.apk"
fi
rm -f "$OUT/verifikasi-raw.txt"
echo "APK: $OUT/Hara.apk" | tee -a "$LOG"

# Verifikasi APK: struktur zip + tanda tangan (apksigner). Penyebab "kesalahan
# saat mengurai paket" di HP biasanya APK rusak atau tanda tangan tidak valid.
echo "== Verifikasi APK ==" | tee -a "$LOG"
python3 - "$OUT/Hara.apk" <<'PY' 2>&1 | tee -a "$LOG"
import sys, zipfile, os
p = sys.argv[1]
print("ukuran:", os.path.getsize(p), "byte")
z = zipfile.ZipFile(p)
print("zip rusak:", z.testzip())
n = z.namelist()
for need in ["AndroidManifest.xml", "classes.dex", "resources.arsc"]:
    print(need, "ada" if need in n else "TIDAK ADA")
arsc = z.getinfo("resources.arsc")
print("resources.arsc compress_type:", arsc.compress_type, "(0=STORED wajib Android 11+)")
assert arsc.compress_type == zipfile.ZIP_STORED, "resources.arsc WAJIB uncompressed (ZIP_STORED)!"
print("META-INF:", [x for x in n if x.startswith("META-INF/")])
print("native libs:", [x for x in n if x.startswith("lib/")])
PY

if [ -x "$ZIPALIGN" ]; then
  if ! "$ZIPALIGN" -c -p 4 "$OUT/Hara.apk" >/dev/null 2>&1; then
    echo "::error title=zipalign gagal::APK tidak selaras 4-byte (zipalign -c -p 4 gagal)"
    exit 1
  fi
  echo "zipalign -c -p 4: OK" | tee -a "$LOG"
fi

if command -v unzip >/dev/null 2>&1; then
  if ! unzip -tq "$OUT/Hara.apk" > "$OUT/unzip-test.txt" 2>&1; then
    cat "$OUT/unzip-test.txt" | tee -a "$LOG"
    echo "::error title=unzip -t gagal::Integritas arsip ZIP APK tidak lulus Info-ZIP"
    exit 1
  fi
  echo "unzip -tq: OK" | tee -a "$LOG"
  rm -f "$OUT/unzip-test.txt"
fi

if [ -x "$AAPT2" ]; then
  "$AAPT2" dump badging "$OUT/Hara.apk" > "$OUT/badging.txt" 2>&1
  RCB=$?
  BADGE_HEAD="$(grep -E '^(package:|sdkVersion:|minSdkVersion:|targetSdkVersion:|application-label:|launchable-activity:|native-code:)' "$OUT/badging.txt" | head -14)"
  echo "$BADGE_HEAD" | tee -a "$LOG"
  if [ "$RCB" -ne 0 ] || [ -z "$BADGE_HEAD" ]; then
    echo "::error title=aapt2 badging gagal::APK gagal diurai oleh aapt2 dump badging"
    exit 1
  fi
  if ! "$AAPT2" dump xmltree "$OUT/Hara.apk" --file AndroidManifest.xml > "$OUT/manifest-tree.txt" 2>&1; then
    ERR_M="$(head -20 "$OUT/manifest-tree.txt" | tr -d '\r' | sed -e 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
    echo "::error title=aapt2 xmltree gagal::AndroidManifest.xml gagal diurai: ${ERR_M}"
    exit 1
  fi
  SHORTCUT_FILE="$("$AAPT2" dump resources "$OUT/Hara.apk" 2>/dev/null | grep -A 2 "xml/shortcuts" | grep -oE 'res/[^ )]+\.xml' | head -1)"
  if [ -n "$SHORTCUT_FILE" ]; then
    if ! "$AAPT2" dump xmltree "$OUT/Hara.apk" --file "$SHORTCUT_FILE" > "$OUT/shortcut-tree.txt" 2>&1; then
      ERR_S="$(head -20 "$OUT/shortcut-tree.txt" | tr -d '\r' | sed -e 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
      echo "::error title=aapt2 xmltree gagal::$SHORTCUT_FILE gagal diurai: ${ERR_S}"
      exit 1
    fi
    echo "aapt2 xmltree (AndroidManifest.xml + $SHORTCUT_FILE): OK" | tee -a "$LOG"
  else
    echo "aapt2 xmltree (AndroidManifest.xml): OK (xml/shortcuts path tidak ditemukan di dump)" | tee -a "$LOG"
  fi
  rm -f "$OUT/manifest-tree.txt" "$OUT/shortcut-tree.txt"
  BADGE_NOTE="$(printf '%s' "$BADGE_HEAD" | tr -d '\r' | sed -e 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
  echo "::notice title=Badging APK OK::${BADGE_NOTE}"
fi

if [ -x "$APKSIGNER" ]; then
  # Pakai --min-sdk-version 21 saat verify agar skema v1 (JAR), v2, dan v3 semuanya ikut diverifikasi.
  "$APKSIGNER" verify --verbose --print-certs --min-sdk-version 21 "$OUT/Hara.apk" > "$OUT/verifikasi.txt" 2>&1
  RCV=$?
  cat "$OUT/verifikasi.txt" | tee -a "$LOG"
  DET="$(head -30 "$OUT/verifikasi.txt" | tr -d '\r' | sed -e 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
  if [ "$RCV" -ne 0 ]; then
    echo "::error title=APK gagal verifikasi::${DET}"
    exit 1
  fi
  if [ -n "${HARA_KS_PATH:-}" ]; then
    if ! grep -q "Verified using v1 scheme (JAR signing): true" "$OUT/verifikasi.txt" \
       || ! grep -q "Verified using v2 scheme (APK Signature Scheme v2): true" "$OUT/verifikasi.txt" \
       || ! grep -q "Verified using v3 scheme (APK Signature Scheme v3): true" "$OUT/verifikasi.txt"; then
      echo "::error title=Skema tanda tangan APK tidak lengkap::${DET}"
      exit 1
    fi
  fi
  echo "::notice title=Verifikasi APK OK::${DET}"
else
  echo "::warning::apksigner tidak ditemukan; verifikasi tanda tangan dilewati." | tee -a "$LOG"
fi
APK_BYTES="$(stat -c%s "$OUT/Hara.apk" 2>/dev/null || wc -c < "$OUT/Hara.apk")"
APK_SHA256="$(sha256sum "$OUT/Hara.apk" | awk '{print $1}')"
echo "APK size: $APK_BYTES bytes | SHA-256: $APK_SHA256" | tee -a "$LOG"
# Pastikan batas instalasi dan semua ABI benar-benar masuk ke badging APK.
if ! grep -q "minSdkVersion:'21'" "$OUT/badging.txt"; then
  echo "::error title=minSdkVersion APK keliru::APK bukan paket Android 5+ (minSdk 21)"
  exit 1
fi
if [ -d "$ROOT/android/app/src/main/cpp/llama.cpp" ]; then
  for ABI in arm64-v8a armeabi-v7a x86 x86_64; do
    if ! grep -q "native-code:.*'$ABI'" "$OUT/badging.txt"; then
      echo "::error title=ABI APK tidak lengkap::ABI $ABI tidak ditemukan pada APK"
      exit 1
    fi
  done
fi
echo "::notice title=APK Siap::bytes=${APK_BYTES} | sha256=${APK_SHA256} | minSdk=21 | mode_agp_murni=${SUDAH_VALID}"
ls -l "$OUT/Hara.apk" | tee -a "$LOG"

# Uji opsional: pasang APK ke emulator Android 5/API 21 sungguhan. Dipakai untuk
# memastikan pesan "masalah saat mengurai paket" benar-benar hilang, bukan hanya
# lulus pemeriksaan statis zip/apksigner.
if [ "${HARA_INSTALL_SMOKE:-0}" = "1" ] || [ -f "$ROOT/.uji-instalasi-apk" ]; then
  echo "== Uji instalasi emulator Android 5 (API 21) ==" | tee -a "$LOG"
  EMULATOR="$SDK/emulator/emulator"
  ADB="$SDK/platform-tools/adb"
  SDKMANAGER="$(find "$SDK/cmdline-tools" -path '*/bin/sdkmanager' -type f 2>/dev/null | sort | tail -1)"
  AVDMANAGER="$(find "$SDK/cmdline-tools" -path '*/bin/avdmanager' -type f 2>/dev/null | sort | tail -1)"
  EMU_IMAGE="system-images;android-21;default;x86"
  EMU_LOG="$OUT/emulator-api21.log"
  if [ ! -x "$EMULATOR" ] || [ ! -x "$ADB" ] || [ -z "$SDKMANAGER" ] || [ -z "$AVDMANAGER" ]; then
    echo "::error title=Emulator tidak siap::SDK emulator/platform-tools/cmdline-tools tidak ditemukan"
    exit 1
  fi
  yes 2>/dev/null | "$SDKMANAGER" --licenses >/dev/null 2>&1 || true
  "$SDKMANAGER" "platform-tools" "emulator" "$EMU_IMAGE" >> "$LOG" 2>&1 || {
    echo "::error title=Unduh emulator gagal::Tidak dapat memasang $EMU_IMAGE"
    exit 1
  }
  printf 'no\n' | "$AVDMANAGER" create avd --force --name hara-api21 --package "$EMU_IMAGE" >> "$LOG" 2>&1 || {
    echo "::error title=AVD gagal::Tidak dapat membuat emulator API 21"
    exit 1
  }
  "$EMULATOR" -avd hara-api21 -no-window -no-audio -no-boot-anim -no-snapshot \
    -no-metrics -gpu swiftshader_indirect -wipe-data > "$EMU_LOG" 2>&1 &
  EMU_PID=$!
  "$ADB" start-server >/dev/null 2>&1 || true
  if ! timeout 90 "$ADB" wait-for-device; then
    tail -40 "$EMU_LOG" | tee -a "$LOG"
    echo "::error title=Emulator timeout::Perangkat API 21 tidak tersambung"
    kill "$EMU_PID" 2>/dev/null || true
    exit 1
  fi
  BOOTED=0
  for _ in $(seq 1 150); do
    if ! kill -0 "$EMU_PID" 2>/dev/null; then
      tail -40 "$EMU_LOG" | tee -a "$LOG"
      echo "::error title=Emulator berhenti::Proses emulator mati sebelum boot selesai"
      exit 1
    fi
    if [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then
      BOOTED=1
      break
    fi
    sleep 2
  done
  if [ "$BOOTED" -ne 1 ]; then
    tail -40 "$EMU_LOG" | tee -a "$LOG"
    echo "::error title=Emulator timeout::Android API 21 tidak selesai boot"
    kill "$EMU_PID" 2>/dev/null || true
    exit 1
  fi
  "$ADB" shell input keyevent 82 >/dev/null 2>&1 || true
  "$ADB" install -r -t "$OUT/Hara.apk" > "$OUT/adb-install.txt" 2>&1
  RCI=$?
  cat "$OUT/adb-install.txt" | tee -a "$LOG"
  if [ "$RCI" -eq 0 ]; then
    "$ADB" shell pm path id.hara.app 2>&1 | tee -a "$LOG"
    RCI=${PIPESTATUS[0]}
  fi
  kill "$EMU_PID" 2>/dev/null || true
  if [ "$RCI" -ne 0 ]; then
    echo "::error title=Instalasi APK gagal::adb install pada Android 5/API 21 gagal (exit $RCI)"
    exit "$RCI"
  fi
  echo "::notice title=Uji Instalasi OK::Hara.apk berhasil dipasang pada emulator Android 5/API 21 (x86)."
fi

# Rilis APK publik untuk branch sesi (web-latest sudah diterbitkan di awal sebelum Gradle).
if [ "${GITHUB_REF:-}" = "refs/heads/arena/7430b9fe-hara" ] && [ -n "${GH_TOKEN:-}" ]; then
  TAG=apk-arena-7430b9fe
  APK_NOTE="APK langsung dari branch Arena, commit ${GITHUB_SHA::7} (run #${GITHUB_RUN_NUMBER}). Versi: 1.0.${GITHUB_RUN_NUMBER}. Ukuran: ${APK_BYTES} byte. SHA-256: \`${APK_SHA256}\`. Ditandatangani v1+v2+v3 & terverifikasi unzip + zipalign + aapt2 (badging & xmltree) + apksigner."
  gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --target "$GITHUB_SHA" --prerelease --title "Hara APK (Arena 7430b9fe terbaru)" --notes "$APK_NOTE"
  gh release edit "$TAG" --notes "$APK_NOTE" --prerelease
  gh release upload "$TAG" "$OUT/Hara.apk" --clobber
fi

if [ "${GITHUB_REF:-}" = "refs/heads/arena/4c22176a-hara" ] && [ -n "${GH_TOKEN:-}" ]; then
  TAG=apk-arena-4c22176a
  APK_NOTE="APK dari branch Arena, commit ${GITHUB_SHA::7} (run #${GITHUB_RUN_NUMBER})."
  gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --target "$GITHUB_SHA" --prerelease --title "Hara APK (Arena terbaru)" --notes "$APK_NOTE"
  gh release edit "$TAG" --notes "$APK_NOTE" --prerelease
  gh release upload "$TAG" "$OUT/Hara.apk" --clobber
fi

if [ "${GITHUB_REF:-}" = "refs/heads/arena/64023162-hara" ] || [ "${GITHUB_REF:-}" = "refs/heads/main" ]; then
  if [ -n "${GH_TOKEN:-}" ]; then
    if [ "${GITHUB_REF:-}" = "refs/heads/arena/64023162-hara" ]; then
      TAG=apk-arena-64023162
      APK_NOTE="APK dari branch Arena, commit ${GITHUB_SHA::7} (run #${GITHUB_RUN_NUMBER}). Ukuran: ${APK_BYTES} byte. SHA-256: \`${APK_SHA256}\`. Ditandatangani v1+v2+v3 & terverifikasi aapt2 + zipalign + apksigner."
      gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --target "$GITHUB_SHA" --prerelease --title "Hara APK (Arena terbaru)" --notes "$APK_NOTE"
      gh release edit "$TAG" --notes "$APK_NOTE" --prerelease
      gh release upload "$TAG" "$OUT/Hara.apk" --clobber
    else
      TAG=apk-latest
      APK_NOTE="APK dibangun dari commit ${GITHUB_SHA::7} (run #${GITHUB_RUN_NUMBER}). Pembaruan isi aplikasi terjadi otomatis di dalam APK."
      cp "$OUT/Hara.apk" "$OUT/Hara-latest.apk"
      gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --target "$GITHUB_SHA" --prerelease --title "Hara APK (terbaru)" --notes "$APK_NOTE"
      gh release edit "$TAG" --notes "$APK_NOTE" --prerelease
      gh release upload "$TAG" "$OUT/Hara-latest.apk" --clobber
    fi
  fi
fi

if [ "${GITHUB_REF:-}" = "refs/heads/arena/c3f71ef0-hara" ] && [ -n "${GH_TOKEN:-}" ]; then
  NOTE="Dibangun dari commit ${GITHUB_SHA::7} (run #${GITHUB_RUN_NUMBER}). Dipakai APK untuk pembaruan isi di dalam aplikasi."

  TAG=apk-latest
  APK_NOTE="APK dibangun dari commit ${GITHUB_SHA::7} (run #${GITHUB_RUN_NUMBER}). Pembaruan isi aplikasi terjadi otomatis di dalam APK."
  cp "$OUT/Hara.apk" "$OUT/Hara-latest.apk"
  gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --prerelease --title "Hara APK (terbaru)" --notes "$APK_NOTE"
  gh release edit "$TAG" --notes "$APK_NOTE" --prerelease
  gh release upload "$TAG" "$OUT/Hara-latest.apk" --clobber

  # Isi web: zip dulu, baru version.json (supaya versi baru tidak muncul sebelum zip-nya ada).
  TAG=web-latest
  gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --prerelease --title "Isi web Hara (pembaruan APK)" --notes "$NOTE"
  gh release edit "$TAG" --notes "$NOTE" --prerelease
  gh release upload "$TAG" "$OUT/hara-web.zip" --clobber
  gh release upload "$TAG" "$OUT/version.json" --clobber
fi
echo "Selesai." | tee -a "$LOG"
