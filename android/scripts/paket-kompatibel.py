"""Buat ZIP32 baru dari APK CI, lalu bandingkan payload setelah signing."""
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZIP_STORED


SIGNATURE = re.compile(r'META-INF/(?:MANIFEST\.MF|[^/]+\.(?:SF|RSA|DSA|EC))', re.I)


def payload(z):
    names = z.namelist()
    if len(names) != len(set(names)):
        raise ValueError('Entri ZIP ganda')
    return [n for n in names if not SIGNATURE.fullmatch(n)]


def susun(src, dst):
    with ZipFile(src) as asal, ZipFile(dst, 'w', allowZip64=False) as hasil:
        names = payload(asal)
        awal = ['AndroidManifest.xml', 'resources.arsc', 'classes.dex']
        for n in awal + [x for x in names if x not in awal]:
            # Metadata ZIP baru; manifest dan tabel resource dapat dibaca langsung.
            metode = ZIP_STORED if n in awal[:2] else asal.getinfo(n).compress_type
            hasil.writestr(n, asal.read(n), compress_type=metode)


def periksa(src, apk, arsip):
    with ZipFile(src) as asal, ZipFile(apk) as hasil:
        names = payload(asal)
        if set(names) != set(payload(hasil)):
            raise ValueError('Daftar isi APK berubah')
        for n in names:
            if asal.read(n) != hasil.read(n):
                raise ValueError(f'Isi APK berbeda: {n}')
    with ZipFile(arsip, 'w', allowZip64=False) as z:
        z.write(apk, Path(apk).name)
    with ZipFile(arsip) as z:
        if z.read(Path(apk).name) != Path(apk).read_bytes():
            raise ValueError('Salinan APK dalam ZIP berbeda')
    print(f'::notice title=APK kompatibilitas::{len(names)} entri payload identik; ZIP teruji')


if __name__ == '__main__':
    if len(sys.argv) == 3:
        susun(*sys.argv[1:])
    else:
        periksa(*sys.argv[1:])
