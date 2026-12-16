// ID pertama dan kunci penyimpanannya tetap kompatibel dengan versi lama.
export const RUANG_CORETAN = Object.freeze(['coretan','coretan2','coretan3']);
export const namaCoretan = id => id === 'coretan' ? 'Coretan Cepat' : `Coretan Cepat ${id.slice(-1)}`;
