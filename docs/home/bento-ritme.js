import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { tanggalHariIniISO, deteksiSlotSekarang, habitDijadwalkanPada, infoMood } from '../ritme/logika.js?v=20261216024527';
import { muatRitme, simpanCheckInMood, toggleHabitTanggal, ubahProgresHabit } from '../ritme/simpan.js?v=20261216024527';

// Edit satu dimensi saja. Jangan menimpa refleksi, tag atau slot waktu lain.
export function catatPulse({mood, energi}) {
  const tanggal = tanggalHariIniISO();
  const slot = deteksiSlotSekarang();
  const data = muatRitme();
  if (!data) return null;
  const lama = data.jurnalMood[tanggal]?.checkins?.find(c => c.slot === slot);
  if (!mood && !lama) return null;
  return simpanCheckInMood({...lama, tanggal, slot, mood:mood || lama.mood, energi:energi ?? lama?.energi ?? 3});
}

function jadwal(data, hari) {
  return data.habits.filter(h => !h.arsip && habitDijadwalkanPada(h,hari));
}

export function ubahHabitBento(id, hari, delta) {
  const data = muatRitme();
  if (!data || hari !== tanggalHariIniISO() || data.hariIstirahat.includes(hari)) return;
  const h = jadwal(data,hari).find(x => x.id === id);
  if (h?.tipe === 'ukur' && Math.abs(delta) === 1) return ubahProgresHabit(id,delta,hari);
  if (h && h.tipe !== 'ukur' && !delta) return toggleHabitTanggal(id,hari);
}

export function rincianRitme() {
  const data = muatRitme();
  if (!data) return '';
  const hari = tanggalHariIniISO();
  const slot = deteksiSlotSekarang();
  const ci = data.jurnalMood[hari]?.checkins?.find(c => c.slot === slot);
  const waktu = t(slot === 'pagi' ? 'Pagi' : slot === 'siang' ? 'Siang' : 'Malam');
  const baris = data.hariIstirahat.includes(hari) ? [] : jadwal(data,hari).map(h => {
    const nama = esc(h.nama);
    const ok = h.riwayat.includes(hari);
    const aksi = `data-rt-hari="${hari}" data-rt-item="${esc(h.id)}"`;
    if (h.tipe === 'ukur') {
      const n = h.progres?.[hari] || 0;
      return `<li class="bn-pasang"><span>${nama}<small>${n} / ${h.targetUkur} ${esc(h.satuan)}</small></span>
        <div><button ${aksi} data-langkah="-1" aria-label="−1 · ${nama}" ${n ? '' : 'disabled'}>−</button>
        <button ${aksi} data-langkah="1" aria-label="+1 · ${nama}">+</button></div></li>`;
    }
    return `<li><button ${aksi} aria-pressed="${ok}">${ok ? '✓' : '○'} ${h.tipe === 'hindari' ? t('Hindari') + ': ' : ''}${nama}</button></li>`;
  });
  return `<div class="bn-pasang"><strong>${waktu} · ${t('Energi')}</strong>${ci ? `<b>${esc(t(infoMood(ci.mood).nama))} · ${ci.energi}/5</b>` : ''}</div>
    ${ci ? `<div class="bn-energi" role="group" aria-label="${t('Energi')}">${[1,2,3,4,5].map(n => `<button data-bn-energi="${n}" data-slot="${slot}" data-hari="${hari}" aria-pressed="${n === ci.energi}">${n}</button>`).join('')}</div>` : `<small>${t('Pilih mood di Pulse atau buka jurnal untuk check-in.')}</small>`}
    <div class="bn-jalan"><button data-bn="jurnal-ritme">${t('Jurnal hari ini')}</button><button data-bn="napas-ritme">${t('Napas')}</button></div>
    ${baris.length ? `<ul>${baris.join('')}</ul>` : ''}`;
}
