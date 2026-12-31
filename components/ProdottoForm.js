import React from 'react';
import SmartDropdown from './SmartDropdown';
import CampoFormato from './CampoFormato';
import { valoriUnici } from '../lib/api';
import { riconosci, sottocategorieDi } from '../lib/riconosci';

const INPUT = 'w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none';

export const PRODOTTO_VUOTO = { nome: '', marca: '', categoria: '', sottocategoria: '', formato: '', note: '' };

// Campi di un prodotto. Con "autocompila", uscendo dal nome riempie i campi ancora vuoti
export default function ProdottoForm({ valori, onChange, prodotti, autocompila = false }) {
  const cambiaCategoria = (categoria) => {
    const tiene = !categoria || sottocategorieDi(prodotti, categoria).includes(valori.sottocategoria);
    onChange({ ...valori, categoria, sottocategoria: tiene ? valori.sottocategoria : '' });
  };

  const cambiaSottocategoria = (sottocategoria) => {
    const categorie = valoriUnici(prodotti.filter(p => p.sottocategoria === sottocategoria), 'categoria');
    onChange({ ...valori, sottocategoria, categoria: valori.categoria || (sottocategoria && categorie.length === 1 ? categorie[0] : '') });
  };

  const completa = () => {
    if (!autocompila || !valori.nome.trim()) return;
    const r = riconosci({ nome: valori.nome }, prodotti);
    const categoria = valori.categoria || r.categoria;
    onChange({
      ...valori,
      marca: valori.marca || r.marca,
      categoria,
      sottocategoria: valori.sottocategoria || (categoria === r.categoria ? r.sottocategoria : ''),
      formato: valori.formato || r.formato
    });
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-sm font-medium mb-1">Nome *</label>
        <input type="text" value={valori.nome} onChange={e => onChange({ ...valori, nome: e.target.value })} onBlur={completa} className={INPUT} aria-label="Nome" />
        {autocompila && <p className="text-xs text-gray-500 mt-1">Scrivi anche marca e formato (es. &quot;Sgrassatore Chante Clair 700 ml&quot;): gli altri campi si compilano da soli.</p>}
      </div>
      <SmartDropdown label="Marca" value={valori.marca} onChange={v => onChange({ ...valori, marca: v })} options={valoriUnici(prodotti, 'marca')} />
      <SmartDropdown label="Categoria" value={valori.categoria} onChange={cambiaCategoria} options={valoriUnici(prodotti, 'categoria')} />
      <SmartDropdown label="Sottocategoria" value={valori.sottocategoria} onChange={cambiaSottocategoria} options={sottocategorieDi(prodotti, valori.categoria)} />
      <CampoFormato value={valori.formato} onChange={v => onChange({ ...valori, formato: v })} prodotti={prodotti} categoria={valori.categoria} sottocategoria={valori.sottocategoria} />
      <div>
        <label className="block text-sm font-medium mb-1">Note</label>
        <textarea value={valori.note} onChange={e => onChange({ ...valori, note: e.target.value })} className={INPUT} rows="2" aria-label="Note" />
      </div>
    </div>
  );
}
