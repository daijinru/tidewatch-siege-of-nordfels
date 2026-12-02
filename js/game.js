/* The map is measured in screen-space units. Depth is compressed to give it an
   isometric view; distances below account for that compression. */
(() => {
  const T = window.Tidewatch;
  T.types = {
    castle: { name: '主堡', cost: 3, detail: '建起主堡，开放住房和箭塔地基',
      upgradeName: '二级主堡', upgradeCost: 7, benefit: '选择一项专长，扩建内城。' },
    house: { name: '民房', cost: 2, detail: '守到黎明可收 1 金币',
      upgradeName: '大民房', upgradeCost: 2, benefit: '每个黎明收入从 1 枚增至 2 枚。' },
    tower: {
      name: '箭塔',
      cost: 6,
      desc: '远程防御',
      detail: '自动射击附近敌人',
      range: 143,
      upgradeName: '重弩塔',
      upgradeCost: 7,
      benefit: '射程 143 → 169，伤害 7 → 12，可贯穿盾甲。',
    },
    windmill: { name: '磨坊', cost: 3, detail: '黎明收入 1 金，开放一块农田',
      upgradeName: '二级磨坊', upgradeCost: 4, benefit: '黎明收入增至 2 金，再开放一块农田。' },
    field: { name: '农田', cost: 1, detail: '守到黎明可收 1 金币', upgradeName: '农田', benefit: '守到黎明可收 1 金币' },
    mill: {
      name: '磨坊',
      cost: 4,
      desc: '黎明收入 +3',
      detail: '每个黎明多收 3 金币',
      upgradeName: '大磨坊',
      upgradeCost: 5,
      benefit: '每个黎明收入从 3 枚增至 7 枚金币。',
    },
    archery: { name: '射手营', cost: 4, detail: '招募 4 名长弓手，布防后远射',
      upgradeName: '二级射手营', upgradeCost: 8, benefit: '长弓手从 4 人增至 8 人。' },
    barracks: {
      name: '兵营',
      cost: 8,
      desc: '驻守卫兵 ×2',
      detail: '派出两名卫兵迎敌',
      upgradeName: '精锐兵营',
      upgradeCost: 7,
      benefit: '守军从 2 人增至 3 人，每击伤害从 6 增至 9。',
    },
    wall: {
      name: '木栅门',
      cost: 5,
      desc: '封锁进攻路线',
      detail: '建在道路的关口，拦下经过的敌人',
      upgradeName: '石砌城门',
      upgradeCost: 6,
      benefit: '关口耐久从 65 提升至 145，每个黎明修复。',
    },
  };
  T.castleSkills = {
    royal: { name: '王室训练', detail: '领主的体力和伤害各提高 75%。', hp: 1.75, damage: 1.75 },
    guild: { name: '建筑者公会', detail: '立即免费升级一栋民房，此后每次入夜再升一栋。领主体力提高 50%。', hp: 1.5 },
    armor: { name: '魔法护甲', detail: '领主体力提高 150%，受到近战攻击时反伤。', hp: 2.5 },
    assassin: { name: '刺客训练', detail: '领主伤害翻倍。匕首就绪后立刻刺击，下次冷却减半。', damage: 2 },
  };
  T.castle = s => s.buildings.find(b => b.type === 'castle');
  T.heroMaxHp = s => Math.round(45 * (T.castleSkills[s.specialty]?.hp || 1));
  const attackFactor = s => T.castleSkills[s.specialty]?.damage || 1;
  T.siteOpen = (s, plot) => plot.type === 'field'
    ? s.buildings.some(b => b.index === plot.mill && b.type === 'windmill' && b.level >= plot.millLevel)
    : !plot.requires || (T.castle(s)?.level || 0) >= plot.requires;
  function improveHouse(s) {
    const house = s.buildings.find(b => b.type === 'house' && b.level === 1 && b.hp > 0);
    if (house) {
      house.level = 2;
      house.hp = T.durability(house);
    }
  }
  T.durability = (b) =>
    b.type === 'field' ? 10 : b.type === 'windmill' ? (b.level === 2 ? 50 : 30) :
    b.type === 'castle' ? (b.level === 2 ? 300 : 100) :
    b.type === 'archery' ? (b.level === 2 ? 40 : 30) :
    b.type === 'house' ? (b.level === 2 ? 30 : 20) :
    ({ tower: 48, mill: 30, barracks: 56, wall: 65 })[b.type] +
    (b.level === 2 ? (b.type === 'wall' ? 80 : 22) : 0);
  T.buildingName = (b) => (b.level === 2 ? T.types[b.type].upgradeName : T.types[b.type].name);
  T.distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / 0.66);
  T.heroRange = 88;
  T.highGround = (stage, point) => !stage.reference && T.terrain(stage).heightAt(point.x, point.y) >= 8;
  T.downhillRange = range => range * 1.25;
  T.inBowRange = (stage, from, target, baseRange) => {
    const distance = T.distance(from, target);
    if (distance <= baseRange) return true;
    if (stage.reference || distance > T.downhillRange(baseRange)) return false;
    const { heightAt } = T.terrain(stage);
    return heightAt(from.x, from.y) - heightAt(target.x, target.y) >= 8;
  };
  T.nearSite = (s) => {
    let index = null,
      range = 36;
    if (s.phase !== 'day' || s.hero.down) return null;
    T.stage(s.stageId).plots.forEach((p, i) => {
      if (!T.siteOpen(s, p)) return;
      const d = T.distance(s.hero, p);
      if (d < range) {
        range = d;
        index = i;
      }
    });
    return index;
  };
  T.siteOffer = (s, index) => {
    const b = s.buildings.find((b) => b.index === index);
    const stage = T.stage(s.stageId), plot = stage.plots[index];
    const type = b?.type || plot.type, def = T.types[type];
    const highTower = type === 'tower' && T.highGround(stage, plot);
    const baseRange = b ? 169 : def.range;
    return {
      name: b ? def.upgradeName : def.name,
      cost: b ? (def.upgradeCost || 0) : stage.reference && type === 'tower' ? 3 : def.cost,
      detail: highTower
        ? (b?.level === 1 ? '升级后' : '') + '平射 ' + baseRange + ' · 俯射 ' + Math.floor(T.downhillRange(baseRange))
        : b ? def.benefit : def.detail,
      highTower,
      max: b?.level === 2 || (!!b && type === 'field'),
      upgrade: !!b,
    };
  };
  T.income = (s) =>
    s.buildings.reduce(
      (gold, b) => gold + (['house', 'windmill', 'field'].includes(b.type) && b.hp > 0 ? b.level : 0) + (b.type === 'mill' && b.hp > 0 ? (b.level === 2 ? 7 : 3) : 0),
      T.stage(s.stageId).baseIncome,
    );
  T.newGame = (stageId = 'greyshoal') => {
    const stage = T.stage(stageId);
    return {
      version: 2,
      stageId,
      ...(stage.reference ? { specialty: null, drops: [], ledger: [{ spent: 0, bounty: 0, income: 0 }] } : {}),
      order: 'hold',
      post: null,
      lastIncome: 0,
      day: 1,
      phase: 'day',
      coins: stage.startGold,
      health: 100,
      kills: 0,
      time: 0,
      nightTime: 0,
      buildings: [],
      hero: { hp: 45, down: 0, x: stage.keep.x - 7, y: stage.keep.y + (stage.reference ? 19 : 42), face: 1, cool: 0, step: 0 },
      target: null,
      enemies: [],
      guards: [],
      shots: [],
      rings: [],
      floats: [],
      castleCool: 0,
      startTowerCool: 0,
      spawned: 0,
      spawnIn: 0,
      skillCool: 0,
      log: [{ day: 1, text: '领主抵达' + stage.name + '。' }],
    };
  };
  function log(s, message) {
    s.log.unshift({ day: s.day, text: message });
    s.log = s.log.slice(0, 4);
  }
  function ring(s, x, y, color, max, life = 0.55) {
    s.rings.push({ x, y, color, max, life, age: 0 });
  }
  T.build = (s, index, type) => {
    const def = T.types[type],
      p = T.stage(s.stageId).plots[index];
    if (!def || !p || s.phase !== 'day') return '只能在白昼建造。';
    const stage = T.stage(s.stageId);
    if (!T.siteOpen(s, p)) return '请先扩建主堡。';
    if (stage.reference ? type !== p.type : ['castle', 'house', 'archery', 'windmill', 'field'].includes(type)) return '这处地基无法建造该建筑。';
    if (!!p.gate !== (type === 'wall'))
      return p.gate ? '这里是关口，请选择木栅门。' : '木栅门需要建在道路的关口。';
    if (s.buildings.some((b) => b.index === index)) return '此地块已有建筑。';
    const cost = stage.reference ? T.siteOffer(s, index).cost : def.cost;
    if (s.coins < cost) return '金币不足，还差 ' + (cost - s.coins) + ' 枚。';
    s.coins -= cost;
    if (s.ledger) s.ledger[s.day - 1].spent += cost;
    const building = { index, type, level: 1, cool: 0 };
    building.hp = T.durability(building);
    s.buildings.push(building);
    if (type === 'barracks' || type === 'archery') T.reinforce(s);
    ring(s, p.x, p.y, '#fff1a5', 32, 0.8);
    log(s, def.name + '已建成。');
    return '';
  };
  T.upgrade = (s, index, specialty) => {
    if (s.phase !== 'day') return '只能在白昼升级。';
    const b = s.buildings.find((b) => b.index === index);
    if (!b) return '请先建造建筑。';
    if (b.level === 2 || b.type === 'field') return '建筑已升至最高等级。';
    const def = T.types[b.type];
    if (s.coins < def.upgradeCost) return '还差 ' + (def.upgradeCost - s.coins) + ' 枚金币。';
    if (b.type === 'castle') {
      if (!Object.hasOwn(T.castleSkills, specialty)) return '请选择一项主堡专长。';
      s.specialty = specialty;
      s.hero.hp = T.heroMaxHp(s);
      s.health = 100;
      if (specialty === 'guild') improveHouse(s);
    }
    s.coins -= def.upgradeCost;
    if (s.ledger) s.ledger[s.day - 1].spent += def.upgradeCost;
    b.level = 2;
    b.hp = T.durability(b);
    if (b.type === 'barracks' || b.type === 'archery') T.reinforce(s);
    const p = T.stage(s.stageId).plots[index];
    ring(s, p.x, p.y, '#ffe3a1', 40, 0.8);
    log(s, def.upgradeName + '升级完成。');
    return '';
  };
  T.setOrder = (s, order, units = s.guards, standFast = false) => {
    if (
      !['night', 'day'].includes(s.phase) ||
      s.hero.down ||
      !units.length ||
      !['hold', 'follow'].includes(order)
    )
      return false;
    const stage = T.stage(s.stageId);
    if (order === 'hold') s.post = { x: s.hero.x, y: s.hero.y };
    units.forEach((g, i) => {
      g.follow = order === 'follow';
      g.fixed = !g.follow && standFast;
      g.detour = g.detourTo = null;
      if (g.follow) {
        g.post = null;
        return;
      }
      const x = s.hero.x + ((i % 3) - (Math.min(3, units.length) - 1) / 2) * 10;
      const y = s.hero.y + 6 + Math.floor(i / 3) * 5;
      g.post = stage.reference ? T.ridingGround(stage).closest(x, y) : T.onLand(stage, x, y) ? { x, y } : { ...s.post };
      if (s.phase === 'day') Object.assign(g, g.post);
    });
    s.order = s.guards.some((g) => g.follow) ? 'follow' : 'hold';
    return true;
  };
  T.nearGuards = (s) =>
    s.guards.filter(
      (g) => T.distance(s.hero, g) <= 48 || T.distance(s.hero, { x: g.homeX, y: g.homeY - 8 }) <= 31,
    );
  // Preserve the positions chosen during daylight. At dawn only missing
  // soldiers return to their barracks; surviving formations stay in place.
  T.reinforce = (s) => {
    for (const building of s.buildings.filter((b) => b.type === 'barracks' || b.type === 'archery')) {
      const p = T.stage(s.stageId).plots[building.index],
        elite = building.level === 2;
      const ranged = building.type === 'archery';
      const slots = ranged ? (elite ? 8 : 4) : (elite ? 3 : 2);
      for (let slot = 0; slot < slots; slot++) {
        const side = ranged ? (slot % 4) - 1.5 : elite ? slot - 1 : slot * 2 - 1;
        const homeX = p.x + side * 7,
          homeY = p.y + 8 + (ranged ? 5 * Math.floor(slot / 4) : 0);
        let g = s.guards.find((unit) => unit.homeX === homeX && unit.homeY === homeY);
        if (!g) {
          g = { x: homeX, y: homeY, homeX, homeY, cool: 0, face: side || 1, step: 0, follow: false };
          s.guards.push(g);
        }
        if (ranged) g.role = 'archer';
        g.maxHp = ranged ? 14 : elite ? 46 : 31;
        g.hp = g.maxHp;
        g.power = ranged ? 4 : elite ? 9 : 6;
      }
    }
  };
  function postFor(s, g, i) {
    if (!g.follow) return g.post || { x: g.homeX, y: g.homeY };
    const x = s.hero.x + ((i % 3) - 1) * 10,
      y = s.hero.y + 7 + Math.floor(i / 3) * 4;
    return T.onLand(T.stage(s.stageId), x, y) ? { x, y } : s.hero;
  }
  T.startNight = (s) => {
    if (s.phase !== 'day') return false;
    if (T.stage(s.stageId).reference && !T.castle(s)) return false;
    if (s.specialty === 'guild') improveHouse(s);
    s.phase = 'night';
    s.spawned = 0;
    s.spawnIn = 0.25;
    s.nightTime = 0;
    s.target = null;
    s.skillCool = 0;
    log(s, '敌军正从' + T.waveSide(s) + '来袭。');
    return true;
  };
  function uphillPace(stage, actor, x, y) {
    if (stage.reference) return 1;
    const run = Math.hypot(x - actor.x, (y - actor.y) / 0.66);
    if (run < 0.001) return 1;
    const { heightAt } = T.terrain(stage);
    const rise = Math.max(0, heightAt(x, y) - heightAt(actor.x, actor.y));
    return Math.max(0.25, run / (run + rise));
  }
  function meleeDistance(stage, from, to) {
    if (stage.reference) return T.distance(from, to);
    const { heightAt } = T.terrain(stage);
    return Math.hypot(T.distance(from, to), heightAt(from.x, from.y) - heightAt(to.x, to.y));
  }
  function walk(stage, actor, p, speed, dt) {
    const d = T.distance(actor, p);
    if (d < 0.0001) return true;
    const step = Math.min(1, (speed * dt) / d);
    const ratio = step * uphillPace(stage, actor, actor.x + (p.x - actor.x) * step, actor.y + (p.y - actor.y) * step);
    if (Math.abs(p.x - actor.x) > 1) actor.face = p.x > actor.x ? 1 : -1;
    actor.x += (p.x - actor.x) * ratio;
    actor.y += (p.y - actor.y) * ratio;
    actor.step = (actor.step || 0) + speed * dt * 0.12;
    return ratio === 1;
  }
  function passableStep(stage, from, x, y) {
    return stage.reference ? T.ridingGround(stage).clear(from, { x, y }) : T.onLand(stage, x, y);
  }
  function clearPath(stage, a, b) {
    const steps = Math.max(1, Math.ceil(T.distance(a, b) / 4));
    let previous = a;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      if (!passableStep(stage, previous, point.x, point.y)) return false;
      previous = point;
    }
    return true;
  }
  // Only search when a step hits the coast. Existing roads are the detour
  // network; a direct, dry segment is still used for ordinary movement.
  function coastalDetour(stage, from, to) {
    const roads = stage.routes
      .flat()
      .map(([x, y]) => ({ x, y }))
      .filter((p) => T.onLand(stage, p.x, p.y));
    const nodes = [from, ...roads, ...stage.plots, to],
      goal = nodes.length - 1;
    const frontier = new Set([0]),
      distance = nodes.map(() => Infinity),
      previous = nodes.map(() => -1);
    distance[0] = 0;
    while (frontier.size) {
      let at = -1;
      for (const i of frontier) if (at < 0 || distance[i] < distance[at]) at = i;
      if (at === goal) break;
      frontier.delete(at);
      for (let i = 1; i < nodes.length; i++) {
        const cost = distance[at] + T.distance(nodes[at], nodes[i]);
        if (cost >= distance[i] || !clearPath(stage, nodes[at], nodes[i])) continue;
        previous[i] = at;
        distance[i] = cost;
        frontier.add(i);
      }
    }
    const path = [];
    if (previous[goal] >= 0)
      for (let i = previous[goal]; i > 0; i = previous[i])
        path.unshift({ x: nodes[i].x, y: nodes[i].y });
    return path;
  }
  function walkOnLand(stage, actor, destination, speed, dt) {
    const ground = stage.reference && T.ridingGround(stage);
    if (ground && !ground.contains(actor.x, actor.y)) {
      Object.assign(actor, ground.closest(actor.x, actor.y));
      actor.detour = actor.detourTo = null;
    }
    if (ground && !ground.contains(destination.x, destination.y))
      destination = ground.closest(destination.x, destination.y);
    if (actor.detourTo && T.distance(actor.detourTo, destination) > 24) {
      actor.detourTo = null;
      actor.detour = null;
    }
    const waypoint = actor.detour?.[0],
      x = actor.x,
      y = actor.y;
    const arrived = walk(stage, actor, waypoint || destination, speed, dt);
    if (!passableStep(stage, { x, y }, actor.x, actor.y)) {
      actor.x = x;
      actor.y = y;
      if (ground || !actor.detourTo) {
        actor.detourTo = { x: destination.x, y: destination.y };
        actor.detour = ground ? ground.route(actor, destination) : T.onLand(stage, destination.x, destination.y)
          ? coastalDetour(stage, actor, destination)
          : [];
      }
      return false;
    }
    if (arrived && waypoint) {
      actor.detour.shift();
      if (!actor.detour.length) actor.detourTo = null;
      return false;
    }
    if (arrived) {
      actor.detourTo = null;
      actor.detour = null;
    }
    return arrived;
  }
  function nearest(actor, list, range, eligible) {
    let target = null;
    for (const e of list) {
      if (e.hp <= 0) continue;
      const d = T.distance(actor, e);
      if (d <= range && (!eligible || eligible(e))) {
        range = d;
        target = e;
      }
    }
    return target;
  }
  function damage(e, power) {
    e.hp -= power;
    e.flash = 0.14;
  }
  function shoot(s, from, e, power, color, height, piercing) {
    s.shots.push({ x: from.x, y: from.y - height, tx: e.x, ty: e.y - 5, height, age: 0, life: 0.21, color });
    damage(e, e.kind === 'shield' && !piercing ? Math.ceil(power * 0.55) : power);
  }
  T.rally = (s) => {
    if (s.phase !== 'night' || s.hero.down > 0 || s.skillCool > 0) return false;
    if (T.stage(s.stageId).reference) {
      let victim = null;
      for (const e of s.enemies) {
        if (e.hp > 0 && T.distance(s.hero, e) <= 27 && (!victim || e.hp < victim.hp)) victim = e;
      }
      if (!victim) return false;
      const quick = s.specialty === 'assassin' && s.time - (s.daggerReadyAt ?? -Infinity) <= 0.45;
      s.skillCool = (0.6 + 5.4 * victim.hp / victim.maxHp) * (quick ? 0.5 : 1);
      if (victim.kind === 'bowman') victim.provokedUntil = s.time + 5;
      damage(victim, 24 * attackFactor(s) * (victim.kind === 'racer' ? 0.5 : 1));
      ring(s, victim.x, victim.y, '#fff1ad', 10, 0.3);
      s.floats.push({ x: victim.x, y: victim.y - 25, text: '刺击', age: 0, life: 0.55 });
      return true;
    }
    s.skillCool = 6;
    const h = s.hero;
    ring(s, h.x, h.y, '#ffeab2', 96, 0.5);
    for (const e of s.enemies) if (T.distance(h, e) <= 96) damage(e, 13);
    s.floats.push({ x: h.x, y: h.y - 25, text: '王旗号令', age: 0, life: 1 });
    return true;
  };
  T.moveTo = (s, x, y) => {
    if (!T.onLand(T.stage(s.stageId), x, y) || !['night', 'day'].includes(s.phase)) return false;
    const stage = T.stage(s.stageId);
    s.target = stage.reference ? T.ridingGround(stage).closest(x, y) : { x, y };
    s.hero.detour = null;
    s.hero.detourTo = null;
    ring(s, s.target.x, s.target.y, '#fff0a1', 11, 0.55);
    return true;
  };
  function collectGold(s, all = false) {
    if (!s.drops?.length) return;
    s.drops = s.drops.filter(p => {
      if (!all && (s.hero.down || T.distance(s.hero, p) > 28)) return true;
      s.coins++;
      s.ledger[s.day - 1].bounty++;
      s.floats.push({ x: p.x, y: p.y - 25, text: '+1 金', age: 0, life: 0.75 });
      return false;
    });
  }
  function arriveAtDawn(s) {
    s.target = null;
    s.hero.hp = T.heroMaxHp(s);
    s.hero.down = 0;
    const gold = T.income(s);
    if (s.ledger) {
      collectGold(s, true);
      s.ledger[s.day - 1].income = gold;
      s.lastIncome = gold;
      s.coins += gold;
    }
    if (s.day === T.stage(s.stageId).waves.length) {
      s.phase = 'won';
      log(s, s.ledger ? '北岩第五夜已守住。' : '援军抵达，海岸得以保全。');
      return;
    }
    if (!s.ledger) {
      s.lastIncome = gold;
      s.coins += gold;
    }
    T.openNextDay(s);
    log(s, '天亮了，领地收入 +' + gold + ' 金币。');
  }
  T.openNextDay = s => {
    s.day++;
    s.phase = 'day';
    s.spawned = 0;
    if (s.ledger) s.ledger.push({ spent: 0, bounty: 0, income: 0 });
    for (const b of s.buildings) b.hp = T.durability(b);
    T.reinforce(s);
    s.health = s.ledger ? 100 : Math.min(100, s.health + 10);
  };
  function spawn(s) {
    const i = s.spawned++,
      stage = T.stage(s.stageId),
      wave = T.wave(s);
    const side = wave.sides[i % wave.sides.length],
      kind = wave.lineup[i],
      unit = T.enemyTypes[kind];
    const [x, y] = stage.routes[side][0];
    const hp = stage.reference ? unit.hp : unit.hp + s.day * 3 + stage.index * 2;
    s.enemies.push({
      x,
      y,
      side,
      leg: 1,
      ...(stage.reference ? { bounty: stage.bounties[s.day - 1].includes(i) } : {}),
      jitter: ((i * 7) % 13) - 6,
      hp,
      maxHp: hp,
      kind,
      face: side ? -1 : 1,
      cool: 0.4,
      flash: 0,
      step: i,
      speed: unit.speed + s.day * 0.8,
    });
  }
  T.update = (s, dt, keys = {}) => {
    if (!['day', 'night'].includes(s.phase)) return;
    const stage = T.stage(s.stageId);
    s.time += dt;
    const h = s.hero;
    if (stage.reference && !T.ridingGround(stage).contains(h.x, h.y)) {
      Object.assign(h, T.ridingGround(stage).closest(h.x, h.y));
      h.detour = h.detourTo = null;
    }
    const dx = Number(!!keys.right) - Number(!!keys.left) || keys.axisX || 0,
      dy = Number(!!keys.down) - Number(!!keys.up) || keys.axisY || 0;
    const speed = h.down
      ? 44
      : 99 * (s.phase === 'day' ? 1.3 : 1) * (keys.gallop && h.hp >= T.heroMaxHp(s) ? 1.6 : 1);
    if (h.down > 0) {
      h.down = Math.max(0, h.down - dt);
      if (!h.down) {
        h.hp = T.heroMaxHp(s);
        ring(s, h.x, h.y, '#d8e8ac', 18);
      }
    }
    if (dx || dy) {
      s.target = null;
      h.detour = null;
      h.detourTo = null;
      const scale = (dt * speed) / Math.max(1, Math.hypot(dx, dy));
      const x = h.x + dx * scale,
        y = h.y + dy * scale * 0.66;
      const pace = uphillPace(stage, h, x, y);
      const nextX = h.x + (x - h.x) * pace, nextY = h.y + (y - h.y) * pace;
      if (passableStep(stage, h, nextX, h.y)) h.x = nextX;
      if (passableStep(stage, h, h.x, nextY)) h.y = nextY;
      if (dx) h.face = Math.sign(dx);
      h.step += dt * speed * 0.12;
    } else if (keys.steerTo || s.target) {
      if (walkOnLand(stage, h, keys.steerTo || s.target, speed, dt)) s.target = null;
    }
    for (const list of [s.shots, s.rings, s.floats]) {
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].age += dt;
        if (list[i].age >= list[i].life) list.splice(i, 1);
      }
    }
    if (s.phase === 'day') {
      s.guards.forEach((g, i) => walkOnLand(stage, g, postFor(s, g, i), g.follow ? speed + 12 : 55, dt));
      return;
    }
    s.nightTime += dt;
    s.spawnIn -= dt;
    h.healDelay = Math.max(0, (h.healDelay || 0) - dt);
    if (!h.down && !h.healDelay && h.hp < T.heroMaxHp(s)) h.hp = Math.min(T.heroMaxHp(s), h.hp + 3 * dt);
    if (s.skillCool > 0) {
      s.skillCool = Math.max(0, s.skillCool - dt);
      if (!s.skillCool && s.specialty === 'assassin') s.daggerReadyAt = s.time;
    }
    if (s.spawnIn <= 0 && s.spawned < T.wave(s).size) {
      spawn(s);
      s.spawnIn = Math.max(0.44, 1.2 - 0.1 * s.day);
    }
    // Troops can hold a choke point. Raiders and siege engines hit the gate
    // before advancing; scouts can also raid a nearby economic building.
    for (const e of s.enemies) {
      if (e.hp <= 0) continue;
      e.flash = Math.max(0, e.flash - dt);
      e.cool = Math.max(0, e.cool - dt);
      function strike(target, x, y) {
        if (e.cool > 0) return;
        let hit = T.enemyTypes[e.kind].hit;
        if (e.kind === 'racer') hit = target.type === 'castle' ? hit * 2 : hit * 0.5;
        if (e.kind === 'bowman') {
          if (target.type) hit *= 0.5;
          s.shots.push({ x: e.x, y: e.y - 7, tx: x, ty: y, height: 7, age: 0, life: 0.25, color: '#ee927a', hostile: true });
        }
        target.hp = Math.max(0, target.hp - hit);
        if (target === h) {
          h.healDelay = 3;
          if (s.specialty === 'armor') damage(e, T.enemyTypes[e.kind].hit * 0.5);
        }
        if (target === h && h.hp === 0) {
          h.down = 5;
          s.target = null;
          log(s, '领主落马，移动王旗可选择重整位置。');
        }
        if (target.type === 'castle') s.health = Math.ceil(100 * target.hp / T.durability(target));
        if (target.type && !target.hp) log(s, T.buildingName(target) + '被摧毁。');
        e.cool = e.kind === 'bowman' ? 2 : e.kind === 'ram' ? 1.65 : 1.05;
        ring(s, x, y, '#ed9d72', 6, 0.22);
      }
      const archer = e.kind === 'bowman', racer = e.kind === 'racer';
      const radius = archer ? T.enemyTypes.bowman.range : 13;
      if (!racer) {
        const guard = nearest(e, s.guards, radius, g => meleeDistance(stage, e, g) <= radius);
        const seesKing = !h.down && h.hp > 0 && (!archer || e.provokedUntil > s.time) && meleeDistance(stage, e, h) <= radius;
        const front = guard || (seesKing ? h : null);
        if (front) {
          strike(front, front.x, front.y - 4);
          continue;
        }
      }
      if (e.kind === 'hunterling' && !h.down && T.ridingGround(stage).contains(e.x, e.y)) {
        walkOnLand(stage, e, h, e.speed, dt);
        continue;
      }
      const gate = stage.gates[e.side];
      let target = gate && s.buildings.find((b) => b.hp > 0 && b.index === gate.index && e.leg === gate.leg + 1);
      if (!target && e.kind !== 'ram') {
        target = s.buildings.find(
          (b) =>
            b.hp > 0 &&
            (archer || b.type !== 'wall') && (!racer || b.type === 'castle') &&
            T.distance(e, stage.plots[b.index]) < (archer ? radius : e.kind === 'scout' ? 44 : 30),
        );
      }
      if (target) {
        const p = stage.plots[target.index];
        if (meleeDistance(stage, e, p) > (archer ? radius : 12)) {
          if (stage.reference) walkOnLand(stage, e, p, e.speed, dt);
          else walk(stage, e, p, e.speed, dt);
        }
        else {
          strike(target, p.x, p.y - 6);
        }
        continue;
      }
      const route = stage.routes[e.side];
      if (e.leg < route.length) {
        const bend = stage.roadLegs[e.side][e.leg];
        if (!Number.isInteger(e.bendStep) || e.bendStep < 0 || e.bendStep >= bend.length) {
          // An older night save may already be halfway through this leg.
          let closest = Infinity;
          bend.forEach(([x, y], i) => {
            const d = Math.hypot(x + e.jitter - e.x, (y + e.jitter * 0.5 - e.y) / 0.66);
            if (d < closest) { closest = d; e.bendStep = i; }
          });
        }
        const [x, y] = bend[e.bendStep];
        if (walk(stage, e, { x: x + e.jitter, y: y + e.jitter * 0.5 }, e.speed, dt)) {
          e.bendStep++;
          if (e.bendStep === bend.length) { e.leg++; e.bendStep = 0; }
        }
      } else if (!e.cool) {
        s.health = Math.max(0, s.health - T.enemyTypes[e.kind].hit);
        e.cool = e.kind === 'ram' ? 1.65 : 1.05;
        ring(s, stage.keep.x, stage.keep.y, '#ed895e', 21, 0.32);
      }
    }
    s.guards = s.guards.filter((g) => g.hp > 0);
    s.order = s.guards.some((g) => g.follow) ? 'follow' : 'hold';
    function fireAtRange(
      owner,
      coolKey,
      position,
      range,
      power,
      reload,
      color,
      height,
      piercing = false,
    ) {
      owner[coolKey] = Math.max(0, owner[coolKey] - dt);
      if (owner[coolKey] > 0) return;
      const focus = owner === h && keys.focusEnemy;
      const high = coolKey !== 'castleCool' && T.highGround(stage, position);
      const eligible = target => T.inBowRange(stage, position, target, range);
      const e = focus && focus.hp > 0 && eligible(focus) ? focus :
        nearest(position, s.enemies, high ? T.downhillRange(range) : range, high ? eligible : null);
      if (e) {
        if (owner === h && e.kind === 'bowman') e.provokedUntil = s.time + 5;
        const factor = owner === h && e.kind === 'racer' ? 0.5 : owner.type === 'tower' && e.kind === 'bowman' ? 1.5 : 1;
        shoot(s, position, e, power * factor, color, height, piercing);
        owner[coolKey] = reload;
      }
    }
    if (!h.down) fireAtRange(h, 'cool', h, T.heroRange, 6 * attackFactor(s), 0.78, '#ffdf85', 13);
    const castle = stage.reference ? T.castle(s) : null;
    if (!stage.reference || castle?.hp > 0)
      fireAtRange(s, 'castleCool', stage.keep, 94, 4, castle ? 4 / castle.level : 1.6, '#e9dfb9', castle?.level === 1 ? 20 : 39);
    if (stage.starter) fireAtRange(s, 'startTowerCool', stage.starter, T.types.tower.range, 5, 1.14, '#ffe8b2', 35);
    for (const b of s.buildings)
      if (b.type === 'tower' && b.hp > 0)
        fireAtRange(
          b,
          'cool',
          stage.plots[b.index],
          b.level === 2 ? 169 : T.types.tower.range,
          b.level === 2 ? 12 : 7,
          0.92,
          b.level === 2 ? '#ffbe74' : '#ffdf80',
          35,
          b.level === 2,
        );
    for (const [i, g] of s.guards.entries()) {
      g.cool = Math.max(0, g.cool - dt);
      const post = postFor(s, g, i);
      if (g.follow) {
        walkOnLand(stage, g, post, speed + 8, dt);
        continue;
      }
      if (g.fixed && T.distance(post, g) > 2) {
        walkOnLand(stage, g, post, 62, dt);
        continue;
      }
      if (g.role === 'archer') {
        const target = nearest(g, s.enemies, 126);
        if (target && !g.cool) {
          shoot(s, g, target, g.power, '#f6d781', 7);
          g.cool = 1.25;
        } else if (!target) walkOnLand(stage, g, post, 47, dt);
        continue;
      }
      const range = g.fixed ? 12 : 160;
      const e = nearest(
        g,
        s.enemies.filter((e) => T.distance(post, e) < range),
        range,
      );
      if (!e) {
        walkOnLand(stage, g, post, 47, dt);
        continue;
      }
      if (meleeDistance(stage, g, e) > 11) {
        if (!g.fixed) walkOnLand(stage, g, e, 47, dt);
        continue;
      }
      if (!g.cool) {
        damage(e, g.power);
        ring(s, e.x, e.y - 5, '#ffe3a3', 8, 0.22);
        g.cool = 0.85;
      }
    }
    s.enemies = s.enemies.filter((e) => {
      if (e.hp > 0) return true;
      s.kills++;
      if (e.bounty && s.drops) s.drops.push({ x: e.x, y: e.y });
      ring(s, e.x, e.y, '#d5a47b', 7, 0.32);
      return false;
    });
    collectGold(s);
    if (s.health <= 0) {
      s.phase = 'lost';
      log(s, '城门失守。');
    } else if (s.spawned === T.wave(s).size && !s.enemies.length) arriveAtDawn(s);
  };
})();
