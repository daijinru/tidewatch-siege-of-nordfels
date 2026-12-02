(() => {
  const T = window.Tidewatch;

  T.guardGroup = unit => unit.role || unit.power;

  // A press keeps its original purpose until release, even if the rider moves or night falls.
  T.fieldControls = (state, notify, commit, clock = () => performance.now() / 1000) => {
    let primary = null,
      command = null;
    function startPrimary(source) {
      const s = state();
      if (primary || s.hero.down || !['day', 'night'].includes(s.phase)) return;
      const index = T.nearSite(s);
      const kind = s.phase === 'night' ? 'skill' : index === null ? 'night' : 'site';
      primary = { source, kind, index, started: clock(), elapsed: 0, duration: 3, done: false };
      if (kind === 'skill') {
        primary.done = true;
        if (T.rally(s)) commit('rally');
        else if (T.stage(s.stageId).reference && !s.skillCool) notify('骑近敌人，再用匕首刺击');
      } else if (kind === 'night' && T.stage(s.stageId).reference && !T.castle(s)) {
        primary.done = true;
        notify('先在中央地基建起主堡');
      } else if (kind === 'site') {
        const offer = T.siteOffer(s, index);
        primary.duration = 0.2 + offer.cost * 0.095;
        if (offer.max || s.coins < offer.cost) {
          primary.done = true;
          notify(offer.max ? '建筑已升至最高等级' : '还差 ' + (offer.cost - s.coins) + ' 枚金币');
        }
      }
    }
    function endPrimary(source) {
      if (primary?.source !== source) return;
      tick();
      primary = null;
    }
    function candidates(s) {
      let units = T.nearGuards(s).filter((g) => !g.follow);
      if (command.single && command.power == null && units.length) {
        command.power = T.guardGroup(units.reduce((a, b) =>
          T.distance(s.hero, a) <= T.distance(s.hero, b) ? a : b,
        ));
      }
      if (command.single) units = units.filter((g) => T.guardGroup(g) === command.power);
      if (units.length) T.setOrder(s, 'follow', units);
    }
    function startCommand(source, single = false) {
      const s = state();
      if (command || s.hero.down || !['day', 'night'].includes(s.phase)) return;
      const followers = s.guards.filter((g) => g.follow);
      command = { source, single, power: null, place: !!followers.length, started: clock(), elapsed: 0 };
      if (command.place && single) {
        command.power = T.guardGroup(followers.reduce((a, b) =>
          T.distance(s.hero, a) <= T.distance(s.hero, b) ? a : b,
        ));
      }
      if (!command.place) candidates(s);
    }
    function endCommand(source) {
      if (command?.source !== source) return;
      const s = state();
      if (command.place) {
        const fixed = clock() - command.started >= 0.5;
        const units = s.guards.filter((g) => g.follow && (!command.single || T.guardGroup(g) === command.power));
        if (T.setOrder(s, 'hold', units, fixed))
          commit('order', fixed ? '守军坚守原地' : '守军在此布防');
      } else {
        const count = s.guards.filter((g) => g.follow).length;
        if (count) commit('order', count + ' 名守军跟随领主');
        else notify('骑近守军或兵营，按住指挥键集结');
      }
      command = null;
    }
    function group(digit) {
      const s = state();
      if (s.hero.down || !['day', 'night'].includes(s.phase)) return;
      command = null;
      const units = s.guards.filter(g => digit === 1 || (digit === 2 && !g.role) || (digit === 3 && g.role === 'archer'));
      if (T.setOrder(s, 'follow', units)) commit('order', units.length + ' 名守军跟随领主');
      else notify(['', '建造兵营后即可调兵', '领地中没有近战守军', '领地中没有远程部队', '领地中没有英雄部队'][digit]);
    }
    function tick() {
      const s = state();
      if (s.hero.down || !['day', 'night'].includes(s.phase)) {
        clear();
        return;
      }
      if (command) {
        command.elapsed = clock() - command.started;
        if (!command.place) candidates(s);
      }
      if (!primary || primary.done) return;
      const { index, kind } = primary;
      if (s.phase !== 'day' || T.nearSite(s) !== index) {
        primary.done = true;
        return;
      }
      primary.elapsed = clock() - primary.started;
      if (primary.elapsed + 1e-8 < primary.duration) return;
      primary.done = true;
      if (kind === 'night') {
        if (T.startNight(s)) commit('night');
      } else {
        const offer = T.siteOffer(s, index);
        if (offer.upgrade && T.stage(s.stageId).plots[index].type === 'castle' && !offer.max) {
          commit('castleChoice');
          return;
        }
        const error = offer.upgrade
          ? T.upgrade(s, index)
          : T.build(s, index, T.stage(s.stageId).plots[index].type);
        if (error) notify(error);
        else commit('build', offer.name + (offer.upgrade ? '升级完成' : '已建成'));
      }
    }
    function clear(source) {
      if (!source || primary?.source === source) primary = null;
      if (!source || command?.source === source) command = null;
    }
    return {
      startPrimary,
      endPrimary,
      startCommand,
      endCommand,
      group,
      tick,
      clear,
      get hold() {
        return primary && !primary.done ? primary : null;
      },
      get command() {
        return command;
      },
    };
  };
})();
