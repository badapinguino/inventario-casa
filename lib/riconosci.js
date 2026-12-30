// Ricava marca, categoria, sottocategoria e formato dal nome del prodotto e dalle
// etichette dell'archivio online. Per insegnare un nuovo caso basta aggiungere una riga a REGOLE:
// [espressione da cercare, categoria, sottocategoria]. Vince la prima riga che corrisponde.

const REGOLE = [
  // Bucato
  [/acchiappa ?colore|cattura ?colore|colou?r catcher/, 'Bucato', 'Fogli acchiappacolore'],
  [/calgon|(anti ?calcare|cura) (per )?(la )?lavatrice/, 'Bucato', 'Anticalcare lavatrice'],
  [/smacchia\w*|vanish|stain remover/, 'Bucato', 'Smacchiatore'],
  [/profuma ?(biancheria|bucato)|profumatore (a palline|bucato|biancheria|per (il )?bucato)|perle profumate|unstoppables|scent booster/, 'Bucato', 'Profumatore'],
  [/ammorbident\w*|coccolino|lenor|vernel|fabric softener|adoucissant/, 'Bucato', 'Ammorbidente'],
  // Casa
  [/sale .*lavastoviglie|dishwasher salt/, 'Casa', 'Sale lavastoviglie'],
  [/brillantante|rinse aid/, 'Casa', 'Lavastoviglie'],
  [/cura ?(per )?(la )?lavastoviglie|dishwasher cleaner/, 'Casa', 'Manutenzione lavastoviglie'],
  [/lavastoviglie|dishwasher|\bfinish\b/, 'Casa', 'Detersivo lavastoviglie'],
  [/\bpiatti\b|dish detergent|dishwashing|washing up|liquide vaisselle|svelto|nelsen/, 'Casa', 'Detergente piatti'],
  [/\bvetri\b|vetril|glass cleaner/, 'Casa', 'Detergente vetri'],
  [/anti ?calcare|viakal|descaler|limescale/, 'Casa', 'Anticalcare'],
  [/(profumator\w*|tavolett\w*|blocchett\w*) .*\bwc\b|toilet block/, 'Casa', 'Profumatori WC'],
  [/carta igienica|toilet paper|papier toilette/, 'Casa', 'Carta igienica'],
  [/carta (da )?cucina|carta assorbente|asciugatutto|rotoloni|paper towel/, 'Casa', 'Carta da cucina'],
  [/fazzolett\w*|facial tissue/, 'Casa', 'Fazzoletti'],
  [/tovagliol\w*|paper napkin/, 'Casa', 'Tovaglioli'],
  [/deodorante (per )?(gli )?ambient\w*|air freshener|\boust\b|febreze|air ?wick|\bglade\b/, 'Casa', 'Deodorante ambienti'],
  [/candeggina|bleach|eau de javel/, 'Casa', 'Candeggina'],
  [/sgrassa\w*|degreaser|degraissant|all purpose cleaner/, 'Casa', 'Sgrassatore'],
  [/paviment\w*|floor cleaner/, 'Casa', 'Detergente pavimenti'],
  [/\bwc\b|gabinett\w*|disinfettante|lisoform|lysoform|citrosil|toilet cleaner|bathroom cleaner|\b(per )?(il )?bagno\b/, 'Casa', 'Disinfettante bagno'],
  [/sacch\w* .*(spazzatura|immondizia|rifiuti|gelo|umido)|bin bags|trash bags/, 'Casa', 'Sacchetti'],
  [/pellicola|carta forno|alluminio|aluminium foil/, 'Casa', 'Pellicola e carta forno'],
  // Bucato generico, dopo i detersivi della casa
  [/detersivo|lavatrice|\bdash\b|dixan|laundry|lessive/, 'Bucato', 'Detersivo liquido'],
  // Cura persona
  [/tamponi|assorbenti intern\w*|\btampons?\b|tampax/, 'Cura persona', 'Tamponi'],
  [/assorbent\w*|salva ?slip|proteggi ?slip|feminine pads|menstrual|sanitary (pads|towels)/, 'Cura persona', 'Assorbenti'],
  [/pannolin\w*|\bdiapers?\b|\bnappies\b/, 'Cura persona', 'Pannolini'],
  [/\bintim[oa]\b|intimate/, 'Cura persona', 'Igiene intima'],
  [/dentifric\w*|toothpastes?/, 'Cura persona', 'Dentifricio'],
  [/collutorio|mouthwash\w*/, 'Cura persona', 'Collutorio'],
  [/spazzolin\w*|toothbrush\w*/, 'Cura persona', 'Spazzolini'],
  [/doccia ?shampoo|shampoo ?doccia/, 'Cura persona', 'Doccia shampoo'],
  [/bagno ?schiuma|bagno ?doccia|doccia ?schiuma|(gel|crema) doccia|shower gels?|bath foam|gel douche/, 'Cura persona', 'Bagnoschiuma'],
  [/\bbalsamo\b|(hair )?conditioners?|apres shampooing/, 'Cura persona', 'Balsamo'],
  [/shampoos?|shampooings?/, 'Cura persona', 'Shampoo'],
  [/deodorant\w*|anti ?transpirant\w*|roll on/, 'Cura persona', 'Deodorante'],
  [/schiuma da barba|dopobarba|rasoi\w*|shaving/, 'Cura persona', 'Rasatura'],
  [/protezione solare|solare|sunscreen|suncare/, 'Cura persona', 'Solari'],
  [/crema (mani|viso|corpo|idratante)|latte corpo|(body|hand|face) creams?/, 'Cura persona', 'Creme'],
  [/\bsapon\w*|\bsoaps?\b/, 'Cura persona', 'Sapone'],
  // Bevande
  [/coca ?cola|\bpepsi\b|\bfanta\b|\bsprite\b|aranciata|chinotto|gassosa|\bcola\b|\bcolas\b|\bsodas\b|carbonated drinks/, 'Bevande', 'Bibite gassate'],
  [/(\bte\b|\bthe\b|\btea\b) (freddo|al limone|alla pesca)|estathe|iced teas?/, 'Bevande', 'Tè freddo'],
  [/acqua (minerale|naturale|frizzante|effervescente)|(mineral|spring) waters?/, 'Bevande', 'Acqua'],
  [/\bbirr[ae]\b|\bbeers?\b/, 'Bevande', 'Birra'],
  [/spumante dolce|moscato|\basti\b/, 'Bevande', 'Spumante dolce'],
  [/spumante|prosecco|champagne|\bbrut\b|sparkling wines?/, 'Bevande', 'Vino frizzante secco'],
  [/\bvin[oi]\b|\bwines?\b/, 'Bevande', 'Vino'],
  [/\bsucc(o|hi)\b|fruit juices?|fruit nectars?/, 'Bevande', 'Succhi'],
  [/\bcaffe\b|\bcoffees?\b/, 'Bevande', 'Caffè'],
  [/tisan[ae]|camomilla|\bteas\b|\binfus[oi]\b/, 'Bevande', 'Tè e tisane'],
  // Alimentari
  [/fette biscottate|\brusks\b/, 'Alimentari', 'Fette biscottate'],
  [/biscott\w*|frollin\w*|\bcookies\b|\bbiscuits\b(?! and)/, 'Alimentari', 'Biscotti'],
  [/merendin\w*|brioche|cornetti|croissants?|plumcakes?/, 'Alimentari', 'Merendine'],
  [/corn ?flakes|breakfast cereals|muesli|cereali/, 'Alimentari', 'Cereali'],
  [/nutella|spalmabil\w*|sweet spreads|(chocolate|hazelnut\w*) spreads/, 'Alimentari', 'Creme spalmabili'],
  [/marmellat\w*|confettur\w*|\bjams\b/, 'Alimentari', 'Marmellata'],
  [/cioccolat\w*|\bchocolates\b/, 'Alimentari', 'Cioccolato'],
  [/passata|pelati|polpa|pomodor\w*|(strained|canned|peeled) tomatoes|tomato purees?/, 'Alimentari', 'Conserve'],
  [/\bpesto\b|\bsug(o|hi)\b|\bragu\b|(pasta|tomato) sauces/, 'Alimentari', 'Sughi'],
  [/\btonno\b|\btunas?\b|sgombro/, 'Alimentari', 'Tonno'],
  [/fagioli|\bceci\b|lenticchie|piselli|\bmais\b|canned/, 'Alimentari', 'Conserve'],
  [/\bpasta\b|\bpastas\b|spaghetti|penne|fusilli|rigatoni|maccheroni|farfalle|linguine|tagliatelle|lasagne/, 'Alimentari', 'Pasta'],
  [/\briso(tto)?\b|\brices\b/, 'Alimentari', 'Riso'],
  [/\bfarin[ae]\b|\bflours\b/, 'Alimentari', 'Farina'],
  [/zucchero|\bsugars\b/, 'Alimentari', 'Zucchero'],
  [/sale (fino|grosso|marino|iodato)|\bsalts\b/, 'Alimentari', 'Sale'],
  [/\bolio\b|\b(olive|vegetable) oils\b/, 'Alimentari', 'Olio'],
  [/\baceto\b|vinegars/, 'Alimentari', 'Aceto'],
  [/bevanda (di|alla|al) (soia|avena|mandorla|riso)|latte di (soia|avena|mandorla|riso)|plant based milk/, 'Alimentari', 'Bevande vegetali'],
  [/^latte\b|\blatte (uht|intero|parzialmente|scremato|senza lattosio)|\bmilks\b/, 'Alimentari', 'Latte UHT'],
  [/cracker\w*|tarall\w*|patatine|grissin\w*|\bcrisps\b|\bchips\b/, 'Alimentari', 'Snack salati'],
  [/\bmiele\b|\bhoneys\b/, 'Alimentari', 'Miele'],
  // Animali
  [/lettiera|pet litter|croccantini|cat food|dog food/, 'Animali', 'Animali']
];

const CIBO = ['Alimentari', 'Bevande'];

export const semplifica = (testo) => (testo || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9.,]+/g, ' ').trim();
const compatta = (testo) => semplifica(testo).replace(/[^a-z0-9]/g, '');

function cercaRegola(testo, ammesse) {
  const regola = REGOLE.find(([espressione, categoria]) => ammesse(categoria) && espressione.test(testo));
  return regola ? { categoria: regola[1], sottocategoria: regola[2] } : null;
}

function classifica(nome, etichette, tipo) {
  const testoNome = semplifica(nome);
  const testi = etichette.map(e => semplifica(e.replace(/^[a-z]{2}:/, '')));
  const daEtichette = (ammesse) => {
    for (const [espressione, categoria, sottocategoria] of REGOLE) {
      if (ammesse(categoria) && testi.some(t => espressione.test(t))) return { categoria, sottocategoria };
    }
    return null;
  };
  if (tipo === 'food') {
    // Per il cibo le etichette sono più affidabili del nome
    const cibo = (c) => CIBO.includes(c);
    return daEtichette(cibo) || cercaRegola(testoNome, cibo) || { categoria: testi.includes('beverages') ? 'Bevande' : 'Alimentari', sottocategoria: '' };
  }
  const ammesse = (c) => !tipo || !CIBO.includes(c);
  return cercaRegola(testoNome, ammesse) || daEtichette(ammesse) || { categoria: tipo === 'beauty' ? 'Cura persona' : '', sottocategoria: '' };
}

const numero = (n) => String(Number(n.toFixed(3)));

function misura(valore, unita) {
  const u = unita.toLowerCase();
  if (/^(kg|g|gr|grammi)$/.test(u)) {
    const g = u === 'kg' ? valore * 1000 : valore;
    return g >= 1000 && g % 100 === 0 ? `${numero(g / 1000)}kg` : `${numero(g)}g`;
  }
  const ml = valore * ({ l: 1000, lt: 1000, litri: 1000, litro: 1000, cl: 10, ml: 1 }[u]);
  return ml >= 1000 && ml % 100 === 0 ? `${numero(ml / 1000)}L` : `${numero(ml)}ml`;
}

const PEZZI = { pezzi: 'pz', pz: 'pz', pcs: 'pz', pieces: 'pz', assorbenti: 'pz', caps: 'capsule', tabs: 'pastiglie' };

// "1,5 l" -> "1.5L", "75 cl" -> "750ml", "6 x 330 ml" -> "6x330ml", "40 fogli" -> "40 fogli"
export function estraiFormato(testo) {
  const t = (testo || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  const m = t.match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|grammi|gr|g|ml|cl|litri|litro|lt|l)(?![a-z])/);
  if (m && Number(m[2]) > 0) return `${m[1] && Number(m[1]) > 1 ? `${m[1]}x` : ''}${misura(Number(m[2]), m[3])}`;
  const p = t.match(/(\d+)\s*(fogli|rotoli|capsule|caps|pastiglie|tabs|compresse|bustine|sacchetti|assorbenti|pezzi|pieces|pcs|pz|lavaggi)(?![a-z])/);
  return p && Number(p[1]) > 0 ? `${p[1]} ${PEZZI[p[2]] || p[2]}` : '';
}

function riconosciMarca(marcheOnline, nome, marcheNote) {
  const testo = `${marcheOnline} ${nome}`;
  const parole = ` ${semplifica(testo)} `;
  // Prima le tue marche, anche se scritte diversamente ("COCA-COLA SERVICES" -> "Coca Cola")
  const nota = marcheNote
    .filter(m => m.toLowerCase() !== 'generico')
    .sort((a, b) => b.length - a.length)
    .find(m => parole.includes(` ${semplifica(m)} `) || (compatta(m).length >= 6 && compatta(testo).includes(compatta(m))));
  if (nota) return nota;
  const prima = (marcheOnline || '').split(',')[0].trim();
  if (!prima || (prima !== prima.toUpperCase() && prima !== prima.toLowerCase())) return prima;
  return prima.length <= 3 ? prima.toUpperCase() : prima.toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase());
}

export function riconosci({ nome = '', marche = '', quantita = '', etichette = [], tipo = '' }, prodotti) {
  const marcheNote = [...new Set(prodotti.map(p => p.marca).filter(Boolean))];
  const marca = riconosciMarca(marche, nome, marcheNote);
  let { categoria, sottocategoria } = classifica(nome, etichette, tipo);
  if (!sottocategoria && marca) {
    // Se di quella marca hai solo prodotti dello stesso tipo, propone quello
    const tipi = new Set(prodotti.filter(p => p.marca === marca && p.sottocategoria).map(p => `${p.categoria}|${p.sottocategoria}`));
    if (tipi.size === 1) {
      const [c, s] = [...tipi][0].split('|');
      if (!categoria || categoria === c) { categoria = c; sottocategoria = s; }
    }
  }
  // Se usi già quella sottocategoria altrove, vale la tua organizzazione
  const tuo = sottocategoria && prodotti.find(p => p.sottocategoria === sottocategoria && p.categoria);
  if (tuo) categoria = tuo.categoria;
  return { nome, marca, categoria, sottocategoria, formato: estraiFormato(quantita) || estraiFormato(nome) };
}

export const sottocategorieDi = (prodotti, categoria) =>
  [...new Set(prodotti.filter(p => !categoria || p.categoria === categoria).map(p => p.sottocategoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));

const parole = (testo) => semplifica(testo).split(/[ .,]+/).filter(p => p.length > 2);

// I tuoi prodotti più somiglianti a quello scansionato, dal più probabile
export function prodottiSimili(cercato, prodotti) {
  const nomi = parole(`${cercato.nome} ${cercato.marca}`);
  return prodotti
    .map(p => {
      const testo = parole(`${p.nome} ${p.marca || ''} ${p.sottocategoria || ''}`);
      let punti = 2 * nomi.filter(n => testo.includes(n)).length;
      if (cercato.sottocategoria && p.sottocategoria === cercato.sottocategoria) punti += 3;
      if (cercato.marca && p.marca === cercato.marca) punti += 2;
      if (punti > 0 && cercato.formato && semplifica(p.formato) === semplifica(cercato.formato)) punti += 2;
      return { p, punti };
    })
    .filter(x => x.punti >= 2)
    .sort((a, b) => b.punti - a.punti || a.p.nome.localeCompare(b.p.nome, 'it'))
    .slice(0, 6)
    .map(x => x.p);
}

export function cercaProdotti(testo, prodotti) {
  const cercate = semplifica(testo).split(' ').filter(Boolean);
  return prodotti
    .filter(p => { const t = semplifica(`${p.nome} ${p.marca || ''} ${p.formato || ''} ${p.sottocategoria || ''} ${p.note || ''}`); return cercate.every(c => t.includes(c)); })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
}
