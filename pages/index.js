import React, { useState, useEffect, useRef } from 'react';
import { Package, BarChart3, ClipboardCheck, ShoppingCart, AlertCircle, Save } from 'lucide-react';
import SmartDropdown from '../components/SmartDropdown';
import ScannerModal from '../components/ScannerModal';
import ProdottoForm, { PRODOTTO_VUOTO } from '../components/ProdottoForm';
import EditorLotto from '../components/EditorLotto';
import Statistiche from '../components/Statistiche';
import Riconteggio from '../components/Riconteggio';
import ElencoProdotti from '../components/ElencoProdotti';
import Spesa from '../components/Spesa';
import { api } from '../lib/api';
import { quasiFinito, esaurito } from '../lib/scorte';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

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
  const [expandedProducts, setExpandedProducts] = useState(new Set());
  const [newProduct, setNewProduct] = useState(PRODOTTO_VUOTO);
  const [newLotto, setNewLotto] = useState({ quantita: 1, data_scadenza: '', ubicazione_principale: 'Cantina', ubicazione_dettaglio: 'Armadio Grande' });
  const [avviso, setAvviso] = useState(false);
  const [daAggiornare, setDaAggiornare] = useState(false);
  const caricati = useRef(false);
  const [editProduct, setEditProduct] = useState(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [inCorso, setInCorso] = useState(new Set());
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) setError('Configurazione Supabase mancante. Verifica le environment variables su Vercel.');
  }, []);

  const fetchInventario = async () => {
    // Dopo il primo caricamento gli aggiornamenti avvengono senza far sparire l'elenco
    if (!caricati.current) setLoading(true);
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

  // Il messaggio in basso sparisce da solo
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(timer);
  }, [toast]);

  const aggiornaDopoPrelievo = (id) => {
    if (expandedProducts.has(id)) fetchLottiProdotto(id);
    else setLotti(({ [id]: _, ...altri }) => altri);
    return fetchInventario();
  };

  const prendiUno = async (p) => {
    setInCorso(prev => new Set(prev).add(p.prodotto_id));
    try {
      const [esito] = await api('rpc/preleva', { method: 'POST', body: { p_prodotto_id: p.prodotto_id } });
      if (!esito) {
        setToast({ testo: `${p.nome} risulta già esaurito.` });
      } else {
        const dopo = { ...p, quantita_totale: esito.rimaste };
        setProdotti(prev => prev.map(x => x.prodotto_id === p.prodotto_id ? { ...x, quantita_totale: esito.rimaste } : x));
        const inLista = !p.non_ricomprare && (esaurito(dopo) || quasiFinito(dopo));
        setToast({
          testo: `Preso 1 ${p.nome}. ${esito.rimaste === 0 ? 'Era l\'ultimo' : esito.rimaste === 1 ? 'Ne resta 1' : `Ne restano ${esito.rimaste}`}${inLista ? ': è nella lista della spesa.' : '.'}`,
          annulla: async () => {
            setToast(null);
            try {
              const fatto = await api('rpc/annulla_prelievo', { method: 'POST', body: { p_id_lotto: esito.id_lotto } });
              setToast({ testo: fatto ? 'Annullato.' : 'Non si può più annullare.' });
            } catch (error) {
              console.error('Errore annullamento:', error);
              setToast({ testo: 'Non ho avuto conferma: controlla la quantità.' });
            }
            aggiornaDopoPrelievo(p.prodotto_id);
          }
        });
      }
    } catch (error) {
      console.error('Errore prelievo:', error);
      setToast({ testo: 'Non ho avuto conferma: controlla la quantità prima di riprovare.' });
    }
    await aggiornaDopoPrelievo(p.prodotto_id);
    setInCorso(prev => { const s = new Set(prev); s.delete(p.prodotto_id); return s; });
  };

  const cambiaRicompra = async (p) => {
    try {
      await api(`prodotti?id=eq.${p.prodotto_id}`, { method: 'PATCH', body: { non_ricomprare: !p.non_ricomprare } });
      fetchInventario();
    } catch (error) {
      console.error('Errore modifica prodotto:', error);
      setToast({ testo: 'Non salvato: controlla la connessione e riprova.' });
    }
  };

  const ubicazioniPrincipali = [...new Set(Object.values(lotti).flat().map(l => l.ubicazione_principale).filter(Boolean))].sort();
  const ubicazioniDettagli = [...new Set(Object.values(lotti).flat().map(l => l.ubicazione_dettaglio).filter(Boolean))].sort();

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
      <div className="bg-blue-600 text-white px-4 py-3 sm:p-6 shadow-lg">
        <h1 className="text-xl sm:text-3xl font-bold">🏠 Inventario Cantina</h1>
        <p className="hidden sm:block text-blue-100 mt-1">Gestisci le tue scorte in modo intelligente</p>
      </div>

      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto sm:px-4 flex sm:gap-1">
          {[['inventario', 'Inventario', Package], ['spesa', 'Spesa', ShoppingCart], ['statistiche', 'Statistiche', BarChart3], ['riconteggio', 'Riconteggio', ClipboardCheck]].map(([id, testo, Icona]) => (
            <button key={id} onClick={() => { setActiveTab(id); setToast(null); }} className={`flex-1 sm:flex-none px-1 sm:px-6 py-2 sm:py-3 text-xs sm:text-base font-medium flex flex-col sm:flex-row items-center justify-center sm:gap-2 border-b-2 transition-colors ${activeTab === id ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-600 hover:text-gray-900'}`}><Icona size={18} />{testo}</button>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4 pb-28 sm:p-6 sm:pb-28">
        {avviso && <div className="mb-4 bg-orange-50 border border-orange-200 text-orange-800 rounded-lg px-4 py-2 text-sm flex items-center justify-between gap-3"><span>Connessione debole: i dati mostrati potrebbero non essere aggiornati.</span><button onClick={fetchInventario} className="font-semibold underline">Riprova</button></div>}
        {activeTab === 'inventario' && (
          <ElencoProdotti
            prodotti={prodotti}
            lotti={lotti}
            espansi={expandedProducts}
            inCorso={inCorso}
            caricamento={loading}
            onScansiona={() => setShowScanner(true)}
            onNuovo={() => setShowAddProduct(true)}
            azioni={{
              apri: (p) => toggleExpand(p.prodotto_id),
              preso: prendiUno,
              aggiungi: (p) => { setSelectedProduct(p); setShowAddLotto(true); },
              gestisci: (p) => { setSelectedProduct(p); fetchLottiProdotto(p.prodotto_id); setShowEditLotti(true); },
              modifica: openEditProduct,
              elimina: deleteProduct,
              ricompra: cambiaRicompra
            }}
          />
        )}
        {activeTab === 'spesa' && <Spesa onModificato={() => { setLotti({}); setExpandedProducts(new Set()); setDaAggiornare(true); }} />}
        {activeTab === 'statistiche' && <Statistiche />}
        {activeTab === 'riconteggio' && <Riconteggio prodotti={prodotti} onModificato={() => { setLotti({}); setExpandedProducts(new Set()); setDaAggiornare(true); }} />}
      </div>

      {toast && (
        <div role="status" className="fixed bottom-4 inset-x-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:max-w-md z-40 bg-gray-900 text-white rounded-lg shadow-lg px-4 py-3 text-sm flex items-center justify-between gap-4">
          <span>{toast.testo}</span>
          {toast.annulla && <button onClick={toast.annulla} className="font-semibold text-green-300 shrink-0">Annulla</button>}
        </div>
      )}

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