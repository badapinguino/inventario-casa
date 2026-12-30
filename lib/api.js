const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export async function api(percorso, { method = 'GET', body } = {}) {
  const controller = new AbortController();
  // Solo le letture hanno un tempo massimo: una scrittura interrotta potrebbe essere già arrivata
  const timer = method === 'GET' ? setTimeout(() => controller.abort(), 12000) : null;
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${percorso}`, {
      method,
      signal: controller.signal,
      headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation,resolution=merge-duplicates' },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!response.ok) throw new Error(`Errore HTTP: ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export const leggiLotti = (prodottoId) => api(`lotti?prodotto_id=eq.${prodottoId}&select=*&order=data_scadenza.asc.nullslast`);

export const valoriUnici = (righe, campo) => [...new Set(righe.map(r => r[campo]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));
export const descrizione = (p) => [p?.marca, p?.formato, p?.note].filter(Boolean).join(' · ');
export const dataIt = (data) => new Date(data).toLocaleDateString('it-IT');
export const nomePosizione = (r) => [r.ubicazione_principale, r.ubicazione_dettaglio].filter(Boolean).join(' → ') || 'Senza posizione';
export const stessaPosizione = (a, b) => (a.ubicazione_principale || '') === (b.ubicazione_principale || '') && (a.ubicazione_dettaglio || '') === (b.ubicazione_dettaglio || '');

export function giorniAllaScadenza(data) {
  const oggi = new Date();
  oggi.setHours(0, 0, 0, 0);
  const scadenza = new Date(data);
  scadenza.setHours(0, 0, 0, 0);
  return Math.round((scadenza - oggi) / 86400000);
}

// Aggiunge unità sommando al lotto con stessa scadenza e posizione, se c'è già
export async function aggiungiUnita(prodottoId, { quantita, data_scadenza = '', posizione }) {
  const lotti = await leggiLotti(prodottoId);
  const uguale = lotti.find(l => (l.data_scadenza || '') === data_scadenza && stessaPosizione(l, posizione));
  const righe = uguale
    ? await api(`lotti?id_lotto=eq.${uguale.id_lotto}`, { method: 'PATCH', body: { quantita: uguale.quantita + quantita } })
    : await api('lotti', { method: 'POST', body: { prodotto_id: prodottoId, quantita, data_scadenza: data_scadenza || null, ubicazione_principale: posizione.ubicazione_principale || null, ubicazione_dettaglio: posizione.ubicazione_dettaglio || null } });
  if (righe.length === 0) throw new Error('Nessun lotto salvato');
}
