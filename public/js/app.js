import {
  TABLES, ROUTE, SESSION_SIZE, factsOfTable, getRecord, levelOf, isDue, applyAnswer,
  tableProgress, dueCount, routeState, selectQuestions, parseAnswer, hintFor, strategyFor,
} from './logic.js';
import { createStore, WARNINGS } from './storage.js';
import { mascot } from './mascot.js';

const LEVEL_LABEL = { new: 'nieuw', learning: 'aan het leren', good: 'goed', strong: 'super' };
const LEVEL_ICON = { new: '○', learning: '◔', good: '◑', strong: '★' };
const PRAISE = ['Goed zo!', 'Top gedaan!', 'Lekker bezig!', 'Yes, dat klopt!', 'Super!'];

const arrayHtml = (table, n) => {
  const rows = Array.from({ length: n }, () => `<div class="arow">${'<span class="dot"></span>'.repeat(table)}</div>`).join('');
  return `<div class="array" role="img" aria-label="${n} groepjes van ${table}">${rows}</div>`;
};
const groupsText = (n, t) => `${n} ${n === 1 ? 'groepje' : 'groepjes'} van ${t}`;

export function mountApp(root, { storage, now = () => Date.now(), rng = Math.random } = {}) {
  const store = createStore(typeof storage === 'function' ? storage : () => storage);
  const loaded = store.load();
  let state = loaded.state;
  let warning = loaded.warning;
  const ui = { view: 'home', tab: 'practice', session: null, discover: null };

  const persist = () => {
    const r = store.save(state);
    if (!r.ok && r.warning) warning = r.warning;
    else if (r.ok && warning === 'blocked') warning = null;
  };

  const warningHtml = () =>
    warning
      ? `<div class="warning" role="alert"><p>${WARNINGS[warning]}</p>${
          warning === 'corrupt' || warning === 'version' ? '<button class="btn small" data-action="reset">Opnieuw beginnen</button>' : ''
        }<button class="btn small ghost" data-action="dismiss-warning">Sluiten</button></div>`
      : '';

  function render(focusSel) {
    const views = { home: homeView, discover: discoverView, practice: practiceView, summary: summaryView };
    root.innerHTML = `${warningHtml()}${views[ui.view]()}`;
    const target = (focusSel && root.querySelector(focusSel)) || root.querySelector('[data-focus]');
    if (target) target.focus({ preventScroll: false });
  }

  // ---------- Startscherm ----------
  function homeView() {
    const t = now();
    const route = routeState(state.facts);
    const tabs = `<div class="tabs" role="tablist">
      <button role="tab" id="tab-practice" aria-selected="${ui.tab === 'practice'}" data-action="tab" data-tab="practice">Oefenen</button>
      <button role="tab" id="tab-progress" aria-selected="${ui.tab === 'progress'}" data-action="tab" data-tab="progress">Mijn voortgang</button></div>`;
    return `<header class="mast"><div class="mast-inner"><div class="brand"><img src="favicon.svg" alt="" width="42" height="42">Tafel<span>Tijger</span></div>${tabs}</div></header>
      <main id="main" class="shell" tabindex="-1">${ui.tab === 'practice' ? practiceTab(route, dueCount(state.facts, t)) : progressTab(t)}</main>`;
  }

  function practiceTab(route, due) {
    const chips = ROUTE.map((tb) => {
      const cls = route.done.includes(tb) ? 'done' : tb === route.current ? 'current' : '';
      const label = route.done.includes(tb) ? ' (klaar)' : tb === route.current ? ' (nu)' : '';
      return `<li class="chip ${cls}">${tb}<span class="sr">${label}</span>${cls === 'done' ? '<span aria-hidden="true"> ✓</span>' : ''}</li>`;
    }).join('');
    const tiles = TABLES.map((tb) => {
      const sel = state.selected.includes(tb);
      const p = tableProgress(state.facts, tb, now());
      return `<button class="tile" aria-pressed="${sel}" data-action="toggle" data-table="${tb}">
        <span class="tnum">${tb}</span><span class="bar" aria-hidden="true"><i style="width:${p.percent}%"></i></span>
        ${p.due ? '<span class="badge">herhalen</span>' : ''}</button>`;
    }).join('');
    const n = state.selected.length;
    return `<section class="expedition" aria-labelledby="route-h"><div class="intro"><p class="kicker">Op pad met Tijn</p>
      <h1 id="route-h">${route.current ? `De tafel van ${route.current}` : 'Een rondje herhalen'}</h1>
      <p>${due ? `Er ${due === 1 ? 'staat 1 som' : `staan ${due} sommen`} klaar om te herhalen.` : 'Ontdek de groepjes en probeer daarna zelf tien sommen. Tijn gaat met je mee.'}</p>
      <button class="btn primary" data-action="start-route">${due ? 'Oefenen en herhalen' : 'Start met oefenen'} <span aria-hidden="true">→</span></button></div>
      <div class="scene" aria-hidden="true">${mascot('happy', 164)}</div></section>
      <section class="trail"><h2>Mijn route</h2><ol class="route" aria-label="Route">${chips}</ol></section>
      <section class="card choice" aria-labelledby="free-h"><div><h2 id="free-h">Kies zelf je tafels</h2>
      <p>Tik één of meer tafels aan voor je eigen oefenronde.</p></div><div><div class="tiles">${tiles}</div>
      <div class="row-actions"><button class="btn" data-action="start-free" ${n ? '' : 'disabled'}>${n ? `Oefen ${n} ${n === 1 ? 'tafel' : 'tafels'}` : 'Kies eerst een tafel'}</button>
      ${n ? '<button class="btn ghost" data-action="clear">Wissen</button>' : ''}</div></div></section>`;
  }

  function progressTab(t) {
    const cards = TABLES.map((tb) => {
      const p = tableProgress(state.facts, tb, t);
      const chips = factsOfTable(tb).map((f) => {
        const rec = getRecord(state.facts, f.id);
        const lv = levelOf(rec);
        const due = isDue(rec, t);
        return `<li class="fact lv-${lv}${due ? ' due' : ''}"><span aria-hidden="true">${LEVEL_ICON[lv]}</span> ${f.n} × ${tb}<span class="sr">: ${LEVEL_LABEL[lv]}${due ? ', herhalen' : ''}</span></li>`;
      }).join('');
      return `<section class="card" aria-labelledby="pt-${tb}"><h2 id="pt-${tb}">Tafel van ${tb}</h2>
        <div class="bar wide" role="progressbar" aria-valuenow="${p.percent}" aria-valuemin="0" aria-valuemax="100" aria-label="Voortgang tafel van ${tb}"><i style="width:${p.percent}%"></i></div>
        <p>${p.good} van 10 goed onthouden${p.due ? `, ${p.due} om te herhalen` : ''}.</p>
        <ul class="facts">${chips}</ul>
        <div class="row-actions"><button class="btn small" data-action="discover" data-table="${tb}">Ontdek</button>
        <button class="btn small primary" data-action="start-table" data-table="${tb}">Oefen</button></div></section>`;
    }).join('');
    return `<h1>Mijn voortgang</h1><p class="legend" aria-hidden="true">○ nieuw · ◔ aan het leren · ◑ goed · ★ super · oranje rand = herhalen</p><div class="progress-grid">${cards}</div>`;
  }

  // ---------- Ontdekken ----------
  function discoverView() {
    const { table, n, next } = ui.discover;
    const steps = Array.from({ length: n }, (_, i) => table * (i + 1)).join(', ');
    return `<main id="main" tabindex="-1" class="stage"><button class="btn ghost small" data-action="home">← Terug</button>
      <h1 data-focus tabindex="-1">Ontdek de tafel van ${table}</h1>
      <div class="bubble">${mascot('think', 72)}<p>Elk groepje heeft ${table} stippen. Voeg groepjes toe en kijk wat er gebeurt!</p></div>
      ${arrayHtml(table, n)}
      <p class="eq" aria-live="polite">${groupsText(n, table)} → <strong>${n} × ${table} = ${n * table}</strong></p>
      <p class="count">Tellen: ${steps}</p>
      <div class="row-actions"><button class="btn" data-action="less" ${n <= 1 ? 'disabled' : ''}>− groepje</button>
      <button class="btn primary" data-action="more" ${n >= 10 ? 'disabled' : ''}>+ groepje</button></div>
      <div class="card tip"><h2>Slim trucje</h2><p>${strategyFor(table)}</p></div>
      <button class="btn primary big" data-action="finish-discover" data-next="${next ? 1 : 0}">${next ? 'Ik snap het, laten we oefenen!' : 'Klaar met ontdekken'}</button></main>`;
  }

  // ---------- Oefenen ----------
  function startSession(tables, from) {
    const facts = selectQuestions(state.facts, tables, now(), rng, SESSION_SIZE);
    ui.session = {
      queue: facts.map((fact) => ({ fact, retry: false })),
      total: facts.length, index: 0, firstOk: 0, hints: 0, practice: [], hinted: false, result: null, from,
    };
    ui.view = 'practice';
    render();
  }

  function practiceView() {
    const s = ui.session;
    const q = s.queue[0];
    const { n, table } = q.fact;
    const done = s.total - s.queue.filter((x) => !x.retry).length;
    const mood = s.result ? (s.result.correct ? 'cheer' : 'kind') : s.hinted ? 'think' : 'happy';
    const hint = s.hinted
      ? `<div class="card tip" id="hint"><h2>Hint</h2><p>${hintFor(table, n)}</p>${arrayHtml(table, n)}</div>` : '';
    let body;
    if (s.result) {
      const r = s.result;
      body = `<div class="feedback ${r.correct ? 'ok' : 'try'}" role="status" aria-live="polite">${r.message}</div>
        ${r.correct ? '' : arrayHtml(table, n)}
        <button class="btn primary big" data-action="next" data-focus>${s.queue.length > 1 ? 'Volgende' : 'Klaar!'}</button>`;
    } else {
      body = `<form data-action-form="answer" novalidate>
        <label for="ans" class="sr">Antwoord op ${n} keer ${table}</label>
        <input id="ans" name="ans" class="ans" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="3" data-focus />
        <p class="field-msg" id="msg" role="status" aria-live="polite"></p>
        <div class="row-actions"><button type="button" class="btn" data-action="hint" ${s.hinted ? 'disabled' : ''}>💡 Hint</button>
        <button type="submit" class="btn primary">Controleer</button></div></form>`;
    }
    return `<main id="main" tabindex="-1" class="stage"><div class="topline"><button class="btn ghost small" data-action="stop">Stoppen</button>
      <p class="progress">Som ${Math.min(done + 1, s.total)} van ${s.total}</p></div>
      <div class="bar wide" aria-hidden="true"><i style="width:${(done / s.total) * 100}%"></i></div>
      <div class="bubble">${mascot(mood, 72)}<p>${q.retry ? 'Nog een keer proberen!' : 'Neem de tijd, er is geen klok.'}</p></div>
      <p class="question" aria-label="${groupsText(n, table)}">${n} × ${table} = ?</p>
      <p class="sub">${groupsText(n, table)}</p>${hint}${body}</main>`;
  }

  function answer(raw) {
    const s = ui.session;
    const q = s.queue[0];
    const value = parseAnswer(raw);
    if (value === null) {
      root.querySelector('#msg').textContent = 'Typ een getal met cijfers.';
      root.querySelector('#ans').focus();
      return;
    }
    const { fact } = q;
    const correct = value === fact.answer;
    const hinted = s.hinted;
    state.facts[fact.id] = applyAnswer(getRecord(state.facts, fact.id), { correct, hinted, retry: q.retry }, now());
    persist();
    let message;
    if (correct) {
      const praise = PRAISE[Math.floor(rng() * PRAISE.length)];
      if (q.retry) message = `${praise} Nu weet je het. Deze telt niet mee voor je voortgang.`;
      else if (hinted) message = `${praise} ${fact.n} × ${fact.table} = ${fact.answer}. Met een hint, dus deze telt nog niet mee. Probeer hem later zonder hint!`;
      else message = `${praise} ${fact.n} × ${fact.table} = ${fact.answer}.`;
      if (!q.retry && !hinted) s.firstOk += 1;
      else if (!q.retry) s.practice.push(fact);
    } else {
      message = `Bijna! ${fact.n} × ${fact.table} = ${fact.answer}. Kijk maar naar de groepjes. Zo meteen probeer je hem nog een keer.`;
      if (!q.retry) {
        s.practice.push(fact);
        const retry = { fact, retry: true };
        s.queue.splice(Math.min(s.queue.length, 4), 0, retry);
      } else message = `Nog niet helemaal. ${fact.n} × ${fact.table} = ${fact.answer}. Tijn oefent hem later weer met je.`;
    }
    if (hinted) s.hints += 1;
    s.result = { correct, message };
    render();
  }

  function next() {
    const s = ui.session;
    s.queue.shift();
    s.result = null;
    s.hinted = false;
    if (!s.queue.length) ui.view = 'summary';
    render();
  }

  function summaryView() {
    const s = ui.session;
    const stars = '★'.repeat(Math.round((s.firstOk / Math.max(1, s.total)) * 5)) || '';
    const list = [...new Map(s.practice.map((f) => [f.id, f])).values()];
    return `<main id="main" tabindex="-1" class="stage"><div class="bubble big">${mascot('cheer', 110)}</div>
      <h1 data-focus tabindex="-1">Dat was een mooie ronde!</h1>
      <p class="score">${s.firstOk} van ${s.total} zelf goed${stars ? ` <span aria-hidden="true" class="stars">${stars}</span>` : ''}</p>
      ${list.length ? `<div class="card"><h2>Nog even oefenen</h2><p>${list.map((f) => `${f.n} × ${f.table}`).join(', ')}</p></div>` : '<p>Alles in één keer goed. Wauw!</p>'}
      <p>Tijn laat de sommen die je kent na een tijdje terugkomen. Kom morgen weer voor een herhaling!</p>
      <div class="row-actions"><button class="btn primary" data-action="again">Nog een ronde</button>
      <button class="btn" data-action="home">Klaar</button></div></main>`;
  }

  // ---------- Acties ----------
  function startFor(tables) {
    return () => startSession(tables, tables);
  }

  const actions = {
    tab: (el) => { ui.tab = el.dataset.tab; render(`#tab-${ui.tab}`); },
    toggle: (el) => {
      const t = +el.dataset.table;
      state.selected = state.selected.includes(t) ? state.selected.filter((x) => x !== t) : [...state.selected, t].sort((a, b) => a - b);
      persist();
      render(`[data-action="toggle"][data-table="${t}"]`);
    },
    clear: () => { state.selected = []; persist(); render(); },
    'start-route': () => {
      const route = routeState(state.facts);
      if (route.current && !state.discovered[route.current]) {
        ui.discover = { table: route.current, n: 3, next: route.active };
        ui.view = 'discover';
        render();
      } else startFor(route.active)();
    },
    'start-free': () => startFor(state.selected)(),
    'start-table': (el) => startFor([+el.dataset.table])(),
    discover: (el) => { ui.discover = { table: +el.dataset.table, n: 3, next: null }; ui.view = 'discover'; render(); },
    more: () => { ui.discover.n = Math.min(10, ui.discover.n + 1); render('[data-action="more"]'); },
    less: () => { ui.discover.n = Math.max(1, ui.discover.n - 1); render('[data-action="less"]'); },
    'finish-discover': () => {
      state.discovered[ui.discover.table] = true;
      persist();
      const next = ui.discover.next;
      ui.discover = null;
      if (next) startFor(next)();
      else { ui.view = 'home'; ui.tab = 'progress'; render(); }
    },
    hint: () => { ui.session.hinted = true; render('#ans'); },
    next,
    stop: () => { ui.session = null; ui.view = 'home'; render(); },
    home: () => { ui.session = null; ui.view = 'home'; render(); },
    again: () => startSession(ui.session.from, ui.session.from),
    'dismiss-warning': () => { warning = null; render(); },
    reset: () => { const r = store.reset(); warning = r.ok ? null : r.warning; state = store.load().state; render(); },
  };

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (el && actions[el.dataset.action] && !el.disabled) actions[el.dataset.action](el);
  });
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.dataset.actionForm === 'answer') answer(e.target.elements.ans.value);
  });

  render();
  return { getState: () => state };
}

