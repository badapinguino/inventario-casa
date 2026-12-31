import React, { useState } from 'react';

export default function SmartDropdown({ label, value, onChange, options }) {
  const [showNew, setShowNew] = useState(false);
  const [newValue, setNewValue] = useState('');

  // Se il valore scelto non è ancora nel DB, lo aggiunge alle opzioni così resta visibile
  const opzioni = value && !options.includes(value) ? [...options, value] : options;

  const handleSelectChange = (e) => {
    if (e.target.value === '__new__') {
      setShowNew(true);
    } else {
      onChange(e.target.value);
      setShowNew(false);
    }
  };

  const handleAddNew = () => {
    if (newValue.trim()) {
      onChange(newValue.trim());
      setNewValue('');
      setShowNew(false);
    }
  };

  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      <div className="flex flex-wrap gap-2">
        <select aria-label={label} value={value} onChange={handleSelectChange} className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
          <option value="">Seleziona {label.toLowerCase()}</option>
          <option value="__new__">+ Nuovo</option>
          {opzioni.map(opt => (<option key={opt} value={opt}>{opt}</option>))}
        </select>
        {showNew && (
          <div className="flex gap-1 w-full">
            <input type="text" placeholder="Nuovo..." value={newValue} onChange={e => setNewValue(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddNew()} onBlur={handleAddNew} className="flex-1 min-w-0 px-3 py-2 border rounded-lg outline-none text-sm" autoFocus />
            <button onClick={handleAddNew} className="px-2 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm">✓</button>
            <button onMouseDown={e => e.preventDefault()} onClick={() => { setShowNew(false); setNewValue(''); }} className="px-2 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 text-sm">✕</button>
          </div>
        )}
      </div>
    </div>
  );
}
