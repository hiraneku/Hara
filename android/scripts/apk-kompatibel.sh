# Dipanggil dari ci-build.sh setelah APK utama lulus pemeriksaan.
bangun_kompatibel() {
  local alat="$ROOT/android/scripts/paket-kompatibel.py"
  local sertifikat290=22242c8fad5a0d75c3857460b6514baeff21ba49bf645f5549277bd0377ed7f1
  local apk="$OUT/Hara-${HARA_VERSION_CODE}-compat.apk"
  python3 "$alat" "$OUT/Hara.apk" "$OUT/compat-unsigned.apk"
  "$ZIPALIGN" -f -P 16 4 "$OUT/compat-unsigned.apk" "$OUT/compat-aligned.apk"
  "$APKSIGNER" sign --ks "$HARA_KS_PATH" --ks-type PKCS12 \
    --ks-key-alias "$HARA_KEY_ALIAS" --ks-pass env:HARA_KS_PASS --key-pass env:HARA_KS_PASS \
    --min-sdk-version 24 --v1-signing-enabled true --v2-signing-enabled true \
    --v3-signing-enabled true --v4-signing-enabled false --out "$apk" "$OUT/compat-aligned.apk"
  "$APKSIGNER" verify --verbose --print-certs --min-sdk-version 21 "$apk" > "$OUT/compat-sign.txt"
  grep -Fq "certificate SHA-256 digest: $sertifikat290" "$OUT/compat-sign.txt"
  for scheme in 1 2 3; do
    grep -Eq "Verified using v${scheme} scheme .*: true" "$OUT/compat-sign.txt"
  done
  "$APKSIGNER" verify --min-sdk-version 36 --max-sdk-version 36 "$apk"
  "$ZIPALIGN" -c -P 16 4 "$apk"
  "$AAPT2" dump badging "$apk" > "$OUT/compat-badging.txt"
  grep -Fq "package: name='id.hara.app' versionCode='$HARA_VERSION_CODE'" "$OUT/compat-badging.txt"
  "$AAPT2" dump xmltree "$apk" --file AndroidManifest.xml >/dev/null
  python3 "$alat" "$OUT/Hara.apk" "$apk" "${apk%.apk}.zip"
  rm -f "$OUT/compat-unsigned.apk" "$OUT/compat-aligned.apk"
}
