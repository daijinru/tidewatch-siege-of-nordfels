const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../js/campaign.js');
require('../js/terrain.js');
require('../js/game.js');
require('../js/controls.js');
require('../js/saves.js');
const T = global.Tidewatch;

function setup() {
  const s = T.newGame();
  let time = 0;
  const field = T.fieldControls(
    () => s,
    () => {},
    () => {},
    () => time,
  );
  const at = (i) => {
    const { x, y } = T.stage(s.stageId).plots[i];
    Object.assign(s.hero, { x, y });
  };
  const advance = (seconds) => {
    time += seconds;
    field.tick();
  };
  return { s, field, at, advance };
}

test('each island offers its fixed sites and a gate on every road', () => {
  for (const stage of T.campaigns) {
    const s = T.newGame(stage.id);
    const types = new Set();
    stage.plots.forEach((p, i) => {
      Object.assign(s.hero, { x: p.x, y: p.y });
      assert.equal(T.nearSite(s), i);
      assert.equal(T.siteOffer(s, i).cost, T.types[p.type].cost);
      if (p.gate) assert.equal(p.type, 'wall');
      types.add(p.type);
    });
    assert.equal(types.size, 4);
  }
});
test('payment cancels on release or leaving range and commits only once per press', () => {
  const { s, field, at, advance } = setup();
  at(4);
  field.startPrimary('space');
  advance(0.25);
  field.endPrimary('space');
  assert.equal(s.coins, 12);
  field.startPrimary('space');
  at(0);
  advance(4);
  at(4);
  advance(4);
  assert.equal(s.buildings.length, 0);
  assert.equal(s.phase, 'day');
  field.endPrimary('space');
  field.startPrimary('mouse');
  advance(1);
  field.endPrimary('space');
  advance(5);
  assert.deepEqual(
    s.buildings.map((b) => [b.type, b.level]),
    [['mill', 1]],
  );
  assert.equal(s.coins, 8);
  field.endPrimary('mouse');
  field.startPrimary('space');
  advance(1);
  assert.equal(s.buildings[0].level, 2);
  assert.equal(s.coins, 3);
  field.endPrimary('space');
  at(0);
  field.startPrimary('space');
  advance(5);
  assert.equal(s.coins, 3);
  assert.equal(s.phase, 'day');
});
test('night countdown cancels on release, entering a site or losing focus; continuing to hold never fires the skill', () => {
  const { s, field, at, advance } = setup(),
    origin = { x: s.hero.x, y: s.hero.y };
  field.startPrimary('space');
  advance(2.9);
  field.endPrimary('space');
  assert.equal(s.phase, 'day');
  field.startPrimary('space');
  at(2);
  advance(3);
  field.endPrimary('space');
  assert.equal(s.phase, 'day');
  assert.equal(s.buildings.length, 0);
  Object.assign(s.hero, origin);
  field.startPrimary('pad');
  advance(2);
  field.clear();
  advance(2);
  assert.equal(s.phase, 'day');
  field.startPrimary('space');
  advance(3);
  advance(2);
  assert.equal(s.phase, 'night');
  assert.equal(s.skillCool, 0);
  field.endPrimary('space');
  field.startPrimary('mouse');
  assert.equal(s.skillCool, 6);
});
test('gather locally, pass another barracks, and place one type without disturbing the rest', () => {
  const { s, field, at, advance } = setup();
  s.coins = 40;
  T.build(s, 2, 'barracks');
  T.build(s, 5, 'barracks');
  T.upgrade(s, 5);
  at(2);
  field.startCommand('R');
  assert.equal(s.guards.filter((g) => g.follow).length, 2);
  at(5);
  advance(0.1);
  field.endCommand('R');
  assert.equal(s.guards.filter((g) => g.follow).length, 5);
  field.startCommand('F', true);
  advance(0.51);
  field.endCommand('F');
  assert.ok(
    s.guards.filter((g) => g.power === 9).every((g) => g.fixed && !g.follow && g.x === g.post.x),
  );
  assert.ok(s.guards.filter((g) => g.power === 6).every((g) => g.follow));
  at(2);
  field.startCommand('R');
  field.endCommand('R');
  assert.ok(s.guards.filter((g) => g.power === 6).every((g) => !g.fixed && !g.follow));
  field.group(3);
  assert.ok(s.guards.every((g) => !g.follow));
  field.group(1);
  assert.ok(s.guards.every((g) => g.follow));
});
test('fixed formations resist chasing, and independent posts survive a reload', () => {
  const { s, at } = setup();
  s.coins = 30;
  T.build(s, 2, 'barracks');
  T.build(s, 5, 'barracks');
  at(0);
  T.setOrder(s, 'hold', s.guards.slice(0, 2), true);
  at(4);
  T.setOrder(s, 'hold', s.guards.slice(2));
  const db = new Map(),
    storage = { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) };
  T.openArchive(storage).save(s);
  const saved = T.openArchive(storage).slot(s.stageId).run;
  assert.deepEqual(saved.guards, s.guards);
  const g = saved.guards[0],
    start = { x: g.x, y: g.y };
  T.startNight(saved);
  T.update(saved, 0.3);
  Object.assign(saved.enemies[0], { x: g.x + 30, y: g.y, speed: 0, hp: 500 });
  for (let i = 0; i < 15; i++) T.update(saved, 0.04);
  assert.equal(T.distance(g, start), 0);
});
test('a damaged rider returns to full-speed gallop after recovering', () => {
  function step(hp, gallop) {
    const { s } = setup(),
      x = s.hero.x;
    T.startNight(s);
    s.spawnIn = 100;
    s.hero.hp = hp;
    T.update(s, 0.1, { right: true, gallop });
    return s.hero.x - x;
  }
  assert.ok(step(45, true) > step(45, false) * 1.5);
  assert.equal(step(35, true), step(45, false));
  const { s } = setup();
  T.startNight(s);
  s.spawnIn = 100;
  s.hero.hp = 39;
  for (let i = 0; i < 65; i++) T.update(s, 0.05);
  assert.equal(s.hero.hp, 45);
});

test('holds finish against real time even when the button is released between frames', () => {
  const s = T.newGame();
  let seconds = 0;
  const controls = T.fieldControls(
    () => s,
    () => {},
    () => {},
    () => seconds,
  );
  controls.startPrimary('mouse');
  seconds = 2.99;
  controls.endPrimary('mouse');
  assert.equal(s.phase, 'day');
  controls.startPrimary('mouse');
  seconds += 3.01;
  controls.endPrimary('mouse');
  assert.equal(s.phase, 'night');
  assert.equal(s.skillCool, 0);
});

test('a fallen rider can choose where to recover but cannot issue combat commands', () => {
  const { s, field } = setup();
  T.startNight(s);
  s.spawnIn = 100;
  s.hero.down = 5;
  s.hero.hp = 0;
  const x = s.hero.x;
  field.startPrimary('space');
  assert.equal(s.skillCool, 0);
  for (let i = 0; i < 10; i++) T.update(s, 0.05, { right: true, gallop: true });
  assert.ok(s.hero.x > x);
  const rallyPoint = { x: s.hero.x, y: s.hero.y };
  for (let i = 0; i < 91; i++) T.update(s, 0.05);
  assert.equal(s.hero.hp, 45);
  assert.equal(T.distance(rallyPoint, s.hero), 0);
});

test('older saves with one army order keep every soldier at the previous post', () => {
  const { s } = setup();
  T.build(s, 2, 'barracks');
  s.order = 'hold';
  s.post = { x: 388, y: 218 };
  s.guards.forEach((g) => delete g.follow);
  const storage = { getItem: (k) => (k.endsWith(':greyshoal') ? JSON.stringify({ run: s }) : null) };
  const restored = T.openArchive(storage).slot('greyshoal').run;
  assert.ok(restored.guards.every((g) => g.follow === false && T.distance(g.post, s.post) < 20));
  s.order = 'follow';
  s.post = null;
  assert.ok(
    T.openArchive(storage)
      .slot('greyshoal')
      .run.guards.every((g) => g.follow === true),
  );
});
