// Il minimo arriva dal database (vista v_inventario): all'inizio è il 20% della scorta massima vista,
// poi, dopo un mese e 3 prelievi, è quello che consumate in 30 giorni.
export const esaurito = (p) => p.quantita_totale <= 0;
export const quasiFinito = (p) => p.quantita_totale > 0 && p.quantita_totale < p.scorta_minima;
export const ultimoPezzo = (p) => p.quantita_totale === 1 && !quasiFinito(p);

export const spiegaMinimo = (p) => p.consumo_mensile != null
  ? `Ne usate circa ${String(p.consumo_mensile).replace('.', ',')} al mese: minimo ${p.scorta_minima}`
  : `Minimo stimato: ${p.scorta_minima} (si affina usando "Preso")`;

// Otto colori verificati anche per chi è daltonico, in quest'ordine: non cambiarli singolarmente
const PALETTE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const FISSE = ['Alimentari', 'Bevande', 'Bucato', 'Casa', 'Cura persona', 'Animali'];
export const COLORE_BASE = PALETTE[0];
export const COLORE_DUE = PALETTE[1];
export const SENZA = 'Senza categoria';

// Categorie presenti, in ordine alfabetico. Il colore dipende dal nome, quindi non cambia se ne aggiungi altre
export function categorieColorate(prodotti) {
  const nomi = [...new Set(prodotti.map(p => p.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));
  const altre = nomi.filter(n => !FISSE.includes(n));
  const elenco = nomi.map(nome => ({ nome, colore: PALETTE[FISSE.includes(nome) ? FISSE.indexOf(nome) : FISSE.length + altre.indexOf(nome)] || '#8a8a8a' }));
  if (prodotti.some(p => !p.categoria)) elenco.push({ nome: SENZA, colore: '#b3b3b3' });
  return elenco;
}
export const categoriaDi = (p) => p.categoria || SENZA;
