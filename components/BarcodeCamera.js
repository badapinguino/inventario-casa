import React, { useEffect, useRef, useState } from 'react';
import { Flashlight } from 'lucide-react';

const FORMATI = ['ean_13', 'ean_8', 'upc_a'];

// Controlla la cifra finale del codice, così le letture sbagliate vengono scartate
export function normalizzaCodice(testo) {
  let codice = (testo || '').replace(/\D/g, '');
  if (codice.length === 12) codice = '0' + codice; // UPC-A americano
  if (codice.length !== 13 && codice.length !== 8) return null;
  const cifre = codice.split('').map(Number);
  const controllo = cifre.pop();
  const somma = cifre.reverse().reduce((tot, c, i) => tot + c * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (somma % 10)) % 10 === controllo ? codice : null;
}

// Android/Chrome ha un lettore integrato; altrove (es. iPhone) si carica la libreria
async function creaLettore() {
  if ('BarcodeDetector' in window) {
    try {
      const supportati = await window.BarcodeDetector.getSupportedFormats();
      if (supportati.includes('ean_13')) {
        return new window.BarcodeDetector({ formats: FORMATI.filter(f => supportati.includes(f)) });
      }
    } catch (e) {
      console.warn('Lettore integrato non disponibile:', e);
    }
  }
  const { BarcodeDetector } = await import('barcode-detector/pure');
  return new BarcodeDetector({ formats: FORMATI });
}

function messaggioErrore(error) {
  if (error?.name === 'NotAllowedError') return 'Permesso fotocamera negato. Consentilo dalle impostazioni del sito nel browser, poi riapri lo scanner.';
  if (error?.name === 'NotFoundError') return 'Nessuna fotocamera trovata su questo dispositivo.';
  if (error?.name === 'NotReadableError') return 'La fotocamera è usata da un\'altra app. Chiudila e riprova.';
  return 'Non riesco ad avviare lo scanner. Puoi scrivere il codice a mano.';
}

export default function BarcodeCamera({ onCodice, ignora, torcia, onTorcia }) {
  const videoRef = useRef(null);
  const trackRef = useRef(null);
  const onCodiceRef = useRef(onCodice);
  const ignoraRef = useRef(ignora);
  const [errore, setErrore] = useState(null);
  const [pronta, setPronta] = useState(false);
  const [haTorcia, setHaTorcia] = useState(false);

  useEffect(() => { onCodiceRef.current = onCodice; });

  useEffect(() => {
    let attivo = true;
    let stream = null;
    let timer = null;
    const inizio = Date.now();

    const avvia = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Fotocamera non supportata');
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
        });
        if (!attivo) { stream.getTracks().forEach(t => t.stop()); return; }
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        const track = stream.getVideoTracks()[0];
        trackRef.current = track;
        setHaTorcia(!!track.getCapabilities?.().torch);
        const lettore = await creaLettore();
        if (!attivo) return;
        setPronta(true);

        let precedente = null;
        const leggi = async () => {
          if (!attivo) return;
          try {
            const trovati = await lettore.detect(video);
            const codice = trovati.map(t => normalizzaCodice(t.rawValue)).find(Boolean) || null;
            // Dopo un salvataggio, per qualche secondo non rilegge lo stesso prodotto
            const appenaFatto = codice === ignoraRef.current && Date.now() - inizio < 3000;
            if (attivo && codice && !appenaFatto && codice === precedente) {
              attivo = false;
              navigator.vibrate?.(80);
              onCodiceRef.current(codice);
              return;
            }
            precedente = codice;
          } catch (e) {
            console.warn('Lettura non riuscita:', e);
          }
          if (attivo) timer = setTimeout(leggi, 120);
        };
        leggi();
      } catch (error) {
        console.error('Errore scanner:', error);
        if (attivo) setErrore(messaggioErrore(error));
      }
    };
    avvia();

    return () => {
      attivo = false;
      clearTimeout(timer);
      stream?.getTracks().forEach(t => t.stop());
    };
  }, []);

  useEffect(() => {
    if (haTorcia) trackRef.current?.applyConstraints({ advanced: [{ torch: torcia }] }).catch(() => {});
  }, [haTorcia, torcia]);

  if (errore) return <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">{errore}</div>;

  return (
    <div className="relative bg-black rounded-lg overflow-hidden aspect-[4/3]">
      <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
      <div className="absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 border-2 border-white/80 rounded-lg pointer-events-none" />
      <p className="absolute bottom-2 inset-x-0 text-center text-white text-sm drop-shadow">{pronta ? 'Inquadra il codice a barre' : 'Avvio fotocamera...'}</p>
      {haTorcia && (
        <button onClick={() => onTorcia(!torcia)} className={`absolute top-2 right-2 p-3 rounded-full ${torcia ? 'bg-yellow-400 text-black' : 'bg-black/60 text-white'}`} title={torcia ? 'Spegni torcia' : 'Accendi torcia'}><Flashlight size={20} /></button>
      )}
    </div>
  );
}
