import { CONFIG as C } from './config.js';

const $ = s => document.querySelector(s);
const btn = $('#start'), env = $('#envelope'), paper = $('#paper'), sheet = $('#sheet');

$('#kicker').textContent = C.kicker;
$('#title').textContent = C.title;
$('#sub').textContent = C.subtitle;
env.querySelector('.hint').textContent = C.envelopeHint;
btn.textContent = C.loadingText;

let api = null;
try {
  api = (await import('./bouquet.js')).createBouquet($('#gl'));
} catch (e) {
  console.warn('3D unavailable, using the 2D fallback.', e);
}
btn.disabled = false;
btn.textContent = C.buttonText;

const showEnvelope = () => env.classList.add('show');
btn.onclick = () => {
  $('#intro').classList.add('gone');
  if (api) { $('#gl').classList.add('on'); api.play(showEnvelope); }
  else { $('#fallback').hidden = false; setTimeout(showEnvelope, 5200); }
};

let timers = [];
function reveal() {
  sheet.className = 'sheet';
  sheet.replaceChildren();
  const L = C.letter;
  const blocks = [['g', L.greeting], ...L.paragraphs.map(t => ['', t]), ...L.closing.map(t => ['c', t]), ['c', L.signature]];
  let n = 0;
  for (const [cls, text] of blocks) {
    if (!text) continue;
    const p = document.createElement('p');
    p.className = cls;
    sheet.append(p);
    const start = n * C.wordDelay;
    for (const w of text.split(' ')) {
      const s = document.createElement('span');
      s.textContent = w + ' ';
      s.style.animationDelay = n++ * C.wordDelay + 'ms';
      p.append(s);
    }
    timers.push(setTimeout(() => sheet.scrollTo({ top: p.offsetTop - sheet.clientHeight / 3, behavior: 'smooth' }), start + 1400));
  }
  const r = document.createElement('button');
  r.className = 'rp';
  r.textContent = C.replayText;
  r.style.animationDelay = n * C.wordDelay + 900 + 'ms';
  r.onclick = e => { e.stopPropagation(); location.reload(); };
  sheet.append(r);
}
sheet.onclick = () => { timers.forEach(clearTimeout); sheet.classList.add('all'); };

let opened = false;
env.onclick = () => {
  if (opened) return;
  opened = true;
  env.classList.add('open');
  setTimeout(() => { paper.classList.add('show'); env.classList.add('away'); reveal(); }, 1500);
};
