// Pertahankan seluruh rentang tumpukan, termasuk slot nonaktif di antaranya.
export const kebutuhan = [
  ['rencana','Mengatur hari',['agenda','fokus','ringkas']],
  ['belajar','Belajar dan fokus',['bento','fokus','spotlight']],
  ['ide','Mencatat ide',['coretan','lanjut','spotlight','kilas']],
  ['santai','Menikmati waktu luang',['musik','kenangan','sahabat']],
  ['rutin','Menjaga kebiasaan',['habit','bento','ringkas']],
];
export function urutanPanduan(w,pilihan) {
  const prioritas = [...new Set(pilihan.flatMap(k=>kebutuhan.find(x=>x[0]===k)?.[2] || []))];
  const tetap = new Set();
  for (const [id,atas] of Object.entries(w.sambung)) {
    const awal = w.urutan.indexOf(atas);
    if (awal>=0) for (const x of w.urutan.slice(awal,w.urutan.indexOf(id)+1)) tetap.add(x);
  }
  const bebas = id=>w.tampil[id] && !w.kunci[id] && !tetap.has(id);
  const antre = w.urutan.filter(bebas).sort((a,b)=>{
    const nilai = id=>prioritas.includes(id)?prioritas.indexOf(id):Infinity;
    return nilai(a)-nilai(b);
  });
  return w.urutan.map(id=>bebas(id)?antre.shift():id);
}

export function panelPanduan(tr) {
  return `<details class="bh-panduan">
    <summary><span>${tr('Personalisasi Beranda')}<small>${tr('Panduan opsional')}</small></span></summary>
    <h4>${tr('Apa yang ingin kamu utamakan?')}</h4>
    <p>${tr('Pilih satu atau beberapa kebutuhan. Pilihan pertama diprioritaskan. Hanya urutan widget aktif yang berubah.')}</p>
    <div class="bp-pilih">${kebutuhan.map(([id,nama])=>`<button type="button" data-bp="${id}" aria-pressed="false">${tr(nama)}</button>`).join('')}</div>
    <h4>${tr('Pratinjau urutan')}</h4><ol></ol>
    <p role="status"></p>
    <div class="bp-aksi"><button type="button" data-bp="lewati">${tr('Lewati')}</button><button type="button" data-bp="simpan" disabled>${tr('Terapkan')}</button></div>
  </details>`;
}

export function pasangPanduan(bg,{ambil,simpan,selesai,daftar,tr}) {
  const panel = bg.querySelector('.bh-panduan');
  if (!panel) return;
  const pilihan = [];
  const status = panel.querySelector('[role=status]');
  const terapkan = panel.querySelector('[data-bp=simpan]');
  let awal;
  function intip() {
    const w = ambil().widget;
    awal = JSON.stringify(w);
    const urutan = urutanPanduan(w,pilihan);
    const berubah = urutan.some((id,i)=>id!==w.urutan[i]);
    terapkan.disabled = !berubah;
    status.textContent = pilihan.length && !berubah ? tr('Urutan sudah sesuai atau posisi widget terkunci.') : '';
    const list = panel.querySelector('ol');
    list.replaceChildren();
    for (const id of urutan.filter(id=>w.tampil[id])) {
      const li = document.createElement('li');
      li.textContent = tr(daftar.find(x=>x.id===id).nama);
      li.classList.toggle('bp-baru',urutan.indexOf(id)<w.urutan.indexOf(id));
      list.append(li);
    }
  }
  panel.ontoggle = ()=>{ if (panel.open) intip(); };
  panel.onclick = e=>{
    const btn = e.target.closest('[data-bp]');
    if (!btn) return;
    const id = btn.dataset.bp;
    if (id==='lewati') {
      pilihan.length = 0;
      panel.querySelectorAll('[aria-pressed]').forEach(b=>b.setAttribute('aria-pressed','false'));
      panel.open = false;
      panel.querySelector('summary').focus();
    } else if (id==='simpan') {
      const w = ambil().widget;
      if (JSON.stringify(w)!==awal) { intip(); status.textContent = tr('Susunan berubah. Periksa pratinjau lagi.'); return; }
      if (simpan(urutanPanduan(w,pilihan))) selesai();
      else status.textContent = tr('Pengaturan gagal disimpan');
    } else {
      if (pilihan.includes(id)) pilihan.splice(pilihan.indexOf(id),1); else pilihan.push(id);
      btn.setAttribute('aria-pressed',String(pilihan.includes(id)));
      intip();
    }
  };
}
