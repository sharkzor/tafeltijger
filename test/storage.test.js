import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, STORAGE_KEY, BACKUP_KEY, defaultState } from '../public/js/storage.js';
import { emptyRecord } from '../public/js/logic.js';

const memory = (init = {}) => {
  const m = { ...init };
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m };
};
const good = () => ({ ...defaultState(), facts: { '2-3': { ...emptyRecord(), box: 2, seen: 2, ok: 2 } }, discovered: { 2: true }, selected: [2, 5] });

test('bewaart en laadt opnieuw', () => {
  const ls = memory();
  const store = createStore(() => ls);
  assert.equal(store.save(good()).ok, true);
  const r = createStore(() => ls).load();
  assert.equal(r.warning, null);
  assert.equal(r.state.facts['2-3'].box, 2);
  assert.deepEqual(r.state.selected, [2, 5]);
});

test('geblokkeerde opslag geeft waarschuwing en crasht niet', () => {
  const s = createStore(() => { throw new Error('SecurityError'); });
  assert.equal(s.load().warning, 'blocked');
  assert.equal(s.save(good()).ok, false);
  const full = createStore(() => ({ getItem: () => null, setItem() { throw new Error('Quota'); } }));
  assert.equal(full.load().warning, null);
  assert.equal(full.save(good()).warning, 'blocked');
});

test('corrupte JSON: waarschuwing, lege staat en back-up van het origineel', () => {
  const ls = memory({ [STORAGE_KEY]: '{kapot' });
  const r = createStore(() => ls).load();
  assert.equal(r.warning, 'corrupt');
  assert.deepEqual(r.state.facts, {});
  assert.equal(ls.m[BACKUP_KEY], '{kapot');
});

test('ongeldige onderdelen worden weggelaten, geldige blijven', () => {
  const data = good();
  data.facts['3-4'] = { box: 99 };
  data.facts['x'] = emptyRecord();
  const ls = memory({ [STORAGE_KEY]: JSON.stringify(data) });
  const r = createStore(() => ls).load();
  assert.equal(r.warning, 'partial');
  assert.deepEqual(Object.keys(r.state.facts), ['2-3']);
});

test('onbekende nieuwere versie wordt niet overschreven', () => {
  const raw = JSON.stringify({ version: 2, facts: {} });
  const ls = memory({ [STORAGE_KEY]: raw });
  const s = createStore(() => ls);
  assert.equal(s.load().warning, 'version');
  assert.equal(s.save(good()).ok, false);
  assert.equal(ls.m[STORAGE_KEY], raw);
  assert.equal(s.reset().ok, true);
});

test('onjuiste vorm (array / geen versie) telt als corrupt', () => {
  for (const v of ['[]', '{"facts":{}}', 'null', '"x"']) {
    assert.equal(createStore(() => memory({ [STORAGE_KEY]: v })).load().warning, 'corrupt');
  }
});
