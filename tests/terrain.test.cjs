const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../js/campaign.js');
require('../js/terrain.js');
require('../js/game.js');
require('../js/geometry.js');
require('../js/landscape.js');

const { art3d, campaigns } = Tidewatch;
for (const stage of campaigns) {
  test(stage.name + ' keeps marching lanes open and building foundations level', () => {
    const world = art3d.world(stage);
    function checkGround(x, y) {
      assert.ok(world.heightAt(x, y) < 0.05, 'raised ground at ' + [x, y]);
      assert.ok(world.pickedHeight(x, y) < 0.05, 'hidden ground at ' + [x, y]);
    }
    for (const route of stage.roadLines) {
      for (let i = 1; i < route.length; i++) {
        const [x, y] = route[i - 1];
        const dx = route[i][0] - x, dz = (route[i][1] - y) / art3d.depth;
        const length = Math.hypot(dx, dz);
        for (let step = 0; step < length; step += 2) {
          for (const across of [-5, 0, 5]) {
            checkGround(x + (step * dx + across * dz) / length,
              y + (step * dz - across * dx) * art3d.depth / length);
          }
        }
      }
    }
    for (const p of stage.plots) {
      const height = world.heightAt(p.x, p.y);
      for (const dx of [-8, 0, 8]) for (const dy of [-5, 0, 5]) {
        const x = p.x + dx, y = p.y + dy;
        assert.ok(Math.abs(world.heightAt(x, y) - height) < 0.05, 'uneven foundation ' + [x, y]);
        assert.ok(Math.abs(world.pickedHeight(x, y - height * art3d.lift) - height) < 0.05);
      }
    }
  });

  test(stage.name + ' offers a buildable firing position overlooking a marching lane', () => {
    const world = art3d.world(stage);
    const site = stage.plots.find(p => p.type === 'tower' && Tidewatch.highGround(stage, p));
    assert.ok(site);
    const height = world.heightAt(site.x, site.y);
    assert.ok(Math.abs(world.pickedHeight(site.x, site.y - height * art3d.lift) - height) < 0.01);
    const base = Tidewatch.types.tower.range;
    assert.ok(stage.roadLines.flat().some(([x,y]) => Tidewatch.distance(site, {x,y}) > base &&
      Tidewatch.inBowRange(stage, site, {x,y}, base)));
  });
}

const T = Tidewatch;
function isolatedFight(from, target, tower = false) {
  const s = T.newGame();
  if (tower) T.build(s, 0, 'tower');
  T.startNight(s);
  Object.assign(s.hero, from, { cool: tower ? 10 : 0 });
  s.startTowerCool = s.castleCool = 10;
  s.spawned = T.wave(s).size;
  s.enemies = [{ ...target, side: 0, leg: 1, jitter: 0, speed: 0, hp: 100, maxHp: 100,
    kind: 'raider', cool: 10, step: 0, face: 1, flash: 0 }];
  T.update(s, 0.03, {focusEnemy: s.enemies[0]});
  return s;
}
test('a rider can hit a distant low target from the plateau, but not uphill or along the crest', () => {
  const high = {x:227,y:199}, low = {x:127,y:199}, crest = {x:157,y:155};
  assert.equal(isolatedFight(high, low).enemies[0].hp, 94);
  assert.equal(isolatedFight(low, high).enemies[0].hp, 100);
  assert.equal(isolatedFight(high, crest).enemies[0].hp, 100);
});
test('a built high-ground tower fires beyond its base range and respects the extended limit', () => {
  const high = {x:227,y:199};
  assert.equal(isolatedFight(high, {x:67,y:199}, true).enemies[0].hp, 93);
  assert.equal(isolatedFight(high, {x:47,y:199}, true).enemies[0].hp, 100);
});
test('climbing the road-facing scarp takes longer than riding down the same ground', () => {
  function travel(start, end) {
    const s = T.newGame();
    Object.assign(s.hero,{x:227,y:start});
    T.moveTo(s,227,end);
    for (let i=0; i<300 && s.target; i++) T.update(s,0.01);
    assert.equal(s.target,null);
    return s.time;
  }
  assert.ok(travel(216,199) > travel(199,216) * 1.25);
});
