import React, { useEffect, useRef, useState } from 'react';
import { estraiFormato, semplifica } from '../lib/riconosci';

const UNITA = ['ml', 'L', 'g', 'kg', 'pz', 'fogli', 'rotoli', 'capsule', 'pastiglie', 'bustine', 'lavaggi'];
const ATTACCATE = ['ml', 'L', 'g', 'kg'];
const ALTRO = 'altro';

function scomponi(testo) {
  const m = (testo || '').trim().match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)$/);
  const unita = m && UNITA.find(u => u.toLowerCase() === m[2].toLowerCase());
  if (unita) return { numero: m[1], unita, libero: '' };
  return testo ? { numero: '', unita: ALTRO, libero: testo } : { numero: '', unita: 'ml', libero: '' };
}

const componi = ({ numero, unita, libero }) => {
  if (unita === ALTRO) return libero;
  const n = numero.replace(',', '.');
  return Number(n) > 0 ? `${n}${ATTACCATE.includes(unita) ? '' : ' '}${unita}` : '';
};

// Formato come numero + unità. Sotto propone solo i formati già usati per prodotti dello stesso tipo
export default function CampoFormato({ value, onChange, prodotti, categoria, sottocategoria }) {
  const [campi, setCampi] = useState(() => scomponi(value));
  const inviato = useRef(value || '');

  // Se il valore cambia da fuori (compilazione automatica) aggiorna i campi
  useEffect(() => {
    if ((value || '') !== inviato.current) {
      inviato.current = value || '';
      setCampi(scomponi(value));
    }
  }, [value]);

  const invia = (nuovi) => {
    setCampi(nuovi);
    const testo = componi(nuovi);
    inviato.current = testo;
    onChange(testo);
  };

  // Uscendo dal campo uniforma la scrittura: 1500 ml diventa 1.5L, 0,5 L diventa 500ml
  const uniforma = () => {
    const testo = componi(campi);
    const pulito = campi.unita === ALTRO ? testo.trim() : estraiFormato(testo) || testo;
    if (pulito !== testo) invia(scomponi(pulito));
  };

  const simili = prodotti.filter(p => p.formato && (sottocategoria ? p.sottocategoria === sottocategoria : categoria && p.categoria === categoria));
  const conteggi = simili.reduce((tot, p) => ({ ...tot, [p.formato]: (tot[p.formato] || 0) + 1 }), {});
  const proposte = Object.keys(conteggi).filter(f => /\d/.test(f) && semplifica(f) !== semplifica(value)).sort((a, b) => conteggi[b] - conteggi[a]).slice(0, 5);

  return (
    <div>
      <label className="block text-sm font-medium mb-1">Formato</label>
      <div className="flex gap-2">
        {campi.unita === ALTRO
          ? <input type="text" value={campi.libero} onChange={e => invia({ ...campi, libero: e.target.value })} onBlur={uniforma} placeholder="es. 6x1.5L, flacone" className="flex-1 min-w-0 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" aria-label="Formato" />
          : <input type="text" inputMode="decimal" value={campi.numero} onChange={e => invia({ ...campi, numero: e.target.value.replace(/[^\d.,]/g, '') })} onBlur={uniforma} placeholder="Quanto" className="flex-1 min-w-0 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" aria-label="Formato" />}
        <select value={campi.unita} onChange={e => invia({ ...campi, unita: e.target.value, libero: e.target.value === ALTRO ? componi(campi) : '' })} className="w-32 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" aria-label="Unità di misura">
          {UNITA.map(u => <option key={u} value={u}>{u}</option>)}
          <option value={ALTRO}>altro...</option>
        </select>
      </div>
      {proposte.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{proposte.map(f => <button key={f} type="button" onClick={() => invia(scomponi(f))} className="px-2.5 py-1 text-sm bg-gray-100 rounded-full hover:bg-gray-200">{f}</button>)}</div>}
    </div>
  );
}
