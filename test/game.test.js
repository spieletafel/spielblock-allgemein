import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  parseScore,
  addRound,
  editRound,
  endGame,
  continueGame,
  undo,
  analyze,
  standingsOf,
  serialize,
  deserialize,
  roundCount,
} from '../js/game.js';

const twoPlayers = (extra = {}) => createGame({ names: ['Anna', 'Ben'], ...extra });

test('createGame: Standardnamen und Vorgaben', () => {
  const g = createGame({ names: ['', '  ', 'Cem'] });
  assert.deepEqual(g.players, ['Spieler 1', 'Spieler 2', 'Cem']);
  assert.equal(g.target, null);
  assert.equal(g.direction, 'low');
  assert.deepEqual(g.events, []);
});

test('createGame: Spielerzahl, Namen, Ziel und Richtung werden geprüft', () => {
  assert.throws(() => createGame({ names: ['A'] }), RangeError);
  assert.throws(() => createGame({ names: Array.from({ length: 9 }, (_, i) => `P${i}`) }), RangeError);
  assert.throws(() => createGame({ names: ['A', 'a'] }), /nur einmal/);
  assert.throws(() => createGame({ names: ['A', 'B'.repeat(21)] }), /höchstens 20/);
  assert.doesNotThrow(() => createGame({ names: ['A', 'B'.repeat(20)] }));
  assert.throws(() => createGame({ names: ['A', 'B'], target: 0 }), RangeError);
  assert.throws(() => createGame({ names: ['A', 'B'], target: 2.5 }), RangeError);
  assert.throws(() => createGame({ names: ['A', 'B'], direction: 'mitte' }), RangeError);
});

test('parseScore: ganze Zahlen, Unicode-Minus und Grenzen', () => {
  assert.equal(parseScore('12'), 12);
  assert.equal(parseScore(' +7 '), 7);
  assert.equal(parseScore('−5'), -5);
  assert.equal(parseScore('–3'), -3);
  assert.equal(parseScore(0), 0);
  assert.equal(parseScore('999'), 999);
  assert.equal(parseScore('-999'), -999);
  assert.throws(() => parseScore(''), /ganze Zahl/);
  assert.throws(() => parseScore('2,5'), /ganze Zahl/);
  assert.throws(() => parseScore('abc'), /ganze Zahl/);
  assert.throws(() => parseScore('1000'), /zwischen -999 und 999/);
  assert.throws(() => parseScore(null), /ganze Zahl/);
});

test('addRound: Runden summieren sich, Negativpunkte sind erlaubt', () => {
  let g = twoPlayers();
  g = addRound(g, ['12', '-3']);
  g = addRound(g, [5, '−10']);
  const s = analyze(g);
  assert.deepEqual(s.totals, [17, -13]);
  assert.equal(roundCount(g), 2);
  assert.deepEqual(s.rounds[1].totals, [17, -13]);
  assert.deepEqual(s.rounds[0].totals, [12, -3]);
});

test('addRound: falsche Anzahl Punkte wird abgelehnt', () => {
  assert.throws(() => addRound(twoPlayers(), [1]), /für jeden Spieler/i);
  assert.throws(() => addRound(twoPlayers(), [1, 2, 3]), /für jeden Spieler/i);
});

test('Aktionen verändern das alte Spiel nicht', () => {
  const g0 = twoPlayers();
  const g1 = addRound(g0, [1, 2]);
  assert.equal(g0.events.length, 0);
  assert.equal(g1.events.length, 1);
});

test('editRound: korrigiert eine Runde, Anzahl bleibt gleich', () => {
  let g = addRound(twoPlayers(), [10, 20]);
  g = addRound(g, [1, 1]);
  g = editRound(g, 0, [-4, 20]);
  const s = analyze(g);
  assert.deepEqual(s.rounds[0].scores, [-4, 20]);
  assert.deepEqual(s.totals, [-3, 21]);
  assert.equal(roundCount(g), 2);
  assert.equal(s.steps[0].title, 'Runde 1 korrigiert');
});

test('editRound: unbekannte Runde wird abgelehnt', () => {
  const g = addRound(twoPlayers(), [1, 2]);
  assert.throws(() => editRound(g, 1, [1, 2]), /gibt es nicht/);
  assert.throws(() => editRound(g, -1, [1, 2]), /gibt es nicht/);
});

test('undo: nimmt das letzte Ereignis zurück, auch eine Korrektur', () => {
  let g = addRound(twoPlayers(), [10, 20]);
  g = editRound(g, 0, [0, 0]);
  assert.deepEqual(analyze(g).totals, [0, 0]);
  g = undo(g);
  assert.deepEqual(analyze(g).totals, [10, 20]);
  g = undo(g);
  assert.equal(roundCount(g), 0);
  assert.throws(() => undo(g), /nichts zurückzunehmen/);
});

test('Rangliste: niedrigste Punkte gewinnen bei direction "low"', () => {
  const s = analyze(addRound(twoPlayers({ direction: 'low' }), [30, 10]));
  assert.equal(s.standings[0].name, 'Ben');
  assert.equal(s.standings[0].rank, 1);
  assert.equal(s.standings[1].rank, 2);
});

test('Rangliste: höchste Punkte gewinnen bei direction "high"', () => {
  const s = analyze(addRound(twoPlayers({ direction: 'high' }), [30, 10]));
  assert.equal(s.standings[0].name, 'Anna');
});

test('Rangliste: Gleichstand teilt sich den Platz', () => {
  const ranks = standingsOf(['A', 'B', 'C', 'D'], [5, 2, 5, 9], 'low');
  assert.deepEqual(ranks.map((r) => [r.name, r.rank]), [
    ['B', 1],
    ['A', 2],
    ['C', 2],
    ['D', 4],
  ]);
});

test('Ziel: Status "target", sobald ein Stand das Ziel erreicht', () => {
  let g = twoPlayers({ target: 100 });
  g = addRound(g, [60, 40]);
  assert.equal(analyze(g).status, 'active');
  g = addRound(g, [45, 10]);
  assert.equal(analyze(g).status, 'target');
});

test('Ziel: Weiterspielen blendet die Entscheidung aus', () => {
  let g = addRound(twoPlayers({ target: 50 }), [60, 0]);
  g = continueGame(g);
  assert.equal(analyze(g).status, 'active');
  g = addRound(g, [1, 1]);
  assert.equal(analyze(g).status, 'active');
});

test('continueGame ist ohne erreichtes Ziel nicht erlaubt', () => {
  assert.throws(() => continueGame(addRound(twoPlayers({ target: 100 }), [1, 1])), /Weiterspielen/);
});

test('endGame: beendet das Spiel, danach keine Runden mehr', () => {
  let g = addRound(twoPlayers(), [1, 2]);
  g = endGame(g);
  assert.equal(analyze(g).status, 'ended');
  assert.throws(() => addRound(g, [1, 1]), /bereits beendet/);
  assert.throws(() => endGame(g), /bereits beendet/);
});

test('endGame: ohne Runde nicht erlaubt', () => {
  assert.throws(() => endGame(twoPlayers()), /mindestens eine Runde/);
});

test('undo nach Spielende öffnet das Spiel wieder', () => {
  let g = endGame(addRound(twoPlayers(), [1, 2]));
  g = undo(g);
  assert.equal(analyze(g).status, 'active');
  g = addRound(g, [1, 1]);
  assert.equal(roundCount(g), 2);
});

test('editRound ist auch nach Spielende möglich', () => {
  let g = endGame(addRound(twoPlayers(), [1, 2]));
  g = editRound(g, 0, [5, 5]);
  assert.deepEqual(analyze(g).totals, [5, 5]);
  assert.equal(analyze(g).status, 'ended');
});

test('steps: neueste zuerst, mit Stand nach jedem Schritt', () => {
  let g = addRound(twoPlayers(), [3, -1]);
  g = endGame(addRound(g, [2, 2]));
  const s = analyze(g);
  assert.deepEqual(s.steps.map((x) => x.title), [
    'Spiel beendet',
    'Runde 2 eingetragen',
    'Runde 1 eingetragen',
  ]);
  assert.deepEqual(s.steps[0].totals, [5, 1]);
  assert.equal(s.steps[1].detail, 'Anna +2 · Ben +2');
  assert.equal(s.steps[2].detail, 'Anna +3 · Ben −1');
});

test('serialize und deserialize: vollständiger Rundlauf', () => {
  let g = addRound(twoPlayers({ target: 80, direction: 'high' }), [7, 8]);
  g = editRound(g, 0, [9, 8]);
  g = addRound(g, [-2, 4]);
  const restored = deserialize(serialize(g));
  assert.deepEqual(analyze(restored), analyze(g));
});

test('deserialize: beschädigte Daten ergeben null', () => {
  assert.equal(deserialize('kein json'), null);
  assert.equal(deserialize('null'), null);
  assert.equal(deserialize(JSON.stringify({ v: 2, players: ['A', 'B'], events: [] })), null);
  assert.equal(deserialize(JSON.stringify({ v: 1, players: ['A'], events: [] })), null);
  const broken = JSON.stringify({ v: 1, players: ['A', 'B'], target: null, direction: 'low', events: [{ t: 'round', scores: [1] }] });
  assert.equal(deserialize(broken), null);
  const unknown = JSON.stringify({ v: 1, players: ['A', 'B'], target: null, direction: 'low', events: [{ t: 'xyz' }] });
  assert.equal(deserialize(unknown), null);
});
