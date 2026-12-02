const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../js/campaign.js');
require('../js/terrain.js');
require('../js/game.js');
require('../js/saves.js');
const T = global.Tidewatch;
function memory() {
  const db = new Map();
  return { getItem: (key) => db.get(key) ?? null, setItem: (key, value) => db.set(key, value) };
}
const plans = {
  greyshoal: [
    ['mill', 4],
    ['tower', 0],
    ['upgrade', 4],
    ['tower', 3],
    ['barracks', 2],
    ['upgrade', 0],
    ['tower', 6],
    ['upgrade', 3],
    ['barracks', 5],
  ],
  amber: [
    ['mill', 6],
    ['tower', 5],
    ['upgrade', 6],
    ['tower', 2],
    ['barracks', 3],
    ['upgrade', 5],
    ['upgrade', 2],
    ['tower', 7],
    ['wall', 9],
  ],
  frost: [
    ['tower', 3],
    ['mill', 7],
    ['upgrade', 7],
    ['tower', 2],
    ['barracks', 4],
    ['upgrade', 3],
    ['upgrade', 2],
    ['upgrade', 4],
    ['tower', 5],
    ['wall', 10],
    ['upgrade', 5],
  ],
};
for (const stage of T.campaigns) {
  test(stage.name + ' has a winning five-night route within its actual gold budget', () => {
    const s = T.newGame(stage.id),
      plan = plans[stage.id].slice();
    for (const night of stage.waves) {
      while (plan.length) {
        const [type, index] = plan[0];
        if (type === 'upgrade' ? T.upgrade(s, index) : T.build(s, index, type)) break;
        plan.shift();
      }
      assert.ok(s.coins >= 0);
      assert.ok(T.startNight(s));
      for (let i = 0; i < 5500 && s.phase === 'night'; i++) {
        T.update(s, 0.033);
        if (s.enemies.some((e) => T.distance(s.hero, e) < 88)) T.rally(s);
      }
      assert.ok(s.phase === 'day' || s.phase === 'won');
    }
    assert.equal(s.phase, 'won');
    assert.equal(
      s.kills,
      stage.waves.reduce((n, w) => n + w.size, 0),
    );
    assert.ok(stage.plots.every((p) => T.onLand(stage, p.x, p.y)));
  });
}
test('upgrades and gates respect terrain, price, level cap and day phase', () => {
  const s = T.newGame(),
    gate = T.stage(s.stageId).gates[0].index;
  assert.ok(T.build(s, gate, 'tower'));
  assert.ok(T.build(s, 0, 'wall'));
  assert.equal(s.coins, 12);
  assert.equal(T.build(s, 0, 'mill'), '');
  assert.equal(T.upgrade(s, 0), '');
  assert.equal(T.income(s), 12);
  assert.ok(T.upgrade(s, 0));
  assert.ok(T.build(s, gate, 'wall'));
  assert.equal(s.coins, 3);
  T.startNight(s);
  assert.ok(T.upgrade(s, 0));
  assert.ok(T.build(s, 1, 'mill'));
});
function isolateAttacker(s, point, kind = 'raider', leg = 1) {
  s.spawned = T.wave(s).size;
  s.hero.x = 600;
  s.hero.y = 150;
  s.castleCool = 100;
  s.startTowerCool = 100;
  s.enemies = [
    {
      ...point,
      kind,
      hp: 100,
      maxHp: 100,
      speed: 28,
      side: 0,
      leg,
      jitter: 0,
      face: 1,
      step: 0,
      cool: 0,
      flash: 0,
    },
  ];
}
test('a broken mill loses its payout before dawn restores it', () => {
  const s = T.newGame(),
    stage = T.stage(s.stageId);
  T.build(s, 0, 'mill');
  T.startNight(s);
  isolateAttacker(s, stage.plots[0], 'scout');
  s.buildings[0].hp = 1;
  T.update(s, 0.033);
  assert.equal(s.buildings[0].hp, 0);
  s.enemies[0].hp = 0;
  T.update(s, 0.033);
  assert.equal(s.day, 2);
  assert.equal(s.lastIncome, 5);
  assert.equal(s.coins, 13);
  assert.equal(s.buildings[0].hp, T.durability(s.buildings[0]));
  assert.equal(T.income(s), 8);
});
test('a ram must break its own road gate before proceeding', () => {
  const s = T.newGame(),
    stage = T.stage(s.stageId),
    gate = stage.gates[0];
  T.build(s, gate.index, 'wall');
  T.startNight(s);
  isolateAttacker(s, stage.plots[gate.index], 'ram', gate.leg + 1);
  const start = s.enemies[0].x;
  T.update(s, 0.033);
  assert.equal(s.buildings[0].hp, 52);
  assert.equal(s.enemies[0].x, start);
  s.buildings[0].hp = 0;
  T.update(s, 0.033);
  assert.notEqual(s.enemies[0].x, start);
});
test('guards follow the rider, then hold the issued position after the rider leaves', () => {
  const s = T.newGame();
  T.build(s, 1, 'barracks');
  T.startNight(s);
  s.spawnIn = 100;
  assert.ok(T.setOrder(s, 'follow'));
  const before = T.distance(s.guards[0], s.hero);
  for (let i = 0; i < 30; i++) T.update(s, 0.033);
  assert.ok(T.distance(s.guards[0], s.hero) < before);
  T.setOrder(s, 'hold');
  const post = { ...s.post };
  for (let i = 0; i < 80; i++) T.update(s, 0.033, { right: true });
  assert.deepEqual(s.post, post);
  assert.ok(T.distance(s.guards[0], post) < 25);
  assert.ok(T.distance(s.hero, post) > 120);
});
test('legacy night saves resume with the same troops, structures, coins and wave clock', () => {
  const db = memory(),
    old = T.newGame();
  T.build(old, 0, 'mill');
  T.startNight(old);
  T.update(old, 1);
  old.version = 1;
  delete old.stageId;
  delete old.buildings[0].hp;
  delete old.buildings[0].level;
  delete old.hero.hp;
  old.enemies[0].heavy = true;
  delete old.enemies[0].kind;
  db.setItem('tidewatch-greyshoal-v1', JSON.stringify(old));
  const vault = T.openArchive(db),
    run = vault.slot('greyshoal').run;
  assert.equal(run.version, 2);
  assert.equal(run.phase, 'night');
  assert.equal(run.nightTime, old.nightTime);
  assert.equal(run.coins, old.coins);
  assert.equal(run.enemies[0].kind, 'shield');
  assert.equal(run.hero.hp, 45);
  assert.equal(T.income(run), 8);
  T.update(run, 0.04);
  vault.save(run);
  assert.equal(T.openArchive(db).slot('greyshoal').run.time, run.time);
});
test('replaying a chapter preserves its record, unlocked destination and independent saves', () => {
  const db = memory();
  let vault = T.openArchive(db);
  assert.equal(vault.unlocked(T.stage('amber')), false);
  const first = T.newGame();
  first.phase = 'won';
  first.day = 5;
  first.health = 86;
  vault.save(first);
  const second = T.newGame('amber');
  T.build(second, 2, 'tower');
  vault.save(second);
  vault.activate('amber');
  vault.save(T.newGame());
  vault = T.openArchive(db);
  assert.equal(vault.initialId, 'amber');
  assert.equal(vault.slot('greyshoal').best, 86);
  assert.equal(vault.slot('amber').run.buildings.length, 1);
  assert.equal(vault.unlocked(T.stage('frost')), false);
});

test('the formation placed in daylight remains at its post when night starts', () => {
  const s = T.newGame();
  T.build(s, 1, 'barracks');
  assert.equal(s.guards.length, 2);
  assert.ok(T.setOrder(s, 'follow'));
  for (let i = 0; i < 80; i++) T.update(s, 0.033);
  T.setOrder(s, 'hold');
  const positions = s.guards.map((g) => [g.x, g.y]);
  T.startNight(s);
  assert.deepEqual(
    s.guards.map((g) => [g.x, g.y]),
    positions,
  );
  assert.ok(s.post);
});
test('clicking across the south inlet takes the rider round the coast on dry land', () => {
  const s = T.newGame('frost'),
    stage = T.stage(s.stageId),
    goal = { x: 420, y: 340 };
  Object.assign(s.hero, { x: 254, y: 300 });
  assert.ok(T.moveTo(s, goal.x, goal.y));
  let detour = false;
  for (let i = 0; i < 2000 && s.target; i++) {
    T.update(s, 0.03);
    assert.ok(T.onLand(stage, s.hero.x, s.hero.y));
    detour ||= !!s.hero.detour?.length;
  }
  assert.ok(detour);
  assert.ok(T.distance(s.hero, goal) < 1);
});
test('the king recovers from defeat in combat but a breached keep ends the run', () => {
  const s = T.newGame(),
    stage = T.stage(s.stageId);
  T.startNight(s);
  const end = stage.routes[0].at(-1);
  isolateAttacker(s, { x: end[0], y: end[1] }, 'ram', stage.routes[0].length);
  Object.assign(s.hero, { x: end[0], y: end[1], hp: 1 });
  T.update(s, 0.033);
  assert.equal(s.hero.hp, 0);
  assert.ok(s.hero.down > 0);
  assert.equal(T.rally(s), false);
  s.enemies[0].cool = 10;
  for (let i = 0; i < 155; i++) T.update(s, 0.033);
  assert.equal(s.hero.down, 0);
  assert.equal(s.hero.hp, 45);
  s.hero.x = 500;
  s.health = 1;
  s.enemies[0].cool = 0;
  T.update(s, 0.033);
  assert.equal(s.phase, 'lost');
  assert.equal(T.startNight(s), false);
});
