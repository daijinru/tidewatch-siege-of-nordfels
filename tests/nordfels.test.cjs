const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const file of ['campaign', 'terrain', 'game', 'controls', 'saves', 'geometry', 'landscape'])
  require('../js/' + file + '.js');

const T = Tidewatch;
const stage = T.stage('nordfels');
const newRun = () => T.newGame(stage.id);
const build = (s, i) => assert.equal(T.build(s, i, stage.plots[i].type), '');
function defend(s) {
  assert.ok(T.startNight(s));
  for (let i = 0; i < 5500 && s.phase === 'night'; i++) {
    T.update(s, 0.033);
    T.rally(s);
  }
  assert.ok(['day', 'won'].includes(s.phase));
}
function storage() {
  const data = new Map();
  return { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
}

test('only the keep can be bought at arrival and purchases unlock the next grounds', () => {
  const s = newRun();
  assert.deepEqual(stage.plots.filter(p => T.siteOpen(s, p)).map(p => p.type), ['castle']);
  assert.equal(s.coins, 8);
  assert.equal(T.nearSite(s), 0);
  assert.equal(T.startNight(s), false);
  assert.ok(T.build(s, 1, 'house'));
  assert.ok(T.build(s, 0, 'tower'));
  build(s, 0);
  assert.equal(s.coins, 5);
  assert.equal(stage.plots.filter(p => T.siteOpen(s, p)).length, 5);
  assert.ok(T.upgrade(s, 0, 'guild'));
  assert.equal(s.coins, 5);
});

test('housing first and tower first give different affordable choices across three real nights', () => {
  for (const housing of [true, false]) {
    const s = newRun();
    build(s, 0);
    build(s, housing ? 1 : 4);
    defend(s);
    assert.equal(s.kills, 3);
    assert.deepEqual(s.ledger[0], { spent: housing ? 5 : 6, bounty: 3, income: housing ? 1 : 0 });
    assert.equal(s.coins, housing ? 7 : 5);
    assert.equal(T.upgrade(s, 0, 'guild') === '', housing);
    defend(s);
    assert.equal(s.kills, 11);
    assert.equal(s.coins, housing ? 6 : 9);
    if (housing) build(s, 4);
    else assert.equal(T.upgrade(s, 0, 'royal'), '');
    defend(s);
    assert.equal(s.kills, 21);
    assert.equal(s.phase, 'day');
    assert.equal(s.day, 4);
    assert.equal(s.coins, housing ? 10 : 7);
    assert.equal(s.drops.length, 0);
    assert.equal(s.ledger.reduce((sum, r) => sum - r.spent + r.bounty + r.income, 8), s.coins);
  }
});

test('a hold opens the choice before payment and a keep upgrade is charged only once', () => {
  const s = newRun();
  build(s, 0); build(s, 1); defend(s);
  let now = 0;
  const events = [];
  const field = T.fieldControls(() => s, assert.fail, name => events.push(name), () => now);
  Object.assign(s.hero, stage.keep);
  field.startPrimary('space'); now += 2; field.tick(); field.endPrimary('space');
  assert.deepEqual(events, ['castleChoice']);
  assert.equal(s.coins, 7);
  assert.ok(T.upgrade(s, 0, 'invalid'));
  assert.equal(T.upgrade(s, 0, 'guild'), '');
  assert.equal(s.coins, 0);
  assert.equal(T.durability(T.castle(s)), 300);
  assert.equal(s.buildings[1].level, 2);
  assert.equal(s.hero.hp, T.heroMaxHp(s));
  assert.ok(T.upgrade(s, 0, 'royal'));
  assert.equal(s.specialty, 'guild');
});

test('a burned house misses its payout before dawn repairs it', () => {
  const s = newRun();
  build(s, 0); build(s, 1);
  T.startNight(s);
  s.buildings[1].hp = 0;
  s.spawned = 3;
  T.update(s, 0.02);
  assert.equal(s.ledger[0].income, 0);
  assert.equal(s.coins, 3);
  assert.equal(s.buildings[1].hp, 20);
});

test('dagger picks one wounded enemy, cools faster on a finisher and leaves distant targets alone', () => {
  const s = newRun();
  build(s, 0); T.startNight(s);
  const foe = (hp, dx) => ({ x: s.hero.x + dx, y: s.hero.y, hp, maxHp: 30 });
  const [close, weak, far] = s.enemies = [foe(30, 5), foe(6, 20), foe(1, 100)];
  assert.ok(T.rally(s));
  assert.ok(weak.hp <= 0);
  assert.equal(close.hp, 30); assert.equal(far.hp, 1);
  const first = s.skillCool;
  assert.equal(T.rally(s), false);
  s.skillCool = 0; T.rally(s);
  assert.ok(s.skillCool > first);
  s.enemies = [far]; s.skillCool = 0;
  assert.equal(T.rally(s), false);
  assert.equal(s.skillCool, 0);
});

test('the single-map archive ignores the old campaign and resumes uncollected gold only once', () => {
  const db = storage();
  db.setItem('tidewatch-campaign-v2:active', JSON.stringify('amber'));
  const archive = T.openArchive(db, stage);
  assert.equal(archive.initialId, 'nordfels');
  assert.equal(archive.slot('amber'), undefined);
  const s = newRun();
  build(s, 0); build(s, 1); defend(s);
  T.upgrade(s, 0, 'armor'); T.startNight(s);
  s.drops.push({ x: s.hero.x, y: s.hero.y });
  archive.save(s);
  const resumed = T.openArchive(db, stage).slot(stage.id).run;
  assert.equal(resumed.phase, 'night');
  assert.equal(resumed.specialty, 'armor');
  assert.equal(resumed.hero.hp, T.heroMaxHp(resumed));
  T.update(resumed, 0.03);
  assert.equal(resumed.coins, 1);
  archive.save(resumed);
  const twice = T.openArchive(db, stage).slot(stage.id).run;
  T.update(twice, 0.03);
  assert.equal(twice.coins, 1);
  assert.equal(twice.ledger[1].bounty, 1);
});

test('both routes enter the same gate and the foundations sit flat on real terrain', () => {
  const world = T.art3d.world(stage);
  const gate = stage.plots[stage.gates[0].index];
  stage.gates.forEach(({ index, leg }, side) => {
    assert.equal(stage.plots[index], gate);
    assert.deepEqual(stage.routes[side][leg], [gate.x, gate.y]);
  });
  for (const p of stage.plots) {
    assert.ok(T.onLand(stage, p.x, p.y));
    const height = world.heightAt(p.x, p.y);
    for (const x of [-8, 0, 8]) for (const y of [-5, 0, 5])
      assert.ok(Math.abs(world.heightAt(p.x + x, p.y + y) - height) < 0.1);
  }
  assert.ok(stage.roadLines.flat().every(([x, y]) => world.heightAt(x, y) < 0.1));
  const tower = stage.plots.find(p => p.type === 'tower' && world.heightAt(p.x, p.y) > 10);
  assert.ok(tower);
  assert.equal(T.inBowRange(stage, tower, { x: tower.x + 90, y: tower.y }, 88), false);
});

test('longbowmen can be selected separately and fire from a fixed position', () => {
  const s = newRun();
  s.coins = 30;
  build(s, 0); T.upgrade(s, 0, 'royal');
  build(s, stage.plots.findIndex(p => p.type === 'barracks'));
  build(s, stage.plots.findIndex(p => p.type === 'archery'));
  assert.equal(s.guards.filter(g => g.role === 'archer').length, 4);
  const field = T.fieldControls(() => s, assert.fail, () => {});
  field.group(3);
  const archers = s.guards.filter(g => g.follow);
  assert.equal(archers.length, 4);
  assert.ok(archers.every(g => g.role === 'archer'));
  Object.assign(s.hero, { x: 451, y: 238 });
  T.setOrder(s, 'hold', archers, true);
  assert.ok(T.startNight(s));
  T.update(s, 0.4);
  const e = s.enemies[0];
  Object.assign(e, { x: 546, y: 246 });
  s.hero.cool = 20;
  const positions = archers.map(g => [g.x, g.y]);
  T.update(s, 0.02);
  assert.ok(s.shots.some(shot => shot.height === 7));
  assert.deepEqual(archers.map(g => [g.x, g.y]), positions);
  assert.ok(e.hp < e.maxHp);
});

test('a rider reaches the terrace tower from the keep and rides back into town', () => {
  const s = newRun();
  const tower = stage.plots.find(p => p.type === 'tower' && T.terrain(stage).heightAt(p.x, p.y) > 10);
  for (const p of [tower, stage.keep]) {
    assert.ok(T.moveTo(s, p.x, p.y));
    for (let i = 0; i < 850 && s.target; i++) T.update(s, 0.033);
    assert.ok(T.distance(s.hero, p) < 1);
  }
});

test('destroying the keep loses the sortie even if the last wave is nearly cleared', () => {
  const s = newRun();
  build(s, 0);
  assert.ok(T.startNight(s));
  T.update(s, 0.3);
  const e = s.enemies[0];
  Object.assign(e, stage.keep, { hp: 30, cool: 0 });
  s.spawned = 3;
  Object.assign(s.hero, { x: 640, y: 250 });
  T.castle(s).hp = 2;
  T.update(s, 0.03);
  assert.equal(s.phase, 'lost');
  assert.equal(s.health, 0);
});

test('riding into the cliff foot and clicking home always leads back to the keep', () => {
  for (const [angle, frames] of [[55, 55], [190, 90], [285, 90]]) {
    const s = newRun();
    const radians = angle * Math.PI / 180;
    for (let i = 0; i < frames; i++)
      T.update(s, 1 / 30, { axisX: Math.cos(radians), axisY: Math.sin(radians) });
    assert.ok(T.moveTo(s, stage.keep.x, stage.keep.y));
    for (let i = 0; i < 420 && s.target; i++) T.update(s, 1 / 30);
    assert.ok(T.distance(s.hero, stage.keep) < 1, 'return after riding at ' + angle + ' degrees');
  }
});

test('galloping at different frame rates and steering with the mouse leave a route back', () => {
  const ground = T.ridingGround(stage);
  for (const dt of [1/60, 1/30, 0.1]) {
    const s = newRun();
    for (let i = 0; i < 2.4 / dt; i++)
      T.update(s, dt, { up: true, right: true, gallop: true });
    assert.ok(ground.contains(s.hero.x, s.hero.y));
    for (let i = 0; i < 14 / dt; i++) T.update(s, dt, { steerTo: stage.keep });
    assert.ok(T.distance(s.hero, stage.keep) < 1);
  }
  const cliff = stage.plateaus[0].rim[6];
  assert.equal(ground.clear(stage.keep, { x: cliff[0], y: cliff[1] }), false);
});

test('a saved rider in the northern cliffs can ride home immediately after loading', () => {
  const s = newRun(), db = storage();
  Object.assign(s.hero, { x: 273, y: 120, detour: [], detourTo: { ...stage.keep } });
  s.target = { ...stage.keep };
  T.openArchive(db, stage).save(s);
  const loaded = T.openArchive(db, stage).slot(stage.id).run;
  assert.ok(T.ridingGround(stage).contains(loaded.hero.x, loaded.hero.y));
  for (let i = 0; i < 420 && loaded.target; i++) T.update(loaded, 1/30);
  assert.ok(T.distance(loaded.hero, stage.keep) < 1);
});

test('a mill opens only its own fields and harvest depends on what survived', () => {
  const s = newRun();
  s.coins = 30; build(s, 0); T.upgrade(s, 0, 'royal');
  const m = stage.plots.findIndex(p => p.type === 'windmill');
  const other = stage.plots.findIndex(p => p.type === 'field' && p.mill !== m);
  assert.ok(T.build(s, m+1, 'field'));
  build(s, m);
  assert.equal(T.income(s), 1);
  assert.ok(T.build(s, m+2, 'field'));
  assert.ok(T.build(s, other, 'field'));
  build(s, m+1); assert.ok(T.upgrade(s, m+1));
  assert.equal(T.upgrade(s, m), '');
  build(s, m+2);
  assert.equal(T.income(s), 4);
  T.startNight(s); s.spawned = T.wave(s).size;
  s.buildings.find(b => b.index === m+1).hp = 0;
  T.update(s, 0.03);
  assert.equal(s.ledger[0].income, 3);
  assert.equal(T.income(s), 4);
});

test('both new waves can be defended on an actual five-night budget', () => {
  const s = newRun();
  build(s, 0); build(s, 1); defend(s);
  assert.equal(T.upgrade(s, 0, 'guild'), ''); defend(s);
  build(s, 4); defend(s);
  assert.deepEqual(T.wave(s).lineup, Array(24).fill('bowman'));
  build(s, 9); defend(s);
  assert.equal(s.day, 5);
  const db = storage(); T.openArchive(db, stage).save(s);
  const restored = T.openArchive(db, stage).slot(stage.id).run;
  assert.deepEqual(T.wave(restored).lineup, Array(15).fill('racer'));
  build(restored, 11); defend(restored);
  assert.equal(restored.phase, 'won');
  assert.equal(restored.kills, 60);
  assert.equal(restored.ledger.length, 5);
});

test('an old third-night victory opens day four without paying the harvest twice', () => {
  const s = newRun(); build(s,0); build(s,1);
  for(let i = 0; i < 3; i++) defend(s);
  // The old build stopped after crediting the third harvest.
  s.phase = 'won'; s.day = 3; s.ledger.pop(); s.spawned = 10;
  const db = storage(); T.openArchive(db, stage).save(s);
  const restored = T.openArchive(db, stage).slot(stage.id).run;
  assert.equal(restored.day, 4); assert.equal(restored.phase, 'day');
  assert.equal(restored.coins, s.coins); assert.equal(restored.ledger.length, 4);
});

test('bowmen stop outside buildings and racers ignore the rider on the road', () => {
  const s = newRun(); build(s, 0);
  s.day = 4; T.startNight(s); T.update(s, 0.3);
  const archer = s.enemies[0];
  Object.assign(archer, { x: stage.keep.x + 70, y: stage.keep.y, cool: 0 });
  Object.assign(s.hero, { x: 640, y: 200 });
  T.update(s, 0.03);
  assert.equal(archer.x, stage.keep.x + 70);
  assert.ok(T.castle(s).hp < 100);
  assert.ok(s.shots.some(shot => shot.hostile));
  const later = newRun(); build(later, 0);
  later.day = 5; T.startNight(later); T.update(later, 0.3);
  const racer = later.enemies[0];
  Object.assign(later.hero, { x: racer.x, y: racer.y, cool: 99 });
  const startX = racer.x;
  racer.cool = 0;
  T.update(later, 0.1);
  assert.equal(later.hero.hp, T.heroMaxHp(later));
  assert.notEqual(racer.x, startX);
});
