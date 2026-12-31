import React, { useEffect, useState } from 'react';
import { ScanLine, Plus, Search, ArrowLeft, ClipboardCheck, X } from 'lucide-react';
import RigaRiconteggio from './RigaRiconteggio';
import ScannerModal from './ScannerModal';
import { api, nomePosizione, stessaPosizione } from '../lib/api';
import { semplifica } from '../lib/riconosci';

// Lotti che contano per il riconteggio: quelli con unità e quelli già controllati in questo giro
const daContare = (lotti, inv) => lotti.filter(l => stessaPosizione(l, inv) && (l.quantita > 0 || l.inventario_id === inv.id));

export default function Riconteggio({ prodotti, onModificato }) {
  const [lotti, setLotti] = useState(null);
  const [aperti, setAperti] = useState([]);
  const [inventario, setInventario] = useState(null);
  const [errore, setErrore] = useState('');
  const [occupato, setOccupato] = useState(false);
  const [vista, setVista] = useState('mancanti');
  const [cerca, setCerca] = useState('');
  const [scanner, setScanner] = useState(null); // null | 'scan' | 'cerca'
  const [chiusura, setChiusura] = useState(false);
  const [riepilogo, setRiepilogo] = useState(null);

  const carica = async () => {
    setErrore('');
    try {
      const [righe, inventari] = await Promise.all([
        api('lotti?select=*,prodotti(nome,marca,formato,note)'),
        api('inventari?concluso_il=is.null&select=*')
      ]);
      righe.sort((a, b) => a.prodotti.nome.localeCompare(b.prodotti.nome, 'it') || (a.data_scadenza || '9').localeCompare(b.data_scadenza || '9'));
      setLotti(righe);
      setAperti(inventari);
      return righe;
    } catch (error) {
      console.error('Errore caricamento riconteggio:', error);
      setErrore('Non riesco a leggere i dati aggiornati. Controlla la connessione.');
      return null;
    }
  };

  useEffect(() => { carica(); }, []);

  if (!lotti) {
    return (
      <div className="text-center py-12">
        {errore ? (<><p className="text-gray-700 mb-3">{errore}</p><button onClick={carica} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Riprova</button></>) : <p className="text-gray-400">Caricamento...</p>}
      </div>
    );
  }

  const avvisoErrore = errore && <p className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">{errore}</p>;

  const apri = async (posizione) => {
    setOccupato(true);
    setErrore('');
    setRiepilogo(null);
    try {
      const campi = { ubicazione_principale: posizione.ubicazione_principale || '', ubicazione_dettaglio: posizione.ubicazione_dettaglio || '' };
      // Rilegge gli aperti: potrebbe averlo appena iniziato un altro telefono
      const inCorso = (await api('inventari?concluso_il=is.null&select=*')).find(i => stessaPosizione(i, campi));
      const inv = inCorso || (await api('inventari', { method: 'POST', body: campi }))[0];
      setInventario(inv);
      setVista('mancanti');
      setCerca('');
      await carica();
    } catch (error) {
      console.error('Errore apertura riconteggio:', error);
      setErrore('Non sono riuscito ad aprire il riconteggio. Riprova.');
    } finally {
      setOccupato(false);
    }
  };

  // Toglie il riconteggio aperto. I lotti non cambiano: si perde solo il segno "controllato"
  const annulla = async (inv) => {
    const fatti = lotti.filter(l => l.inventario_id === inv.id).length;
    if (!confirm(fatti === 0 ? `Annullo il riconteggio di ${nomePosizione(inv)}?` : `Annullo il riconteggio di ${nomePosizione(inv)}? Le quantità che hai già corretto restano, ma ${fatti === 1 ? 'il lotto controllato tornerà' : `i ${fatti} lotti controllati torneranno`} da controllare.`)) return;
    setOccupato(true);
    setErrore('');
    try {
      await api(`inventari?id=eq.${inv.id}`, { method: 'DELETE' });
      setChiusura(false);
      setInventario(null);
      setRiepilogo(`Riconteggio di ${nomePosizione(inv)} annullato.`);
      await carica();
    } catch (error) {
      console.error('Errore annullamento riconteggio:', error);
      setErrore('Non sono riuscito ad annullare il riconteggio. Riprova.');
    } finally {
      setOccupato(false);
    }
  };

  if (!inventario) {
    const posizioni = [];
    [...lotti, ...aperti].forEach(r => { if (!posizioni.some(p => stessaPosizione(p, r))) posizioni.push(r); });
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <h2 className="text-2xl font-bold text-gray-800">Riconteggio</h2>
        {riepilogo && <p className="bg-green-50 border border-green-200 text-green-800 rounded-lg px-3 py-2">{riepilogo}</p>}
        <p className="text-gray-600">Scegli dove sei e controlla cosa c&apos;è davvero. Ogni conferma viene salvata subito: puoi fermarti e riprendere, anche da un altro telefono.</p>
        {avvisoErrore}
        {posizioni.map(p => {
          const inCorso = aperti.find(i => stessaPosizione(i, p));
          const righe = inCorso ? daContare(lotti, inCorso) : lotti.filter(l => stessaPosizione(l, p) && l.quantita > 0);
          const fatti = inCorso ? righe.filter(l => l.inventario_id === inCorso.id).length : 0;
          return (
            <div key={nomePosizione(p)} className="bg-white rounded-lg shadow-md p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-gray-800">📍 {nomePosizione(p)}</p>
                <p className="text-sm text-gray-500">{inCorso ? `In corso: ${fatti} di ${righe.length} lotti controllati` : `${righe.length} lotti da controllare`}</p>
              </div>
              <div className="flex flex-col items-center gap-1 shrink-0">
                <button onClick={() => apri(p)} disabled={occupato} className={`w-full px-4 py-2 text-white rounded-lg disabled:opacity-50 ${inCorso ? 'bg-orange-500 hover:bg-orange-600' : 'bg-blue-600 hover:bg-blue-700'}`}>{inCorso ? 'Riprendi' : 'Inizia'}</button>
                {inCorso && <button onClick={() => annulla(inCorso)} disabled={occupato} className="px-2 py-1 text-sm text-red-700 underline disabled:opacity-50">Annulla</button>}
              </div>
            </div>
          );
        })}
        {posizioni.length === 0 && <p className="text-gray-500">Non ci sono ancora lotti registrati.</p>}
      </div>
    );
  }

  const righe = daContare(lotti, inventario);
  const fatti = righe.filter(l => l.inventario_id === inventario.id);
  const mancanti = righe.filter(l => l.inventario_id !== inventario.id);
  const parole = semplifica(cerca).split(' ').filter(Boolean);
  const visibili = (vista === 'mancanti' ? mancanti : fatti).filter(l => {
    const testo = semplifica(`${l.prodotti.nome} ${l.prodotti.marca || ''} ${l.prodotti.formato || ''}`);
    return parole.every(p => testo.includes(p));
  });

  const aggiornaLotto = (nuovo) => {
    setLotti(prev => prev.map(l => l.id_lotto === nuovo.id_lotto ? { ...l, ...nuovo } : l));
    onModificato();
  };

  const preparaChiusura = async () => {
    setOccupato(true);
    if (await carica()) setChiusura(true);
    setOccupato(false);
  };

  const concludi = async (azzera) => {
    if (azzera && !confirm(`Porto a 0 ${mancanti.length === 1 ? 'il lotto non controllato' : `i ${mancanti.length} lotti non controllati`}?`)) return;
    setOccupato(true);
    setErrore('');
    try {
      let azzerati = 0;
      if (azzera) {
        // La condizione su inventario_id protegge i lotti confermati nel frattempo da un altro telefono
        const ids = mancanti.map(l => l.id_lotto).join(',');
        azzerati = (await api(`lotti?id_lotto=in.(${ids})&or=(inventario_id.is.null,inventario_id.neq.${inventario.id})`, { method: 'PATCH', body: { quantita: 0, inventario_id: inventario.id } })).length;
      }
      await api(`inventari?id=eq.${inventario.id}`, { method: 'PATCH', body: { concluso_il: new Date().toISOString() } });
      onModificato();
      setRiepilogo(`✓ Riconteggio di ${nomePosizione(inventario)} concluso: ${fatti.length} lotti controllati${azzerati ? `, ${azzerati} portati a 0` : ''}${!azzera && mancanti.length ? `, ${mancanti.length} lasciati com'erano` : ''}.`);
      setChiusura(false);
      setInventario(null);
      await carica();
    } catch (error) {
      console.error('Errore conclusione riconteggio:', error);
      await carica();
      setErrore('Non sono riuscito a concludere il riconteggio. Riprova.');
    } finally {
      setOccupato(false);
    }
  };

  if (chiusura) {
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <h2 className="text-2xl font-bold text-gray-800">Concludi il riconteggio</h2>
        {avvisoErrore}
        {mancanti.length === 0 ? <p className="text-gray-700">Hai controllato tutti i {fatti.length} lotti.</p> : (
          <>
            <p className="text-gray-700">Hai controllato {fatti.length} lotti su {righe.length}. Questi {mancanti.length} non li hai confermati:</p>
            <ul className="bg-white rounded-lg shadow-md divide-y max-h-72 overflow-y-auto">
              {mancanti.map(l => <li key={l.id_lotto} className="px-3 py-2 flex justify-between gap-3 text-sm"><span>{l.prodotti.nome} <span className="text-gray-500">{[l.prodotti.marca, l.prodotti.formato].filter(Boolean).join(' · ')}</span></span><span className="font-semibold shrink-0">{l.quantita} unità</span></li>)}
            </ul>
          </>
        )}
        <button onClick={() => { setErrore(''); setChiusura(false); }} disabled={occupato} className="w-full px-4 py-3 border bg-white rounded-lg hover:bg-gray-50 disabled:opacity-50">Continua a contare</button>
        {mancanti.length > 0 && <button onClick={() => concludi(true)} disabled={occupato} className="w-full px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">Non ci sono più: portali a 0 e concludi</button>}
        <button onClick={() => concludi(false)} disabled={occupato} className="w-full px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50">{mancanti.length ? 'Lasciali come sono e concludi' : 'Concludi'}</button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <button onClick={() => { setInventario(null); carica(); }} className="text-sm text-gray-600 flex items-center gap-1 hover:underline"><ArrowLeft size={16} />Cambia posizione</button>
      <div className="bg-white rounded-lg shadow-md p-4 space-y-3">
        <div className="flex justify-between items-baseline gap-3"><h2 className="font-bold text-gray-800">📍 {nomePosizione(inventario)}</h2><span className="font-semibold text-gray-700 shrink-0">{fatti.length} di {righe.length}</span></div>
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden"><div className="h-full bg-green-600 transition-all" style={{ width: `${righe.length ? 100 * fatti.length / righe.length : 0}%` }} /></div>
        <div className="flex gap-2">
          <button onClick={() => setScanner('scan')} className="flex-1 px-3 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center justify-center gap-2 font-medium"><ScanLine size={20} />Scansiona</button>
          <button onClick={() => setScanner('cerca')} className="flex-1 px-3 py-3 border rounded-lg hover:bg-gray-50 flex items-center justify-center gap-2"><Plus size={18} />Non in lista</button>
        </div>
      </div>
      {avvisoErrore}
      <div className="flex gap-2">
        {[['mancanti', `Da controllare (${mancanti.length})`], ['fatti', `Controllati (${fatti.length})`]].map(([id, testo]) => (
          <button key={id} onClick={() => setVista(id)} className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium ${vista === id ? 'bg-blue-600 text-white' : 'bg-white border text-gray-700'}`}>{testo}</button>
        ))}
      </div>
      <div className="relative">
        <Search size={16} className="absolute left-3 top-3 text-gray-400" />
        <input type="text" placeholder="Cerca in questa lista" value={cerca} onChange={e => setCerca(e.target.value)} className="w-full pl-9 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
      </div>
      <div className="space-y-3">
        {visibili.map(l => <RigaRiconteggio key={l.id_lotto} lotto={l} prodotto={l.prodotti} inventarioId={inventario.id} ubicazioni={lotti} onSalvato={aggiornaLotto} />)}
        {visibili.length === 0 && <p className="text-center text-gray-500 py-6">{cerca ? 'Nessun risultato in questa lista' : vista === 'mancanti' ? 'Tutto controllato! 🎉' : 'Ancora niente'}</p>}
      </div>
      <button onClick={preparaChiusura} disabled={occupato} className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2 font-medium"><ClipboardCheck size={20} />Concludi riconteggio</button>
      <button onClick={() => annulla(inventario)} disabled={occupato} className="w-full px-4 py-2 border border-red-300 text-red-700 bg-white rounded-lg hover:bg-red-50 disabled:opacity-50 flex items-center justify-center gap-2 text-sm"><X size={16} />Annulla riconteggio</button>
      {scanner && <ScannerModal prodotti={prodotti} inventario={inventario} iniziaDa={scanner} onClose={(modificato) => { setScanner(null); if (modificato) { onModificato(); carica(); } }} />}
    </div>
  );
}
