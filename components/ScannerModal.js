import React, { useEffect, useRef, useState } from 'react';
import { X, Plus, Minus, Save, Search, Link2Off, ScanLine } from 'lucide-react';
import BarcodeCamera, { normalizzaCodice } from './BarcodeCamera';
import SmartDropdown from './SmartDropdown';
import ProdottoForm, { PRODOTTO_VUOTO } from './ProdottoForm';
import RigaRiconteggio from './RigaRiconteggio';
import { CampoQuantita } from './EditorLotto';
import { api, leggiLotti, valoriUnici, descrizione, dataIt, nomePosizione, stessaPosizione } from '../lib/api';
import { riconosci, prodottiSimili, cercaProdotti } from '../lib/riconosci';

const INPUT = 'w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none';

// Restituisce null se il prodotto non c'è o non ha un nome; lancia un errore se manca la connessione
async function cercaOnline(codice, prodotti) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v3/product/${codice}?product_type=all&fields=product_name,product_name_it,generic_name_it,brands,quantity,product_quantity,product_quantity_unit,categories_tags,product_type`, { signal: controller.signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Errore HTTP: ${response.status}`);
    const { product } = await response.json();
    if (!product) return null;
    const trovato = riconosci({
      nome: (product.product_name_it || product.product_name || product.generic_name_it || '').trim(),
      marche: Array.isArray(product.brands) ? product.brands.join(',') : (product.brands || ''),
      quantita: product.quantity || (product.product_quantity ? `${product.product_quantity} ${product.product_quantity_unit || 'g'}` : ''),
      etichette: product.categories_tags || [],
      tipo: product.product_type || ''
    }, prodotti);
    return trovato.nome || trovato.marca || trovato.sottocategoria ? trovato : null;
  } finally {
    clearTimeout(timer);
  }
}

export default function ScannerModal({ prodotti, inventario = null, iniziaDa = 'scan', onClose }) {
  // Con "inventario" si sta facendo un riconteggio: si confermano i lotti invece di aggiungerne
  const [passo, setPasso] = useState(iniziaDa === 'cerca' ? 'sconosciuto' : 'scan'); // scan | attesa | errore | sconosciuto | nuovo | lotto
  const [codice, setCodice] = useState(null);
  const [codiceManuale, setCodiceManuale] = useState('');
  const [torcia, setTorcia] = useState(false);
  const [online, setOnline] = useState(null);
  const [avvisoOnline, setAvvisoOnline] = useState('');
  const [cerca, setCerca] = useState('');
  const [prodotto, setProdotto] = useState(null);
  const [lotti, setLotti] = useState([]);
  const [creati, setCreati] = useState([]);
  const [nuovo, setNuovo] = useState(PRODOTTO_VUOTO);
  const [lotto, setLotto] = useState({
    quantita: 1,
    data_scadenza: '',
    ubicazione_principale: inventario ? inventario.ubicazione_principale : 'Cantina',
    ubicazione_dettaglio: inventario ? inventario.ubicazione_dettaglio : 'Armadio Grande'
  });
  const [altroLotto, setAltroLotto] = useState(false);
  const [ubicazioni, setUbicazioni] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const [messaggio, setMessaggio] = useState('');
  const [errore, setErrore] = useState('');
  const modificato = useRef(false);

  useEffect(() => {
    api('lotti?select=ubicazione_principale,ubicazione_dettaglio').then(setUbicazioni).catch(() => {});
  }, []);

  const tutti = [...prodotti, ...creati.filter(c => !prodotti.some(p => p.prodotto_id === c.prodotto_id))];

  const tornaAScansionare = () => {
    if (iniziaDa === 'cerca') { onClose(modificato.current); return; }
    setErrore('');
    setProdotto(null);
    setPasso('scan');
  };

  const mostraLotto = (p, lottiProdotto) => {
    setProdotto(p);
    setLotti(lottiProdotto);
    setLotto(prev => ({ ...prev, quantita: 1, data_scadenza: '' }));
    setAltroLotto(false);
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
      trovato = await cercaOnline(letto, tutti);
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
      if (codice) await api('codici_barre', { method: 'POST', body: { codice, prodotto_id: p.prodotto_id } });
      mostraLotto(p, lottiProdotto);
    } catch (error) {
      console.error('Errore collegamento codice:', error);
      setErrore('Non sono riuscito a completare. Controlla la connessione e riprova.');
    } finally {
      setSalvando(false);
    }
  };

  const apriNuovo = () => {
    setNuovo({ ...PRODOTTO_VUOTO, ...(online || riconosci({ nome: cerca }, tutti)) });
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
  const lottiQui = inventario ? lotti.filter(l => stessaPosizione(l, inventario) && (l.quantita > 0 || l.inventario_id === inventario.id)) : [];
  const lottiAltrove = inventario ? lotti.filter(l => !stessaPosizione(l, inventario) && l.quantita > 0) : lotti.filter(l => l.quantita > 0);
  const lottoUguale = lotti.find(l =>
    (l.data_scadenza || '') === lotto.data_scadenza &&
    (l.ubicazione_principale || '') === lotto.ubicazione_principale &&
    (l.ubicazione_dettaglio || '') === lotto.ubicazione_dettaglio
  );
  // Nel riconteggio un lotto già in lista si corregge lì, altrimenti verrebbe contato due volte
  const giaInLista = !!inventario && !!lottoUguale && lottiQui.includes(lottoUguale);
  const totale = lotti.reduce((tot, l) => tot + l.quantita, 0);

  const salvaLotto = async () => {
    setSalvando(true);
    setErrore('');
    const segno = inventario ? { inventario_id: inventario.id } : {};
    try {
      const righe = lottoUguale
        ? await api(`lotti?id_lotto=eq.${lottoUguale.id_lotto}`, { method: 'PATCH', body: { quantita: lottoUguale.quantita + quantita, ...segno } })
        : await api('lotti', { method: 'POST', body: { prodotto_id: prodotto.prodotto_id, quantita, data_scadenza: lotto.data_scadenza || null, ubicazione_principale: lotto.ubicazione_principale || null, ubicazione_dettaglio: lotto.ubicazione_dettaglio || null, ...segno } });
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

  const prendiUno = async () => {
    setSalvando(true);
    setErrore('');
    modificato.current = true;
    try {
      const [esito] = await api('rpc/preleva', { method: 'POST', body: { p_prodotto_id: prodotto.prodotto_id } });
      setMessaggio(esito ? `✓ Preso 1 ${prodotto.nome}. Ne ${esito.rimaste === 1 ? 'resta' : 'restano'} ${esito.rimaste}.` : `${prodotto.nome} risulta già esaurito.`);
      tornaAScansionare();
    } catch (error) {
      console.error('Errore prelievo:', error);
      try { setLotti(await leggiLotti(prodotto.prodotto_id)); } catch (e) { /* restano i lotti già letti */ }
      setErrore('Non ho avuto conferma. Controlla la quantità qui sopra prima di riprovare.');
    } finally {
      setSalvando(false);
    }
  };

  const lottoControllato = (salvato) => {
    modificato.current = true;
    const aggiornati = lotti.map(l => l.id_lotto === salvato.id_lotto ? salvato : l);
    setLotti(aggiornati);
    const restano = aggiornati.some(l => stessaPosizione(l, inventario) && l.quantita > 0 && l.inventario_id !== inventario.id);
    if (!restano && !altroLotto) {
      setMessaggio(`✓ ${prodotto.nome}: controllato.`);
      tornaAScansionare();
    }
  };

  const elenco = cerca ? cercaProdotti(cerca, tutti) : online ? prodottiSimili(online, tutti) : cercaProdotti('', tutti);
  const mostraModulo = !inventario || lottiQui.length === 0 || altroLotto;

  // Viola, per distinguerlo da "Aggiungi" (verde) e "Crea" (blu)
  const pulsanteTorna = (senzaScanner) => iniziaDa === 'cerca'
    ? <button onClick={tornaAScansionare} disabled={salvando} className="flex-1 w-full px-4 py-3 border rounded-lg hover:bg-gray-50 disabled:opacity-50">{senzaScanner}</button>
    : <button onClick={tornaAScansionare} disabled={salvando} className="flex-1 w-full px-4 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 flex items-center justify-center gap-2 font-medium"><ScanLine size={18} className="shrink-0" />Torna allo scanner</button>;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-5 max-h-[95vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-xl font-bold">{inventario ? 'Riconteggio' : 'Scansiona'}</h3>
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
            {pulsanteTorna('Annulla')}
          </div>
        )}

        {passo === 'sconosciuto' && (
          <div className="space-y-3">
            {codice && (
              <div className={`rounded-lg px-3 py-2 text-sm ${online ? 'bg-blue-50 text-blue-900' : 'bg-gray-100 text-gray-700'}`}>
                <p className="text-xs opacity-70">Codice {codice}</p>
                {online ? (<>
                  <p className="font-semibold">{online.nome || online.marca || online.sottocategoria}</p>
                  <p>{[online.marca, online.formato].filter(Boolean).join(' · ')}</p>
                  {online.categoria && <p className="text-xs mt-1">{[online.categoria, online.sottocategoria].filter(Boolean).join(' → ')}</p>}
                </>) : <p>{avvisoOnline}</p>}
              </div>
            )}
            <button onClick={apriNuovo} disabled={salvando} className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"><Plus size={18} />Crea nuovo prodotto</button>
            <p className="text-sm font-medium pt-1">{codice ? 'Oppure è uno di questi?' : 'Oppure scegli un prodotto'}</p>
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
            {pulsanteTorna('Annulla')}
          </div>
        )}

        {passo === 'nuovo' && (
          <div className="space-y-3">
            <ProdottoForm valori={nuovo} onChange={setNuovo} prodotti={tutti} autocompila />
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
              <p className="mt-1 font-bold text-blue-700">{inventario ? 'Registrate in tutto' : 'Ne hai già'}: {totale}</p>
              {lottiAltrove.map(l => (
                <p key={l.id_lotto} className="text-xs text-gray-600">{l.quantita} unità · {l.data_scadenza ? `scad. ${dataIt(l.data_scadenza)}` : 'senza scadenza'}{l.ubicazione_principale && ` · ${nomePosizione(l)}`}</p>
              ))}
              {codice && <button onClick={scollega} disabled={salvando} className="mt-2 text-xs text-gray-500 underline flex items-center gap-1"><Link2Off size={12} />Non è questo prodotto</button>}
            </div>
            {!inventario && totale > 0 && <button onClick={prendiUno} disabled={salvando} className="w-full px-4 py-3 bg-green-50 text-green-800 border border-green-300 rounded-lg font-medium disabled:opacity-50 flex items-center justify-center gap-2"><Minus size={18} />Ne prendo 1</button>}
            {lottiQui.map(l => <RigaRiconteggio key={l.id_lotto} lotto={l} inventarioId={inventario.id} ubicazioni={ubicazioni} onSalvato={lottoControllato} />)}
            {!mostraModulo && (
              <div className="flex gap-3 pt-1">
                <button onClick={() => setAltroLotto(true)} className="flex-1 px-3 py-2 border rounded-lg hover:bg-gray-50 text-sm">Ce n&apos;è con un&apos;altra scadenza</button>
                <button onClick={tornaAScansionare} className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium">{iniziaDa === 'cerca' ? 'Fine' : 'Prossimo prodotto'}</button>
              </div>
            )}
            {mostraModulo && (<>
              <div>
                <label className="block text-sm font-medium mb-1">{inventario ? 'Quante ne vedi?' : 'Quante ne aggiungi?'}</label>
                <CampoQuantita valore={lotto.quantita} onChange={q => setLotto({ ...lotto, quantita: q })} minimo={1} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Scadenza (opzionale)</label>
                <input type="date" value={lotto.data_scadenza} onChange={e => setLotto({ ...lotto, data_scadenza: e.target.value })} className={INPUT} aria-label="Scadenza" />
              </div>
              {inventario ? <p className="text-sm text-gray-600">📍 {nomePosizione(inventario)}</p> : (<>
                <SmartDropdown label="Ubicazione Principale" value={lotto.ubicazione_principale} onChange={v => setLotto({ ...lotto, ubicazione_principale: v })} options={valoriUnici(ubicazioni, 'ubicazione_principale')} />
                <SmartDropdown label="Ubicazione Dettaglio" value={lotto.ubicazione_dettaglio} onChange={v => setLotto({ ...lotto, ubicazione_dettaglio: v })} options={valoriUnici(ubicazioni.filter(u => !lotto.ubicazione_principale || u.ubicazione_principale === lotto.ubicazione_principale), 'ubicazione_dettaglio')} />
              </>)}
              {giaInLista && <p className="text-sm text-orange-700">Un lotto con questa scadenza è già qui sopra: correggi lì la quantità.</p>}
              {!inventario && lottoUguale && lottoUguale.quantita > 0 && <p className="text-xs text-gray-500">Stessa scadenza e posizione di un lotto che hai già: le unità si sommano.</p>}
              <div className="flex gap-3 pt-2">
                {pulsanteTorna('Non aggiungere')}
                <button onClick={salvaLotto} disabled={quantita < 1 || salvando || giaInLista} className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2 font-medium"><Save size={18} />{salvando ? 'Salvo...' : 'Aggiungi'}</button>
              </div>
            </>)}
          </div>
        )}
      </div>
    </div>
  );
}
