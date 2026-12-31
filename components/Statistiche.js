import React, { useEffect, useState } from 'react';
import { Package, PackageX, TrendingDown, AlertCircle, CalendarClock, X } from 'lucide-react';
import { api, dataIt, descrizione, giorniAllaScadenza, nomePosizione } from '../lib/api';
import { categoriaDi, categorieColorate, COLORE_BASE, COLORE_DUE, esaurito, quasiFinito, ultimoPezzo } from '../lib/scorte';

const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
// "In esaurimento" = sotto la scorta minima stimata, oppure ultimo pezzo rimasto
const inEsaurimento = (p) => !p.non_ricomprare && (quasiFinito(p) || ultimoPezzo(p));
const STATI = [
  { id: 'esauriti', nome: 'Esauriti', colore: '#dc3c3d', regola: esaurito },
  { id: 'esaurimento', nome: 'In esaurimento', colore: '#fbb315', regola: inEsaurimento },
  { id: 'scorta', nome: 'A posto', colore: '#0aac23', regola: (p) => !esaurito(p) && !inEsaurimento(p) }
];
const NOMI_FILTRI = { categoria: 'Categoria', sottocategoria: 'Sottocategoria', marca: 'Marca', posizione: 'Posizione' };
const marcaDi = (p) => p.marca || 'Senza marca';
const sottoDi = (p) => p.sottocategoria || 'Altro';
const somma = (righe, campo) => righe.reduce((t, r) => t + r[campo], 0);
const perNome = (a, b) => a.nome.localeCompare(b.nome, 'it');
const giorniTesto = (g) => g === 0 ? 'oggi' : g === 1 ? 'domani' : g === -1 ? 'da ieri' : g < 0 ? `da ${-g} giorni` : `tra ${g} giorni`;
const chiaveMese = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// Mesi consecutivi a partire da oggi (scarto 0) in avanti o indietro
function elencoMesi(da, quanti) {
  const oggi = new Date();
  return Array.from({ length: quanti }, (_, i) => {
    const d = new Date(oggi.getFullYear(), oggi.getMonth() + da + i, 1);
    return { chiave: chiaveMese(d), nome: MESI[d.getMonth()], anno: d.getFullYear() };
  });
}

function Scheda({ titolo, sotto, children, larga }) {
  return (
    <section className={`bg-white rounded-lg shadow-md p-4 min-w-0 ${larga ? 'md:col-span-2' : ''}`}>
      <h3 className="font-bold text-gray-800">{titolo}</h3>
      {sotto && <p className="text-xs text-gray-500">{sotto}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Numero({ icona: Icona, nome, valore, sotto, allarme, onClick }) {
  return (
    <button onClick={onClick} className="bg-white rounded-lg shadow-md p-3 sm:p-4 text-left hover:bg-gray-50 flex flex-col justify-start">
      <span className="flex items-center gap-1.5 text-xs sm:text-sm text-gray-600"><Icona size={16} className={allarme ? 'text-red-600' : 'text-gray-500'} />{nome}</span>
      <span className="block text-3xl font-bold text-gray-900 mt-1">{valore}</span>
      <span className="block text-xs text-gray-500">{sotto}</span>
    </button>
  );
}

// Barre orizzontali in ordine di grandezza. Toccandone una si filtra tutto il cruscotto
function Barre({ voci, scelto, onScegli }) {
  const massimo = Math.max(1, ...voci.map(v => v.valore));
  if (voci.length === 0) return <p className="text-sm text-gray-500">Niente da mostrare con questi filtri.</p>;
  return (
    <div className="-my-1">
      {voci.map(v => {
        const contenuto = (<>
          <span className="flex justify-between gap-3 text-sm text-gray-800"><span className="truncate">{v.nome}</span><span className="font-semibold tabular-nums">{v.valore}</span></span>
          <span className="block h-2.5 mt-1"><span className="block h-full rounded-r" style={{ width: `${100 * v.valore / massimo}%`, minWidth: v.valore ? 3 : 0, background: v.colore || COLORE_BASE }} /></span>
        </>);
        const stile = `block w-full text-left py-1.5 px-1 rounded ${scelto && scelto !== v.nome ? 'opacity-40' : ''}`;
        return v.fissa ? <div key={v.id || v.nome} className={stile}>{contenuto}</div>
          : <button key={v.nome} onClick={() => onScegli(v.nome)} aria-pressed={scelto === v.nome} className={`${stile} hover:bg-gray-50`}>{contenuto}</button>;
      })}
    </div>
  );
}

// Colonne verticali, anche affiancate. serie: [{ nome, colore }], voci: [{ nome, sotto, valori, onClick }]
function Colonne({ voci, serie, scelta }) {
  const massimo = Math.max(1, ...voci.flatMap(v => v.valori));
  return (
    <div>
      <div className="flex items-end border-b border-gray-300">
        {voci.map(v => {
          const testo = `${v.titolo}: ${v.valori.map((n, i) => `${n} ${serie[i].nome}`).join(', ')}`;
          const colonne = v.valori.map((n, i) => (
            <span key={serie[i].nome} className="flex-1 max-w-[24px] flex flex-col items-center justify-end h-full">
              {n > 0 && <span className="text-xs font-semibold text-gray-700 leading-tight">{n}</span>}
              <span className="block w-full rounded-t" style={{ height: n > 0 ? Math.max(3, 88 * n / massimo) : 0, background: v.colore || serie[i].colore }} />
            </span>
          ));
          const stile = `flex-1 min-w-0 h-28 px-0.5 flex items-end justify-center gap-0.5 ${scelta && scelta !== v.id ? 'opacity-40' : ''}`;
          return v.onClick && v.valori.some(n => n > 0)
            ? <button key={v.id} onClick={v.onClick} aria-pressed={scelta === v.id} title={testo} aria-label={testo} className={`${stile} hover:bg-gray-50`}>{colonne}</button>
            : <div key={v.id} title={testo} role="img" aria-label={testo} className={stile}>{colonne}</div>;
        })}
      </div>
      <div className="flex" aria-hidden="true">{voci.map(v => <span key={v.id} className="flex-1 min-w-0 text-center text-[11px] leading-tight text-gray-500 pt-1">{v.nome}{v.sotto && <span className="block">{v.sotto}</span>}</span>)}</div>
    </div>
  );
}

function Riga({ prodotto, valore, sotto }) {
  return (
    <div className="flex justify-between items-center gap-3 py-2">
      <div className="min-w-0"><p className="text-gray-800 text-sm">{prodotto.nome}</p><p className="text-xs text-gray-500">{descrizione(prodotto)}</p></div>
      <div className="text-right shrink-0"><p className="font-bold text-gray-800">{valore}</p>{sotto && <p className="text-xs text-gray-500">{sotto}</p>}</div>
    </div>
  );
}

function Riquadro({ id, titolo, icona: Icona, colore, righe, vuoto, extra }) {
  return (
    <section id={`elenco-${id}`} className="bg-white rounded-lg shadow-md p-4 min-w-0 scroll-mt-4">
      <h3 className="font-bold text-gray-800 flex items-center gap-2"><Icona size={20} className={colore} />{titolo}<span className="ml-auto text-sm font-semibold bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">{righe.length}</span></h3>
      {extra}
      {righe.length === 0 ? <p className="text-sm text-gray-500 mt-2">{vuoto}</p> : <div className="mt-1 divide-y max-h-72 overflow-y-auto pr-1">{righe.map(r => <Riga key={r.id} {...r} />)}</div>}
    </section>
  );
}

export default function Statistiche() {
  const [dati, setDati] = useState(null);
  const [errore, setErrore] = useState(false);
  const [misura, setMisura] = useState('unita');
  const [filtro, setFiltro] = useState({});
  const [mese, setMese] = useState(''); // '' = tutte le scadenze

  const carica = async () => {
    setErrore(false);
    try {
      const mesi = elencoMesi(-5, 6);
      const [prodotti, lotti, movimenti] = await Promise.all([
        api('v_inventario?select=*'),
        api('lotti?quantita=gt.0&select=*&order=data_scadenza.asc.nullslast'),
        api(`v_movimenti_mese?mese=gte.${mesi[0].chiave}&select=*`)
      ]);
      setDati({ prodotti, lotti, movimenti });
    } catch (error) {
      console.error('Errore statistiche:', error);
      setErrore(true);
    }
  };

  useEffect(() => { carica(); }, []);

  if (errore) return <div className="text-center py-12"><p className="text-gray-700 mb-3">Non riesco a caricare le statistiche.</p><button onClick={carica} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Riprova</button></div>;
  if (!dati) return <div className="text-center py-12 text-gray-400">Caricamento...</div>;

  const perId = new Map(dati.prodotti.map(p => [p.prodotto_id, p]));
  const passa = (p, escluso) => (escluso === 'categoria' || !filtro.categoria || categoriaDi(p) === filtro.categoria)
    && (escluso === 'sottocategoria' || escluso === 'categoria' || !filtro.sottocategoria || sottoDi(p) === filtro.sottocategoria)
    && (escluso === 'marca' || !filtro.marca || marcaDi(p) === filtro.marca);
  // Ogni grafico ignora il proprio filtro, così restano visibili anche le altre voci
  const lottiPer = (escluso) => dati.lotti.map(l => ({ ...l, p: perId.get(l.prodotto_id) })).filter(l => l.p && passa(l.p, escluso) && (escluso === 'posizione' || !filtro.posizione || nomePosizione(l) === filtro.posizione));
  const raggruppa = (lotti, nomeDi) => {
    const gruppi = {};
    lotti.forEach(l => { const n = nomeDi(l); gruppi[n] = gruppi[n] || { nome: n, unita: 0, ids: new Set() }; gruppi[n].unita += l.quantita; gruppi[n].ids.add(l.prodotto_id); });
    return Object.values(gruppi).map(g => ({ nome: g.nome, valore: misura === 'unita' ? g.unita : g.ids.size })).sort((a, b) => b.valore - a.valore || perNome(a, b));
  };

  const lotti = lottiPer();
  const inPosizione = new Set(lotti.map(l => l.prodotto_id));
  const prodotti = dati.prodotti.filter(p => passa(p) && (!filtro.posizione || inPosizione.has(p.prodotto_id)));
  const unitaDi = (id) => somma(lotti.filter(l => l.prodotto_id === id), 'quantita');

  const colori = Object.fromEntries(categorieColorate(dati.prodotti).map(c => [c.nome, c.colore]));
  const categorie = raggruppa(lottiPer('categoria'), l => categoriaDi(l.p)).map(v => ({ ...v, colore: colori[v.nome] }));
  const sottocategorie = filtro.categoria ? raggruppa(lottiPer('sottocategoria'), l => sottoDi(l.p)).map(v => ({ ...v, colore: colori[filtro.categoria] })) : [];
  const tutteMarche = raggruppa(lottiPer('marca'), l => marcaDi(l.p));
  const marche = tutteMarche.filter((m, i) => i < 8 || m.nome === filtro.marca);
  const posizioni = raggruppa(lottiPer('posizione'), nomePosizione);

  const conScadenza = lotti.filter(l => l.data_scadenza).map(l => ({ ...l, giorni: giorniAllaScadenza(l.data_scadenza) }));
  const senzaScadenza = lotti.length - conScadenza.length;
  const scaduti = conScadenza.filter(l => l.giorni < 0);
  const futuri = conScadenza.filter(l => l.giorni >= 0);
  const entro90 = futuri.filter(l => l.giorni <= 90);
  const mesi = elencoMesi(0, 12);
  const meseDi = (l) => l.giorni < 0 ? 'scaduti' : mesi.some(m => m.chiave === l.data_scadenza.slice(0, 7)) ? l.data_scadenza.slice(0, 7) : 'oltre';

  const vai = (id) => document.getElementById(`elenco-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const scegliMese = (chiave) => {
    if (chiave === 'scaduti') { vai('scaduti'); return; }
    setMese(mese === chiave ? '' : chiave);
    vai('scadenze');
  };
  const filtra = (campo, valore) => {
    const nuovo = { ...filtro, [campo]: filtro[campo] === valore ? '' : valore };
    if (campo === 'categoria') nuovo.sottocategoria = '';
    setFiltro(nuovo);
  };

  const colonneScadenze = [{ chiave: 'scaduti', nome: 'già', sotto: 'scad.', titolo: 'Già scaduti', colore: '#dc3c3d' }, ...mesi.map((m, i) => ({ chiave: m.chiave, nome: m.nome, sotto: i === 0 || m.nome === 'gen' ? `'${String(m.anno).slice(2)}` : '', titolo: `${m.nome} ${m.anno}` })), { chiave: 'oltre', nome: 'oltre', titolo: 'Oltre un anno' }]
    .map(m => ({ id: m.chiave, nome: m.nome, sotto: m.sotto, titolo: m.titolo, colore: m.colore, valori: [somma(conScadenza.filter(l => meseDi(l) === m.chiave), 'quantita')], onClick: () => scegliMese(m.chiave) }));

  const ids = new Set(prodotti.map(p => p.prodotto_id));
  const movimenti = dati.movimenti.filter(m => ids.has(m.prodotto_id));
  const colonneMovimenti = elencoMesi(-5, 6).map(m => { const r = movimenti.filter(x => x.mese === m.chiave); return { id: m.chiave, nome: m.nome, titolo: `${m.nome} ${m.anno}`, valori: [somma(r, 'comprate'), somma(r, 'prese')] }; });
  const consumati = prodotti.map(p => ({ nome: [p.nome, p.marca && !p.nome.toLowerCase().includes(p.marca.toLowerCase()) && p.marca, p.formato].filter(Boolean).join(' · '), valore: somma(movimenti.filter(m => m.prodotto_id === p.prodotto_id), 'prese'), fissa: true, id: p.prodotto_id })).filter(v => v.valore > 0).sort((a, b) => b.valore - a.valore || perNome(a, b)).slice(0, 6);

  const stati = STATI.map(s => ({ ...s, righe: prodotti.filter(s.regola) }));

  const [finiti, inFinire] = [stati[0].righe, stati[1].righe];
  const rigaProdotto = (p, sotto = '') => ({ id: p.prodotto_id, prodotto: p, valore: esaurito(p) ? 0 : unitaDi(p.prodotto_id), sotto });
  const rigaLotto = (l) => ({ id: l.id_lotto, prodotto: l.p, valore: dataIt(l.data_scadenza), sotto: `${giorniTesto(l.giorni)} · ${l.quantita} unità` });
  const durata = (p) => p.consumo_mensile > 0 ? `dura circa ${(p.quantita_totale / p.consumo_mensile).toFixed(1).replace('.', ',')} mesi` : '';
  const righeFiniti = [...finiti].sort(perNome).map(p => rigaProdotto(p, p.non_ricomprare ? 'non lo ricompri' : ''));
  const righeInFinire = [...inFinire].sort((a, b) => (quasiFinito(b) ? 1 : 0) - (quasiFinito(a) ? 1 : 0) || perNome(a, b)).map(p => rigaProdotto(p, p.quantita_totale === 1 ? 'ultimo pezzo' : `sotto il minimo di ${p.scorta_minima}`));
  const righeScorta = prodotti.filter(p => !esaurito(p)).map(p => rigaProdotto(p, durata(p))).sort((a, b) => b.valore - a.valore || perNome(a.prodotto, b.prodotto));
  const meseScelto = colonneScadenze.find(c => c.id === mese);
  const righeFuture = (mese ? futuri.filter(l => meseDi(l) === mese) : futuri).map(rigaLotto);

  const attivi = Object.entries(filtro).filter(([, v]) => v);
  const etichettaMisura = misura === 'unita' ? 'unità' : 'prodotti';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex border rounded-lg overflow-hidden bg-white">
          {[['unita', 'Unità'], ['prodotti', 'Prodotti']].map(([id, testo]) => <button key={id} onClick={() => setMisura(id)} aria-pressed={misura === id} className={`px-4 py-2 text-sm font-medium ${misura === id ? 'bg-blue-600 text-white' : 'text-gray-700'}`}>{testo}</button>)}
        </div>
        {attivi.length === 0 ? <p className="text-xs text-gray-500">Tocca una barra per filtrare tutto</p>
          : attivi.map(([campo, valore]) => <button key={campo} onClick={() => filtra(campo, valore)} className="px-3 py-2 text-sm bg-blue-50 text-blue-800 border border-blue-300 rounded-lg flex items-center gap-1" title={`Togli il filtro ${NOMI_FILTRI[campo]}`}>{valore}<X size={14} /></button>)}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Numero icona={Package} nome="In casa" valore={somma(lotti, 'quantita')} sotto={`unità di ${inPosizione.size} prodotti`} onClick={() => vai('scorta')} />
        <Numero icona={PackageX} nome="Esauriti" valore={finiti.length} sotto="prodotti finiti" onClick={() => vai('esauriti')} />
        <Numero icona={TrendingDown} nome="In esaurimento" valore={inFinire.length} sotto="prodotti che stanno finendo" onClick={() => vai('esaurimento')} />
        <Numero icona={AlertCircle} allarme={scaduti.length > 0} nome="Unità scadute" valore={somma(scaduti, 'quantita')} sotto={entro90.length ? `altre ${somma(entro90, 'quantita')} entro 3 mesi` : 'nessun\'altra entro 3 mesi'} onClick={() => vai('scaduti')} />
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
        <Riquadro id="scaduti" titolo="Scaduti" icona={AlertCircle} colore="text-red-600" righe={scaduti.map(rigaLotto)} vuoto="Niente di scaduto." />
        <Riquadro id="scadenze" titolo="Prossime scadenze" icona={CalendarClock} colore="text-orange-600" righe={righeFuture} vuoto="Nessuna scadenza registrata."
          extra={meseScelto && <button onClick={() => setMese('')} className="mt-2 px-2.5 py-1 text-xs bg-blue-50 text-blue-800 border border-blue-300 rounded-lg flex items-center gap-1">Solo {meseScelto.titolo.toLowerCase()}<X size={12} /></button>} />
        <Riquadro id="esauriti" titolo="Esauriti" icona={PackageX} colore="text-gray-700" righe={righeFiniti} vuoto="Nessun prodotto esaurito." />
        <Riquadro id="esaurimento" titolo="In esaurimento" icona={TrendingDown} colore="text-orange-600" righe={righeInFinire} vuoto="Niente sta per finire." />
        <Riquadro id="scorta" titolo="Più in scorta" icona={Package} colore="text-green-600" righe={righeScorta} vuoto="Nessuna scorta." />
        <Scheda titolo="Stato delle scorte" sotto={`${prodotti.length} prodotti. Tocca per vedere quali`}>
          <div className="flex gap-0.5 h-7 mb-3">
            {stati.filter(s => s.righe.length > 0).map(s => <button key={s.id} onClick={() => vai(s.id)} title={`${s.nome}: ${s.righe.length}`} aria-label={`${s.nome}: ${s.righe.length} prodotti`} className="rounded min-w-[8px]" style={{ flex: s.righe.length, background: s.colore }} />)}
          </div>
          <div className="grid gap-1">
            {stati.map(s => <button key={s.id} onClick={() => vai(s.id)} className="flex items-center gap-2 px-2 py-1.5 rounded text-sm text-left hover:bg-gray-50"><span className="w-3 h-3 rounded-sm shrink-0" style={{ background: s.colore }} /><span className="flex-1 text-gray-700">{s.nome}</span><span className="font-bold text-gray-900 tabular-nums">{s.righe.length}</span></button>)}
          </div>
        </Scheda>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
        <Scheda titolo="Quando scadono" sotto="Unità per mese. Tocca una colonna per vedere solo quel mese" larga>
          {conScadenza.length ? <Colonne voci={colonneScadenze} serie={[{ nome: 'unità', colore: COLORE_BASE }]} scelta={mese} /> : <p className="text-sm text-gray-500">Nessuna scadenza registrata con questi filtri.</p>}
          {senzaScadenza > 0 && <p className="text-xs text-gray-600 mt-3">{senzaScadenza} lotti su {lotti.length} non hanno una scadenza registrata, quindi qui non compaiono.</p>}
        </Scheda>

        <Scheda titolo="Cosa c'è" sotto={`${etichettaMisura} per categoria`}>
          <Barre voci={categorie} scelto={filtro.categoria} onScegli={(n) => filtra('categoria', n)} />
          {filtro.categoria && <div className="mt-4 pt-3 border-t"><p className="text-xs text-gray-500 mb-2">Dentro {filtro.categoria}</p><Barre voci={sottocategorie} scelto={filtro.sottocategoria} onScegli={(n) => filtra('sottocategoria', n)} /></div>}
        </Scheda>

        <Scheda titolo="Marche" sotto={`${etichettaMisura} delle marche più presenti`}>
          <Barre voci={marche} scelto={filtro.marca} onScegli={(n) => filtra('marca', n)} />
          {tutteMarche.length > marche.length && <p className="text-xs text-gray-500 mt-3">Altre {tutteMarche.length - marche.length} marche: {somma(tutteMarche.filter(m => !marche.includes(m)), 'valore')} {etichettaMisura}</p>}
        </Scheda>

        <div className="space-y-4 min-w-0">
          <Scheda titolo="Acquisti e consumi" sotto="Unità negli ultimi 6 mesi">
            {movimenti.length === 0 ? <p className="text-sm text-gray-600">Si riempie da solo: conta quello che aggiungi e quello che togli con &quot;Preso&quot;.</p> : (<>
              <div className="flex gap-4 text-xs text-gray-600 mb-2">{[['Comprate', COLORE_BASE], ['Prese', COLORE_DUE]].map(([n, c]) => <span key={n} className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: c }} />{n}</span>)}</div>
              <Colonne voci={colonneMovimenti} serie={[{ nome: 'comprate', colore: COLORE_BASE }, { nome: 'prese', colore: COLORE_DUE }]} />
              {consumati.length > 0 && <div className="mt-4 pt-3 border-t"><p className="text-xs text-gray-500 mb-2">I più consumati</p><Barre voci={consumati.map(v => ({ ...v, colore: COLORE_DUE }))} /></div>}
            </>)}
          </Scheda>
          <Scheda titolo="Dove si trova" sotto={posizioni.length > 1 ? `${etichettaMisura} per posizione` : ''}>
            {posizioni.length === 1 && !filtro.posizione ? <p className="text-sm text-gray-700">Tutto in {posizioni[0].nome}. Se dividi l&apos;armadio in ripiani, qui vedrai cosa c&apos;è in ognuno.</p>
              : <Barre voci={posizioni} scelto={filtro.posizione} onScegli={(n) => filtra('posizione', n)} />}
          </Scheda>
        </div>
      </div>
    </div>
  );
}
