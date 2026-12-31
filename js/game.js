// Spiellogik des Punkte-Zählers. Ohne DOM, ohne Seiteneffekte.
// Ein Spiel ist eine Liste von Ereignissen. Der Stand wird bei jeder Auswertung aus dieser Liste berechnet.
// Jede Aktion gibt ein neues Spielobjekt zurück. Das alte bleibt unverändert.

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const MAX_NAME_LENGTH = 20;
export const MIN_SCORE = -999;
export const MAX_SCORE = 999;
export const MAX_TARGET = 9999;
export const DIRECTIONS = ['low', 'high'];
export const SAVE_VERSION = 1;

/** Erzeugt ein neues Spiel ohne Runden. */
export function createGame({ names = [], target = null, direction = 'low' } = {}) {
  if (!Array.isArray(names)) throw new RangeError('Die Namen müssen als Liste angegeben werden');
  if (names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) {
    throw new RangeError(`Spielerzahl muss zwischen ${MIN_PLAYERS} und ${MAX_PLAYERS} liegen`);
  }
  const players = names.map((name, i) => cleanName(name, i));
  const lower = players.map((p) => p.toLowerCase());
  if (new Set(lower).size !== lower.length) throw new RangeError('Jeder Name darf nur einmal vorkommen');

  if (target !== null && (!Number.isInteger(target) || target < 1 || target > MAX_TARGET)) {
    throw new RangeError(`Das Ziel muss zwischen 1 und ${MAX_TARGET} liegen`);
  }
  if (!DIRECTIONS.includes(direction)) throw new RangeError('Unbekannte Gewinnrichtung');

  return { players, target, direction, events: [] };
}

/** Wandelt eine Eingabe in eine ganze Punktzahl um. Akzeptiert auch das typografische Minus. */
export function parseScore(value) {
  const text = String(value ?? '').trim().replace(/[−–]/g, '-');
  if (!/^[+-]?\d+$/.test(text)) throw new RangeError('Bitte eine ganze Zahl eingeben');
  const n = Number(text);
  if (n < MIN_SCORE || n > MAX_SCORE) {
    throw new RangeError(`Punkte müssen zwischen ${MIN_SCORE} und ${MAX_SCORE} liegen`);
  }
  return n;
}

/** Trägt eine Runde ein. `scores` hat einen Eintrag je Spieler in Sitzreihenfolge. */
export function addRound(game, scores) {
  assertActive(game);
  return withEvent(game, { t: 'round', scores: normalizeScores(game, scores) });
}

/** Korrigiert eine bereits eingetragene Runde (0 ist die erste Runde). */
export function editRound(game, index, scores) {
  if (!Number.isInteger(index) || index < 0 || index >= roundCount(game)) {
    throw new RangeError('Diese Runde gibt es nicht');
  }
  return withEvent(game, { t: 'edit', index, scores: normalizeScores(game, scores) });
}

/** Beendet das Spiel. Der Stand bleibt sichtbar, es lassen sich keine Runden mehr eintragen. */
export function endGame(game) {
  assertActive(game);
  if (roundCount(game) === 0) throw new Error('Vor dem Beenden muss mindestens eine Runde eingetragen sein');
  return withEvent(game, { t: 'end' });
}

/** Spielt nach Erreichen des Ziels weiter. */
export function continueGame(game) {
  if (analyze(game).status !== 'target') {
    throw new Error('Weiterspielen ist nur möglich, wenn das Ziel erreicht ist');
  }
  return withEvent(game, { t: 'continue' });
}

/** Nimmt das letzte Ereignis zurück. */
export function undo(game) {
  if (game.events.length === 0) throw new Error('Es gibt nichts zurückzunehmen');
  return { ...game, events: game.events.slice(0, -1) };
}

/** Anzahl der eingetragenen Runden (Korrekturen ändern die Anzahl nicht). */
export function roundCount(game) {
  return game.events.filter((ev) => ev.t === 'round').length;
}

/**
 * Wertet das Spiel aus.
 * status: 'active' (läuft), 'target' (Ziel erreicht, Entscheidung offen), 'ended' (beendet).
 */
export function analyze(game) {
  const n = game.players.length;
  const rounds = [];
  const steps = [];
  let ended = false;
  let continued = false;

  for (const ev of game.events) {
    if (ev.t === 'round') {
      rounds.push(ev.scores);
      steps.push({
        title: `Runde ${rounds.length} eingetragen`,
        detail: describeScores(game.players, ev.scores),
        totals: totalsOf(rounds, n),
      });
    } else if (ev.t === 'edit') {
      rounds[ev.index] = ev.scores;
      steps.push({
        title: `Runde ${ev.index + 1} korrigiert`,
        detail: describeScores(game.players, ev.scores),
        totals: totalsOf(rounds, n),
      });
    } else if (ev.t === 'end') {
      ended = true;
      steps.push({ title: 'Spiel beendet', detail: '', totals: totalsOf(rounds, n) });
    } else if (ev.t === 'continue') {
      continued = true;
      steps.push({ title: 'Ohne Ziel weitergespielt', detail: '', totals: totalsOf(rounds, n) });
    }
  }

  const totals = totalsOf(rounds, n);
  const reached = game.target !== null && totals.some((t) => t >= game.target);
  const status = ended ? 'ended' : reached && !continued ? 'target' : 'active';

  return {
    players: game.players,
    target: game.target,
    direction: game.direction,
    rounds: rounds.map((scores, i) => ({
      number: i + 1,
      scores,
      totals: totalsOf(rounds.slice(0, i + 1), n),
    })),
    totals,
    standings: standingsOf(game.players, totals, game.direction),
    status,
    steps: steps.reverse(),
  };
}

/** Rangliste mit Platzziffern. Gleiche Punkte teilen sich einen Platz (1, 1, 3, …). */
export function standingsOf(players, totals, direction) {
  const sign = direction === 'low' ? 1 : -1;
  const order = players
    .map((name, index) => ({ index, name, total: totals[index] }))
    .sort((a, b) => sign * (a.total - b.total) || a.index - b.index);

  let rank = 0;
  let previous = null;
  return order.map((entry, position) => {
    if (previous === null || entry.total !== previous) rank = position + 1;
    previous = entry.total;
    return { ...entry, rank };
  });
}

/** Serialisiert das Spiel für den localStorage. */
export function serialize(game) {
  return JSON.stringify({
    v: SAVE_VERSION,
    players: game.players,
    target: game.target,
    direction: game.direction,
    events: game.events,
  });
}

/**
 * Liest ein gespeichertes Spiel. Gibt null zurück, wenn die Daten fehlen oder beschädigt sind.
 * Die Ereignisse werden erneut über die öffentlichen Aktionen abgespielt, damit nur gültige Spiele entstehen.
 */
export function deserialize(raw) {
  try {
    const data = JSON.parse(raw);
    if (!data || data.v !== SAVE_VERSION || !Array.isArray(data.events)) return null;
    let game = createGame({ names: data.players, target: data.target, direction: data.direction });
    for (const ev of data.events) game = replay(game, ev);
    return game;
  } catch {
    return null;
  }
}

// ───────── interne Hilfsfunktionen ─────────

function replay(game, ev) {
  switch (ev?.t) {
    case 'round':
      return addRound(game, ev.scores);
    case 'edit':
      return editRound(game, ev.index, ev.scores);
    case 'end':
      return endGame(game);
    case 'continue':
      return continueGame(game);
    default:
      throw new RangeError('Unbekanntes Ereignis');
  }
}

function cleanName(name, i) {
  const text = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (text === '') return `Spieler ${i + 1}`;
  if (text.length > MAX_NAME_LENGTH) {
    throw new RangeError(`Namen dürfen höchstens ${MAX_NAME_LENGTH} Zeichen lang sein`);
  }
  return text;
}

function normalizeScores(game, scores) {
  if (!Array.isArray(scores) || scores.length !== game.players.length) {
    throw new RangeError('Für jeden Spieler muss eine Punktzahl eingetragen sein');
  }
  return scores.map((s) => parseScore(s));
}

function assertActive(game) {
  if (analyze(game).status === 'ended') throw new Error('Das Spiel ist bereits beendet');
}

function withEvent(game, ev) {
  return { ...game, events: [...game.events, ev] };
}

function totalsOf(rounds, n) {
  const totals = new Array(n).fill(0);
  for (const scores of rounds) scores.forEach((s, i) => { totals[i] += s; });
  return totals;
}

function describeScores(players, scores) {
  return scores.map((s, i) => `${players[i]} ${signed(s)}`).join(' · ');
}

function signed(n) {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0';
}
