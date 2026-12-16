/* ══ Konverter Satuan Live Dua Arah (Pure-JS, 100% Offline) ══
   8 kategori wajib: Length, Weight, Temperature, Area, Volume, Speed, Data (SI/IEC), Time
   + 4 tambahan: Pressure, Energy, Angle, Currency Offline (memakai MATA_UANG_LIST Dompet!). */

import { MATA_UANG_LIST } from '../dompet/logika.js?v=20261216013918';
import { rapikanPresisi } from './mesin.js?v=20261216013918';

export const KURS_DEFAULT_IDR = Object.freeze({
  IDR: 1,
  USD: 16200,
  JPY: 108,
  EUR: 17500,
  SGD: 12100,
  MYR: 3650,
});

export const KATEGORI_KONVERTER = [
  {
    id: 'length', label: 'Length', namaId: 'Panjang',
    satuan: [
      { id: 'mm', label: 'Milimeter', sym: 'mm', k: 0.001 },
      { id: 'cm', label: 'Sentimeter', sym: 'cm', k: 0.01 },
      { id: 'm',  label: 'Meter', sym: 'm', k: 1 },
      { id: 'km', label: 'Kilometer', sym: 'km', k: 1000 },
      { id: 'in', label: 'Inch', sym: 'in', k: 0.0254 },
      { id: 'ft', label: 'Foot', sym: 'ft', k: 0.3048 },
      { id: 'yd', label: 'Yard', sym: 'yd', k: 0.9144 },
      { id: 'mi', label: 'Mile', sym: 'mi', k: 1609.344 },
      { id: 'nmi', label: 'Nautical Mile', sym: 'nmi', k: 1852 },
    ],
  },
  {
    id: 'weight', label: 'Weight', namaId: 'Berat',
    satuan: [
      { id: 'mg', label: 'Miligram', sym: 'mg', k: 0.001 },
      { id: 'g',  label: 'Gram', sym: 'g', k: 1 },
      { id: 'ons', label: 'Ons (ID)', sym: 'ons', k: 100 },
      { id: 'kg', label: 'Kilogram', sym: 'kg', k: 1000 },
      { id: 't',  label: 'Ton', sym: 't', k: 1e6 },
      { id: 'oz', label: 'Ounce', sym: 'oz', k: 28.349523125 },
      { id: 'lb', label: 'Pound', sym: 'lb', k: 453.59237 },
    ],
  },
  {
    id: 'temperature', label: 'Temperature', namaId: 'Suhu', nonLinear: true,
    satuan: [
      { id: 'c', label: 'Celsius', sym: '°C' },
      { id: 'f', label: 'Fahrenheit', sym: '°F' },
      { id: 'k', label: 'Kelvin', sym: 'K' },
    ],
  },
  {
    id: 'area', label: 'Area', namaId: 'Luas',
    satuan: [
      { id: 'cm2', label: 'cm²', sym: 'cm²', k: 0.0001 },
      { id: 'm2',  label: 'Meter²', sym: 'm²', k: 1 },
      { id: 'ha',  label: 'Hektar', sym: 'ha', k: 10000 },
      { id: 'km2', label: 'Kilometer²', sym: 'km²', k: 1e6 },
      { id: 'ft2', label: 'ft²', sym: 'ft²', k: 0.09290304 },
      { id: 'acre', label: 'Acre', sym: 'ac', k: 4046.8564224 },
    ],
  },
  {
    id: 'volume', label: 'Volume', namaId: 'Volume',
    satuan: [
      { id: 'ml',  label: 'Mililiter', sym: 'mL', k: 0.001 },
      { id: 'l',   label: 'Liter', sym: 'L', k: 1 },
      { id: 'm3',  label: 'Meter³', sym: 'm³', k: 1000 },
      { id: 'tsp', label: 'Sendok Teh', sym: 'tsp', k: 0.00492892159375 },
      { id: 'tbsp', label: 'Sendok Makan', sym: 'tbsp', k: 0.01478676478125 },
      { id: 'cup', label: 'Cup (US)', sym: 'cup', k: 0.2365882365 },
      { id: 'floz', label: 'Fluid Oz', sym: 'fl oz', k: 0.0295735295625 },
      { id: 'gal', label: 'Gallon (US)', sym: 'gal', k: 3.785411784 },
      { id: 'galuk', label: 'Gallon (UK)', sym: 'gal UK', k: 4.54609 },
    ],
  },
  {
    id: 'speed', label: 'Speed', namaId: 'Kecepatan',
    satuan: [
      { id: 'ms',   label: 'Meter/detik', sym: 'm/s', k: 1 },
      { id: 'kmh',  label: 'Kilometer/jam', sym: 'km/h', k: 1 / 3.6 },
      { id: 'mph',  label: 'Mile/jam', sym: 'mph', k: 0.44704 },
      { id: 'knot', label: 'Knot', sym: 'kn', k: 1852 / 3600 },
      { id: 'fts',  label: 'Foot/detik', sym: 'ft/s', k: 0.3048 },
    ],
  },
  {
    id: 'data', label: 'Data', namaId: 'Data', adaBasisData: true,
    satuan: [
      { id: 'b',  label: 'Byte', sym: 'B', pow: 0 },
      { id: 'kb', label: 'Kilobyte', sym: 'KB', pow: 1 },
      { id: 'mb', label: 'Megabyte', sym: 'MB', pow: 2 },
      { id: 'gb', label: 'Gigabyte', sym: 'GB', pow: 3 },
      { id: 'tb', label: 'Terabyte', sym: 'TB', pow: 4 },
    ],
  },
  {
    id: 'time', label: 'Time', namaId: 'Waktu',
    satuan: [
      { id: 'ms',  label: 'Milidetik', sym: 'ms', k: 0.001 },
      { id: 's',   label: 'Detik', sym: 's', k: 1 },
      { id: 'min', label: 'Menit', sym: 'min', k: 60 },
      { id: 'h',   label: 'Jam', sym: 'h', k: 3600 },
      { id: 'd',   label: 'Hari', sym: 'd', k: 86400 },
      { id: 'wk',  label: 'Minggu', sym: 'wk', k: 604800 },
      { id: 'mo',  label: 'Bulan (30h)', sym: 'mo', k: 2592000 },
      { id: 'yr',  label: 'Tahun (365h)', sym: 'yr', k: 31536000 },
    ],
  },
  {
    id: 'pressure', label: 'Pressure', namaId: 'Tekanan',
    satuan: [
      { id: 'pa',  label: 'Pascal', sym: 'Pa', k: 1 },
      { id: 'kpa', label: 'Kilopascal', sym: 'kPa', k: 1000 },
      { id: 'bar', label: 'Bar', sym: 'bar', k: 100000 },
      { id: 'atm', label: 'Atmosfer', sym: 'atm', k: 101325 },
      { id: 'psi', label: 'PSI', sym: 'psi', k: 6894.757293168 },
      { id: 'mmhg', label: 'mmHg', sym: 'mmHg', k: 133.322387415 },
    ],
  },
  {
    id: 'energy', label: 'Energy', namaId: 'Energi',
    satuan: [
      { id: 'j',    label: 'Joule', sym: 'J', k: 1 },
      { id: 'kj',   label: 'Kilojoule', sym: 'kJ', k: 1000 },
      { id: 'cal',  label: 'Kalori', sym: 'cal', k: 4.184 },
      { id: 'kcal', label: 'Kilokalori', sym: 'kcal', k: 4184 },
      { id: 'wh',   label: 'Watt-jam', sym: 'Wh', k: 3600 },
      { id: 'kwh',  label: 'Kilowatt-jam', sym: 'kWh', k: 3.6e6 },
    ],
  },
  {
    id: 'angle', label: 'Angle', namaId: 'Sudut',
    satuan: [
      { id: 'deg',  label: 'Derajat', sym: '°', k: 1 },
      { id: 'rad',  label: 'Radian', sym: 'rad', k: 180 / Math.PI },
      { id: 'grad', label: 'Gradian', sym: 'grad', k: 0.9 },
      { id: 'turn', label: 'Putaran', sym: 'turn', k: 360 },
    ],
  },
  {
    id: 'currency', label: 'Currency', namaId: 'Kurs Offline', isCurrency: true,
    satuan: MATA_UANG_LIST.map(m => ({ id: m.kode, label: m.nama, sym: m.simbol })),
  },
];

function keCelsius(v, id) {
  if (id === 'f') return (v - 32) * (5 / 9);
  if (id === 'k') return v - 273.15;
  return v;
}
function dariCelsius(c, id) {
  if (id === 'f') return c * (9 / 5) + 32;
  if (id === 'k') return c + 273.15;
  return c;
}

/* Konversi satu nilai dari unit asal -> SELURUH unit lain dalam kategori secara live */
export function konversiDariSatuan(kategoriId, unitAsalId, nilai, { dataBase = 'si', kursIdr = {} } = {}) {
  const kat = KATEGORI_KONVERTER.find(k => k.id === kategoriId);
  if (!kat) return {};
  const v = Number(nilai);
  if (!Number.isFinite(v)) return {};

  const hasil = {};
  if (kat.id === 'temperature') {
    const c = keCelsius(v, unitAsalId);
    for (const u of kat.satuan) hasil[u.id] = rapikanPresisi(dariCelsius(c, u.id));
    return hasil;
  }

  if (kat.id === 'data') {
    const base = dataBase === 'iec' ? 1024 : 1000;
    const asal = kat.satuan.find(u => u.id === unitAsalId);
    if (!asal) return {};
    const bytes = v * Math.pow(base, asal.pow);
    for (const u of kat.satuan) hasil[u.id] = rapikanPresisi(bytes / Math.pow(base, u.pow));
    return hasil;
  }

  if (kat.id === 'currency') {
    const peta = { ...KURS_DEFAULT_IDR, ...(kursIdr || {}) };
    const kursAsal = Math.max(0.000001, Number(peta[unitAsalId]) || 1);
    const idr = v * kursAsal;
    for (const u of kat.satuan) {
      const k = Math.max(0.000001, Number(peta[u.id]) || 1);
      hasil[u.id] = rapikanPresisi(idr / k);
    }
    return hasil;
  }

  const asal = kat.satuan.find(u => u.id === unitAsalId);
  if (!asal) return {};
  const dasar = v * asal.k;
  for (const u of kat.satuan) hasil[u.id] = rapikanPresisi(dasar / u.k);
  return hasil;
}

/* Pencarian satuan instan (lintas semua kategori) */
export function cariSatuan(kueri = '') {
  const q = String(kueri || '').trim().toLowerCase();
  if (!q) return [];
  const out = [];
  for (const kat of KATEGORI_KONVERTER) {
    for (const u of kat.satuan) {
      if (
        u.id.toLowerCase().includes(q) ||
        u.label.toLowerCase().includes(q) ||
        u.sym.toLowerCase().includes(q) ||
        kat.label.toLowerCase().includes(q) ||
        kat.namaId.toLowerCase().includes(q)
      ) {
        out.push({ kategoriId: kat.id, kategoriLabel: kat.namaId, unitId: u.id, label: u.label, sym: u.sym });
      }
    }
  }
  return out.slice(0, 12);
}
