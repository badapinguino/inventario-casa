import React, { useEffect, useRef, useState } from 'react';
import { X, Plus, Save, Search, Link2Off } from 'lucide-react';
import BarcodeCamera, { normalizzaCodice } from './BarcodeCamera';
import SmartDropdown from './SmartDropdown';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const INPUT = 'w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none';

async function api(percorso, { method = 'GET', body } = {}) {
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

const leggiLotti = (prodottoId) => api(`lotti?prodotto_id=eq.${prodottoId}&select=*&order=data_scadenza.asc.nullslast`);

function normalizzaFormato(testo) {
  return (testo || '').trim()
    .replace(/\s*(\be|℮)$/i, '') // simbolo ℮ delle etichette
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(\d)\s*(kg|g|ml|cl|l)\b\.?/gi, (_, n, u) => n + (u.toLowerCase() === 'l' ? 'L' : u.toLowerCase()));
}

// Restituisce null se il prodotto non c'è o non ha un nome; lancia un errore se manca la connessione
async function cercaOnline(codice) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v3/product/${codice}?product_type=all&fields=product_name,product_name_it,brands,quantity`, { signal: controller.signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Errore HTTP: ${response.status}`);
    const { product } = await response.json();
    const nome = (product?.product_name_it || product?.product_name || '').trim();
    const marche = Array.isArray(product?.brands) ? product.brands.join(',') : (product?.brands || '');
    const marca = marche.split(',')[0].trim();
    if (!nome && !marca) return null;
    return { nome, marca, formato: normalizzaFormato(product.quantity) };
  } finally {
    clearTimeout(timer);
  }
}

const parole = (testo) => (testo || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9.]+/).filter(p => p.length > 2);
const testoProdotto = (p) => `${p.nome} ${p.marca || ''} ${p.formato || ''} ${p.sottocategoria || ''}`;
const descrizione = (p) => [p.marca, p.formato, p.note].filter(Boolean).join(' · ');
const dataIt = (data) => new Date(data).toLocaleDateString('it-IT');

export default function ScannerModal({ prodotti, marche, categorie, sottocategorie, formati, onClose }) {
  const [passo, setPasso] = useState('scan'); // scan | attesa | errore | sconosciuto | nuovo | lotto
  const [codice, setCodice] = useState(null);
  const [codiceManuale, setCodiceManuale] = useState('');
  const [torcia, setTorcia] = useState(false);
  const [online, setOnline] = useState(null);
  const [avvisoOnline, setAvvisoOnline] = useState('');
  const [cerca, setCerca] = useState('');
  const [prodotto, setProdotto] = useState(null);
  const [lotti, setLotti] = useState([]);
  const [creati, setCreati] = useState([]);
  const [nuovo, setNuovo] = useState({ nome: '', marca: '', categoria: '', sottocategoria: '', formato: '', note: '' });
  const [lotto, setLotto] = useState({ quantita: 1, data_scadenza: '', ubicazione_principale: 'Cantina', ubicazione_dettaglio: 'Armadio Grande' });
  const [ubicazioni, setUbicazioni] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const [messaggio, setMessaggio] = useState('');
  const [errore, setErrore] = useState('');
  const modificato = useRef(false);

  useEffect(() => {
    api('lotti?select=ubicazione_principale,ubicazione_dettaglio').then(setUbicazioni).catch(() => {});
  }, []);

  const valori = (campo) => [...new Set(ubicazioni.map(u => u[campo]).filter(Boolean))].sort();
  const tutti = [...prodotti, ...creati.filter(c => !prodotti.some(p => p.prodotto_id === c.prodotto_id))];

  const tornaAScansionare = () => {
    setErrore('');
    setProdotto(null);
    setPasso('scan');
  };

  const mostraLotto = (p, lottiProdotto) => {
    setProdotto(p);
    setLotti(lottiProdotto);
    setLotto(prev => ({ ...prev, quantita: 1, data_scadenza: '' }));
    setErrore('');
    setPasso('lotto');
  };

  const gestisciCodice = async (letto) => {
    setCodice(letto);
    setMessaggio('');
    setErrore('');
    setCodiceManuale('');
    setPasso('attesa');
    try {
      const righe = await api(`codici_barre?codice=eq.${letto}&select=prodotti(id,nome,marca,formato,note,lotti(*))`);
      if (righe.length > 0) {
        const { id, lotti: lottiProdotto, ...dati } = righe[0].prodotti;
        mostraLotto({ ...dati, prodotto_id: id }, lottiProdotto);
        return;
      }
    } catch (error) {
      console.error('Errore ricerca codice:', error);
      setPasso('errore');
      return;
    }
    let trovato = null;
    let avviso = 'Non è nell\'archivio online: collegalo a un tuo prodotto o creane uno nuovo.';
    try {
      trovato = await cercaOnline(letto);
    } catch (error) {
      console.warn('Archivio online non raggiungibile:', error);
      avviso = 'L\'archivio online non risponde. Puoi comunque collegarlo o crearlo a mano.';
    }
    setOnline(trovato);
    setAvvisoOnline(avviso);
    setCerca('');
    setPasso('sconosciuto');
  };

  const inviaManuale = (e) => {
    e.preventDefault();
    const valido = normalizzaCodice(codiceManuale);
    if (valido) gestisciCodice(valido);
    else setErrore('Codice non valido: controlla le cifre (di solito sono 13 oppure 8).');
  };

  const collega = async (p) => {
    setSalvando(true);
    setErrore('');
    try {
      const lottiProdotto = await leggiLotti(p.prodotto_id);
      await api('codici_barre', { method: 'POST', body: { codice, prodotto_id: p.prodotto_id } });
      mostraLotto(p, lottiProdotto);
    } catch (error) {
      console.error('Errore collegamento codice:', error);
      setErrore('Non sono riuscito a collegare il codice. Riprova.');
    } finally {
      setSalvando(false);
    }
  };

  const apriNuovo = () => {
    const uguale = marche.find(m => m.toLowerCase() === online?.marca.toLowerCase());
    setNuovo({ nome: online?.nome || cerca, marca: uguale || online?.marca || '', categoria: '', sottocategoria: '', formato: online?.formato || '', note: '' });
    setErrore('');
    setPasso('nuovo');
  };

  const creaProdotto = async () => {
    setSalvando(true);
    setErrore('');
    let creato;
    try {
      const dati = Object.fromEntries(Object.entries(nuovo).map(([k, v]) => [k, v.trim() || null]));
      const [riga] = await api('prodotti', { method: 'POST', body: dati });
      creato = { ...riga, prodotto_id: riga.id, quantita_totale: 0 };
      modificato.current = true;
      setCreati(prev => [...prev, creato]);
    } catch (error) {
      console.error('Errore creazione prodotto:', error);
      setErrore('Non sono riuscito a creare il prodotto. Riprova.');
      setSalvando(false);
      return;
    }
    // Se il collegamento fallisce il prodotto esiste già: si riprova dall'elenco, senza crearne un doppione
    setCerca(creato.nome);
    setPasso('sconosciuto');
    await collega(creato);
  };

  const scollega = async () => {
    if (!confirm('Questo codice non appartiene a questo prodotto? Lo scollego, il prodotto e i lotti restano.')) return;
    setSalvando(true);
    try {
      await api(`codici_barre?codice=eq.${codice}`, { method: 'DELETE' });
      await gestisciCodice(codice);
    } catch (error) {
      console.error('Errore scollegamento:', error);
      setErrore('Non sono riuscito a scollegare il codice. Riprova.');
    } finally {
      setSalvando(false);
    }
  };

  const quantita = parseInt(lotto.quantita) || 0;
  const lottoUguale = lotti.find(l =>
    (l.data_scadenza || '') === lotto.data_scadenza &&
    (l.ubicazione_principale || '') === lotto.ubicazione_principale &&
    (l.ubicazione_dettaglio || '') === lotto.ubicazione_dettaglio
  );
  const totale = lotti.reduce((tot, l) => tot + l.quantita, 0);

  const salvaLotto = async () => {
    setSalvando(true);
    setErrore('');
    try {
      const righe = lottoUguale
        ? await api(`lotti?id_lotto=eq.${lottoUguale.id_lotto}`, { method: 'PATCH', body: { quantita: lottoUguale.quantita + quantita } })
        : await api('lotti', { method: 'POST', body: { prodotto_id: prodotto.prodotto_id, quantita, data_scadenza: lotto.data_scadenza || null, ubicazione_principale: lotto.ubicazione_principale || null, ubicazione_dettaglio: lotto.ubicazione_dettaglio || null } });
      if (righe.length === 0) throw new Error('Nessun lotto salvato');
      modificato.current = true;
      setUbicazioni(prev => [...prev, righe[0]]);
      setMessaggio(`✓ Aggiunte ${quantita} unità di ${prodotto.nome}. Ora ne hai ${totale + quantita}.`);
      tornaAScansionare();
    } catch (error) {
      console.error('Errore salvataggio lotto:', error);
      modificato.current = true;
      // Con poco segnale il dato può essere arrivato lo stesso: rileggo i lotti prima di far riprovare
      try { setLotti(await leggiLotti(prodotto.prodotto_id)); } catch (e) { /* restano i lotti già letti */ }
      setErrore('Non ho avuto conferma del salvataggio. Controlla le quantità qui sopra prima di riprovare.');
    } finally {
      setSalvando(false);
    }
  };

  const paroleCercate = parole(cerca);
  const paroleOnline = online ? parole(testoProdotto(online)) : [];
  const elenco = tutti
    .map(p => {
      const testo = parole(testoProdotto(p));
      if (cerca) return { p, punti: paroleCercate.length === 0 || paroleCercate.every(c => testo.some(t => t.includes(c))) ? 1 : 0 };
      return { p, punti: online ? paroleOnline.filter(o => testo.includes(o)).length : 1 };
    })
    .filter(x => x.punti > 0)
    .sort((a, b) => b.punti - a.punti || a.p.nome.localeCompare(b.p.nome, 'it'))
    .slice(0, online && !cerca ? 5 : 60)
    .map(x => x.p);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-5 max-h-[95vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-xl font-bold">Scansiona</h3>
          <button onClick={() => onClose(modificato.current)} className="p-2 text-gray-600 hover:bg-gray-100 rounded" title="Chiudi scanner"><X size={22} /></button>
        </div>

        {errore && <p className="mb-3 bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">{errore}</p>}

        {passo === 'scan' && (
          <div className="space-y-3">
            {messaggio && <p className="bg-green-50 border border-green-200 text-green-800 rounded-lg px-3 py-2 text-sm font-medium">{messaggio}</p>}
            <BarcodeCamera onCodice={gestisciCodice} ignora={codice} torcia={torcia} onTorcia={setTorcia} />
            <form onSubmit={inviaManuale} className="flex gap-2">
              <input type="text" inputMode="numeric" placeholder="Oppure scrivi il codice" value={codiceManuale} onChange={e => setCodiceManuale(e.target.value)} className={INPUT} />
              <button type="submit" disabled={!codiceManuale} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">Cerca</button>
            </form>
          </div>
        )}

        {passo === 'attesa' && <p className="text-center text-gray-500 py-12">Cerco {codice}...</p>}

        {passo === 'errore' && (
          <div className="space-y-4 text-center py-6">
            <p className="text-gray-700">Connessione assente o lenta: non riesco a cercare {codice}.</p>
            <button onClick={() => gestisciCodice(codice)} className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">Riprova</button>
            <button onClick={tornaAScansionare} className="w-full px-4 py-2 border rounded-lg hover:bg-gray-50">Torna allo scanner</button>
          </div>
        )}

        {passo === 'sconosciuto' && (
          <div className="space-y-3">
            <div className={`rounded-lg px-3 py-2 text-sm ${online ? 'bg-blue-50 text-blue-900' : 'bg-gray-100 text-gray-700'}`}>
              <p className="text-xs opacity-70">Codice {codice}</p>
              {online ? (<><p className="font-semibold">{online.nome || online.marca}</p><p>{[online.marca, online.formato].filter(Boolean).join(' · ')}</p></>) : <p>{avvisoOnline}</p>}
            </div>
            <button onClick={apriNuovo} disabled={salvando} className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"><Plus size={18} />Crea nuovo prodotto</button>
            <p className="text-sm font-medium pt-1">Oppure è uno di questi?</p>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-gray-400" />
              <input type="text" placeholder="Cerca tra i tuoi prodotti" value={cerca} onChange={e => setCerca(e.target.value)} className={`${INPUT} pl-9`} />
            </div>
            <div className="border rounded-lg divide-y max-h-64 overflow-y-auto">
              {elenco.map(p => (
                <button key={p.prodotto_id} onClick={() => collega(p)} disabled={salvando} className="w-full text-left px-3 py-2 hover:bg-gray-50 disabled:opacity-50">
                  <span className="block font-medium text-gray-800">{p.nome}</span>
                  <span className="block text-xs text-gray-500">{descrizione(p)}</span>
                </button>
              ))}
              {elenco.length === 0 && <p className="px-3 py-4 text-sm text-gray-500 text-center">{cerca ? 'Nessun prodotto trovato' : 'Nessun prodotto simile: prova a cercarlo'}</p>}
            </div>
            <button onClick={tornaAScansionare} disabled={salvando} className="w-full px-4 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50">Torna allo scanner</button>
          </div>
        )}

        {passo === 'nuovo' && (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium mb-1">Nome *</label>
              <input type="text" value={nuovo.nome} onChange={e => setNuovo({ ...nuovo, nome: e.target.value })} className={INPUT} />
            </div>
            <SmartDropdown label="Marca" value={nuovo.marca} onChange={v => setNuovo({ ...nuovo, marca: v })} options={marche} />
            <SmartDropdown label="Categoria" value={nuovo.categoria} onChange={v => setNuovo({ ...nuovo, categoria: v })} options={categorie} />
            <SmartDropdown label="Sottocategoria" value={nuovo.sottocategoria} onChange={v => setNuovo({ ...nuovo, sottocategoria: v })} options={sottocategorie} />
            <SmartDropdown label="Formato" value={nuovo.formato} onChange={v => setNuovo({ ...nuovo, formato: v })} options={formati} />
            <div>
              <label className="block text-sm font-medium mb-1">Note</label>
              <input type="text" value={nuovo.note} onChange={e => setNuovo({ ...nuovo, note: e.target.value })} className={INPUT} />
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => { setErrore(''); setPasso('sconosciuto'); }} disabled={salvando} className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50">Indietro</button>
              <button onClick={creaProdotto} disabled={!nuovo.nome.trim() || salvando} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">{salvando ? 'Creo...' : 'Crea e continua'}</button>
            </div>
          </div>
        )}

        {passo === 'lotto' && prodotto && (
          <div className="space-y-3">
            <div className="bg-blue-50 rounded-lg px-3 py-2">
              <p className="font-semibold text-gray-800">{prodotto.nome}</p>
              <p className="text-sm text-gray-600">{descrizione(prodotto)}</p>
              <p className="mt-1 font-bold text-blue-700">Ne hai già: {totale}</p>
              {lotti.filter(l => l.quantita > 0).map(l => (
                <p key={l.id_lotto} className="text-xs text-gray-600">{l.quantita} unità · {l.data_scadenza ? `scad. ${dataIt(l.data_scadenza)}` : 'senza scadenza'}{l.ubicazione_principale && ` · ${[l.ubicazione_principale, l.ubicazione_dettaglio].filter(Boolean).join(' → ')}`}</p>
              ))}
              <button onClick={scollega} disabled={salvando} className="mt-2 text-xs text-gray-500 underline flex items-center gap-1"><Link2Off size={12} />Non è questo prodotto</button>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Quante ne aggiungi?</label>
              <div className="flex items-center border border-gray-300 rounded-lg w-fit">
                <button onClick={() => setLotto({ ...lotto, quantita: Math.max(1, quantita - 1) })} className="px-5 py-2 hover:bg-gray-100 text-xl font-bold" aria-label="Diminuisci">−</button>
                <input type="number" inputMode="numeric" min="1" value={lotto.quantita} onFocus={e => e.target.select()} onChange={e => setLotto({ ...lotto, quantita: e.target.value })} className="w-20 px-2 py-2 text-center text-lg border-x border-gray-300 outline-none" aria-label="Quantità" />
                <button onClick={() => setLotto({ ...lotto, quantita: quantita + 1 })} className="px-5 py-2 hover:bg-gray-100 text-xl font-bold" aria-label="Aumenta">+</button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Scadenza (opzionale)</label>
              <input type="date" value={lotto.data_scadenza} onChange={e => setLotto({ ...lotto, data_scadenza: e.target.value })} className={INPUT} aria-label="Scadenza" />
            </div>
            <SmartDropdown label="Ubicazione Principale" value={lotto.ubicazione_principale} onChange={v => setLotto({ ...lotto, ubicazione_principale: v })} options={valori('ubicazione_principale')} />
            <SmartDropdown label="Ubicazione Dettaglio" value={lotto.ubicazione_dettaglio} onChange={v => setLotto({ ...lotto, ubicazione_dettaglio: v })} options={valori('ubicazione_dettaglio')} />
            {lottoUguale && lottoUguale.quantita > 0 && <p className="text-xs text-gray-500">Stessa scadenza e posizione di un lotto che hai già: le unità si sommano.</p>}
            <div className="flex gap-3 pt-2">
              <button onClick={tornaAScansionare} disabled={salvando} className="flex-1 px-4 py-3 border rounded-lg hover:bg-gray-50 disabled:opacity-50">Non aggiungere</button>
              <button onClick={salvaLotto} disabled={quantita < 1 || salvando} className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2 font-medium"><Save size={18} />{salvando ? 'Salvo...' : 'Aggiungi'}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
