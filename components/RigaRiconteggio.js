import React, { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import EditorLotto from './EditorLotto';
import { api, dataIt, descrizione } from '../lib/api';

// Un lotto da controllare: "Giusto", "Correggi" oppure "Non c'è più"
export default function RigaRiconteggio({ lotto, prodotto, inventarioId, ubicazioni, onSalvato }) {
  const [correggi, setCorreggi] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [errore, setErrore] = useState(false);
  const fatto = lotto.inventario_id === inventarioId;

  const salva = async (campi) => {
    setSalvando(true);
    setErrore(false);
    try {
      const righe = await api(`lotti?id_lotto=eq.${lotto.id_lotto}`, { method: 'PATCH', body: { ...campi, inventario_id: inventarioId } });
      if (righe.length === 0) throw new Error('Lotto non trovato');
      onSalvato(righe[0]);
    } catch (error) {
      console.error('Errore riconteggio:', error);
      setErrore(true);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className={`rounded-lg border p-3 ${fatto ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200'}`}>
      <div className="flex justify-between gap-3">
        <div className="min-w-0">
          {prodotto && (<><p className="font-semibold text-gray-800">{prodotto.nome}</p><p className="text-xs text-gray-500">{descrizione(prodotto)}</p></>)}
          <p className="text-sm text-gray-600">{lotto.data_scadenza ? `Scade il ${dataIt(lotto.data_scadenza)}` : 'Senza scadenza'}</p>
        </div>
        <p className="text-right shrink-0"><span className="block text-2xl font-bold text-blue-600 leading-none">{lotto.quantita}</span><span className="text-xs text-gray-500">unità</span></p>
      </div>
      {errore && <p className="text-sm text-red-700 mt-2">Non salvato. Controlla la connessione e riprova.</p>}
      {correggi ? (
        <div className="mt-3 border-t pt-3">
          <EditorLotto lotto={lotto} ubicazioni={ubicazioni} extra={{ inventario_id: inventarioId }} onAnnulla={() => setCorreggi(false)} onSalvato={(l) => { setCorreggi(false); onSalvato(l); }} />
        </div>
      ) : (
        <div className="flex gap-2 mt-3 text-sm font-medium">
          {fatto ? <span className="flex-1 py-2 text-green-700 flex items-center gap-1"><Check size={16} />Controllato</span>
            : <button onClick={() => salva({})} disabled={salvando} className="flex-1 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-1"><Check size={16} />Giusto</button>}
          <button onClick={() => setCorreggi(true)} disabled={salvando} className="flex-1 py-2 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 disabled:opacity-50 flex items-center justify-center gap-1"><Pencil size={14} />Correggi</button>
          {!fatto && <button onClick={() => salva({ quantita: 0 })} disabled={salvando} className="flex-1 py-2 border border-red-300 text-red-700 bg-white rounded-lg hover:bg-red-50 disabled:opacity-50 flex items-center justify-center gap-1"><X size={14} />Non c&apos;è più</button>}
        </div>
      )}
    </div>
  );
}
