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
  {nama:'Atmosphere',items:[
    tema('paper','Paper',['#504335','#241E19','#F6D7A1'],
      {layout:'editorial',font:'serif',jam:'analog',warnaJam:'emas'},{opasitas:74,gaya:'garis'},'grain'),
    tema('midnight','Midnight',['#141D43','#060818','#BDC9FF'],
      {layout:'lanskap',jam:'tipis',partikel:'bintang',warnaJam:'es'},{opasitas:60,rim:true},'pijar'),
    tema('oled','OLED',['#000000','#000000','#D7EDDF'],
      {layout:'compact',jam:'mono'},{opasitas:82,gaya:'garis'}),
    tema('pixel','Pixel',['#322A50','#131329','#FFD193'],
      {layout:'pixel',font:'mono',jam:'flip',warnaJam:'emas'},{opasitas:68,gaya:'garis'},'titik'),
    tema('pastel','Pastel',['#674B68','#28314E','#FFD1E0'],
      {layout:'sapaan',font:'santai',jam:'analog',partikel:'sakura'},{opasitas:46,rim:true},'pijar'),
  ]},
  {nama:'Persona',items:[
    tema('monochrome','Monochrome',['#303134','#111214','#E4E4E4'],
      {layout:'minimal',jam:'digital',warnaJam:'putih'},{opasitas:64,gaya:'garis'}),
    tema('cozy','Cozy',['#58382C','#21191C','#FFCE96'],
      {layout:'klasik',font:'santai',jam:'tipis',warnaJam:'emas',partikel:'kunang'},{opasitas:62},'grain'),
    tema('neon','Cyber',['#162044','#0A0D21','#74F5EC'],
      {layout:'dashboard',font:'mono',jam:'mono',warnaJam:'aksen',efekJam:'cahaya'},{opasitas:65,gaya:'garis'},'titik'),
    tema('editorial','Editorial',['#472332','#17121D','#F4D4BC'],
      {layout:'editorial',font:'serif',jam:'tipis',warnaJam:'putih'},{opasitas:72,gaya:'garis'}),
    tema('character','Character',['#254A46','#132530','#FFDC9E'],
      {layout:'karakter',font:'santai',jam:'digital',warnaJam:'emas'},{opasitas:54,rim:true},'pijar'),
  ]},
];
export const TEMA_STUDIO = KOLEKSI.flatMap(x => x.items);
export const corakValid = id => TEMA_STUDIO.some(x => x.id === id) ? id : '';
