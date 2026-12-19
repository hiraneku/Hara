"""Tolak rilis jika modul Maou di APK hilang, ganda, atau berbeda dari checkout."""
from collections import Counter
from pathlib import Path
import sys
from zipfile import ZipFile


def periksa(apk, docs):
    wajib = {'app.js', 'asisten/router-otak.js', 'asisten/sumber-catatan.js',
             'asisten/layar.js', 'asisten/overlay-cepat.js',
             'styles/asisten.css', 'styles/asisten-overlay.css',
             'core/bahasa-en.js', 'core/bahasa-ja.js', 'notes/lompat-tautan.js'}
    wajib.update(p.relative_to(docs).as_posix() for p in (docs / 'asisten').rglob('*.js'))
    with ZipFile(apk) as paket:
        jumlah = Counter(paket.namelist())
        for rel in sorted(wajib):
            nama = 'assets/public/' + rel
            if jumlah[nama] != 1 or paket.read(nama) != (docs / rel).read_bytes():
                raise ValueError(f'Aset Maou tidak sesuai: {nama}')
    print(f'Maou: {len(wajib)} aset APK identik dengan sumber.')


if __name__ == '__main__':
    periksa(sys.argv[1], Path(__file__).resolve().parents[2] / 'docs')
