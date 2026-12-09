// Pure kernlogica: sommen, route, herhalingsplanning, vraagselectie en hints.

export const TABLES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const ROUTE = [2, 5, 10, 3, 4, 6, 7, 8, 9, 1];
export const MAX_BOX = 5;
export const SESSION_SIZE = 10;
const DAY = 24 * 60 * 60 * 1000;
// Dagen tot de volgende herhaling na het bereiken van doos 0..5.
export const INTERVAL_DAYS = [0, 1, 2, 4, 7, 14];

// Een som: "n groepjes van t" (tafel van t).
export const factId = (table, n) => `${table}-${n}`;
export const parseFactId = (id) => {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(id);
  if (!m) return null;
  const table = +m[1];
  const n = +m[2];
  return table >= 1 && table <= 10 && n >= 1 && n <= 10 ? { table, n } : null;
};
export const makeFact = (table, n) => ({ id: factId(table, n), table, n, answer: table * n });
export const factsOfTable = (table) => TABLES.map((n) => makeFact(table, n));

export const emptyRecord = () => ({ box: 0, due: 0, seen: 0, ok: 0, wrong: 0, hints: 0, last: 0 });
export const getRecord = (facts, id) => facts[id] || emptyRecord();

export function startOfDay(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function isDue(rec, now) {
  return rec.box > 0 && rec.due <= now;
}

// Niveau: new (nog nooit zelfstandig goed), learning, good, strong.
export function levelOf(rec) {
  if (rec.box >= MAX_BOX) return 'strong';
  if (rec.box >= 3) return 'good';
  if (rec.box >= 1) return 'learning';
  return 'new';
}

/**
 * Verwerk een antwoord. Alleen een zelfstandig, goed antwoord bij de eerste poging
 * (zonder hint) telt als bewijs; dat verhoogt de doos alleen als de som aan de beurt was.
 * Hints en herpogingen binnen een sessie tellen nooit als goed.
 */
export function applyAnswer(rec, { correct, hinted = false, retry = false }, now) {
  const next = { ...rec, seen: rec.seen + 1, last: now };
  if (retry) return next;
  if (hinted) {
    next.hints += 1;
    if (correct) return next;
  }
  if (!correct) {
    next.wrong += 1;
    next.box = Math.max(0, rec.box - 1);
    next.due = now;
    return next;
  }
  next.ok += 1;
  if (rec.box === 0 || rec.due <= now) {
    next.box = Math.min(MAX_BOX, rec.box + 1);
    next.due = startOfDay(now) + INTERVAL_DAYS[next.box] * DAY;
  }
  return next;
}

export function tableProgress(facts, table, now) {
  let sum = 0;
  let started = 0;
  let due = 0;
  let strong = 0;
  for (const f of factsOfTable(table)) {
    const rec = getRecord(facts, f.id);
    sum += rec.box;
    if (rec.box >= 1) started += 1;
    if (rec.box >= 3) strong += 1;
    if (isDue(rec, now)) due += 1;
  }
  return { percent: Math.round((sum / (10 * MAX_BOX)) * 100), started, good: strong, due };
}

export function dueCount(facts, now, tables = TABLES) {
  return tables.reduce((n, t) => n + tableProgress(facts, t, now).due, 0);
}

// Huidige route-stap: eerste tafel waarvan nog niet alle sommen zelfstandig goed zijn geweest.
export function routeState(facts) {
  const idx = ROUTE.findIndex((t) => tableProgress(facts, t, 0).started < 10);
  if (idx === -1) return { current: null, active: [...TABLES], done: [...ROUTE] };
  return { current: ROUTE[idx], active: ROUTE.slice(0, idx + 1), done: ROUTE.slice(0, idx) };
}

function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Kies een korte sessie. Voorrang: herhalingen die aan de beurt zijn (max 6),
 * dan nieuwe sommen (max 4), dan zwakke, dan overige met laagste doos.
 */
export function selectQuestions(facts, tables, now, rng = Math.random, count = SESSION_SIZE) {
  const pool = tables.flatMap(factsOfTable);
  const withRec = shuffle(pool, rng).map((f) => ({ f, rec: getRecord(facts, f.id) }));
  const review = withRec.filter((x) => isDue(x.rec, now)).sort((a, b) => a.rec.due - b.rec.due);
  const fresh = withRec.filter((x) => x.rec.box === 0 && x.rec.seen === 0);
  const weak = withRec.filter((x) => x.rec.box === 0 && x.rec.seen > 0);
  const later = withRec.filter((x) => x.rec.box > 0 && !isDue(x.rec, now)).sort((a, b) => a.rec.box - b.rec.box);
  const chosen = [];
  const take = (list, max) => {
    for (const x of list) {
      if (chosen.length >= count || max <= 0) break;
      if (!chosen.includes(x)) {
        chosen.push(x);
        max -= 1;
      }
    }
  };
  take(review, 6);
  take(weak, 4);
  take(fresh, 4 - Math.min(4, chosen.filter((x) => weak.includes(x)).length));
  take(weak, count);
  take(fresh, count);
  take(review, count);
  take(later, count);
  return shuffle(chosen.map((x) => x.f), rng);
}

export function parseAnswer(text) {
  const t = String(text ?? '').trim();
  return /^\d{1,3}$/.test(t) ? Number(t) : null;
}

// Rekentruc per tafel; geeft nooit het eindantwoord weg.
export function hintFor(table, n) {
  switch (table) {
    case 1:
      return `Elk groepje is maar 1. Tel gewoon de ${n} groepjes.`;
    case 2:
      return `Dubbel ${n}: ${n} + ${n}.`;
    case 3:
      return `Eerst ${n} × 2 = ${2 * n}. Daar komt nog één groepje van ${n} bij.`;
    case 4:
      return `Dubbel, en dan nog een keer dubbel: ${n} → ${2 * n} → ?`;
    case 5:
      return `Neem ${n} × 10 = ${10 * n}. Een tafel van 5 is daar de helft van.`;
    case 6:
      return `Eerst ${n} × 5 = ${5 * n}. Daar komt nog één groepje van 6 bij.`;
    case 7:
      return `Splits de 7: ${n} × 5 = ${5 * n} en ${n} × 2 = ${2 * n}. Tel die samen.`;
    case 8:
      return `Dubbel, dubbel, dubbel: ${n} → ${2 * n} → ${4 * n} → ?`;
    case 9:
      return `Eerst ${n} × 10 = ${10 * n}. Daar gaat één groepje van ${n} vanaf.`;
    default:
      return `Elk groepje is 10. Schrijf ${n} op en zet er een 0 achter.`;
  }
}

// Algemene strategie voor het ontdekken van een tafel.
export function strategyFor(table) {
  const t = {
    1: 'Elk groepje heeft 1 ding. Het antwoord is gewoon het aantal groepjes.',
    2: 'Dubbel! Elk groepje is een paar. 3 × 2 is 3 + 3.',
    3: 'Doe eerst × 2 en tel er nog een groepje bij. 4 × 3 = 4 × 2 + 4.',
    4: 'Dubbel, en dubbel nog een keer. 3 × 4: 3 → 6 → 12.',
    5: 'Tel in vijven. Het eindcijfer is steeds 5 of 0. Of: neem × 10 en pak de helft.',
    6: 'Gebruik de tafel van 5 en tel er één groepje bij. 4 × 6 = 4 × 5 + 4.',
    7: 'Splits de 7 in 5 + 2. 4 × 7 = 4 × 5 + 4 × 2.',
    8: 'Dubbel, dubbel, dubbel. 3 × 8: 3 → 6 → 12 → 24.',
    9: 'Neem × 10 en haal één groepje eraf. 4 × 9 = 4 × 10 − 4.',
    10: 'Schrijf het aantal groepjes en zet er een 0 achter.',
  };
  return t[table];
}
