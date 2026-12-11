/* Penyimpanan hasil OCR PDF (B6) di IndexedDB lewat core/blobs.js.

   Hasil ditulis sebagai blob JSON dengan kunci `ocr-<blobId>`. Blob PDF asli dengan id
   `blobId` TIDAK disentuh. Pembersih blob yatim dan cadangan sudah tahu kunci ini. */

import { ambilBlob, simpanBlob } from '../../core/blobs.js?v=20261211222522';
import { bacaOcrPdf, tulisOcrPdf, kunciOcr } from './ocr-teks.js?v=20261211222522';
import { simpanIndeksOcr } from './ocr-indeks.js?v=20261211222522';

export async function muatOcrPdf(blobId) {
  if (!blobId) return {};
  const blob = await ambilBlob(kunciOcr(blobId));
  if (!blob || typeof blob.text !== 'function') return {};
  const hal = bacaOcrPdf(await blob.text());
  if (Object.keys(hal).length) simpanIndeksOcr(blobId, hal);
  return hal;
}

export async function simpanOcrPdf(blobId, hal) {
  if (!blobId) throw new Error('blobId OCR kosong');
  simpanIndeksOcr(blobId, hal);
  await simpanBlob(kunciOcr(blobId), new Blob([tulisOcrPdf(hal)], { type: 'application/json' }));
}
