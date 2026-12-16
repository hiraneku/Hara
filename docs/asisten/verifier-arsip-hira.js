/* Verifier lokal untuk pintu masuk Arsip Hira.
   Hanya amplop PBKDF2-SHA256 yang disimpan di repo — tidak ada kode asli.
   Catatan: ini gembok personal sisi-klien, bukan autentikasi server atau
   jaminan identitas mutlak. */

export const VERIFIER_ARSIP_HIRA = Object.freeze({
  alg: 'PBKDF2-SHA256',
  iter: 100000,
  salt: 'ZzcWhlP5iJzMrqi2T1AhxQ==',
  hash: 'MXlnSGjs6kYrligDoGcix73Fz8J+HTYIJuh26uvbLdY=',
});