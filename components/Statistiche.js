import React, { useEffect, useState } from 'react';
import { Package, TrendingDown, Calendar, AlertCircle, PackageX, ChevronDown, ChevronRight } from 'lucide-react';
import { api, dataIt, descrizione, giorniAllaScadenza, nomePosizione } from '../lib/api';
import { categoriaDi, categorieColorate, esaurito, quasiFinito, ultimoPezzo } from '../lib/scorte';

function Barra({ nome, valore, massimo, colore, sottile, apribile, aperta, onClick }) {
  const contenuto = (<>
    <span className={`flex justify-between gap-3 ${sottile ? 'text-xs text-gray-600' : 'text-sm text-gray-800 font-medium'}`}>
      <span className="flex items-center gap-1">{apribile && (aperta ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}{nome}</span><span className="tabular-nums">{valore}</span>
    </span>
    <span className={`block mt-1 bg-gray-100 rounded-sm ${sottile ? 'h-1.5' : 'h-3'}`}><span className="block h-full rounded-sm" style={{ width: `${massimo ? 100 * valore / massimo : 0}%`, background: colore }} /></span>
  </>);
  return onClick ? <button onClick={onClick} aria-expanded={aperta} className="block w-full text-left py-1">{contenuto}</button> : <div className="py-1">{contenuto}</div>;
}

function Grafici({ prodotti, lotti }) {
  const [misura, setMisura] = useState('prodotti');
  const [aperta, setAperta] = useState('');
  const conta = (righe) => misura === 'prodotti' ? righe.length : righe.reduce((t, p) => t + p.quantita_totale, 0);
  const disponibili = prodotti.filter(p => !esaurito(p));
  const categorie = categorieColorate(prodotti).map(c => ({ ...c, righe: disponibili.filter(p => categoriaDi(p) === c.nome) })).filter(c => c.righe.length > 0).sort((a, b) => conta(b.righe) - conta(a.righe));
  const massimo = Math.max(0, ...categorie.map(c => conta(c.righe)));
  const posizioni = Object.values(lotti.reduce((tot, l) => {
    const nome = nomePosizione(l);
    tot[nome] = tot[nome] || { nome, unita: 0, prodotti: new Set() };
    tot[nome].unita += l.quantita;
    tot[nome].prodotti.add(l.prodotto_id);
    return tot;
  }, {})).map(p => ({ nome: p.nome, valore: misura === 'prodotti' ? p.prodotti.size : p.unita })).sort((a, b) => b.valore - a.valore);
  return (
    <>
      <div className="flex gap-2 mb-4 max-w-xs">
        {[['prodotti', 'Prodotti'], ['unita', 'Unità']].map(([id, testo]) => <button key={id} onClick={() => setMisura(id)} aria-pressed={misura === id} className={`flex-1 py-1.5 text-sm rounded-lg border ${misura === id ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white'}`}>{testo}</button>)}
      </div>
      <div className="grid md:grid-cols-2 gap-6 items-start mb-6">
        <section className="bg-white rounded-lg shadow-md p-5">
          <h3 className="text-lg font-bold text-gray-800">Cosa c&apos;è</h3>
          <p className="text-xs text-gray-500 mb-2">Tocca una categoria per vedere le sottocategorie</p>
          {categorie.map(c => {
            const sotto = [...new Set(c.righe.map(p => p.sottocategoria || 'Altro'))].map(nome => ({ nome, valore: conta(c.righe.filter(p => (p.sottocategoria || 'Altro') === nome)) })).sort((a, b) => b.valore - a.valore || a.nome.localeCompare(b.nome, 'it'));
            return (
              <div key={c.nome}>
                <Barra nome={c.nome} valore={conta(c.righe)} massimo={massimo} colore={c.colore} apribile aperta={aperta === c.nome} onClick={() => setAperta(aperta === c.nome ? '' : c.nome)} />
                {aperta === c.nome && <div className="pl-5 pb-2">{sotto.map(s => <Barra key={s.nome} nome={s.nome} valore={s.valore} massimo={massimo} colore={c.colore} sottile />)}</div>}
              </div>
            );
          })}
        </section>
        <section className="bg-white rounded-lg shadow-md p-5">
          <h3 className="text-lg font-bold text-gray-800 mb-2">Dove si trova</h3>
          {posizioni.map(p => <Barra key={p.nome} nome={p.nome} valore={p.valore} massimo={posizioni[0].valore} colore="#378ADD" />)}
          {posizioni.length === 1 && <p className="text-xs text-gray-500 mt-2">Per ora è tutto in un posto solo. Se dividi l&apos;armadio in ripiani, qui vedrai cosa c&apos;è in ognuno.</p>}
        </section>
      </div>
    </>
  );
}

function Riquadro({ titolo, icona: Icona, colore, numero, children, vuoto }) {
  return (
    <section className="bg-white rounded-lg shadow-md p-5">
      <h3 className="text-lg font-bold text-gray-800 mb-3 flex items-center gap-2"><Icona className={colore} />{titolo}<span className="ml-auto text-sm font-semibold bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">{numero}</span></h3>
      {numero === 0 ? <p className="text-sm text-gray-500">{vuoto}</p> : <div className="divide-y max-h-96 overflow-y-auto pr-1">{children}</div>}
    </section>
  );
}

function Riga({ prodotto, valore, sotto, colore }) {
  return (
    <div className="flex justify-between items-center gap-3 py-2">
      <div className="min-w-0">
        <p className="text-gray-800">{prodotto.nome}</p>
        <p className="text-xs text-gray-500">{descrizione(prodotto)}</p>
      </div>
      <div className="text-right shrink-0">
        <p className={`font-bold ${colore}`}>{valore}</p>
        {sotto && <p className="text-xs text-gray-500">{sotto}</p>}
      </div>
    </div>
  );
}

const giorniTesto = (g) => g === 0 ? 'oggi' : g === 1 ? 'domani' : g === -1 ? 'da ieri' : g < 0 ? `da ${-g} giorni` : `tra ${g} giorni`;

export default function Statistiche() {
  const [dati, setDati] = useState(null);
  const [errore, setErrore] = useState(false);

  const carica = async () => {
    setErrore(false);
    try {
      const [prodotti, lotti] = await Promise.all([
        api('v_inventario?select=*'),
        api('lotti?quantita=gt.0&select=*,prodotti(nome,marca,formato,note)&order=data_scadenza.asc.nullslast')
      ]);
      setDati({ prodotti, tuttiLotti: lotti, lotti: lotti.filter(l => l.data_scadenza).map(l => ({ ...l, giorni: giorniAllaScadenza(l.data_scadenza) })) });
    } catch (error) {
      console.error('Errore statistiche:', error);
      setErrore(true);
    }
  };

  useEffect(() => { carica(); }, []);

  if (errore) return <div className="text-center py-12"><p className="text-gray-700 mb-3">Non riesco a caricare le statistiche.</p><button onClick={carica} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Riprova</button></div>;
  if (!dati) return <div className="text-center py-12 text-gray-400">Caricamento...</div>;

  const perNome = (a, b) => a.nome.localeCompare(b.nome, 'it');
  const esauriti = dati.prodotti.filter(esaurito).sort(perNome);
  const inEsaurimento = dati.prodotti.filter(p => !p.non_ricomprare && (quasiFinito(p) || ultimoPezzo(p))).sort((a, b) => (quasiFinito(b) ? 1 : 0) - (quasiFinito(a) ? 1 : 0) || perNome(a, b));
  const inScorta = dati.prodotti.filter(p => p.quantita_totale > 0).sort((a, b) => b.quantita_totale - a.quantita_totale || perNome(a, b));
  const scaduti = dati.lotti.filter(l => l.giorni < 0);
  const inScadenza = dati.lotti.filter(l => l.giorni >= 0);

  return (
    <>
    <Grafici prodotti={dati.prodotti} lotti={dati.tuttiLotti} />
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
      <Riquadro titolo="Scaduti" icona={AlertCircle} colore="text-red-600" numero={scaduti.length} vuoto="Niente di scaduto.">
        {scaduti.map(l => <Riga key={l.id_lotto} prodotto={l.prodotti} valore={dataIt(l.data_scadenza)} sotto={`${giorniTesto(l.giorni)} · ${l.quantita} unità`} colore="text-red-600" />)}
      </Riquadro>
      <Riquadro titolo="Prossime scadenze" icona={Calendar} colore="text-orange-600" numero={inScadenza.length} vuoto="Nessuna scadenza registrata.">
        {inScadenza.map(l => <Riga key={l.id_lotto} prodotto={l.prodotti} valore={dataIt(l.data_scadenza)} sotto={`${giorniTesto(l.giorni)} · ${l.quantita} unità`} colore={l.giorni <= 30 ? 'text-orange-600' : 'text-gray-700'} />)}
      </Riquadro>
      <Riquadro titolo="Esauriti" icona={PackageX} colore="text-gray-700" numero={esauriti.length} vuoto="Nessun prodotto esaurito.">
        {esauriti.map(p => <Riga key={p.prodotto_id} prodotto={p} valore="0" colore="text-gray-500" />)}
      </Riquadro>
      <Riquadro titolo="In esaurimento" icona={TrendingDown} colore="text-orange-600" numero={inEsaurimento.length} vuoto="Nessun prodotto in esaurimento.">
        {inEsaurimento.map(p => <Riga key={p.prodotto_id} prodotto={p} valore={p.quantita_totale} sotto={quasiFinito(p) ? `minimo ${p.scorta_minima}` : 'ultimo pezzo'} colore="text-orange-600" />)}
      </Riquadro>
      <Riquadro titolo="Più in scorta" icona={Package} colore="text-green-600" numero={inScorta.length} vuoto="Nessuna scorta.">
        {inScorta.map(p => <Riga key={p.prodotto_id} prodotto={p} valore={p.quantita_totale} colore="text-green-600" />)}
      </Riquadro>
    </div>
    </>
  );
}
