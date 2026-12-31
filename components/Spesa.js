import React, { useEffect, useRef, useState } from 'react';
import { Share2, Plus, X, ShoppingCart, PackagePlus, ChevronDown, ChevronRight, Check } from 'lucide-react';
import { api, aggiungiUnita, descrizione } from '../lib/api';
import { cercaProdotti } from '../lib/riconosci';
import { esaurito, quasiFinito, ultimoPezzo } from '../lib/scorte';
import { CampoQuantita } from './EditorLotto';

const POSIZIONE = { ubicazione_principale: 'Cantina', ubicazione_dettaglio: 'Armadio Grande' };

function Voce({ voce, onSpunta, onTogli, titoloTogli }) {
  return (
    <div className="flex items-center border-t first:border-t-0">
      <button onClick={() => onSpunta(voce)} role="checkbox" aria-checked={voce.carrello} className="flex-1 min-w-0 flex items-center gap-3 px-3 py-3 text-left hover:bg-gray-50">
        <span className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center ${voce.carrello ? 'bg-green-600 border-green-600 text-white' : 'border-gray-400'}`}>{voce.carrello && <Check size={16} />}</span>
        <span className="min-w-0"><span className={`block ${voce.carrello ? 'line-through text-gray-500' : 'text-gray-800 font-medium'}`}>{voce.nome}</span>{voce.sotto && <span className="block text-xs text-gray-500">{voce.sotto}</span>}</span>
      </button>
      {onTogli && <button onClick={() => onTogli(voce)} className="p-3 text-gray-400 hover:text-red-600" title={titoloTogli} aria-label={`${titoloTogli}: ${voce.nome}`}><X size={18} /></button>}
    </div>
  );
}

// Registra in un colpo solo quello che si è comprato
function Riponi({ prodotti, onFatto, onChiudi }) {
  const [righe, setRighe] = useState(prodotti.map(p => ({ p, quantita: 1, data_scadenza: '' })));
  const [salvando, setSalvando] = useState(false);
  const [errore, setErrore] = useState('');
  const cambia = (id, campi) => setRighe(righe.map(r => r.p.prodotto_id === id ? { ...r, ...campi } : r));

  const salva = async () => {
    setSalvando(true);
    setErrore('');
    let restano = righe;
    try {
      const posizioni = await api('lotti?select=prodotto_id,ubicazione_principale,ubicazione_dettaglio&order=id_lotto.desc');
      for (const r of righe) {
        const n = parseInt(r.quantita) || 0;
        if (n > 0) await aggiungiUnita(r.p.prodotto_id, { quantita: n, data_scadenza: r.data_scadenza, posizione: posizioni.find(l => l.prodotto_id === r.p.prodotto_id) || POSIZIONE });
        restano = restano.filter(x => x !== r);
      }
      onFatto();
    } catch (error) {
      console.error('Errore registrazione spesa:', error);
      setRighe(restano);
      setErrore(`Connessione interrotta: ${restano.length === 1 ? 'manca questo prodotto' : `mancano questi ${restano.length} prodotti`}. Gli altri sono salvati. Prima di riprovare, controlla in Inventario che il primo non risulti già aggiunto.`);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-5 max-h-[95vh] overflow-y-auto space-y-4">
        <div className="flex justify-between items-center"><h3 className="text-xl font-bold">Metti in inventario</h3><button onClick={onChiudi} disabled={salvando} className="p-2" title="Chiudi"><X size={22} /></button></div>
        <p className="text-sm text-gray-600">Indica quante ne hai comprate. La scadenza è facoltativa; la posizione è quella di sempre.</p>
        {errore && <p className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">{errore}</p>}
        {righe.map(r => (
          <div key={r.p.prodotto_id} className="border rounded-lg p-3 space-y-2">
            <p className="font-medium text-gray-800">{r.p.nome} <span className="text-xs text-gray-500 font-normal">{descrizione(r.p)}</span></p>
            <div className="flex flex-wrap items-center gap-2"><CampoQuantita valore={r.quantita} onChange={quantita => cambia(r.p.prodotto_id, { quantita })} /><input type="date" value={r.data_scadenza} onChange={e => cambia(r.p.prodotto_id, { data_scadenza: e.target.value })} className="w-full px-3 py-2 border rounded-lg" aria-label={`Scadenza ${r.p.nome}`} /></div>
          </div>
        ))}
        <button onClick={salva} disabled={salvando} className="w-full px-4 py-3 bg-green-600 text-white rounded-lg font-medium disabled:opacity-50">{salvando ? 'Salvo...' : 'Salva in inventario'}</button>
      </div>
    </div>
  );
}

export default function Spesa({ onModificato }) {
  const [prodotti, setProdotti] = useState(null);
  const [righe, setRighe] = useState([]);
  const [errore, setErrore] = useState('');
  const [testo, setTesto] = useState('');
  const [ultimiAperti, setUltimiAperti] = useState(false);
  const [riponi, setRiponi] = useState(false);
  const [avviso, setAvviso] = useState('');
  const scritture = useRef(0);

  const carica = async () => {
    const prima = scritture.current;
    try {
      const [p, r] = await Promise.all([api('v_inventario?select=*'), api('spesa?select=*&order=id.asc')]);
      // Se nel frattempo è stato toccato qualcosa, questa lettura è già vecchia
      if (prima !== scritture.current) return;
      setProdotti(p);
      setRighe(r);
      setErrore('');
    } catch (error) {
      console.error('Errore lista spesa:', error);
      setErrore('Connessione debole: la lista potrebbe non essere aggiornata.');
    }
  };

  // La lista è condivisa: si aggiorna da sola mentre è aperta
  useEffect(() => {
    carica();
    const aggiorna = () => { if (!document.hidden) carica(); };
    const timer = setInterval(aggiorna, 15000);
    document.addEventListener('visibilitychange', aggiorna);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', aggiorna); };
  }, []);

  const scrivi = async (operazione) => {
    scritture.current += 1;
    try {
      await operazione();
      scritture.current += 1;
      await carica();
    } catch (error) {
      console.error('Errore salvataggio lista:', error);
      scritture.current += 1;
      await carica();
      setErrore('Non salvato: controlla la connessione e riprova.');
    }
  };

  if (!prodotti) return <div className="text-center py-12">{errore ? (<><p className="mb-3 text-gray-700">{errore}</p><button onClick={carica} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Riprova</button></>) : <p className="text-gray-400">Caricamento...</p>}</div>;

  const perNome = (a, b) => a.nome.localeCompare(b.nome, 'it');
  const voceProdotto = (p) => {
    const r = righe.find(x => x.prodotto_id === p.prodotto_id);
    return { id: `p${p.prodotto_id}`, p, riga: r, nome: p.nome, carrello: !!r?.nel_carrello, sotto: [descrizione(p), p.quantita_totale > 0 && `ne hai ${p.quantita_totale}`].filter(Boolean).join(' · ') };
  };
  const inLista = (p) => righe.some(r => r.prodotto_id === p.prodotto_id);
  const attivi = prodotti.filter(p => !p.non_ricomprare).sort(perNome);
  const esauriti = attivi.filter(esaurito).map(voceProdotto);
  const quasi = attivi.filter(quasiFinito).map(voceProdotto);
  const ultimi = attivi.filter(p => ultimoPezzo(p) && !inLista(p)).map(voceProdotto);
  const automatici = new Set([...esauriti, ...quasi].map(v => v.p.prodotto_id));
  const aggiunti = [
    ...prodotti.filter(p => inLista(p) && !automatici.has(p.prodotto_id)).sort(perNome).map(voceProdotto),
    ...righe.filter(r => !r.prodotto_id).map(r => ({ id: `r${r.id}`, riga: r, nome: r.testo, carrello: r.nel_carrello }))
  ];
  const tutte = [...esauriti, ...quasi, ...aggiunti];
  const carrello = tutte.filter(v => v.carrello);
  const daPrendere = (voci) => voci.filter(v => !v.carrello);

  const mostraRiga = (prodotto_id, campi) => setRighe(prev => prev.some(r => r.prodotto_id === prodotto_id) ? prev.map(r => r.prodotto_id === prodotto_id ? { ...r, ...campi } : r) : [...prev, { id: `nuova${prodotto_id}`, prodotto_id, ...campi }]);

  const spunta = (v) => {
    const nel_carrello = !v.carrello;
    if (v.p) {
      mostraRiga(v.p.prodotto_id, { nel_carrello });
      scrivi(() => api('spesa?on_conflict=prodotto_id', { method: 'POST', body: { prodotto_id: v.p.prodotto_id, nel_carrello } }));
    } else {
      setRighe(prev => prev.map(r => r.id === v.riga.id ? { ...r, nel_carrello } : r));
      scrivi(() => api(`spesa?id=eq.${v.riga.id}`, { method: 'PATCH', body: { nel_carrello } }));
    }
  };
  const aggiungiProdotto = (p) => { setTesto(''); mostraRiga(p.prodotto_id, { nel_carrello: false }); scrivi(() => api('spesa?on_conflict=prodotto_id', { method: 'POST', body: { prodotto_id: p.prodotto_id, nel_carrello: false } })); };
  const aggiungiTesto = (e) => { e.preventDefault(); const t = testo.trim(); if (!t) return; setTesto(''); scrivi(() => api('spesa', { method: 'POST', body: { testo: t } })); };
  const togli = (v) => { setRighe(prev => prev.filter(r => r.id !== v.riga.id)); scrivi(() => api(v.p ? `spesa?prodotto_id=eq.${v.p.prodotto_id}` : `spesa?id=eq.${v.riga.id}`, { method: 'DELETE' })); };
  const nonRicomprare = (v) => {
    if (!confirm(`Non vuoi più ricomprare "${v.nome}"? Resta in inventario, ma sparisce dalla lista. Se lo riacquisti, torna da solo.`)) return;
    setProdotti(prev => prev.map(p => p.prodotto_id === v.p.prodotto_id ? { ...p, non_ricomprare: true } : p));
    scrivi(async () => { await api(`prodotti?id=eq.${v.p.prodotto_id}`, { method: 'PATCH', body: { non_ricomprare: true } }); await api(`spesa?prodotto_id=eq.${v.p.prodotto_id}`, { method: 'DELETE' }); onModificato(); });
  };

  const condividi = async () => {
    const riga = (v) => `- ${v.nome}${v.p ? [v.p.marca, v.p.formato].filter(Boolean).map(x => ` ${x}`).join('') : ''}`;
    const testoLista = `Lista della spesa\n${daPrendere(tutte).map(riga).join('\n')}`;
    try {
      if (navigator.share) await navigator.share({ text: testoLista });
      else { await navigator.clipboard.writeText(testoLista); setAvviso('Lista copiata: incollala dove vuoi.'); }
    } catch (error) {
      if (error.name !== 'AbortError') setAvviso('Non sono riuscito a condividere la lista.');
    }
  };

  const suggeriti = testo.trim().length > 1 ? cercaProdotti(testo, prodotti.filter(p => !inLista(p) && !automatici.has(p.prodotto_id))).slice(0, 4) : [];
  const comprati = carrello.filter(v => v.p).map(v => v.p);
  const testiPresi = carrello.filter(v => !v.p);

  const sezione = (titolo, voci, opzioni = {}) => daPrendere(voci).length > 0 && (
    <section className="bg-white rounded-lg shadow-md overflow-hidden">
      <h3 className="px-3 pt-3 pb-1 text-sm font-semibold text-gray-600">{titolo} · {daPrendere(voci).length}</h3>
      {daPrendere(voci).map(v => <Voce key={v.id} voce={v} onSpunta={spunta} {...opzioni} />)}
    </section>
  );

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-bold text-gray-800">Lista della spesa</h2><button onClick={condividi} disabled={daPrendere(tutte).length === 0} className="px-3 py-2 border bg-white rounded-lg flex items-center gap-2 text-sm disabled:opacity-50"><Share2 size={16} />Condividi</button></div>
      <p className="text-sm text-gray-600">Si riempie da sola con quello che manca. È la stessa su tutti i telefoni.</p>
      {errore && <p className="bg-orange-50 border border-orange-200 text-orange-800 rounded-lg px-3 py-2 text-sm">{errore}</p>}
      {avviso && <p className="bg-green-50 border border-green-200 text-green-800 rounded-lg px-3 py-2 text-sm">{avviso}</p>}
      <div className="relative">
        <form onSubmit={aggiungiTesto} className="flex gap-2">
          <input type="text" placeholder="Aggiungi altro (es. pane)" value={testo} onChange={e => setTesto(e.target.value)} className="flex-1 min-w-0 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
          <button type="submit" disabled={!testo.trim()} className="px-4 bg-blue-600 text-white rounded-lg disabled:opacity-50" aria-label="Aggiungi alla lista"><Plus size={20} /></button>
        </form>
        {suggeriti.length > 0 && <div className="mt-1 bg-white border rounded-lg divide-y">{suggeriti.map(p => <button key={p.prodotto_id} onClick={() => aggiungiProdotto(p)} className="w-full text-left px-3 py-2 hover:bg-gray-50"><span className="block text-sm font-medium">{p.nome}</span><span className="block text-xs text-gray-500">{descrizione(p)} · ne hai {p.quantita_totale}</span></button>)}</div>}
      </div>
      {tutte.length === 0 && <p className="text-center text-gray-500 py-8 bg-white rounded-lg shadow-md">Non manca niente 🎉</p>}
      {sezione('Aggiunti da voi', aggiunti, { onTogli: togli, titoloTogli: 'Togli dalla lista' })}
      {sezione('Esauriti', esauriti, { onTogli: nonRicomprare, titoloTogli: 'Non ricomprare più' })}
      {sezione('Sotto la scorta minima', quasi, { onTogli: nonRicomprare, titoloTogli: 'Non ricomprare più' })}
      {ultimi.length > 0 && (
        <section className="bg-white rounded-lg shadow-md overflow-hidden">
          <button onClick={() => setUltimiAperti(!ultimiAperti)} aria-expanded={ultimiAperti} className="w-full px-3 py-3 text-sm font-semibold text-gray-600 flex items-center gap-1 text-left">{ultimiAperti ? <ChevronDown size={16} /> : <ChevronRight size={16} />}Ne resta uno solo · {ultimi.length}</button>
          {ultimiAperti && ultimi.map(v => <div key={v.id} className="flex items-center justify-between gap-3 px-3 py-2 border-t"><span><span className="block text-gray-800">{v.nome}</span><span className="block text-xs text-gray-500">{descrizione(v.p)}</span></span><button onClick={() => aggiungiProdotto(v.p)} className="shrink-0 px-3 py-1.5 border rounded-lg text-sm">In lista</button></div>)}
        </section>
      )}
      {carrello.length > 0 && (
        <section className="bg-white rounded-lg shadow-md overflow-hidden">
          <h3 className="px-3 pt-3 pb-1 text-sm font-semibold text-green-700 flex items-center gap-1"><ShoppingCart size={16} />Nel carrello · {carrello.length}</h3>
          {carrello.map(v => <Voce key={v.id} voce={v} onSpunta={spunta} />)}
          <div className="p-3 border-t space-y-2">
            {comprati.length > 0 && <button onClick={() => setRiponi(true)} className="w-full px-4 py-3 bg-green-600 text-white rounded-lg font-medium flex items-center justify-center gap-2"><PackagePlus size={20} />A casa: metti in inventario</button>}
            {testiPresi.length > 0 && <button onClick={() => scrivi(() => api(`spesa?id=in.(${testiPresi.map(v => v.riga.id).join(',')})`, { method: 'DELETE' }))} className="w-full px-4 py-2 border rounded-lg text-sm">Togli le voci libere già prese ({testiPresi.length})</button>}
          </div>
        </section>
      )}
      {riponi && <Riponi prodotti={comprati} onChiudi={() => { setRiponi(false); onModificato(); carica(); }} onFatto={() => { setRiponi(false); setAvviso('✓ Spesa registrata in inventario.'); onModificato(); carica(); }} />}
    </div>
  );
}
