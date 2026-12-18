export const titikBintang = [[13,42],[30,17],[50,34],[80,19],[88,56],[63,72],[40,57],[19,82]];
export function pilihBintang(notes,kunci,jeda) {
  return notes.filter(n=>n?.id && n.id!=='w' && !n.welcome && !n.isWelcome && !n.deletedAt && !n.trashedAt && !n.trashed && !n.archived && !n.locked && !jeda.has(n.id) && !kunci(n))
    .sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0)).slice(0,titikBintang.length);
}
