import { answerQuestion } from './ambassador.js';

const root = document.documentElement;
root.classList.add('js');

/* Theme */
const toggle = document.getElementById('themeToggle');
const label = toggle.querySelector('.theme-label');
function syncTheme() {
  const dark = root.getAttribute('data-theme') === 'dark';
  label.textContent = dark ? 'Light' : 'Dark';
  toggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
}
toggle.addEventListener('click', () => {
  const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  try { localStorage.setItem('jam-theme', next); } catch (e) { /* ignore */ }
  syncTheme();
});
syncTheme();

/* Reveal */
const items = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  items.forEach((el) => io.observe(el));
} else {
  items.forEach((el) => el.classList.add('in'));
}

/* Ambassador */
const FALLBACK = "I don't have verified information about that.";
const form = document.getElementById('askForm');
const input = document.getElementById('q');
const btn = document.getElementById('askBtn');
const chips = document.querySelectorAll('#chips .chip');
const status = document.getElementById('ambStatus');
const ansQ = document.getElementById('ansQ');
const ansA = document.getElementById('ansA');
const ansS = document.getElementById('ansS');
let facts = null;

function setEnabled(on) {
  input.disabled = !on; btn.disabled = !on;
  chips.forEach((c) => { c.disabled = !on; });
}
setEnabled(false);

function show(question) {
  const q = String(question || '').trim();
  if (!q || !facts) return;
  let result;
  try { result = answerQuestion(q, facts); } catch (e) { result = null; }
  const answer = result && typeof result.answer === 'string' && result.answer ? result.answer : FALLBACK;
  const source = result && result.source ? String(result.source) : '';
  status.hidden = true;
  ansQ.hidden = false; ansQ.textContent = q;
  ansA.hidden = false; ansA.textContent = answer;
  ansA.style.animation = 'none'; void ansA.offsetWidth; ansA.style.animation = '';
  ansS.hidden = !source; ansS.textContent = source ? 'Source: ' + source : '';
}

form.addEventListener('submit', (e) => { e.preventDefault(); show(input.value); });
chips.forEach((c) => c.addEventListener('click', () => { input.value = c.textContent; show(c.textContent); }));

fetch('./facts.json', { cache: 'no-cache' })
  .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
  .then((data) => {
    if (!data || !Array.isArray(data.facts)) throw new Error('Invalid facts file');
    facts = data;
    status.textContent = 'Ready. ' + data.facts.length + ' verified facts loaded. Choose a question or type your own.';
    setEnabled(true);
  })
  .catch((err) => {
    status.classList.add('err');
    status.textContent = 'The verified fact file could not be loaded (' + err.message + '). The assistant is unavailable; the full record above remains accurate. If opening this page from disk, serve it over HTTP.';
  });
