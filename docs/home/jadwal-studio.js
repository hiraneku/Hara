// Hari jadwal adalah hari mulai, termasuk ketika rentang melewati tengah malam.
export const PROFIL = [
  ['dasar','Bawaan',''],['belajar','Belajar','paper'],['kerja','Kerja','material'],
  ['kreatif','Kreatif','liquid'],['santai','Santai','cozy'],['finansial','Finansial','monochrome'],
  ['malam','Malam','midnight'],['minimalis','Minimalis','minimal'],['pribadi','Pribadi',''],
];
const valid = (id,def) => PROFIL.some(p=>p[0]===id) ? id : def;
const jam = (x,def) => typeof x === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : def;
export function aturanStudio(raw) {
  const p = raw || {};
  return {
    manual:valid(p.manual,''), otomatis:p.otomatis===true, waktu:valid(p.waktu,'malam'),
    mulai:jam(p.mulai,'19:00'), akhir:jam(p.akhir,'06:00'),
    hari:[0,1,2,3,4,5,6].filter(i=>!Array.isArray(p.hari) || p.hari.includes(i)),
    fokus:valid(p.fokus,''), pribadi:typeof p.pribadi==='string' && /^[a-f0-9]{24}$/.test(p.pribadi) ? p.pribadi : '',
  };
}
export function pilihProfil(p,d,fokus) {
  if (p.manual) return p.manual;
  if (fokus && p.fokus) return p.fokus;
  if (!p.otomatis) return 'dasar';
  const menit = x => Number(x.slice(0,2))*60+Number(x.slice(3));
  const m = d.getHours()*60+d.getMinutes();
  const a = menit(p.mulai), b = menit(p.akhir);
  const lewat = a>b && m<b;
  const hari = (d.getDay()+(lewat?6:0))%7;
  if (!p.hari.includes(hari)) return 'dasar';
  return (a===b || (a<b ? m>=a && m<b : m>=a || lewat)) ? p.waktu : 'dasar';
}
