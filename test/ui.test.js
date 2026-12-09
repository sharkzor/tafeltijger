import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountApp } from '../public/js/app.js';
import { STORAGE_KEY } from '../public/js/storage.js';

const NOW = new Date(2026, 0, 5, 15, 0).getTime();
let clock = NOW;

function setup({ stored, storage } = {}) {
  const dom = new JSDOM('<!doctype html><div id="app"></div>', { pretendToBeVisual: true });
  const ls = storage || {
    d: stored ? { [STORAGE_KEY]: JSON.stringify(stored) } : {},
    getItem(k) { return k in this.d ? this.d[k] : null; },
    setItem(k, v) { this.d[k] = String(v); },
  };
  const root = dom.window.document.getElementById('app');
  global.document = dom.window.document;
  const app = mountApp(root, { storage: ls, now: () => clock, rng: () => 0.3 });
  const click = (sel) => root.querySelector(sel).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  const submit = (v) => {
    root.querySelector('#ans').value = v;
    root.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  };
  const q = () => /(\d+) × (\d+) = \?/.exec(root.querySelector('.question').textContent).slice(1).map(Number);
  return { root, app, ls, click, submit, q };
}

test('route: ontdekken, 10 vragen met hint/fout/retry en voortgang bewaard', () => {
  clock = NOW;
  const { root, app, ls, click, submit, q } = setup();
  assert.match(root.textContent, /Mijn route/);
  click('[data-action="start-route"]');
  assert.match(root.textContent, /Ontdek de tafel van 2/);
  click('[data-action="more"]');
  assert.match(root.textContent, /4 groepjes van 2/);
  click('[data-action="finish-discover"]');
  assert.match(root.textContent, /Som 1 van 10/);

  // eerste som: hint, dan goed -> telt niet
  click('[data-action="hint"]');
  assert.ok(root.querySelector('#hint'));
  let [n, t] = q();
  const id = `${t}-${n}`;
  submit(String(n * t));
  assert.equal(app.getState().facts[id].box, 0);
  assert.equal(app.getState().facts[id].hints, 1);
  click('[data-action="next"]');

  // tweede som: fout -> terug in de rij
  [n, t] = q();
  const wrongId = `${t}-${n}`;
  submit('abc');
  assert.match(root.textContent, /Typ een getal/);
  submit(String(n * t + 1));
  assert.match(root.textContent, /Bijna!/);
  assert.equal(app.getState().facts[wrongId].wrong, 1);
  click('[data-action="next"]');

  let guard = 0;
  while (!root.textContent.includes('mooie ronde') && guard++ < 30) {
    [n, t] = q();
    submit(String(n * t));
    click('[data-action="next"]');
  }
  assert.match(root.textContent, /mooie ronde/);
  assert.match(root.textContent, /zelf goed/);
  const saved = JSON.parse(ls.d[STORAGE_KEY]);
  assert.equal(saved.version, 1);
  assert.equal(saved.discovered[2], true);
  assert.equal(saved.facts[id].box, 0);
  assert.ok(Object.values(saved.facts).filter((f) => f.box === 1).length >= 6);
});

test('herhaling na een dag: som staat klaar en voortgang is zichtbaar', () => {
  clock = NOW + 2 * 86400000;
  const rec = { box: 1, due: NOW + 86400000, seen: 1, ok: 1, wrong: 0, hints: 0, last: NOW };
  const { root, click } = setup({ stored: { version: 1, facts: { '2-3': rec }, discovered: { 2: true }, selected: [] } });
  assert.match(root.textContent, /1 som klaar om te herhalen/);
  click('#tab-progress');
  assert.match(root.textContent, /3 × 2: aan het leren, herhalen/);
  click('[data-action="start-table"][data-table="2"]');
  assert.match(root.textContent, /Som 1 van 10/);
});

test('vrije keuze selecteert tafels en start alleen die tafels', () => {
  clock = NOW;
  const { root, click, q } = setup();
  assert.ok(root.querySelector('[data-action="start-free"]').disabled);
  click('[data-table="7"][data-action="toggle"]');
  click('[data-table="9"][data-action="toggle"]');
  assert.equal(root.querySelector('[data-table="7"]').getAttribute('aria-pressed'), 'true');
  click('[data-action="start-free"]');
  const [, t] = q();
  assert.ok([7, 9].includes(t));
});

test('waarschuwing bij geblokkeerde opslag en app blijft werken', () => {
  const { root, click } = setup({ storage: { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } } });
  assert.match(root.querySelector('[role=alert]').textContent, /niet worden bewaard/);
  click('#tab-progress');
  click('[data-action="start-table"][data-table="5"]');
  assert.match(root.textContent, /Som 1 van 10/);
});

test('waarschuwing bij corrupte opslag met reset-knop', () => {
  const { root, click, ls } = setup({ stored: null, storage: { d: { [STORAGE_KEY]: '{x' }, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } } });
  assert.match(root.querySelector('[role=alert]').textContent, /beschadigd/);
  click('[data-action="reset"]');
  assert.equal(root.querySelector('[role=alert]'), null);
  assert.equal(JSON.parse(ls.d[STORAGE_KEY]).version, 1);
});
