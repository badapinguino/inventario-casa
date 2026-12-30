import React, { useEffect, useState } from 'react';
import { Package, TrendingDown, Calendar, AlertCircle, PackageX } from 'lucide-react';
import { api, dataIt, descrizione, giorniAllaScadenza } from '../lib/api';

function Riquadro({ titolo, icona: Icona, colore, numero, children, vuoto, extra }) {
  return (
    <section className="bg-white rounded-lg shadow-md p-5">
      <h3 className="text-lg font-bold text-gray-800 mb-3 flex items-center gap-2"><Icona className={colore} />{titolo}<span className="ml-auto text-sm font-semibold bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">{numero}</span></h3>
      {extra}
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
  const [soglia, setSoglia] = useState(2);

  const carica = async () => {
    setErrore(false);
    try {
      const [prodotti, lotti] = await Promise.all([
        api('v_inventario?select=*'),
        api('lotti?quantita=gt.0&data_scadenza=not.is.null&select=*,prodotti(nome,marca,formato,note)&order=data_scadenza.asc')
      ]);
      setDati({ prodotti, lotti: lotti.map(l => ({ ...l, giorni: giorniAllaScadenza(l.data_scadenza) })) });
    } catch (error) {
      console.error('Errore statistiche:', error);
      setErrore(true);
    }
  };

  useEffect(() => { carica(); }, []);

  if (errore) return <div className="text-center py-12"><p className="text-gray-700 mb-3">Non riesco a caricare le statistiche.</p><button onClick={carica} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Riprova</button></div>;
  if (!dati) return <div className="text-center py-12 text-gray-400">Caricamento...</div>;

  const perNome = (a, b) => a.nome.localeCompare(b.nome, 'it');
  const esauriti = dati.prodotti.filter(p => p.quantita_totale <= 0).sort(perNome);
  const inEsaurimento = dati.prodotti.filter(p => p.quantita_totale > 0 && p.quantita_totale <= soglia).sort((a, b) => a.quantita_totale - b.quantita_totale || perNome(a, b));
  const inScorta = dati.prodotti.filter(p => p.quantita_totale > 0).sort((a, b) => b.quantita_totale - a.quantita_totale || perNome(a, b));
  const scaduti = dati.lotti.filter(l => l.giorni < 0);
  const inScadenza = dati.lotti.filter(l => l.giorni >= 0);

  return (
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
      <Riquadro titolo="In esaurimento" icona={TrendingDown} colore="text-orange-600" numero={inEsaurimento.length} vuoto="Nessun prodotto sotto la soglia."
        extra={<label className="flex items-center gap-2 text-sm text-gray-600 mb-2">Mostra fino a
          <select value={soglia} onChange={e => setSoglia(Number(e.target.value))} className="px-2 py-1 border rounded-lg" aria-label="Soglia esaurimento">{[1, 2, 3, 5].map(n => <option key={n} value={n}>{n}</option>)}</select>unità</label>}>
        {inEsaurimento.map(p => <Riga key={p.prodotto_id} prodotto={p} valore={p.quantita_totale} colore="text-orange-600" />)}
      </Riquadro>
      <Riquadro titolo="Più in scorta" icona={Package} colore="text-green-600" numero={inScorta.length} vuoto="Nessuna scorta.">
        {inScorta.map(p => <Riga key={p.prodotto_id} prodotto={p} valore={p.quantita_totale} colore="text-green-600" />)}
      </Riquadro>
    </div>
  );
}
