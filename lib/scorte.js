// Il minimo arriva dal database (vista v_inventario): all'inizio è il 20% della scorta massima vista,
// poi, dopo un mese e 3 prelievi, è quello che consumate in 30 giorni.
export const esaurito = (p) => p.quantita_totale <= 0;
export const quasiFinito = (p) => p.quantita_totale > 0 && p.quantita_totale < p.scorta_minima;
export const ultimoPezzo = (p) => p.quantita_totale === 1 && !quasiFinito(p);

export const spiegaMinimo = (p) => p.consumo_mensile != null
  ? `Ne usate circa ${String(p.consumo_mensile).replace('.', ',')} al mese: minimo ${p.scorta_minima}`
  : `Minimo stimato: ${p.scorta_minima} (si affina usando "Preso")`;

const PALETTE = ['#D85A30', '#7F77DD', '#378ADD', '#1D9E75', '#D4537E', '#BA7517', '#639922', '#5E5E5E'];
export const SENZA = 'Senza categoria';

// Categorie presenti, in ordine alfabetico, ognuna con il suo colore
export function categorieColorate(prodotti) {
  const nomi = [...new Set(prodotti.map(p => p.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));
  const elenco = nomi.map((nome, i) => ({ nome, colore: PALETTE[i % PALETTE.length] }));
  if (prodotti.some(p => !p.categoria)) elenco.push({ nome: SENZA, colore: '#B3B3B3' });
  return elenco;
}
export const categoriaDi = (p) => p.categoria || SENZA;
