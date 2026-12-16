# Penerbitan web Hara

GitHub Pages menyajikan direktori `docs/` tanpa bundler. Di **Settings → Pages**,
periksa sumber publikasi dan pilih `/docs` pada cabang yang ingin diterbitkan.
Push ke cabang lain tidak otomatis memperbarui situs.

1. Jalankan `npm run preview` dan periksa aplikasi di port 4173.
2. Sebelum publikasi, jalankan `node tools/version.mjs` untuk menyamakan cap
   cache pada referensi JS, MJS dan CSS. Sertakan perubahan dalam commit.
3. Setelah deployment Pages selesai, buka https://hiraneku.github.io/Hara/
   dan periksa navigasi serta pemuatan modul dinamis.

Build [APK dan pembaruan OTA](APK.md) terpisah dari Pages.
