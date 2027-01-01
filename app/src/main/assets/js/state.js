const $ = id => document.getElementById(id), KEY = 'openslides_pro_v1';
const blank = () => ({ title: 'Untitled Presentation', w: 960, h: 540, bg: '#ffffff', pages: [[]], studio: { watermark: '', baseline: false, citations: [] } });
let doc = blank(), page = 0, sel = null, past = [], future = [], scale = 1, zoom = 1, clip = null, slide = 0;
let grid = false, snapOn = false, guideSnap = false, paint = null, timer = null, isEditing = false;
let clipHist = [], activeGuides = [], cancelDrag = null;

const valid = d => d && Array.isArray(d.pages) && d.pages.length && d.pages.every(p => Array.isArray(p));
const fix = d => ({ title: 'Untitled Presentation', w: 960, h: 540, bg: '#ffffff', studio: { watermark: '', baseline: false, citations: [] }, ...d });

try {
  const d = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('minilayout'));
  if (valid(d)) doc = fix(d);
} catch (e) {}

$('doc-title').value = doc.title || 'Untitled Presentation';
$('doc-title').oninput = () => { doc.title = $('doc-title').value; store(); };

const store = () => { try { localStorage.setItem(KEY, JSON.stringify(doc)); } catch (e) {} };
const snap = () => { past.push(JSON.stringify(doc)); if (past.length > 40) past.shift(); future = []; };
const change = f => { snap(); f(); store(); render(); };
const bgOf = p => doc.bgs?.[p] || doc.bg || '#ffffff';
const bgOff = p => doc.bgh?.[p] ?? !!doc.bgHide;
const setAt = (key, p, v) => { doc[key] = doc.pages.map((_, i) => i === p ? v : doc[key]?.[i] ?? null); };
const slideInsert = (at, bg, off) => { for (const [k, v] of [['bgs', bg], ['bgh', off], ['hfOff', null], ['notes', null]]) { const a = doc.pages.map((_, i) => doc[k]?.[i] ?? null); a.splice(at, 0, v); doc[k] = a; } };
const objs = () => doc.pages[page], cur = () => sel === null ? null : objs()[sel];

const P = {
  tri: '50% 0,100% 100%,0 100%',
  diamond: '50% 0,100% 50%,50% 100%,0 50%',
  penta: '50% 0,100% 38%,82% 100%,18% 100%,0 38%',
  hexa: '25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%',
  star: '50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%',
  arrow: '0 30%,60% 30%,60% 0,100% 50%,60% 100%,60% 70%,0 70%',
  larrow: '100% 30%,40% 30%,40% 0,0 50%,40% 100%,40% 70%,100% 70%',
  plus: '35% 0,65% 0,65% 35%,100% 35%,100% 65%,65% 65%,65% 100%,35% 100%,35% 65%,0 65%,0 35%,35% 35%',
  bubble: '0 0,100% 0,100% 75%,45% 75%,20% 100%,25% 75%,0 75%'
};

const G = 'Roboto,Open Sans,Lato,Montserrat,Poppins,Inter,Oswald,Raleway,Nunito,Ubuntu,Playfair Display,Merriweather,PT Sans,PT Serif,Roboto Condensed,Roboto Slab,Roboto Mono,Source Sans 3,Noto Sans,Noto Serif,Noto Sans Devanagari,Noto Serif Devanagari,Mukta,Hind,Kalam,Tiro Devanagari Hindi,Baloo 2,Yatra One,Rozha One,Teko,Rajdhani,Khand,Laila,Martel,Karma,Sahitya,Amita,Work Sans,Rubik,Quicksand,Mulish,Barlow,Fira Sans,Fira Code,DM Sans,DM Serif Display,Manrope,Outfit,Lexend,Lora,Bitter,Arvo,Josefin Sans,Bebas Neue,Anton,Lobster,Pacifico,Dancing Script,Caveat,Satisfy,Great Vibes,Indie Flower,Permanent Marker,Amatic SC,Comfortaa,Fredoka,Bangers,Orbitron,Cinzel'.split(',');
const loaded = new Set(), mine = new Set();
let nextFont = 'Roboto';

function family(n) {
  if (mine.has(n)) return `"${n}",sans-serif`;
  if (!G.includes(n)) return n || 'Roboto,sans-serif';
  if (!loaded.has(n)) {
    loaded.add(n);
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${n.replace(/ /g, '+')}:ital,wght@0,400;0,700;1,400;1,700&display=swap`;
    document.head.appendChild(l);
  }
  return `"${n}",sans-serif`;
}

