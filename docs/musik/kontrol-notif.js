/* Jembatan MediaSession Android untuk kontrol pada notifikasi/layar kunci.
   Browser biasa tetap menggunakan navigator.mediaSession dari mesin.js.
   Mendukung true audio ducking (AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) dan
   pengiriman artwork sampul efisien (hanya saat berubah). */
let kontrol = null;
let pendengarTerpasang = false;
let aksi = {};
let terjedaFokus = false;
let sedangDuck = false;
let lastArtworkKey = '';

function plugin() {
  if (kontrol) return kontrol;
  const c = typeof window !== 'undefined' ? window.Capacitor : null;
  if (!c || c.getPlatform?.() !== 'android') return null;
  kontrol = c.Plugins?.MusicControls || c.registerPlugin?.('MusicControls') || null;
  return kontrol;
}

function panggil(nama, data) {
  const p = plugin();
  if (!p || typeof p[nama] !== 'function') return false;
  try {
    const hasil = p[nama](data);
    hasil?.catch?.(() => {});
    return true;
  } catch (e) {
    return false;
  }
}

export function pasangKontrolNotifikasi(callbacks = {}) {
  aksi = { ...aksi, ...callbacks };
  const p = plugin();
  if (!p) return false;
  if (!pendengarTerpasang && typeof p.addListener === 'function') {
    pendengarTerpasang = true;
    try {
      const registrasi = p.addListener('mediaAction', event => {
        const jenis = event?.action;
        const fn = jenis === 'play' ? aksi.play
          : jenis === 'pause' || jenis === 'stop' ? aksi.pause
          : jenis === 'previous' ? aksi.previous
          : jenis === 'next' ? aksi.next
          : jenis === 'seekTo' ? aksi.seekTo
          : jenis === 'rewind' ? aksi.rewind
          : jenis === 'forward' ? aksi.forward
          : null;
        if (!fn) return;
        try {
          const hasil = jenis === 'seekTo' ? fn(Number(event.positionMs) || 0) : fn();
          hasil?.catch?.(() => {});
        } catch (e) { /* tindakan sistem tidak boleh mematikan pemutar */ }
      });
      registrasi?.catch?.(() => { pendengarTerpasang = false; });
      const fokus = p.addListener('audioFocus', event => {
        const keadaan = event?.state;
        const aktifMain = typeof aksi.sedangPutar === 'function' ? !!aksi.sedangPutar() : true;
        if (keadaan === 'duck') {
          if (!aktifMain) return;
          if (typeof aksi.duck === 'function') {
            sedangDuck = true;
            try { aksi.duck(true); } catch {}
          } else {
            terjedaFokus = true;
            try { const hasil = aksi.pause?.(); hasil?.catch?.(() => {}); } catch {}
          }
        } else if (keadaan === 'transient') {
          if (aktifMain) {
            terjedaFokus = true;
            try { const hasil = aksi.pause?.(); hasil?.catch?.(() => {}); } catch {}
          }
        } else if (keadaan === 'gain') {
          if (sedangDuck) {
            sedangDuck = false;
            try { aksi.duck?.(false); } catch {}
          }
          if (terjedaFokus) {
            terjedaFokus = false;
            try { const hasil = aksi.play?.(); hasil?.catch?.(() => {}); } catch {}
          }
        } else if (['loss', 'denied', 'noisy'].includes(keadaan)) {
          terjedaFokus = false;
          if (sedangDuck) {
            sedangDuck = false;
            try { aksi.duck?.(false); } catch {}
          }
          if (aktifMain) {
            try { const hasil = aksi.pause?.(); hasil?.catch?.(() => {}); } catch {}
          }
        }
      });
      fokus?.catch?.(() => {});
    } catch (e) {
      pendengarTerpasang = false;
      return false;
    }
  }
  return true;
}

export function sinkronkanKontrolNotifikasi(lagu, keadaan, opsi = {}) {
  if (!plugin()) return false;
  if (!lagu || !keadaan || keadaan.status === 'kosong' || !keadaan.id) {
    lastArtworkKey = '';
    return panggil('clear');
  }
  const state = keadaan.status === 'putar'
    ? 'playing'
    : (keadaan.status === 'memuat' || (keadaan.status === 'jeda' && keadaan.akanPutar))
      ? 'buffering'
      : 'paused';
  const payload = {
    title: lagu.nama || keadaan.judul || 'Musik',
    artist: lagu.artis || 'Hara',
    album: lagu.album || 'Musik',
    durationMs: Math.round(Math.max(0, Number(keadaan.durasi || lagu.durasi) || 0) * 1000),
    positionMs: Math.round(Math.max(0, Number(keadaan.posisi) || 0) * 1000),
    playbackRate: Number(keadaan.tempo) || 1,
    usesMediaElement: !!keadaan.modeStreaming,
    state,
  };
  if (typeof opsi.artwork === 'string') {
    const key = `${lagu.id}:${opsi.artwork.length}`;
    if (key !== lastArtworkKey || opsi.paksaArtwork) {
      lastArtworkKey = key;
      payload.artwork = opsi.artwork;
    }
  }
  return panggil('update', payload);
}
