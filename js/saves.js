(() => {
  const T = window.Tidewatch;
  const legacyKey = 'tidewatch-greyshoal-v1';
  const atPoint = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.y);

  // Rebuild ephemeral effects, but preserve all combat clocks and live units.
  function restore(raw, stage) {
    if (!raw || ![1, 2].includes(raw.version)) return null;
    if (raw.version === 1 ? stage.index !== 0 : raw.stageId !== stage.id) return null;
    if (
      !['day', 'night', 'won', 'lost'].includes(raw.phase) ||
      !Number.isInteger(raw.day) ||
      raw.day < 1 ||
      raw.day > stage.waves.length ||
      !atPoint(raw.hero) ||
      !Number.isInteger(raw.coins) ||
      raw.coins < 0 ||
      !Number.isInteger(raw.health) ||
      raw.health < 0 ||
      raw.health > 100
    )
      return null;
    if (!Array.isArray(raw.buildings) || !Array.isArray(raw.enemies) || !Array.isArray(raw.guards))
      return null;
    if (
      raw.buildings.some(
        (b) =>
          !b || !Number.isInteger(b.index) || !stage.plots[b.index] || !Object.hasOwn(T.types, b.type),
      )
    )
      return null;
    if (new Set(raw.buildings.map((b) => b.index)).size !== raw.buildings.length) return null;
    if (
      raw.enemies.some(
        (e) =>
          !atPoint(e) ||
          !stage.routes[e.side] ||
          !Number.isInteger(e.leg) ||
          e.leg < 0 ||
          e.leg > stage.routes[e.side].length ||
          !Number.isFinite(e.hp) ||
          !Number.isFinite(e.maxHp) ||
          !Number.isFinite(e.speed) ||
          !Number.isFinite(e.cool) ||
          !Number.isFinite(e.jitter) ||
          (raw.version === 2 && !Object.hasOwn(T.enemyTypes, e.kind)),
      )
    )
      return null;
    if (
      raw.guards.some(
        (g) =>
          !atPoint(g) ||
          !Number.isFinite(g.homeX) ||
          !Number.isFinite(g.homeY) ||
          !Number.isFinite(g.cool),
      )
    )
      return null;
    const run = T.newGame(stage.id);
    for (const key of [
      'time',
      'nightTime',
      'kills',
      'spawned',
      'spawnIn',
      'skillCool',
      'castleCool',
      'startTowerCool',
    ]) {
      if (!Number.isFinite(raw[key])) return null;
      run[key] = raw[key];
    }
    if (!Number.isInteger(run.spawned) || run.spawned < 0 || run.spawned > stage.waves[raw.day - 1].size)
      return null;
    Object.assign(run, {
      phase: raw.phase,
      day: raw.day,
      health: raw.health,
      coins: raw.coins,
      lastIncome: Number.isFinite(raw.lastIncome) ? raw.lastIncome : 0,
      post: atPoint(raw.post) ? { ...raw.post } : null,
      order: raw.order === 'follow' ? 'follow' : 'hold',
      hero: { ...run.hero, ...raw.hero },
      target: atPoint(raw.target) ? { ...raw.target } : null,
    });
    run.buildings = raw.buildings.map((b) => ({
      ...b,
      hp: Number.isFinite(b.hp) ? b.hp : T.durability(b),
      level: b.level === 2 ? 2 : 1,
      cool: Number.isFinite(b.cool) ? b.cool : 0,
    }));
    if (stage.reference) {
      const castle = T.castle(run);
      if ((raw.phase !== 'day' || raw.buildings.length > 0) && !castle) return null;
      if (castle?.level === 2 && !Object.hasOwn(T.castleSkills, raw.specialty)) return null;
      if (run.buildings.some(b => stage.plots[b.index].type !== b.type || !T.siteOpen(run, stage.plots[b.index]))) return null;
      if (!Array.isArray(raw.ledger) || raw.ledger.length !== raw.day ||
          raw.ledger.some(row => ['spent', 'bounty', 'income'].some(key => !Number.isInteger(row?.[key]) || row[key] < 0))) return null;
      if (!Array.isArray(raw.drops) || !raw.drops.every(atPoint)) return null;
      run.ledger = raw.ledger.map(row => ({ ...row }));
      run.drops = raw.drops.map(p => ({ x: p.x, y: p.y }));
      run.specialty = castle?.level === 2 ? raw.specialty : null;
      if (Number.isFinite(raw.daggerReadyAt)) run.daggerReadyAt = raw.daggerReadyAt;
    }
    run.enemies = raw.enemies.map((e) => ({ ...e, kind: e.kind || (e.heavy ? 'shield' : 'raider') }));
    run.guards = raw.guards.map((g, i) => ({
      ...g,
      follow: typeof g.follow === 'boolean' ? g.follow : run.order === 'follow',
      fixed: g.fixed === true,
      post: atPoint(g.post)
        ? { ...g.post }
        : typeof g.follow !== 'boolean' && run.post
          ? { x: run.post.x + ((i % 3) - 1) * 10, y: run.post.y + 7 + Math.floor(i / 3) * 4 }
          : null,
      hp: Number.isFinite(g.hp) ? g.hp : 31,
      maxHp: g.role === 'archer' ? 14 : g.power === 9 ? 46 : 31,
      power: g.role === 'archer' ? 4 : g.power === 9 ? 9 : 6,
    }));
    if (Array.isArray(raw.log))
      run.log = raw.log
        .filter((l) => l && typeof l.text === 'string' && Number.isInteger(l.day))
        .slice(0, 4);
    if (stage.reference) {
      const ground = T.ridingGround(stage);
      for (const unit of [run.hero, ...run.guards]) {
        Object.assign(unit, ground.closest(unit.x, unit.y));
        unit.detour = unit.detourTo = null;
      }
      if (run.target) run.target = ground.closest(run.target.x, run.target.y);
      if (run.phase === 'won' && run.day < stage.waves.length) T.openNextDay(run);
    }
    if (run.phase === 'day') T.reinforce(run);
    return run;
  }
  T.openArchive = (storage, onlyStage) => {
    const prefix = onlyStage ? 'tidewatch-nordfels-v1:' : 'tidewatch-campaign-v2:';
    const stages = onlyStage ? [onlyStage] : T.allStages;
    const slots = new Map();
    let persistent = !!storage;
    function read(key) {
      try {
        return JSON.parse(storage?.getItem(key) || 'null');
      } catch {
        return null;
      }
    }
    function write(key, value) {
      if (!persistent) return;
      try {
        storage.setItem(key, JSON.stringify(value));
      } catch {
        persistent = false;
      }
    }
    for (const stage of stages) {
      const entry = read(prefix + stage.id);
      let run = restore(entry?.run, stage);
      if (!run && !entry && !stage.index) run = restore(read(legacyKey), stage);
      const best = Math.max(
        Number.isInteger(entry?.best) && entry.best <= 100 ? entry.best : 0,
        run?.phase === 'won' ? run.health : 0,
      );
      slots.set(stage.id, { run, best });
    }
    function unlocked(stage) {
      return stage.reference || stage.index === 0 || slots.get(T.campaigns[stage.index - 1].id).best > 0;
    }
    const fallback = onlyStage || T.campaigns[0];
    const recent = T.stage(read(prefix + 'active'));
    return {
      initialId: recent && slots.has(recent.id) && unlocked(recent) ? recent.id : fallback.id,
      slot: (id) => slots.get(id),
      unlocked,
      activate: (id) => write(prefix + 'active', id),
      save(run) {
        const slot = slots.get(run.stageId);
        if (run.phase === 'won') slot.best = Math.max(slot.best, run.health);
        slot.run = run;
        write(prefix + run.stageId, {
          best: slot.best,
          run: { ...run, rings: [], floats: [], shots: [] },
        });
        return persistent;
      },
    };
  };
})();
