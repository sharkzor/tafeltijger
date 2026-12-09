// localStorage op best-effort basis met versie en validatie. Nooit crashen.
import { parseFactId, MAX_BOX, TABLES } from './logic.js';

export const STORAGE_KEY = 'tafeltijger:v1';
export const BACKUP_KEY = 'tafeltijger:v1:corrupt';
export const VERSION = 1;

export const defaultState = () => ({ version: VERSION, facts: {}, discovered: {}, selected: [] });

const num = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;

// Geeft een schone staat terug en laat ongeldige onderdelen weg; null als de vorm niet klopt.
export function sanitize(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (typeof data.facts !== 'object' || data.facts === null || Array.isArray(data.facts)) return null;
  const state = defaultState();
  let dropped = 0;
  for (const [id, r] of Object.entries(data.facts)) {
    const ok =
      parseFactId(id) && r && typeof r === 'object' &&
      Number.isInteger(r.box) && num(r.box, 0, MAX_BOX) &&
      num(r.due, 0, 8.64e15) && ['seen', 'ok', 'wrong', 'hints'].every((k) => Number.isInteger(r[k]) && num(r[k], 0, 1e6)) &&
      num(r.last, 0, 8.64e15);
    if (ok) {
      state.facts[id] = { box: r.box, due: r.due, seen: r.seen, ok: r.ok, wrong: r.wrong, hints: r.hints, last: r.last };
    } else dropped += 1;
  }
  if (data.discovered && typeof data.discovered === 'object') {
    for (const t of TABLES) if (data.discovered[t] === true) state.discovered[t] = true;
  }
  if (Array.isArray(data.selected)) {
    state.selected = [...new Set(data.selected.filter((t) => TABLES.includes(t)))];
  }
  state.dropped = dropped;
  return state;
}

export function createStore(getStorage) {
  let readOnly = false;
  const open = () => {
    try {
      return getStorage();
    } catch {
      return null;
    }
  };

  function load() {
    const ls = open();
    if (!ls) return { state: defaultState(), warning: 'blocked' };
    let raw;
    try {
      raw = ls.getItem(STORAGE_KEY);
    } catch {
      return { state: defaultState(), warning: 'blocked' };
    }
    if (raw === null) return { state: defaultState(), warning: null };
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch {
      /* corrupt */
    }
    if (data && typeof data === 'object' && Number.isInteger(data.version) && data.version > VERSION) {
      // Nieuwere versie: niet overschrijven.
      readOnly = true;
      return { state: defaultState(), warning: 'version' };
    }
    const state = data && data.version === VERSION ? sanitize(data) : null;
    if (!state) {
      try {
        ls.setItem(BACKUP_KEY, raw);
      } catch {
        /* best effort */
      }
      return { state: defaultState(), warning: 'corrupt' };
    }
    const dropped = state.dropped;
    delete state.dropped;
    return { state, warning: dropped ? 'partial' : null };
  }

  function save(state) {
    if (readOnly) return { ok: false, warning: 'version' };
    const ls = open();
    if (!ls) return { ok: false, warning: 'blocked' };
    try {
      ls.setItem(STORAGE_KEY, JSON.stringify({ ...state, version: VERSION }));
      return { ok: true, warning: null };
    } catch {
      return { ok: false, warning: 'blocked' };
    }
  }

  function reset() {
    readOnly = false;
    return save(defaultState());
  }

  return { load, save, reset };
}

export const WARNINGS = {
  blocked: 'Je voortgang kan op dit apparaat niet worden bewaard. Je kunt gewoon oefenen, maar de voortgang verdwijnt als je de pagina sluit.',
  corrupt: 'Je bewaarde voortgang was beschadigd en kon niet worden gelezen. Je begint opnieuw; een kopie van de oude gegevens is bewaard.',
  partial: 'Een deel van je bewaarde voortgang was beschadigd en is overgeslagen. De rest is gewoon bewaard.',
  version: 'Je voortgang komt van een nieuwere versie van Tafel Tijger. Die laten we ongemoeid, dus nu wordt er niets nieuws bewaard.',
};
