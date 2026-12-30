import React, { useState } from 'react';
import { Save, Trash2 } from 'lucide-react';
import SmartDropdown from './SmartDropdown';
import { api, valoriUnici } from '../lib/api';

export function CampoQuantita({ valore, onChange, minimo = 0 }) {
  const n = parseInt(valore) || 0;
  return (
    <div className="flex items-center border border-gray-300 rounded-lg w-fit">
      <button onClick={() => onChange(Math.max(minimo, n - 1))} className="px-5 py-2 hover:bg-gray-100 text-xl font-bold" aria-label="Diminuisci">−</button>
      <input type="number" inputMode="numeric" min={minimo} value={valore} onFocus={e => e.target.select()} onChange={e => onChange(e.target.value)} className="w-20 px-2 py-2 text-center text-lg border-x border-gray-300 outline-none" aria-label="Quantità" />
      <button onClick={() => onChange(n + 1)} className="px-5 py-2 hover:bg-gray-100 text-xl font-bold" aria-label="Aumenta">+</button>
    </div>
  );
}

// Modifica quantità, scadenza e posizione di un lotto. "extra" sono campi salvati insieme (es. il riconteggio in corso)
export default function EditorLotto({ lotto, ubicazioni, extra = {}, onSalvato, onElimina, onAnnulla }) {
  const [dati, setDati] = useState({
    quantita: lotto.quantita,
    data_scadenza: lotto.data_scadenza || '',
    ubicazione_principale: lotto.ubicazione_principale || '',
    ubicazione_dettaglio: lotto.ubicazione_dettaglio || ''
  });
  const [salvando, setSalvando] = useState(false);
  const [esito, setEsito] = useState(null);
  const cambia = (campi) => { setDati({ ...dati, ...campi }); setEsito(null); };
  const quantitaValida = /^\d+$/.test(String(dati.quantita));

  const salva = async () => {
    setSalvando(true);
    setEsito(null);
    try {
      const righe = await api(`lotti?id_lotto=eq.${lotto.id_lotto}`, {
        method: 'PATCH',
        body: {
          quantita: parseInt(dati.quantita),
          data_scadenza: dati.data_scadenza || null,
          ubicazione_principale: dati.ubicazione_principale || null,
          ubicazione_dettaglio: dati.ubicazione_dettaglio || null,
          ...extra
        }
      });
      if (righe.length === 0) throw new Error('Lotto non trovato');
      setEsito({ ok: true, testo: '✓ Salvato' });
      onSalvato(righe[0]);
    } catch (error) {
      console.error('Errore modifica lotto:', error);
      setEsito({ ok: false, testo: 'Non salvato. Controlla la connessione e riprova.' });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-3">
      <CampoQuantita valore={dati.quantita} onChange={quantita => cambia({ quantita })} />
      <div>
        <label className="block text-sm font-medium mb-1">Scadenza</label>
        <input type="date" value={dati.data_scadenza} onChange={e => cambia({ data_scadenza: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" aria-label="Scadenza del lotto" />
      </div>
      <SmartDropdown label="Ubicazione Principale" value={dati.ubicazione_principale} onChange={v => cambia({ ubicazione_principale: v })} options={valoriUnici(ubicazioni, 'ubicazione_principale')} />
      <SmartDropdown label="Ubicazione Dettaglio" value={dati.ubicazione_dettaglio} onChange={v => cambia({ ubicazione_dettaglio: v })} options={valoriUnici(ubicazioni.filter(u => !dati.ubicazione_principale || u.ubicazione_principale === dati.ubicazione_principale), 'ubicazione_dettaglio')} />
      {esito && <p className={`text-sm font-medium ${esito.ok ? 'text-green-700' : 'text-red-700'}`}>{esito.testo}</p>}
      <div className="flex gap-2">
        {onAnnulla && <button onClick={onAnnulla} disabled={salvando} className="flex-1 px-3 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50">Annulla</button>}
        <button onClick={salva} disabled={salvando || !quantitaValida} className="flex-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2 font-medium"><Save size={16} />{salvando ? 'Salvo...' : 'Salva'}</button>
        {onElimina && <button onClick={onElimina} disabled={salvando} className="p-2 text-red-600 hover:bg-red-50 rounded" title="Elimina lotto"><Trash2 size={20} /></button>}
      </div>
    </div>
  );
}
