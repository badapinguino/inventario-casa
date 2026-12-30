import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Edit2, Package, Calendar, BarChart3, ClipboardCheck, AlertCircle, Save, Layers, ArrowUp, ArrowDown, ScanLine } from 'lucide-react';
import SmartDropdown from '../components/SmartDropdown';
import ScannerModal from '../components/ScannerModal';
import ProdottoForm, { PRODOTTO_VUOTO } from '../components/ProdottoForm';
import EditorLotto from '../components/EditorLotto';
import Statistiche from '../components/Statistiche';
import Riconteggio from '../components/Riconteggio';
import { sottocategorieDi } from '../lib/riconosci';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function LottoScadenzaInfo({ prodottoId, prossimaScadenza }) {
  const [lottoInfo, setLottoInfo] = useState(null);

  useEffect(() => {
    const fetchInfo = async () => {
      try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/lotti?prodotto_id=eq.${prodottoId}&select=*&order=data_scadenza.asc.nullslast`, {
          headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
        });
        const lottiData = await response.json();
        const lottoConScadenzaPiuVicina = lottiData.find(l => l.data_scadenza && l.quantita > 0);
        if (lottoConScadenzaPiuVicina) setLottoInfo({ quantita: lottoConScadenzaPiuVicina.quantita, data: lottoConScadenzaPiuVicina.data_scadenza });
      } catch (error) {
        console.error('Errore caricamento info lotto:', error);
      }
    };
    fetchInfo();
  }, [prodottoId]);

  if (!lottoInfo) return null;
  return (
    <div className="text-sm text-orange-700 bg-orange-50 px-3 py-2 rounded-lg inline-block">
      <Calendar size={14} className="inline mr-1" />
      <span className="font-semibold">{lottoInfo.quantita} unità</span> scadono il <span className="font-semibold">{new Date(lottoInfo.data).toLocaleDateString('it-IT')}</span>
    </div>
  );
}

export default function InventarioCantina() {
  const [activeTab, setActiveTab] = useState('inventario');
  const [prodotti, setProdotti] = useState([]);
  const [lotti, setLotti] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showAddLotto, setShowAddLotto] = useState(false);
  const [showEditLotti, setShowEditLotti] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategoria, setFilterCategoria] = useState('');
  const [filterSottocategoria, setFilterSottocategoria] = useState('');
  const [filterMarca, setFilterMarca] = useState('');
  const [sortBy, setSortBy] = useState('nome');
  const [sortAsc, setSortAsc] = useState(true);
  const [expandedProducts, setExpandedProducts] = useState(new Set());
  const [newProduct, setNewProduct] = useState(PRODOTTO_VUOTO);
  const [newLotto, setNewLotto] = useState({ quantita: 1, data_scadenza: '', ubicazione_principale: 'Cantina', ubicazione_dettaglio: 'Armadio Grande' });
  const [avviso, setAvviso] = useState(false);
  const [daAggiornare, setDaAggiornare] = useState(false);
  const caricati = useRef(false);
  const [editProduct, setEditProduct] = useState(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [showScanner, setShowScanner] = useState(false);

  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) setError('Configurazione Supabase mancante. Verifica le environment variables su Vercel.');
  }, []);

  const fetchInventario = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/v_inventario?select=*`, {
        headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
      });
      if (!response.ok) throw new Error(`Errore HTTP: ${response.status}`);
      const data = await response.json();
      setProdotti(data || []);
      caricati.current = true;
      setAvviso(false);
    } catch (error) {
      console.error('Errore nel caricamento:', error);
      // Se i prodotti ci sono già, con poco segnale restano visibili e compare solo un avviso
      if (caricati.current) setAvviso(true);
      else setError('Impossibile caricare l\'inventario. Verifica la connessione a Supabase.');
    }
    setLoading(false);
  };

  const fetchLottiProdotto = async (prodottoId) => {
    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/lotti?prodotto_id=eq.${prodottoId}&select=*&order=data_scadenza.asc.nullslast`, {
        headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
      });
      const data = await response.json();
      setLotti(prev => ({ ...prev, [prodottoId]: data || [] }));
    } catch (error) {
      console.error('Errore caricamento lotti:', error);
    }
  };

  const toggleExpand = (prodottoId) => {
    const newExpanded = new Set(expandedProducts);
    if (newExpanded.has(prodottoId)) {
      newExpanded.delete(prodottoId);
    } else {
      newExpanded.add(prodottoId);
      if (!lotti[prodottoId]) fetchLottiProdotto(prodottoId);
    }
    setExpandedProducts(newExpanded);
  };

  const getScadenzaUrgency = (dataScadenza) => {
    if (!dataScadenza) return null;
    const oggi = new Date();
    oggi.setHours(0, 0, 0, 0);
    const scadenza = new Date(dataScadenza);
    scadenza.setHours(0, 0, 0, 0);
    const giorniRimanenti = Math.floor((scadenza - oggi) / (1000 * 60 * 60 * 24));
    return giorniRimanenti;
  };

  const getBadgeClass = (giorni) => {
    if (giorni === null) return 'bg-gray-100 text-gray-600';
    if (giorni < 0) return 'bg-black text-white';
    if (giorni <= 7) return 'bg-red-600 text-white';
    if (giorni <= 30) return 'bg-orange-500 text-white';
    if (giorni <= 60) return 'bg-yellow-500 text-white';
    return 'bg-green-500 text-white';
  };

  const getUrgencyText = (giorni) => {
    if (giorni === null) return 'Senza scadenza';
    if (giorni < 0) return 'SCADUTO!';
    if (giorni === 0) return 'Scade oggi!';
    if (giorni === 1) return 'Scade domani!';
    return `Scade tra ${giorni} giorni`;
  };

  const addProduct = async () => {
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/prodotti`, {
        method: 'POST',
        headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify(newProduct)
      });
      setShowAddProduct(false);
      setNewProduct(PRODOTTO_VUOTO);
      fetchInventario();
    } catch (error) {
      console.error('Errore aggiunta prodotto:', error);
      alert('Errore nell\'aggiunta del prodotto');
    }
  };

  const openEditProduct = (p) => {
    setEditProduct({
      prodotto_id: p.prodotto_id,
      nome: p.nome || '',
      marca: p.marca || '',
      categoria: p.categoria || '',
      sottocategoria: p.sottocategoria || '',
      formato: p.formato || '',
      note: p.note || ''
    });
  };

  const updateProduct = async () => {
    setSavingProduct(true);
    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/prodotti?id=eq.${editProduct.prodotto_id}`, {
        method: 'PATCH',
        headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
        body: JSON.stringify({
          nome: editProduct.nome.trim(),
          marca: editProduct.marca || null,
          categoria: editProduct.categoria || null,
          sottocategoria: editProduct.sottocategoria || null,
          formato: editProduct.formato || null,
          note: editProduct.note.trim() || null
        })
      });
      if (!response.ok) throw new Error(`Errore HTTP: ${response.status}`);
      const righeAggiornate = await response.json();
      if (righeAggiornate.length === 0) throw new Error('Nessun prodotto aggiornato');
      setEditProduct(null);
      fetchInventario();
    } catch (error) {
      console.error('Errore modifica prodotto:', error);
      alert(`Errore nella modifica del prodotto (${error.message})`);
    } finally {
      setSavingProduct(false);
    }
  };

  const addLotto = async () => {
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/lotti`, {
        method: 'POST',
        headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({ prodotto_id: selectedProduct.prodotto_id, quantita: parseInt(newLotto.quantita), data_scadenza: newLotto.data_scadenza || null, ubicazione_principale: newLotto.ubicazione_principale, ubicazione_dettaglio: newLotto.ubicazione_dettaglio })
      });
      setShowAddLotto(false);
      setNewLotto({ quantita: 1, data_scadenza: '', ubicazione_principale: 'Cantina', ubicazione_dettaglio: 'Armadio Grande' });
      setSelectedProduct(null);
      await fetchLottiProdotto(selectedProduct.prodotto_id);
      fetchInventario();
    } catch (error) {
      console.error('Errore aggiunta lotto:', error);
      alert('Errore nell\'aggiunta del lotto');
    }
  };

  const deleteProduct = async (id) => {
    if (!confirm('Eliminare questo prodotto e tutti i suoi lotti?')) return;
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/prodotti?id=eq.${id}`, {
        method: 'DELETE',
        headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
      });
      fetchInventario();
    } catch (error) {
      console.error('Errore eliminazione:', error);
      alert('Errore nell\'eliminazione del prodotto');
    }
  };

  const deleteLotto = async (lottoId, prodottoId) => {
    if (!confirm('Eliminare questo lotto?')) return;
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/lotti?id_lotto=eq.${lottoId}`, {
        method: 'DELETE',
        headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
      });
      await fetchLottiProdotto(prodottoId);
      fetchInventario();
    } catch (error) {
      console.error('Errore eliminazione lotto:', error);
      alert('Errore nell\'eliminazione del lotto');
    }
  };

  useEffect(() => {
    if (SUPABASE_URL && SUPABASE_ANON_KEY) fetchInventario();
  }, []);

  // Dopo un riconteggio l'elenco si ricarica quando torni alla scheda Inventario
  useEffect(() => {
    if (activeTab === 'inventario' && daAggiornare) {
      setDaAggiornare(false);
      fetchInventario();
    }
  }, [activeTab, daAggiornare]);

  const prodottiFiltrati = prodotti.filter(p => {
    const matchNome = p.nome.toLowerCase().includes(searchTerm.toLowerCase());
    const matchCategoria = !filterCategoria || p.categoria === filterCategoria;
    const matchSottocategoria = !filterSottocategoria || p.sottocategoria === filterSottocategoria;
    const matchMarca = !filterMarca || p.marca === filterMarca;
    return matchNome && matchCategoria && matchSottocategoria && matchMarca;
  });

  const prodottiOrdinati = [...prodottiFiltrati].sort((a, b) => {
    const perNome = a.nome.localeCompare(b.nome, 'it', { sensitivity: 'base', numeric: true });
    const direzione = sortAsc ? 1 : -1;
    if (sortBy === 'scadenza') {
      // I prodotti senza scadenza restano sempre in fondo
      if (!a.prossima_scadenza && !b.prossima_scadenza) return perNome;
      if (!a.prossima_scadenza) return 1;
      if (!b.prossima_scadenza) return -1;
      return a.prossima_scadenza.localeCompare(b.prossima_scadenza) * direzione || perNome;
    }
    if (sortBy === 'quantita') return (a.quantita_totale - b.quantita_totale) * direzione || perNome;
    return perNome * direzione;
  });

  const categorie = [...new Set(prodotti.map(p => p.categoria).filter(Boolean))].sort();
  const sottocategorie = sottocategorieDi(prodotti, filterCategoria);
  const marche = [...new Set(prodotti.map(p => p.marca).filter(Boolean))].sort();
  const ubicazioniPrincipali = [...new Set(Object.values(lotti).flat().map(l => l.ubicazione_principale).filter(Boolean))].sort();
  const ubicazioniDettagli = [...new Set(Object.values(lotti).flat().map(l => l.ubicazione_dettaglio).filter(Boolean))].sort();

  const resetFiltri = () => {
    setSearchTerm('');
    setFilterCategoria('');
    setFilterSottocategoria('');
    setFilterMarca('');
  };

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md">
          <AlertCircle className="text-red-600 mb-2" size={32} />
          <h2 className="text-lg font-bold text-red-800 mb-2">Errore di Configurazione</h2>
          <p className="text-red-700">{error}</p>
          {SUPABASE_URL && SUPABASE_ANON_KEY && (<button onClick={fetchInventario} className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors">Riprova</button>)}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-blue-600 text-white p-6 shadow-lg">
        <h1 className="text-3xl font-bold">🏠 Inventario Cantina</h1>
        <p className="text-blue-100 mt-1">Gestisci le tue scorte in modo intelligente</p>
      </div>

      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex gap-1">
            <button onClick={() => setActiveTab('inventario')} className={`px-3 sm:px-6 py-3 text-sm sm:text-base font-medium transition-colors ${activeTab === 'inventario' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}>
              <Package className="inline mr-1 sm:mr-2" size={18} />
              Inventario
            </button>
            <button onClick={() => setActiveTab('statistiche')} className={`px-3 sm:px-6 py-3 text-sm sm:text-base font-medium transition-colors ${activeTab === 'statistiche' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}>
              <BarChart3 className="inline mr-1 sm:mr-2" size={18} />
              Statistiche
            </button>
            <button onClick={() => setActiveTab('riconteggio')} className={`px-3 sm:px-6 py-3 text-sm sm:text-base font-medium transition-colors ${activeTab === 'riconteggio' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}>
              <ClipboardCheck className="inline mr-1 sm:mr-2" size={18} />
              Riconteggio
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4 sm:p-6">
        {avviso && <div className="mb-4 bg-orange-50 border border-orange-200 text-orange-800 rounded-lg px-4 py-2 text-sm flex items-center justify-between gap-3"><span>Connessione debole: i dati mostrati potrebbero non essere aggiornati.</span><button onClick={fetchInventario} className="font-semibold underline">Riprova</button></div>}
        {activeTab === 'inventario' && (
          <>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-800">Prodotti in Cantina</h2>
              <div className="flex flex-wrap justify-end gap-2">
                <button onClick={() => setShowScanner(true)} className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2">
                  <ScanLine size={20} />
                  Scansiona
                </button>
                <button onClick={() => setShowAddProduct(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2">
                  <Plus size={20} />
                  Nuovo Prodotto
                </button>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md p-4 mb-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
                <input type="text" placeholder="🔍 Cerca per nome..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                <select value={filterCategoria} onChange={e => { setFilterCategoria(e.target.value); if (!sottocategorieDi(prodotti, e.target.value).includes(filterSottocategoria)) setFilterSottocategoria(''); }} className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="">Tutte le categorie</option>
                  {categorie.map(cat => (<option key={cat} value={cat}>{cat}</option>))}
                </select>
                <select value={filterSottocategoria} onChange={e => setFilterSottocategoria(e.target.value)} className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="">Tutte le sottocategorie</option>
                  {sottocategorie.map(sub => (<option key={sub} value={sub}>{sub}</option>))}
                </select>
                <select value={filterMarca} onChange={e => setFilterMarca(e.target.value)} className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="">Tutte le marche</option>
                  {marche.map(marca => (<option key={marca} value={marca}>{marca}</option>))}
                </select>
                <button onClick={resetFiltri} className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium">Resetta filtri</button>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-gray-600">Mostrando {prodottiFiltrati.length} di {prodotti.length} prodotti</div>
                <div className="flex items-center gap-2">
                  <label htmlFor="ordina" className="text-sm font-medium text-gray-600">Ordina per</label>
                  <select id="ordina" value={sortBy} onChange={e => setSortBy(e.target.value)} className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm">
                    <option value="nome">Nome</option>
                    <option value="scadenza">Scadenza</option>
                    <option value="quantita">Quantità totale</option>
                  </select>
                  <button onClick={() => setSortAsc(!sortAsc)} className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors" title={sortAsc ? 'Ordine crescente' : 'Ordine decrescente'} aria-label={sortAsc ? 'Ordine crescente' : 'Ordine decrescente'}>{sortAsc ? <ArrowUp size={18} /> : <ArrowDown size={18} />}</button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-12"><div className="text-gray-400">Caricamento...</div></div>
            ) : prodottiFiltrati.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg shadow-md"><p className="text-gray-500">Nessun prodotto trovato con i filtri selezionati</p></div>
            ) : (
              <div className="grid gap-4">
                {prodottiOrdinati.map(p => {
                  const giorni = getScadenzaUrgency(p.prossima_scadenza);
                  const badgeClass = getBadgeClass(giorni);
                  const urgencyText = getUrgencyText(giorni);
                  const isExpanded = expandedProducts.has(p.prodotto_id);
                  const lottiProdotto = lotti[p.prodotto_id] || [];
                  
                  return (
                    <div key={p.prodotto_id} className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow">
                      <div className="p-4">
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-3">
                              <h3 className="text-xl font-semibold text-gray-800">{p.nome}</h3>
                              {p.prossima_scadenza && (<span className={`px-2 py-1 rounded-full text-xs font-bold ${badgeClass}`}>{urgencyText}</span>)}
                            </div>
                            <div className="flex gap-4 mt-2 text-sm text-gray-600 flex-wrap">
                              {p.marca && <span className="bg-gray-100 px-2 py-1 rounded">🏷️ {p.marca}</span>}
                              {p.categoria && <span className="bg-blue-50 px-2 py-1 rounded">📁 {p.categoria}</span>}
                              {p.sottocategoria && <span className="bg-purple-50 px-2 py-1 rounded">📂 {p.sottocategoria}</span>}
                              {p.formato && <span className="bg-green-50 px-2 py-1 rounded">📦 {p.formato}</span>}
                            </div>
                            {p.note && <p className="text-sm text-gray-500 mt-2 italic">{p.note}</p>}
                            <div className="flex flex-col gap-2 mt-3">
                              <span className="text-lg font-bold text-blue-600">Quantità totale: {p.quantita_totale}</span>
                              {p.prossima_scadenza && (<LottoScadenzaInfo prodottoId={p.prodotto_id} prossimaScadenza={p.prossima_scadenza} />)}
                            </div>
                          </div>
                          <div className="flex gap-2 self-end sm:self-auto">
                            <button onClick={() => toggleExpand(p.prodotto_id)} className="p-2 text-purple-600 hover:bg-purple-50 rounded transition-colors" title={isExpanded ? "Nascondi lotti" : "Mostra lotti"}><Package size={20} /></button>
                            <button onClick={() => openEditProduct(p)} className="p-2 text-orange-600 hover:bg-orange-50 rounded transition-colors" title="Modifica prodotto"><Edit2 size={20} /></button>
                            <button onClick={() => { setSelectedProduct(p); fetchLottiProdotto(p.prodotto_id); setShowEditLotti(true); }} className="p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Gestisci lotti"><Layers size={20} /></button>
                            <button onClick={() => { setSelectedProduct(p); setShowAddLotto(true); }} className="p-2 text-green-600 hover:bg-green-50 rounded transition-colors" title="Aggiungi lotto"><Plus size={20} /></button>
                            <button onClick={() => deleteProduct(p.prodotto_id)} className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors" title="Elimina prodotto"><Trash2 size={20} /></button>
                          </div>
                        </div>
                      </div>
                      
                      {isExpanded && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          <h4 className="font-semibold text-gray-700 mb-3 flex items-center gap-2"><Package size={16} />Lotti disponibili</h4>
                          {lottiProdotto.length > 0 ? (
                            <div className="space-y-2">
                              {lottiProdotto.map((lotto, index) => {
                                const giorniLotto = getScadenzaUrgency(lotto.data_scadenza);
                                const badgeClassLotto = getBadgeClass(giorniLotto);
                                return (
                                  <div key={lotto.id_lotto} className="bg-white p-3 rounded-lg border border-gray-200 flex justify-between items-center">
                                    <div className="flex-1">
                                      <div className="flex items-center gap-3">
                                        <span className="font-semibold text-gray-800">Lotto {index + 1}:</span>
                                        <span className="text-blue-600 font-bold">{lotto.quantita} unità</span>
                                        {(lotto.ubicazione_principale || lotto.ubicazione_dettaglio) && (<span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">📍 {lotto.ubicazione_principale}{lotto.ubicazione_dettaglio && ` → ${lotto.ubicazione_dettaglio}`}</span>)}
                                      </div>
                                      {lotto.data_scadenza && (
                                        <div className="text-sm mt-1 flex items-center gap-2">
                                          <Calendar size={14} className="text-gray-500" />
                                          <span className="text-gray-600">Scadenza: {new Date(lotto.data_scadenza).toLocaleDateString('it-IT')}</span>
                                          {lotto.quantita > 0 && (<span className={`px-2 py-0.5 rounded-full text-xs font-bold ${badgeClassLotto}`}>{getUrgencyText(giorniLotto)}</span>)}
                                        </div>
                                      )}
                                      {!lotto.data_scadenza && (<span className="ml-2 text-sm text-gray-500">(senza scadenza)</span>)}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-gray-500 text-sm">Nessun lotto disponibile</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeTab === 'statistiche' && <Statistiche />}
        {activeTab === 'riconteggio' && <Riconteggio prodotti={prodotti} onModificato={() => { setLotti({}); setExpandedProducts(new Set()); setDaAggiornare(true); }} />}
      </div>

      {showScanner && (
        <ScannerModal
          prodotti={prodotti}
          onClose={(modificato) => {
            setShowScanner(false);
            if (modificato) {
              setLotti({});
              setExpandedProducts(new Set());
              fetchInventario();
            }
          }}
        />
      )}

      {showAddProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">Nuovo Prodotto</h3>
            <ProdottoForm valori={newProduct} onChange={setNewProduct} prodotti={prodotti} autocompila />
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowAddProduct(false)} className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50 transition-colors">Annulla</button>
              <button onClick={addProduct} disabled={!newProduct.nome} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Aggiungi</button>
            </div>
          </div>
        </div>
      )}

      {editProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">Modifica Prodotto</h3>
            <ProdottoForm valori={editProduct} onChange={setEditProduct} prodotti={prodotti} />
            <div className="flex gap-3 mt-6">
              <button onClick={() => setEditProduct(null)} disabled={savingProduct} className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors">Annulla</button>
              <button onClick={updateProduct} disabled={!editProduct.nome.trim() || savingProduct} className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"><Save size={18} />{savingProduct ? 'Salvataggio...' : 'Salva'}</button>
            </div>
          </div>
        </div>
      )}

      {showAddLotto && selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-xl font-bold mb-2">Aggiungi Lotto</h3>
            <p className="text-gray-600 mb-4">Per: {selectedProduct.nome}</p>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Quantità</label>
                <input type="number" min="1" value={newLotto.quantita} onChange={e => setNewLotto({...newLotto, quantita: e.target.value})} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Data Scadenza (opzionale)</label>
                <input type="date" value={newLotto.data_scadenza} onChange={e => setNewLotto({...newLotto, data_scadenza: e.target.value})} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <SmartDropdown label="Ubicazione Principale" value={newLotto.ubicazione_principale} onChange={e => setNewLotto({...newLotto, ubicazione_principale: e})} options={ubicazioniPrincipali} />
              <SmartDropdown label="Ubicazione Dettaglio" value={newLotto.ubicazione_dettaglio} onChange={e => setNewLotto({...newLotto, ubicazione_dettaglio: e})} options={ubicazioniDettagli} />
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => { setShowAddLotto(false); setSelectedProduct(null); }} className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50 transition-colors">Annulla</button>
              <button onClick={addLotto} className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors">Aggiungi Lotto</button>
            </div>
          </div>
        </div>
      )}

      {showEditLotti && selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-2">Gestisci Lotti</h3>
            <p className="text-gray-600 mb-4">Prodotto: {selectedProduct.nome}</p>
            {lotti[selectedProduct.prodotto_id]?.length > 0 ? (
              <div className="space-y-3">
                {lotti[selectedProduct.prodotto_id].map((lotto, index) => (
                  <div key={lotto.id_lotto} className="p-3 border rounded-lg">
                    <p className="text-sm font-semibold text-gray-700 mb-2">Lotto {index + 1}</p>
                    <EditorLotto lotto={lotto} ubicazioni={Object.values(lotti).flat()} onSalvato={() => { fetchLottiProdotto(selectedProduct.prodotto_id); fetchInventario(); }} onElimina={() => deleteLotto(lotto.id_lotto, selectedProduct.prodotto_id)} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">Nessun lotto presente</p>
            )}
            <div className="flex gap-3 mt-6">
              <button onClick={() => { setShowEditLotti(false); setSelectedProduct(null); }} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">Chiudi</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}