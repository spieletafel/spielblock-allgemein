// Oberfläche des Punkte-Zählers: Einstellungen, Punktestand, Verlauf, Endstand.
// Die Regeln stehen in game.js. Hier wird nur angezeigt, eingegeben und gespeichert.
import {
  createGame,
  parseScore,
  addRound,
  editRound,
  endGame,
  continueGame,
  undo,
  analyze,
  serialize,
  deserialize,
  MAX_NAME_LENGTH,
  MIN_SCORE,
  MAX_SCORE,
  MIN_PLAYERS,
  MAX_PLAYERS,
} from './game.js';

const KEY_GAME = 'punkte-zaehler:v1';
const KEY_SETUP = 'punkte-zaehler:setup:v1';
const KEY_STEPS = 'punkte-zaehler:steps:v1';
const HOLD_DELAY = 450;
const HOLD_INTERVAL = 90;
const TARGET_PRESETS = ['none', '100', '200', '500', 'custom'];

const DEFAULT_SETUP = { count: 4, names: [], target: '100', customTarget: '', direction: 'low' };

const app = {
  game: null,
  setup: { ...DEFAULT_SETUP },
  draft: [],       // Eingaben für die nächste Runde (Text)
  editDraft: [],   // Eingaben bei der Korrektur einer Runde (Text)
  editing: null,   // Index der Runde, die gerade korrigiert wird
  screen: null,
};

let holdTimer = null;
let holdRepeat = null;
let toastTimer = null;

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => (n < 0 ? `−${Math.abs(n)}` : String(n));
const signed = (n) => (n > 0 ? `+${n}` : fmt(n));
const initial = (name) => esc(name.charAt(0).toUpperCase());
const dirText = (d) => (d === 'low' ? 'niedrigste gewinnt' : 'höchste gewinnt');
const targetText = (t) => (t === null ? 'Ohne Ziel' : `Ziel ${t}`);
/** Neue Runde: jeder Spieler startet mit 0, damit nur Abweichungen getippt werden müssen. */
const zeros = (n) => Array(n).fill('0');
const plural = (n, one, many) => (n === 1 ? one : many);
const joinNames = (names) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`;

// ───────── Speichern ─────────

function readStore(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStore(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    toast('Der Stand konnte nicht im Browser gespeichert werden');
  }
}

function loadSetup() {
  try {
    const saved = JSON.parse(readStore(KEY_SETUP) || 'null');
    if (!saved || typeof saved !== 'object') return;
    const count = Number(saved.count);
    app.setup = {
      count: Number.isInteger(count) && count >= MIN_PLAYERS && count <= MAX_PLAYERS ? count : DEFAULT_SETUP.count,
      names: Array.isArray(saved.names) ? saved.names.map(String).slice(0, MAX_PLAYERS) : [],
      target: TARGET_PRESETS.includes(saved.target) ? saved.target : DEFAULT_SETUP.target,
      customTarget: typeof saved.customTarget === 'string' ? saved.customTarget : '',
      direction: saved.direction === 'high' ? 'high' : 'low',
    };
  } catch {
    // Beschädigte Einstellungen werden ignoriert
  }
}

function saveSetup() {
  writeStore(KEY_SETUP, JSON.stringify(app.setup));
}

function loadGame() {
  const raw = readStore(KEY_GAME);
  if (!raw) return null;
  const game = deserialize(raw);
  if (!game) writeStore(KEY_GAME, null);
  return game;
}

function saveGame() {
  writeStore(KEY_GAME, app.game ? serialize(app.game) : null);
}

// ───────── Hinweise und Dialoge ─────────

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2400);
}

function confirmDialog(title, text, okLabel) {
  const dlg = $('#confirm-dialog');
  $('#confirm-title').textContent = title;
  $('#confirm-text').textContent = text;
  $('#confirm-ok').textContent = okLabel;
  dlg.returnValue = '';
  dlg.showModal();
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok'), { once: true });
  });
}

// ───────── Bildschirme ─────────

function showScreen(name) {
  const changed = app.screen !== name;
  app.screen = name;
  $('#screen-setup').hidden = name !== 'setup';
  $('#screen-game').hidden = name !== 'game';
  $('#screen-end').hidden = name !== 'end';
  if (changed) {
    window.scrollTo({ top: 0 });
    const heading = { setup: '#setup-title', game: '#game-title', end: '#end-title' }[name];
    $(heading).focus({ preventScroll: true });
  }
}

/** Zeigt den passenden Bildschirm für den aktuellen Spielstand. */
function render() {
  if (!app.game) return openSetup();
  const s = analyze(app.game);
  if (s.status === 'ended') {
    app.editing = null;
    showScreen('end');
    renderEnd(s);
  } else {
    showScreen('game');
    renderGame(s);
  }
}

function openSetup() {
  app.editing = null;
  showScreen('setup');
  renderSetup();
}

// ───────── Einstellungen ─────────

function buildCountOptions() {
  $('#count-options').innerHTML = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => {
    const n = i + MIN_PLAYERS;
    return `<input type="radio" name="count" id="count-${n}" value="${n}"><label for="count-${n}">${n}</label>`;
  }).join('');
}

/** Übernimmt die Eingaben aus dem Formular in die Einstellungen. */
function readSetupFromDom() {
  const count = document.querySelector('input[name="count"]:checked');
  if (count) app.setup.count = Number(count.value);
  const direction = document.querySelector('input[name="direction"]:checked');
  if (direction) app.setup.direction = direction.value;
  app.setup.target = $('#target-select').value;
  app.setup.customTarget = $('#custom-target').value;
  app.setup.names = Array.from({ length: app.setup.count }, (_, i) => {
    const input = $(`#name-${i}`);
    return input ? input.value : app.setup.names[i] ?? '';
  });
}

function renderSetup() {
  $(`#count-${app.setup.count}`).checked = true;
  $(`#dir-${app.setup.direction}`).checked = true;
  $('#target-select').value = app.setup.target;
  $('#custom-target').value = app.setup.customTarget;
  $('#custom-target').hidden = app.setup.target !== 'custom';
  renderNameFields();
  $('#back-to-game').hidden = !app.game;
}

function renderNameFields() {
  $('#name-fields').innerHTML = Array.from({ length: app.setup.count }, (_, i) => `
    <div class="name-field">
      <label for="name-${i}">Sitz ${i + 1}</label>
      <input type="text" id="name-${i}" maxlength="${MAX_NAME_LENGTH}" autocomplete="off"
        placeholder="Spieler ${i + 1}" value="${esc(app.setup.names[i] ?? '')}">
    </div>`).join('');
}

function resolveTarget() {
  const preset = app.setup.target;
  if (preset === 'none') return null;
  if (preset === 'custom') {
    const text = app.setup.customTarget.trim();
    if (!/^\d+$/.test(text)) throw new RangeError('Bitte ein Ziel als ganze Zahl eingeben');
    return Number(text);
  }
  return Number(preset);
}

function onSetupSubmit(e) {
  e.preventDefault();
  readSetupFromDom();
  let target;
  try {
    target = resolveTarget();
  } catch (err) {
    toast(err.message);
    return;
  }
  const names = app.setup.names.slice(0, app.setup.count);
  const running = app.game && analyze(app.game).status !== 'ended';
  if (!running) return startNewGame(names, target);
  confirmDialog('Laufendes Spiel ersetzen?', 'Der Stand des laufenden Spiels wird gelöscht.', 'Neues Spiel')
    .then((ok) => { if (ok) startNewGame(names, target); });
}

function startNewGame(names, target, direction = app.setup.direction) {
  let game;
  try {
    game = createGame({ names, target, direction });
  } catch (err) {
    toast(err.message);
    return;
  }
  app.game = game;
  app.draft = zeros(game.players.length);
  app.editDraft = [];
  app.editing = null;
  saveSetup();
  saveGame();
  render();
}

// ───────── Spielstand ─────────

function renderGame(s) {
  $('#game-meta').textContent = `${s.players.length} Spieler · ${targetText(s.target)} · ${dirText(s.direction)}`;
  $('#banner').hidden = s.status !== 'target';
  if (s.status === 'target') {
    $('#banner-title').textContent = `Ziel von ${s.target} Punkten erreicht. Spiel beenden oder weiterspielen?`;
  }
  $('#undo-btn').disabled = s.steps.length === 0;
  $('#end-btn').disabled = s.rounds.length === 0;
  renderScoreboard(s);
  // Nach Erreichen des Ziels gibt es keine neue Runde, bis die Entscheidung getroffen ist.
  $('#round-panel').hidden = s.status === 'target' && app.editing === null;
  renderRoundPanel(s);
  $('#round-count').textContent = s.rounds.length;
  $('#round-word').textContent = plural(s.rounds.length, 'Runde', 'Runden');
  $('#history-table').innerHTML = historyTable(s, true);
  $('#steps-list').innerHTML = stepsList(s);
}

const SCORE_MIN_WIDTH = 150; // Mindestbreite einer Karte im Punktestand, in px
const SCORE_GAP = 10; // Abstand zwischen den Karten, in px

/**
 * Spalten für n Karten, höchstens maxCols. Zuerst möglichst wenige Zeilen,
 * dann möglichst wenige leere Plätze. Bei 8 Karten und höchstens 6 Spalten also 4 + 4.
 */
function balancedColumns(count, maxCols) {
  let best = 1;
  let bestRows = Infinity;
  let bestGaps = Infinity;
  for (let cols = 1; cols <= Math.min(maxCols, count); cols += 1) {
    const rows = Math.ceil(count / cols);
    const gaps = rows * cols - count;
    if (rows < bestRows || (rows === bestRows && gaps < bestGaps) || (rows === bestRows && gaps === bestGaps && cols > best)) {
      best = cols;
      bestRows = rows;
      bestGaps = gaps;
    }
  }
  return best;
}

/** Passt die Spaltenzahl des Punktestands an die verfügbare Breite an. */
function fitScoreboard() {
  const board = $('#scoreboard');
  const count = board.children.length;
  if (count === 0) return;
  const maxCols = Math.max(1, Math.floor((board.clientWidth + SCORE_GAP) / (SCORE_MIN_WIDTH + SCORE_GAP)));
  board.style.setProperty('--cols', String(balancedColumns(count, maxCols)));
}

function renderScoreboard(s) {
  const rankOf = Object.fromEntries(s.standings.map((x) => [x.index, x.rank]));
  const hasLead = s.rounds.length > 0 && s.standings.filter((x) => x.rank === 1).length < s.players.length;
  $('#scoreboard').innerHTML = s.players.map((name, i) => {
    const rank = rankOf[i];
    const leads = hasLead && rank === 1;
    const meta = s.rounds.length === 0 ? 'Noch keine Runde' : `Platz ${rank}${leads ? ' · vorn' : ''}`;
    return `
      <article class="player p${i}" aria-label="${esc(name)}: ${fmt(s.totals[i])} Punkte">
        <p class="pname"><span class="avatar" aria-hidden="true">${initial(name)}</span><span>${esc(name)}</span></p>
        <p class="ptotal">${fmt(s.totals[i])}</p>
        <p class="pmeta${leads ? ' lead' : ''}">${meta}</p>
      </article>`;
  }).join('');
  fitScoreboard();
}

/** Entwürfe passen immer zur Spielerzahl. */
function currentDraft() {
  const n = app.game.players.length;
  if (app.editing === null) {
    if (app.draft.length !== n) app.draft = zeros(n);
    return app.draft;
  }
  if (app.editDraft.length !== n) app.editDraft = zeros(n);
  return app.editDraft;
}

function renderRoundPanel(s) {
  const editing = app.editing !== null;
  const values = currentDraft();
  const title = editing ? `Runde ${app.editing + 1} korrigieren` : `Runde ${s.rounds.length + 1} eintragen`;
  const hint = editing
    ? 'Ändere die Punkte und speichere. Die übrigen Runden bleiben unverändert.'
    : 'Punkte jedes Spielers für diese Runde. Negative Zahlen sind erlaubt.';

  $('#round-panel').innerHTML = `
    <h2 id="round-title" class="round-title">${title}</h2>
    <p class="hint">${hint}</p>
    <div class="score-rows">
      ${s.players.map((name, i) => `
        <div class="score-row p${i}">
          <div class="row-name"><span class="avatar" aria-hidden="true">${initial(name)}</span><span>${esc(name)}</span></div>
          <div class="controls">
            <button type="button" class="btn step" data-p="${i}" data-d="-1" aria-label="${esc(name)}: 1 abziehen">−</button>
            <input class="score-input" id="score-${i}" type="text" inputmode="numeric" autocomplete="off"
              data-p="${i}" aria-label="Punkte ${esc(name)}" value="${esc(values[i])}">
            <button type="button" class="btn step" data-p="${i}" data-d="1" aria-label="${esc(name)}: 1 addieren">+</button>
          </div>
        </div>`).join('')}
    </div>
    <div class="round-actions">
      <p id="round-status" class="round-status" aria-live="polite"></p>
      <div class="actions">
        ${editing
          ? '<button type="button" id="cancel-edit" class="btn ghost">Abbrechen</button>'
          : '<button type="button" id="clear-draft" class="btn ghost">Leeren</button>'}
        <button type="button" id="save-round" class="btn primary">${editing ? 'Änderung speichern' : 'Runde speichern'}</button>
      </div>
    </div>`;
  updateRoundStatus();
}

/** Prüft die Eingaben der Runde. Gibt den Index der ersten fehlenden oder ungültigen Eingabe zurück, sonst -1. */
function firstMissing() {
  return currentDraft().findIndex((v) => !isValid(v));
}

function isValid(text) {
  try {
    parseScore(text);
    return true;
  } catch {
    return false;
  }
}

function updateRoundStatus() {
  const values = currentDraft();
  let missing = 0;
  let invalid = 0;
  values.forEach((v, i) => {
    const input = $(`#score-${i}`);
    const empty = v.trim() === '';
    const bad = !empty && !isValid(v);
    if (empty) missing++;
    if (bad) invalid++;
    if (input) input.classList.toggle('invalid', bad);
  });

  const status = $('#round-status');
  if (invalid) status.textContent = invalid === 1 ? '1 Eingabe ist ungültig' : `${invalid} Eingaben sind ungültig`;
  else if (missing) status.textContent = missing === 1 ? 'Noch 1 Eintrag fehlt' : `Noch ${missing} Einträge fehlen`;
  else status.textContent = 'Alle Punkte eingetragen';
  $('#save-round').disabled = missing > 0 || invalid > 0;
}

function stepBy(btn) {
  const i = Number(btn.dataset.p);
  const values = currentDraft();
  let current = 0;
  try {
    current = parseScore(values[i]);
  } catch {
    current = 0;
  }
  const next = Math.min(MAX_SCORE, Math.max(MIN_SCORE, current + Number(btn.dataset.d)));
  values[i] = String(next);
  const input = $(`#score-${i}`);
  input.value = values[i];
  input.classList.remove('invalid');
  updateRoundStatus();
}

function onStepDown(e) {
  if (e.button !== 0) return;
  const btn = e.target.closest('.step');
  if (!btn) return;
  e.preventDefault();
  stepBy(btn);
  holdTimer = setTimeout(() => {
    holdRepeat = setInterval(() => stepBy(btn), HOLD_INTERVAL);
  }, HOLD_DELAY);
}

function stopHold() {
  clearTimeout(holdTimer);
  clearInterval(holdRepeat);
  holdTimer = null;
  holdRepeat = null;
}

function onRoundClick(e) {
  const step = e.target.closest('.step');
  // Maus und Touch wirken schon beim Drücken. Ein Klick mit Tastatur hat detail 0.
  if (step) {
    if (e.detail === 0) stepBy(step);
    return;
  }
  if (e.target.closest('#save-round')) return onSaveRound();
  if (e.target.closest('#cancel-edit')) {
    app.editing = null;
    app.editDraft = [];
    return render();
  }
  if (e.target.closest('#clear-draft')) {
    app.draft = zeros(app.game.players.length);
    return render();
  }
}

function onScoreKey(e) {
  if (e.key !== 'Enter' || !e.target.matches('.score-input')) return;
  e.preventDefault();
  const i = Number(e.target.dataset.p);
  if (i < app.game.players.length - 1) return $(`#score-${i + 1}`).focus();
  const missing = firstMissing();
  if (missing === -1) return onSaveRound();
  $(`#score-${missing}`).focus();
}

function onSaveRound() {
  const names = app.game.players;
  const scores = [];
  for (let i = 0; i < names.length; i++) {
    try {
      scores.push(parseScore(currentDraft()[i]));
    } catch (err) {
      toast(`${names[i]}: ${err.message}`);
      $(`#score-${i}`).focus();
      return;
    }
  }

  let next;
  try {
    next = app.editing === null ? addRound(app.game, scores) : editRound(app.game, app.editing, scores);
  } catch (err) {
    toast(err.message);
    return;
  }
  app.game = next;
  if (app.editing === null) {
    app.draft = zeros(names.length);
  } else {
    app.editing = null;
    app.editDraft = [];
  }
  saveGame();
  render();
}

function startEdit(index) {
  const s = analyze(app.game);
  app.editing = index;
  app.editDraft = s.rounds[index].scores.map(String);
  render();
  $('#round-panel').scrollIntoView({ block: 'start' });
}

// ───────── Verlauf und Rechenschritte ─────────

function historyTable(s, editable) {
  if (s.rounds.length === 0) return '<p class="hint">Noch keine Runde eingetragen.</p>';
  const head = s.players.map((p) => `<th scope="col" class="seat">${esc(p)}</th>`).join('');
  const rows = s.rounds.map((r, idx) => `
    <tr class="${app.editing === idx ? 'edited-row' : ''}">
      <th scope="row">${r.number}</th>
      ${r.scores.map((v) => `<td>${signed(v)}</td>`).join('')}
      ${editable
        ? `<td><button type="button" class="btn ghost small" data-edit="${idx}" aria-label="Runde ${r.number} korrigieren">Korrigieren</button></td>`
        : ''}
    </tr>`).join('');
  const foot = `
    <tr>
      <th scope="row">Summe</th>
      ${s.totals.map((t) => `<td>${fmt(t)}</td>`).join('')}
      ${editable ? '<td></td>' : ''}
    </tr>`;
  const action = editable ? '<th scope="col"><span class="visually-hidden">Aktion</span></th>' : '';
  return `
    <table>
      <thead><tr><th scope="col">Runde</th>${head}${action}</tr></thead>
      <tbody>${rows}</tbody>
      <tfoot>${foot}</tfoot>
    </table>`;
}

function stepsList(s) {
  if (s.steps.length === 0) return '<li>Noch keine Schritte</li>';
  return s.steps.map((st) => `
    <li>
      <strong>${esc(st.title)}</strong>
      ${st.detail ? `<div class="detail">${esc(st.detail)}</div>` : ''}
      <div class="totals">Stand: ${s.players.map((p, i) => `${esc(p)} ${fmt(st.totals[i])}`).join(' · ')}</div>
    </li>`).join('');
}

// ───────── Endstand ─────────

function renderEnd(s) {
  const rounds = s.rounds.length;
  $('#end-meta').textContent = `${s.players.length} Spieler · ${rounds} ${plural(rounds, 'Runde', 'Runden')} · ${dirText(s.direction)}`;
  const winners = s.standings.filter((x) => x.rank === 1).map((x) => x.name);
  $('#winner-text').textContent = winners.length === 1
    ? `Sieger: ${winners[0]}`
    : `Geteilter Sieg: ${joinNames(winners)}`;
  $('#standings').innerHTML = s.standings.map((x) => `
    <li class="p${x.index}">
      <span class="place">${x.rank}.</span>
      <span>${esc(x.name)}</span>
      <span class="sum">${fmt(x.total)}</span>
    </li>`).join('');
  $('#end-history').innerHTML = historyTable(s, false);
}

// ───────── Aktionen mit Bestätigung ─────────

async function onUndo() {
  const s = analyze(app.game);
  const last = s.steps[0];
  if (!last) return;
  const ok = await confirmDialog('Letzte Aktion zurücknehmen?', `Zurückgenommen wird: „${last.title}“.`, 'Zurücknehmen');
  if (!ok) return;
  app.game = undo(app.game);
  app.editing = null;
  app.editDraft = [];
  saveGame();
  render();
}

async function onNewGame() {
  const ended = app.game && analyze(app.game).status === 'ended';
  if (app.game && !ended) {
    const ok = await confirmDialog('Neues Spiel beginnen?', 'Der Stand des laufenden Spiels wird gelöscht.', 'Neues Spiel');
    if (!ok) return;
  }
  app.game = null;
  app.editing = null;
  saveGame();
  openSetup();
}

async function onRematch() {
  const ok = await confirmDialog(
    'Rückspiel starten?',
    'Ein neues Spiel mit denselben Spielern und Einstellungen beginnt. Der Stand dieses Spiels wird ersetzt.',
    'Rückspiel',
  );
  if (!ok) return;
  const { players, target, direction } = app.game;
  startNewGame(players, target, direction);
}

function onEnd() {
  confirmDialog(
    'Spiel beenden?',
    'Danach lassen sich keine Runden mehr eintragen. Mit „Letzte Aktion“ lässt sich das rückgängig machen.',
    'Beenden',
  ).then((ok) => {
    if (!ok) return;
    app.game = endGame(app.game);
    app.editing = null;
    saveGame();
    render();
  });
}

function onContinue() {
  app.game = continueGame(app.game);
  saveGame();
  render();
}

// ───────── Start ─────────

function bindEvents() {
  $('#setup-form').addEventListener('submit', onSetupSubmit);
  $('#count-options').addEventListener('change', (e) => {
    if (e.target.name !== 'count') return;
    readSetupFromDom();
    renderNameFields();
  });
  $('#target-select').addEventListener('change', () => {
    readSetupFromDom();
    $('#custom-target').hidden = app.setup.target !== 'custom';
  });
  $('#back-to-game').addEventListener('click', () => render());

  $('#undo-btn').addEventListener('click', onUndo);
  $('#end-undo').addEventListener('click', onUndo);
  $('#new-btn').addEventListener('click', onNewGame);
  $('#new-from-end').addEventListener('click', onNewGame);
  $('#end-btn').addEventListener('click', onEnd);
  $('#banner-end').addEventListener('click', onEnd);
  $('#banner-continue').addEventListener('click', onContinue);
  $('#rematch-btn').addEventListener('click', onRematch);

  const panel = $('#round-panel');
  panel.addEventListener('input', (e) => {
    if (!e.target.matches('.score-input')) return;
    currentDraft()[Number(e.target.dataset.p)] = e.target.value;
    updateRoundStatus();
  });
  panel.addEventListener('keydown', onScoreKey);
  // Die vorbelegte 0 wird beim Antippen markiert, damit sie überschrieben wird (z. B. -3 statt 0-3).
  panel.addEventListener('focusin', (e) => {
    if (e.target.matches('.score-input')) e.target.select();
  });
  panel.addEventListener('pointerdown', onStepDown);
  panel.addEventListener('pointerleave', stopHold);
  window.addEventListener('pointerup', stopHold);
  window.addEventListener('pointercancel', stopHold);
  panel.addEventListener('click', onRoundClick);

  $('#history-table').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-edit]');
    if (btn) startEdit(Number(btn.dataset.edit));
  });
}

/**
 * Rechenschritte ein- und ausklappen. Die letzte Wahl wird gemerkt.
 * Ohne gespeicherte Wahl sind sie auf dem Desktop offen und auf dem Handy zu.
 */
function initSteps() {
  const details = $('#steps-details');
  const saved = readStore(KEY_STEPS);
  details.open = saved === null ? window.matchMedia('(min-width: 960px)').matches : saved === 'open';
  details.addEventListener('toggle', () => writeStore(KEY_STEPS, details.open ? 'open' : 'closed'));
}

function init() {
  new ResizeObserver(fitScoreboard).observe($('#scoreboard'));
  buildCountOptions();
  loadSetup();
  initSteps();
  app.game = loadGame();
  bindEvents();
  if (app.game) render();
  else openSetup();
}

init();

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {
    // Ohne Service Worker funktioniert die App trotzdem, nur ohne Offline-Betrieb.
  });
}
