// Preset visual saja: jangan taruh data catatan, media atau susunan widget di sini.
function tema(id,nama,swatch,hero,kartu,pola='mati') {
  const [warna1,warna2,warna] = swatch;
  return {id,nama,swatch,patch:{
    aksen:{mode:'kustom',warna},
    latar:{mode:'gradasi',preset:'kustom',warna1,warna2,pola,nuansaWaktu:false},
    hero:{font:'sans',partikel:'mati',efekJam:'auto',warnaJam:'auto',...hero},
    kartu:{corak:id,gaya:'kaca',rim:false,...kartu},
  }};
}

export const KOLEKSI = [
  {nama:'Essential',items:[
    tema('signature','Hara Signature',['#25433E','#0C1820','#BEE5CD'],
      {layout:'sapaan',font:'serif',jam:'tipis',partikel:'kunang'},{opasitas:55,rim:true},'pijar'),
    tema('soft','Soft Glass',['#3B425D','#182134','#D6D5FF'],
      {layout:'klasik',jam:'analog',warnaJam:'es'},{opasitas:45,rim:true},'pijar'),
    tema('liquid','Liquid Glass',['#164353','#171733','#9CE8F0'],
      {layout:'lanskap',jam:'digital',efekJam:'kaca'},{opasitas:35,gaya:'bening',rim:true},'pijar'),
    tema('minimal','Minimal',['#242A2C','#101517','#D0D8CE'],
      {layout:'minimal',jam:'tipis'},{opasitas:38,gaya:'garis'}),
    tema('material','Material',['#233B37','#0B2125','#9BEADA'],
      {layout:'dashboard',jam:'digital'},{opasitas:82}),
  ]},
];
export const TEMA_STUDIO = KOLEKSI.flatMap(x => x.items);
export const corakValid = id => TEMA_STUDIO.some(x => x.id === id) ? id : '';
