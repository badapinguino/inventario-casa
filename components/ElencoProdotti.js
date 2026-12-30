import React, { useEffect, useState } from 'react';
import { ScanLine, Plus, Search, SlidersHorizontal, ArrowUp, ArrowDown, ChevronDown, ChevronRight, Pencil, Layers, Trash2, Minus, X } from 'lucide-react';
import { dataIt, descrizione, giorniAllaScadenza, nomePosizione, valoriUnici } from '../lib/api';
import { semplifica, sottocategorieDi } from '../lib/riconosci';
import { categoriaDi, categorieColorate, esaurito, spiegaMinimo } from '../lib/scorte';

const CHIAVE = 'inventario-vista';
const VISTA = { disponibilita: 'disponibili', gruppo: 'categoria', ordine: 'nome', crescente: true, aperti: [] };
const DISPONIBILITA = [['disponibili', 'Disponibili', (p) => !esaurito(p)], ['esauriti', 'Esauriti', esaurito], ['tutti', 'Tutti', () => true]];
const SELECT = 'w-full px-2 py-2 border rounded-lg bg-white text-sm focus:ring-2 focus:ring-blue-500 outline-none';

function Scadenza({ data }) {
  const g = giorniAllaScadenza(data);
  if (g > 60) return null;
  const testo = g < 0 ? 'Scaduto' : g === 0 ? 'Scade oggi' : g === 1 ? 'Scade domani' : `Scade tra ${g} gg`;
  return <span className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-bold ${g < 0 ? 'bg-black text-white' : g <= 7 ? 'bg-red-600 text-white' : g <= 30 ? 'bg-orange-500 text-white' : 'bg-yellow-100 text-yellow-800'}`}>{testo}</span>;
}

function Prodotto({ p, aperto, lotti, inCorso, azioni }) {
  return (
    <div className="border-t first:border-t-0">
      <div className="flex items-center gap-2 pr-3">
        <button onClick={() => azioni.apri(p)} aria-expanded={aperto} className="flex-1 min-w-0 text-left pl-4 py-3 hover:bg-gray-50">
          <span className="flex items-center gap-2 flex-wrap"><h3 className="font-medium text-gray-800">{p.nome}</h3>{p.prossima_scadenza && <Scadenza data={p.prossima_scadenza} />}</span>
          <span className="block text-xs text-gray-500">{descrizione(p)}</span>
        </button>
        <span className={`w-9 text-right text-lg font-bold ${esaurito(p) ? 'text-gray-400' : 'text-blue-600'}`}>{p.quantita_totale}</span>
        {esaurito(p)
          ? <button onClick={() => azioni.aggiungi(p)} className="w-20 py-2 text-sm border rounded-lg hover:bg-gray-50">Aggiungi</button>
          : <button onClick={() => azioni.preso(p)} disabled={inCorso} className="w-20 py-2 text-sm font-medium bg-green-50 text-green-800 border border-green-200 rounded-lg hover:bg-green-100 disabled:opacity-50 flex items-center justify-center gap-1" aria-label={`Preso uno: ${p.nome}`}><Minus size={14} />Preso</button>}
      </div>
      {aperto && (
        <div className="bg-gray-50 border-t px-4 py-3 space-y-3 text-sm">
          <p className="text-gray-600">{[p.categoria, p.sottocategoria].filter(Boolean).join(' → ') || 'Senza categoria'}</p>
          <p className="text-gray-600">{p.non_ricomprare ? 'Non lo ricompri: resta fuori dalla lista della spesa.' : spiegaMinimo(p)} <button onClick={() => azioni.ricompra(p)} className="underline text-blue-700">{p.non_ricomprare ? 'Torna a ricomprarlo' : 'Non ricomprarlo più'}</button></p>
          {!lotti ? <p className="text-gray-400">Carico i lotti...</p> : lotti.length === 0 ? <p className="text-gray-500">Nessun lotto registrato</p> : (
            <ul className="bg-white border rounded-lg divide-y">
              {lotti.map(l => (
                <li key={l.id_lotto} className="px-3 py-2 flex items-center gap-2 flex-wrap"><span className="font-bold text-blue-600">{l.quantita} unità</span><span className="text-gray-600">{l.data_scadenza ? `scadenza ${dataIt(l.data_scadenza)}` : 'senza scadenza'}</span><span className="text-xs text-gray-500">📍 {nomePosizione(l)}</span></li>
              ))}
            </ul>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button onClick={() => azioni.aggiungi(p)} className="py-2 bg-white border rounded-lg flex items-center justify-center gap-1 hover:bg-gray-100"><Plus size={16} />Aggiungi lotto</button>
            <button onClick={() => azioni.gestisci(p)} className="py-2 bg-white border rounded-lg flex items-center justify-center gap-1 hover:bg-gray-100"><Layers size={16} />Gestisci lotti</button>
            <button onClick={() => azioni.modifica(p)} className="py-2 bg-white border rounded-lg flex items-center justify-center gap-1 hover:bg-gray-100"><Pencil size={14} />Modifica</button>
            <button onClick={() => azioni.elimina(p.prodotto_id)} className="py-2 bg-white border border-red-200 text-red-700 rounded-lg flex items-center justify-center gap-1 hover:bg-red-50"><Trash2 size={16} />Elimina</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ElencoProdotti({ prodotti, lotti, espansi, inCorso, caricamento, azioni, onScansiona, onNuovo }) {
  const [vista, setVista] = useState(VISTA);
  const [cerca, setCerca] = useState('');
  const [categoria, setCategoria] = useState('');
  const [sottocategoria, setSottocategoria] = useState('');
  const [marca, setMarca] = useState('');
  const [filtriAperti, setFiltriAperti] = useState(false);

  // Le scelte di visualizzazione restano memorizzate su questo telefono
  useEffect(() => {
    try { setVista({ ...VISTA, ...JSON.parse(localStorage.getItem(CHIAVE) || '{}') }); } catch (e) { /* si parte dai valori iniziali */ }
  }, []);
  const cambiaVista = (campi) => {
    const nuova = { ...vista, ...campi };
    setVista(nuova);
    try { localStorage.setItem(CHIAVE, JSON.stringify(nuova)); } catch (e) { /* la scelta vale solo per ora */ }
  };

  const colorate = categorieColorate(prodotti);
  const scelta = (DISPONIBILITA.find(d => d[0] === vista.disponibilita) || DISPONIBILITA[0])[2];
  const base = prodotti.filter(scelta);
  const parole = semplifica(cerca).split(' ').filter(Boolean);
  const filtrati = base.filter(p => {
    const testo = semplifica(`${p.nome} ${p.marca || ''} ${p.formato || ''} ${p.sottocategoria || ''} ${p.note || ''}`);
    return parole.every(x => testo.includes(x)) && (!categoria || categoriaDi(p) === categoria) && (!sottocategoria || p.sottocategoria === sottocategoria) && (!marca || p.marca === marca);
  });

  const perNome = (a, b) => a.nome.localeCompare(b.nome, 'it', { sensitivity: 'base', numeric: true });
  const verso = vista.crescente ? 1 : -1;
  const ordinati = [...filtrati].sort((a, b) => {
    if (vista.ordine === 'quantita') return (a.quantita_totale - b.quantita_totale) * verso || perNome(a, b);
    if (vista.ordine === 'scadenza') {
      // I prodotti senza scadenza restano sempre in fondo
      if (!a.prossima_scadenza || !b.prossima_scadenza) return (a.prossima_scadenza ? 0 : 1) - (b.prossima_scadenza ? 0 : 1) || perNome(a, b);
      return a.prossima_scadenza.localeCompare(b.prossima_scadenza) * verso || perNome(a, b);
    }
    return perNome(a, b) * verso;
  });

  const scegliCategoria = (nome) => {
    const nuova = categoria === nome ? '' : nome;
    setCategoria(nuova);
    if (nuova && !sottocategorieDi(prodotti, nuova).includes(sottocategoria)) setSottocategoria('');
  };
  const azzera = () => { setCerca(''); setCategoria(''); setSottocategoria(''); setMarca(''); };
  const filtriAttivi = [sottocategoria, marca].filter(Boolean).length;
  const filtrando = !!(cerca || categoria || filtriAttivi);
  const alternaGruppo = (nome) => cambiaVista({ aperti: vista.aperti.includes(nome) ? vista.aperti.filter(a => a !== nome) : [...vista.aperti, nome] });

  const riga = (p) => <Prodotto key={p.prodotto_id} p={p} aperto={espansi.has(p.prodotto_id)} lotti={lotti[p.prodotto_id]} inCorso={inCorso.has(p.prodotto_id)} azioni={azioni} />;

  const contenutoGruppo = (righe) => {
    if (vista.gruppo !== 'sottocategoria') return righe.map(riga);
    return [...new Set(righe.map(p => p.sottocategoria || ''))].sort((a, b) => (a ? 0 : 1) - (b ? 0 : 1) || a.localeCompare(b, 'it')).map(s => {
      const interne = righe.filter(p => (p.sottocategoria || '') === s);
      return <div key={s}><p className="px-4 pt-3 pb-1 text-xs font-semibold text-gray-500 border-t">{s || 'Altro'} · {interne.length}</p>{interne.map(riga)}</div>;
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-3">
      <div className="flex gap-2">
        <button onClick={onScansiona} className="flex-1 bg-green-600 text-white px-3 py-3 rounded-lg hover:bg-green-700 flex items-center justify-center gap-2 font-medium"><ScanLine size={20} />Scansiona</button>
        <button onClick={onNuovo} className="flex-1 bg-blue-600 text-white px-3 py-3 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2 font-medium"><Plus size={20} />Nuovo Prodotto</button>
      </div>

      <div className="bg-white rounded-lg shadow-md p-3 space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Search size={16} className="absolute left-3 top-3 text-gray-400" />
            <input type="text" placeholder="Cerca" value={cerca} onChange={e => setCerca(e.target.value)} className="w-full pl-9 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <button onClick={() => setFiltriAperti(!filtriAperti)} aria-expanded={filtriAperti} className={`px-3 border rounded-lg flex items-center gap-1 text-sm ${filtriAttivi ? 'bg-blue-50 border-blue-300 text-blue-800' : ''}`}><SlidersHorizontal size={16} />Filtri{filtriAttivi > 0 && ` (${filtriAttivi})`}</button>
        </div>
        {filtriAperti && (
          <div className="grid grid-cols-2 gap-2">
            <select value={sottocategoria} onChange={e => setSottocategoria(e.target.value)} className={SELECT} aria-label="Sottocategoria"><option value="">Tutte le sottocategorie</option>{sottocategorieDi(prodotti, categoria).map(s => <option key={s} value={s}>{s}</option>)}</select>
            <select value={marca} onChange={e => setMarca(e.target.value)} className={SELECT} aria-label="Marca"><option value="">Tutte le marche</option>{valoriUnici(prodotti.filter(p => !categoria || categoriaDi(p) === categoria), 'marca').map(m => <option key={m} value={m}>{m}</option>)}</select>
          </div>
        )}
        <div className="flex gap-1.5">
          {DISPONIBILITA.map(([id, testo, regola]) => <button key={id} onClick={() => cambiaVista({ disponibilita: id })} aria-pressed={vista.disponibilita === id} className={`flex-1 py-2 rounded-lg text-sm font-medium border ${vista.disponibilita === id ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white text-gray-700'}`}>{testo} {prodotti.filter(regola).length}</button>)}
        </div>
        {base.length > 0 && (
          <div>
            <div className="flex gap-0.5 h-4 mb-2" aria-hidden="true">
              {colorate.map(c => { const n = base.filter(p => categoriaDi(p) === c.nome).length; return n > 0 && <span key={c.nome} className="rounded-sm" style={{ flex: n, background: c.colore, opacity: categoria && categoria !== c.nome ? 0.25 : 1 }} />; })}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {colorate.map(c => { const n = base.filter(p => categoriaDi(p) === c.nome).length; return (n > 0 || categoria === c.nome) && <button key={c.nome} onClick={() => scegliCategoria(c.nome)} aria-pressed={categoria === c.nome} className={`px-2 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 ${categoria === c.nome ? 'bg-blue-50 border-blue-400 font-semibold' : 'bg-white'}`}><span className="w-2.5 h-2.5 rounded-sm" style={{ background: c.colore }} />{c.nome} {n}</button>; })}
            </div>
          </div>
        )}
        <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
          <label className="text-xs text-gray-600">Raggruppa per<select value={vista.gruppo} onChange={e => cambiaVista({ gruppo: e.target.value })} className={SELECT}><option value="categoria">Categoria</option><option value="sottocategoria">Cat. e sottocategoria</option><option value="nessuno">Nessuno</option></select></label>
          <label className="text-xs text-gray-600">Ordina per<select value={vista.ordine} onChange={e => cambiaVista({ ordine: e.target.value })} className={SELECT}><option value="nome">Nome</option><option value="quantita">Quantità</option><option value="scadenza">Scadenza</option></select></label>
          <button onClick={() => cambiaVista({ crescente: !vista.crescente })} className="p-2.5 border rounded-lg hover:bg-gray-50" aria-label={vista.crescente ? 'Ordine crescente' : 'Ordine decrescente'}>{vista.crescente ? <ArrowUp size={16} /> : <ArrowDown size={16} />}</button>
        </div>
      </div>

      <div className="flex justify-between text-sm text-gray-600 px-1">
        <span>{filtrati.length} prodotti · {filtrati.reduce((t, p) => t + p.quantita_totale, 0)} unità</span>
        {filtrando && <button onClick={azzera} className="underline flex items-center gap-1"><X size={14} />Togli filtri</button>}
      </div>

      {caricamento ? <p className="text-center py-12 text-gray-400">Caricamento...</p>
        : ordinati.length === 0 ? <p className="text-center py-12 bg-white rounded-lg shadow-md text-gray-500">{filtrando ? 'Nessun prodotto trovato' : vista.disponibilita === 'esauriti' ? 'Niente di esaurito 🎉' : 'Ancora nessun prodotto'}</p>
        : vista.gruppo === 'nessuno' ? <div className="bg-white rounded-lg shadow-md overflow-hidden">{ordinati.map(riga)}</div>
        : colorate.map(c => {
          const righe = ordinati.filter(p => categoriaDi(p) === c.nome);
          if (righe.length === 0) return null;
          // Mentre si cerca o si filtra i gruppi sono sempre aperti
          const aperto = filtrando || vista.aperti.includes(c.nome);
          return (
            <section key={c.nome} className="bg-white rounded-lg shadow-md overflow-hidden">
              <button onClick={() => !filtrando && alternaGruppo(c.nome)} aria-expanded={aperto} className="w-full flex items-center gap-2 px-3 py-3 text-left hover:bg-gray-50">
                {aperto ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                <span className="w-3 h-3 rounded-sm" style={{ background: c.colore }} />
                <h2 className="font-semibold text-gray-800 flex-1">{c.nome}</h2>
                <span className="text-xs text-gray-500">{righe.length} {righe.length === 1 ? 'prodotto' : 'prodotti'} · {righe.reduce((t, p) => t + p.quantita_totale, 0)} unità</span>
              </button>
              {aperto && <div className="border-t">{contenutoGruppo(righe)}</div>}
            </section>
          );
        })}
    </div>
  );
}
