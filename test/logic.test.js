import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyRecord, applyAnswer, selectQuestions, routeState, ROUTE, tableProgress, isDue, levelOf,
  parseAnswer, hintFor, factId, startOfDay, TABLES,
} from '../public/js/logic.js';

const T0 = new Date(2026, 0, 5, 15, 0).getTime();
const DAY = 86400000;
const seeded = (s = 7) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

test('zelfstandig goed antwoord verhoogt doos en plant herhaling op een volgende dag', () => {
  const r = applyAnswer(emptyRecord(), { correct: true }, T0);
  assert.equal(r.box, 1);
  assert.equal(r.due, startOfDay(T0) + DAY);
  assert.equal(isDue(r, T0 + 3600e3), false);
  assert.equal(isDue(r, T0 + 10 * 3600e3), true); // de volgende ochtend
});

test('goed antwoord voordat de som aan de beurt is verhoogt de doos niet', () => {
  const r1 = applyAnswer(emptyRecord(), { correct: true }, T0);
  const r2 = applyAnswer(r1, { correct: true }, T0 + 1000);
  assert.equal(r2.box, 1);
  assert.equal(applyAnswer(r1, { correct: true }, T0 + DAY).box, 2);
});

test('hint of herpoging telt niet als goed', () => {
  const hint = applyAnswer(emptyRecord(), { correct: true, hinted: true }, T0);
  assert.equal(hint.box, 0);
  assert.equal(hint.ok, 0);
  assert.equal(hint.hints, 1);
  assert.equal(applyAnswer(emptyRecord(), { correct: true, retry: true }, T0).box, 0);
});

test('fout verlaagt de doos en maakt de som direct herhaalbaar', () => {
  const strong = { ...emptyRecord(), box: 4, due: T0 + 5 * DAY };
  const r = applyAnswer(strong, { correct: false }, T0);
  assert.equal(r.box, 3);
  assert.equal(r.wrong, 1);
  assert.ok(isDue(r, T0));
  assert.equal(applyAnswer(emptyRecord(), { correct: false }, T0).box, 0);
  assert.equal(levelOf({ ...emptyRecord(), box: 5 }), 'strong');
});

test('route start met 2, 5, 10 en ontgrendelt tafels na zelfstandig goede sommen', () => {
  assert.deepEqual(ROUTE.slice(0, 3), [2, 5, 10]);
  assert.deepEqual(routeState({}).active, [2]);
  const facts = {};
  for (let n = 1; n <= 10; n++) facts[factId(2, n)] = { ...emptyRecord(), box: 1 };
  const s = routeState(facts);
  assert.equal(s.current, 5);
  assert.deepEqual(s.active, [2, 5]);
  assert.equal(tableProgress(facts, 2, T0).started, 10);
});

test('selectie: 10 unieke sommen uit gekozen tafels, herhalingen krijgen voorrang', () => {
  const facts = {};
  for (let n = 1; n <= 10; n++) facts[factId(2, n)] = { ...emptyRecord(), box: 1, due: T0 - DAY, seen: 1, ok: 1 };
  for (let n = 1; n <= 10; n++) facts[factId(5, n)] = { ...emptyRecord(), box: 3, due: T0 + 5 * DAY, seen: 3, ok: 3 };
  const q = selectQuestions(facts, [2, 5, 10], T0, seeded());
  assert.equal(q.length, 10);
  assert.equal(new Set(q.map((f) => f.id)).size, 10);
  assert.equal(q.filter((f) => f.table === 2).length, 6);
  assert.ok(q.every((f) => [2, 5, 10].includes(f.table)));
  assert.equal(selectQuestions({}, [7], T0, seeded()).length, 10);
  assert.equal(selectQuestions({}, TABLES, T0, seeded()).length, 10);
});

test('antwoord parsen en hints verklappen het antwoord niet', () => {
  assert.equal(parseAnswer(' 42 '), 42);
  for (const bad of ['', 'abc', '-3', '4.5', '1234', null]) assert.equal(parseAnswer(bad), null);
  for (const t of TABLES) for (let n = 1; n <= 10; n++) {
    const h = hintFor(t, n);
    assert.ok(h.length > 5);
    assert.ok(!new RegExp(`= ${t * n}\\b`).test(h) || t === 1 || n === 1);
  }
});
