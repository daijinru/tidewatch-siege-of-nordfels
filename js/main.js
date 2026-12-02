(() => {
  const T = window.Tidewatch,
    $ = (id) => document.getElementById(id);
  const paths = {
    sound: '<path d="m3 9 4 0 5-4v14l-5-4H3z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    mute: '<path d="m3 9 4 0 5-4v14l-5-4H3z"/><path d="m16 9 6 6m0-6-6 6"/>',
    book: '<path d="M12 6C9 3 6 4 3 4v14c4-1 7 0 9 2 2-2 5-3 9-2V4c-3 0-6-1-9 2Zm0 0v14"/>',
    pause: '<path d="M7 5h3v14H7zm7 0h3v14h-3z" fill="currentColor" stroke="none"/>',
    flag: '<path d="M5 21V4m0 1c5-4 8 3 14-1l-2 5 2 3c-6 4-9-3-14 1"/>',
    sun: '<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
    moon: '<path d="M19.6 15A8.6 8.6 0 0 1 9 4a8.6 8.6 0 1 0 10.6 11Z"/><path d="M16.5 2.5v5m-2.5-2.5h5" stroke-width="1.2"/>',
    expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
    collapse: '<path d="M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5"/>',
    hammer: '<path d="m3 19 9-10 3 3-9 10zM9 5l5-3 6 6-1 2 2 2-3 3-3-3 1-2-4-4-3 1z"/>',
    castle:
      '<path d="M3 21V6h3v3h3V4h6v5h3V6h3v15H3Z"/><path d="M9 21v-4a3 3 0 0 1 6 0v4M6 12v2m12-2v2M11 7h2"/>',
    coin: '<path fill="#d4a44d" stroke="#f0d081" d="m8 3 8 0 5 5v8l-5 5H8l-5-5V8z"/><path stroke="#967233" d="m9 6 6 0 3 3v6l-3 3H9l-3-3V9z"/><path stroke="#f5d985" d="M11 9h3l-2 6"/>',
    shield: '<path d="m12 2 8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5z"/><path d="m8 12 3 3 5-6"/>',
    swords:
      '<path d="m3 3 4 1 12 13-2 2L4 7zM3 21l4-4m-3-2 5 5M21 3l-4 1-5 6m-2 4-3 3m10 0 4 4m-1-6-5 5"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16 7-2 7-6 3 2-7z"/>',
    scroll:
      '<path d="M6 3h12a3 3 0 0 1 3 3v2h-5V6a3 3 0 0 1 2-3M6 3a3 3 0 0 0-3 3v2h3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-2h-6V8M9 21a3 3 0 0 0 3-3v-2h5M8 8h5m-5 4h5"/>',
    arrow: '<path d="M4 12h14m-5-6 6 6-6 6"/>',
    mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 5v5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    crown: '<path d="m2 6 5 4 5-7 5 7 5-4-3 12H5zM6 21h12"/>',
  };
  function icon(name) {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      paths[name] +
      '</svg>'
    );
  }
  const glyph = (name) => '<i data-icon="' + name + '">' + icon(name) + '</i>';
  document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
  const soundKey = 'tidewatch-sound';
  let storage = null;
  try {
    storage = window.localStorage;
  } catch {}
  const stage = T.stage('nordfels');
  const archive = T.openArchive(storage, stage);
  let s = archive.slot(stage.id).run;
  const restored = !!s;
  s ||= T.newGame(stage.id);
  let sound = true;
  try {
    sound = storage?.getItem(soundKey) !== 'off';
  } catch {}
  let speed = 1,
    modal = '',
    lastStatus = '',
    lastSave = 0,
    toastTimer = 0;
  let device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  let touchOverview = false,
    gallopToggle = false,
    overview = false,
    aim = null,
    steering = false,
    followCamera = true;
  let lockedEnemy = null,
    padIndex = null,
    padButtons = [],
    padGroup = 0,
    pad = null,
    padSleeping = false;
  const keys = {},
    heldKeys = new Set(),
    touches = new Map();
  const renderer = T.createRenderer($('scene'), $('map')),
    dialog = $('dialog');
  const controls = T.fieldControls(
    () => s,
    toast,
    (kind, message) => {
      if (kind === 'castleChoice') {
        showModal('specialty');
        return;
      }
      if (sounds[kind]) tone(sounds[kind]);
      if (kind === 'night') message = '夜幕降临 · ' + T.waveSide(s) + '出现敌军';
      if (message) toast(message);
      save();
      refresh(true);
    },
  );
  let audioCtx;
  let localSave = true;
  const hud = T.createHUD($('hud'), $('hud-controls'), icon, dispatch, () => {
    lastStatus = '';
  });
  function tone(notes) {
    if (!sound) return;
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      notes.forEach(([frequency, delay, length], i) => {
        const osc = audioCtx.createOscillator(),
          gain = audioCtx.createGain(),
          at = audioCtx.currentTime + delay;
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.001, at);
        gain.gain.exponentialRampToValueAtTime(0.06, at + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.001, at + length);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(at);
        osc.stop(at + length);
      });
    } catch {
      /* Gameplay also works without an audio output. */
    }
  }
  const sounds = {
    build: [
      [440, 0, 0.13],
      [660, 0.07, 0.18],
    ],
    night: [
      [196, 0, 0.32],
      [147, 0.21, 0.5],
    ],
    dawn: [
      [392, 0, 0.25],
      [494, 0.12, 0.25],
      [588, 0.24, 0.42],
    ],
    rally: [
      [294, 0, 0.2],
      [392, 0.1, 0.3],
    ],
    fail: [
      [196, 0, 0.4],
      [131, 0.23, 0.5],
    ],
  };
  function save() {
    localSave = archive.save(s);
  }
  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').classList.add('show');
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1700);
  }
  function refresh(force = false) {
    const nearIndex = T.nearSite(s),
      cam = renderer.camera,
      hold = controls.hold,
      cmd = controls.command;
    const progress = hold ? Math.min(1, hold.elapsed / hold.duration) : 0;
    const signature = [
      stage.id,
      s.phase,
      s.day,
      s.coins,
      s.health,
      s.spawned,
      s.enemies.length,
      s.guards.length,
      s.guards.filter((g) => g.follow).length,
      Math.ceil(s.skillCool),
      Math.ceil(s.hero.hp),
      T.highGround(stage, s.hero),
      Math.ceil(s.hero.down),
      T.income(s),
      nearIndex,
      s.buildings.length,
      nearIndex === null ? 0 : s.buildings.find((b) => b.index === nearIndex)?.level,
      hold?.kind,
      Math.floor(progress * 100),
      cmd?.place,
      cmd?.elapsed >= 0.5,
      device,
      gallopToggle,
      overview,
      sound,
      speed,
      cam.x,
      cam.y,
      cam.zoom,
      cam.w,
      cam.h,
    ].join('|');
    if (signature === lastStatus && !force) return;
    lastStatus = signature;
    document.title = '灰潮守望 · ' + stage.name;
    const summary =
      stage.name +
      '，第 ' +
      s.day +
      (s.phase === 'night' ? ' 夜' : ' 日') +
      '，金币 ' +
      s.coins +
      '，城堡耐久 ' +
      s.health +
      '。';
    if ($('aria-summary').textContent !== summary) $('aria-summary').textContent = summary;
    hud.render(s, {
      stage,
      nearIndex,
      sound,
      speed,
      location: renderer.location,
      zoom: cam.zoom,
      pixelScale: cam.scale / hud.scale,
      hold,
      progress,
      command: cmd,
      device,
      overview,
      gallop: gallopToggle,
    });
  }
  function draw() {
    renderer.draw(s, T.nearSite(s), { command: controls.command, lockedEnemy });
  }
  function paint() {
    refresh(true);
    draw();
  }
  function resize() {
    renderer.resize();
    hud.resize();
    paint();
  }
  new ResizeObserver(resize).observe($('map'));
  function dispatch(id) {
    if (modal) return;
    switch (id) {
      case 'atlas':
        openAtlas();
        break;
      case 'pause':
      case 'help':
        showModal(id);
        break;
      case 'sound':
        sound = !sound;
        try {
          storage?.setItem(soundKey, sound ? 'on' : 'off');
        } catch {}
        if (sound) tone([[490, 0, 0.16]]);
        refresh(true);
        break;
      case 'action':
        if (['won', 'lost'].includes(s.phase)) showModal(s.phase);
        break;
      case 'overview':
        touchOverview = !touchOverview;
        refresh(true);
        break;
      case 'gallop':
        gallopToggle = !gallopToggle;
        toast(gallopToggle ? '持续疾驰已开启' : '恢复常速骑行');
        refresh(true);
        break;
      case 'speed':
        speed = speed === 1 ? 2 : 1;
        refresh(true);
        break;
      case 'zoom-in':
      case 'zoom-out':
        renderer.zoom(id === 'zoom-in' ? 1.18 : 1 / 1.18);
        paint();
        break;
      case 'zoom-home':
        renderer.reset();
        paint();
        break;
      case 'focus':
        followCamera = true;
        renderer.center(s.hero);
        paint();
        break;
      case 'fullscreen':
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else if (document.documentElement.requestFullscreen)
          document.documentElement.requestFullscreen().catch(() => toast('当前窗口已按可用尺寸显示'));
        else toast('当前窗口已按可用尺寸显示');
        break;
    }
  }
  const scene = $('scene');
  let touchGesture = false;
  function buttonDown(id, source) {
    if (id === 'action') controls.startPrimary(source);
    if (id === 'command') controls.startCommand(source);
    refresh(true);
  }
  function buttonUp(source) {
    controls.endPrimary(source);
    controls.endCommand(source);
    refresh(true);
  }
  $('hud-controls').addEventListener('pointerdown', (e) => {
    if (modal || e.button !== 0) return;
    device = e.pointerType === 'touch' ? 'touch' : 'keyboard';
    const id = e.target.id;
    if (id !== 'action' && id !== 'command') return;
    e.target.setPointerCapture(e.pointerId);
    buttonDown(id, 'hud' + e.pointerId);
  });
  window.addEventListener('pointerup', (e) => {
    buttonUp('hud' + e.pointerId);
  });
  $('hud-controls').addEventListener('lostpointercapture', (e) => {
    controls.clear('hud' + e.pointerId);
  });
  scene.addEventListener('contextmenu', (e) => e.preventDefault());
  scene.addEventListener('auxclick', (e) => e.preventDefault());
  scene.addEventListener('mousedown', (e) => {
    if (modal || e.sourceCapabilities?.firesTouchEvents) return;
    e.preventDefault();
    scene.focus({ preventScroll: true });
    device = 'keyboard';
    aim = { x: e.clientX, y: e.clientY };
    if (e.button === 0) controls.startPrimary('mouse');
    if (e.button === 1) controls.startCommand('middle');
    if (e.button === 2) {
      steering = true;
      followCamera = true;
      s.target = null;
    }
    refresh(true);
  });
  window.addEventListener('mousemove', (e) => {
    if (steering || e.target === scene) aim = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) controls.endPrimary('mouse');
    if (e.button === 1) controls.endCommand('middle');
    if (e.button === 2) steering = false;
  });
  scene.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || modal) return;
    e.preventDefault();
    device = 'touch';
    scene.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY });
    touchGesture = touches.size > 1;
    refresh(true);
  });
  scene.addEventListener('pointermove', (e) => {
    const t = touches.get(e.pointerId);
    if (!t) return;
    const other = [...touches.values()].find((p) => p !== t),
      dx = e.clientX - t.x,
      dy = e.clientY - t.y;
    if (other) {
      const old = Math.hypot(t.x - other.x, t.y - other.y),
        dist = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (old > 2 && dist > 2)
        renderer.zoom(
          dist / old,
          renderer.worldAt((e.clientX + other.x) / 2, (e.clientY + other.y) / 2),
        );
    } else if (touchGesture || Math.hypot(e.clientX - t.startX, e.clientY - t.startY) > 8) {
      touchGesture = true;
      followCamera = false;
      renderer.pan(dx, dy);
    }
    t.x = e.clientX;
    t.y = e.clientY;
  });
  function finishTouch(e) {
    if (!touches.has(e.pointerId)) return;
    if (!touchGesture && e.type === 'pointerup' && !modal) {
      const p = renderer.worldAt(e.clientX, e.clientY);
      if (T.moveTo(s, p.x, p.y)) followCamera = true;
    }
    touches.delete(e.pointerId);
    if (!touches.size) touchGesture = false;
  }
  scene.addEventListener('pointerup', finishTouch);
  scene.addEventListener('pointercancel', finishTouch);
  $('map').addEventListener(
    'wheel',
    (e) => {
      if (modal) return;
      e.preventDefault();
      renderer.zoom(
        Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0017),
        renderer.worldAt(e.clientX, e.clientY),
      );
      paint();
    },
    { passive: false },
  );
  function clearKeys() {
    heldKeys.clear();
    for (const k of Object.keys(keys)) delete keys[k];
    controls.clear();
    steering = false;
    overview = false;
    aim = null;
    lockedEnemy = null;
    touches.clear();
    touchGesture = false;
    padSleeping = true;
  }
  function closeModal() {
    if (dialog.open) dialog.close();
    modal = '';
    clearKeys();
    lastFrame = performance.now();
  }
  function addLedger() {
    const table = document.createElement('table');
    table.className = 'gold-ledger';
    const header = table.createTHead().insertRow();
    for (const title of ['日次', '花费', '敌军掉金', '领地收入', '余额']) {
      const th = document.createElement('th');
      th.textContent = title;
      header.append(th);
    }
    let balance = stage.startGold;
    const body = table.createTBody();
    s.ledger.forEach(({ spent, bounty, income }, index) => {
      balance += bounty + income - spent;
      const row = body.insertRow();
      for (const value of [index + 1, spent, bounty, income, balance]) row.insertCell().textContent = value;
    });
    $('modal-copy').append(table);
  }
  function showModal(kind) {
    clearKeys();
    modal = kind;
    dialog.classList.toggle('atlas', kind === 'atlas');
    const texts = {
      atlas: ['北岩', 'NORDFELS', 'compass',
        '<p>北面的山壁护住内城，东面两条小路在城前汇合。第三夜有猎兽追击领主。</p><p>第四夜有 24 名弓手，第五夜有 15 只滚兽冲向主堡。开局携带弓与匕首，起始 8 金。</p>'],
      muster: ['驻守北岩', 'NORDFELS', 'flag',
        '<p><b>弓与匕首 · 无特性 · 无变异</b></p><p>带着 8 枚金币，在路尽头花 3 金建起主堡。第一夜，三名剑士会从东侧山口进攻。</p>'],
      specialty: ['主堡升级', '二级主堡', 'castle', '<p>选择一项专长。选定后支付 7 金，开放更多内城地基。</p>'],
      help: ['北岩守城手册', 'FIELD GUIDE', 'book',
        '<p><b>建设</b>　按住 Alt 查看地基。骑到地基旁长按空格或鼠标左键建造。二级主堡开放东边的磨坊。建磨坊后，旁边可以花 1 金开田。主堡花 3 金，民房花 2 金。守住民房，次日就有收入。</p><p><b>骑行</b>　WASD 或方向键移动，满血时按 Shift 疾驰。Z 切换视野。</p><p><b>守夜</b>　在空地长按空格三秒入夜。领主自动射箭，按 Alt 锁敌。骑近敌人点按空格发动匕首，优先刺击残血敌人。骑过金币可拾取，天亮时收齐剩余掉金。</p><p><b>布防</b>　二级主堡开放射手营、近战兵营和城前关口。按 2 召集近战，按 3 召集长弓手。两路剑士都要经过这道关口，高处的箭塔能覆盖弯道。按住 R 经过守军即可召集，再按 R 就地布防。落马后可移动王旗，五秒后重整。</p><p>手柄用左摇杆移动，A 建造或刺击，X 指挥。触屏点地面移动，使用右下角动作键。</p>'],
      pause: ['北岩守城已暂停', 'PAUSED', 'pause', '<p>' + stage.name + ' · 第 ' + s.day + ' 日</p>'],
      restart: [
        '重新驻守本关？',
        'NEW SORTIE',
        'flag',
        '<p>将从第一日重新驻守' + stage.name + '。本次守城进度将重新开始。</p>',
      ],
      won: [
        '北岩 · 守过第五夜', 'NORDFELS', 'crown',
        '<p>两路敌军已经退去。北岩前五夜试玩到这里结束。</p>',
      ],
      lost: [
        '城堡失守',
        'DEFEAT',
        'shield',
        '<p>主堡被攻破了。再试一次，可以先在东侧弯道建塔，或骑到路口用匕首截住先锋。</p>',
      ],
    };
    const [title, kicker, emblem, copy] = texts[kind];
    $('modal-title').textContent = title;
    $('modal-kicker').textContent = kicker;
    $('modal-icon').innerHTML = glyph(emblem);
    $('modal-copy').innerHTML = copy;
    if (['atlas', 'pause', 'won', 'lost'].includes(kind)) addLedger();
    if (kind === 'won' || kind === 'lost') {
      const stats = document.createElement('p');
      stats.textContent = '击退 ' + s.kills + ' 名敌军　·　城堡耐久 ' + s.health + '%';
      $('modal-copy').append(stats);
    }
    const buttons = $('modal-actions');
    buttons.replaceChildren();
    function add(label, action, primary, disabled = false) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = label;
      el.className = primary ? 'modal-primary' : 'modal-secondary';
      el.onclick = action;
      el.disabled = disabled;
      buttons.append(el);
    }
    if (kind === 'specialty') {
      for (const [id, skill] of Object.entries(T.castleSkills)) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'skill-card';
        const name = document.createElement('strong'), detail = document.createElement('span');
        name.textContent = skill.name;
        detail.textContent = skill.detail;
        el.append(name, detail);
        el.onclick = () => {
          const error = T.upgrade(s, T.castle(s).index, id);
          closeModal();
          if (!error) { save(); paint(); }
          toast(error || '二级主堡已建成 · ' + skill.name);
        };
        buttons.append(el);
      }
    } else if (kind === 'muster' || kind === 'atlas') {
      add(kind === 'muster' ? '出发' : '返回北岩', closeModal, true);
    } else if (kind === 'won') {
      add('再次驻守北岩', () => showModal('restart'), true);
      add('查看战场', closeModal, false);
    } else if (kind === 'lost' || kind === 'restart') {
      add('重新开局', restartSortie, true);
      add(kind === 'restart' ? '取消' : '查看战场', closeModal, false);
    } else {
      add(kind === 'help' ? '返回战场' : '继续游戏', closeModal, true);
      if (kind === 'pause') {
        add('北岩战况', openAtlas, false);
        add('重新开局', () => showModal('restart'), false);
        const entry = document.createElement('p');
        entry.textContent =
          (localSave ? '已在本地存档' : '本局仅在内存中保存') + ' · ' + (s.log[0]?.text || stage.name);
        $('modal-copy').append(entry);
      }
    }
    buttons.classList.toggle('specialties', kind === 'specialty');
    dialog.setAttribute('aria-labelledby', 'modal-title');
    if (!dialog.open) dialog.showModal();
    (buttons.querySelector('button:enabled') || dialog.querySelector('.close-dialog')).focus();
  }
  function restartSortie() {
    s = T.newGame(stage.id);
    gallopToggle = false;
    followCamera = true;
    renderer.reset(true);
    renderer.center(s.hero);
    speed = 1;
    save();
    resize();
    showModal('muster');
  }
  function openAtlas() {
    showModal('atlas');
  }
  dialog.querySelector('.close-dialog').onclick = closeModal;
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeModal();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
        closeModal();
    }
  });
  const movement = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
  };
  function zoomSwitch() {
    renderer.zoom((renderer.camera.zoom > 1.2 ? 1 : 1.65) / renderer.camera.zoom, s.hero);
    renderer.center(s.hero);
    followCamera = true;
    paint();
  }
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.isComposing) return;
    if (modal) {
      if (e.code === 'KeyP' && modal === 'pause') {
        e.preventDefault();
        closeModal();
      }
      return;
    }
    const code = e.code;
    if (code === 'Tab' && (e.shiftKey || e.target.matches?.('button:focus-visible'))) return;
    if (
      code === 'Enter' &&
      ['action', 'command'].includes(e.target.id) &&
      !['won', 'lost'].includes(s.phase)
    ) {
      e.preventDefault();
      if (!e.repeat) buttonDown(e.target.id, 'enter');
      return;
    }
    const handled =
      movement[code] ||
      [
        'Space',
        'KeyR',
        'ControlLeft',
        'KeyF',
        'ShiftLeft',
        'ShiftRight',
        'Tab',
        'AltLeft',
        'AltRight',
        'KeyZ',
        'KeyM',
        'KeyP',
        'Escape',
        'KeyH',
        'Equal',
        'NumpadAdd',
        'Minus',
        'NumpadSubtract',
      ].includes(code) ||
      /^Digit[1-4]$/.test(code);
    if (!handled) return;
    e.preventDefault();
    if (e.repeat || heldKeys.has(code)) return;
    heldKeys.add(code);
    device = 'keyboard';
    if (movement[code]) {
      followCamera = true;
      return;
    }
    if (code === 'Space') controls.startPrimary('space');
    else if (code === 'KeyR' || code === 'ControlLeft' || code === 'KeyF')
      controls.startCommand(code, code === 'KeyF');
    else if (/^Digit[1-4]$/.test(code)) controls.group(Number(code.at(-1)));
    else if (code === 'Tab') dispatch('gallop');
    else if (code === 'KeyZ') zoomSwitch();
    else if (code === 'KeyM') openAtlas();
    else if (code === 'KeyP' || code === 'Escape') showModal('pause');
    else if (code === 'KeyH') showModal('help');
    else if (['Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract'].includes(code))
      dispatch(['Equal', 'NumpadAdd'].includes(code) ? 'zoom-in' : 'zoom-out');
    refresh(true);
  });
  window.addEventListener('keyup', (e) => {
    heldKeys.delete(e.code);
    if (e.code === 'Space') controls.endPrimary('space');
    if (e.code === 'Enter') buttonUp('enter');
    controls.endCommand(e.code);
  });
  function pollPad() {
    let pads;
    try {
      pads = navigator.getGamepads?.();
    } catch {
      return;
    }
    const next = pads && [...pads].find((p) => p?.connected && p.mapping === 'standard');
    if (!next) {
      if (pad) {
        clearKeys();
        padButtons = [];
        padIndex = null;
        padGroup = 0;
        device = 'keyboard';
      }
      pad = null;
      return;
    }
    pad = next;
    const buttons = pad.buttons.map((b) => b.pressed);
    if (pad.index !== padIndex) {
      padButtons = [];
      padIndex = pad.index;
      padGroup = 0;
    }
    const pressed = (i) => buttons[i] && !padButtons[i],
      released = (i) => !buttons[i] && padButtons[i];
    // Closing a menu or switching window cannot turn a held button into a new order.
    if (padSleeping) {
      padButtons = buttons;
      if (!buttons.some(Boolean) && !pad.axes.some((n) => Math.abs(n) > 0.2)) padSleeping = false;
      return;
    }
    if (buttons.some((b, i) => b && !padButtons[i]) || pad.axes.some((n) => Math.abs(n) > 0.2))
      device = 'pad';
    if (modal) {
      if (pressed(9) || pressed(1)) closeModal();
      else if (pressed(0)) document.activeElement?.click();
      else if ([12, 13, 14, 15].some(pressed)) {
        const items = [...dialog.querySelectorAll('button:not(:disabled)')];
        const dir = pressed(12) || pressed(14) ? -1 : 1;
        items[(items.indexOf(document.activeElement) + dir + items.length) % items.length]?.focus();
      }
    } else if (pressed(9)) showModal('pause');
    else {
      if (pressed(0)) {
        if (['won', 'lost'].includes(s.phase)) showModal(s.phase);
        else controls.startPrimary('pad');
      }
      if (released(0)) controls.endPrimary('pad');
      if (pressed(2) || pressed(1)) controls.startCommand(pressed(2) ? 'padX' : 'padB', pressed(1));
      if (released(2)) controls.endCommand('padX');
      if (released(1)) controls.endCommand('padB');
      if (pressed(5)) dispatch('gallop');
      if (pressed(10)) zoomSwitch();
      const [, , x = 0, y = 0] = pad.axes;
      const group =
        Math.abs(x) > 0.65 && Math.abs(x) > Math.abs(y) ? (x < 0 ? 2 : 3) : y < -0.65 ? 4 : 0;
      if (pressed(11)) controls.group(1);
      else if (group && group !== padGroup) controls.group(group);
      padGroup = group;
    }
    padButtons = buttons;
  }
  function readMovement() {
    for (const dir of ['up', 'down', 'left', 'right']) keys[dir] = false;
    for (const code of heldKeys) if (movement[code]) keys[movement[code]] = true;
    const usePad = pad && !padSleeping && device === 'pad';
    keys.axisX = usePad && Math.abs(pad.axes[0]) > 0.16 ? pad.axes[0] : 0;
    keys.axisY = usePad && Math.abs(pad.axes[1]) > 0.16 ? pad.axes[1] : 0;
    if (keys.axisX || keys.axisY) followCamera = true;
    const cursor = aim && renderer.worldAt(aim.x, aim.y);
    keys.steerTo = steering ? cursor : null;
    keys.gallop =
      gallopToggle ||
      heldKeys.has('ShiftLeft') ||
      heldKeys.has('ShiftRight') ||
      (usePad && padButtons[7]);
    overview =
      (device === 'touch' && touchOverview) ||
      heldKeys.has('AltLeft') ||
      heldKeys.has('AltRight') ||
      !!(usePad && padButtons[4]);
    if (!overview || s.phase !== 'night' || s.hero.down) lockedEnemy = null;
    else if (
      !lockedEnemy ||
      lockedEnemy.hp <= 0 ||
      !T.inBowRange(stage, s.hero, lockedEnemy, T.heroRange) ||
      !s.enemies.includes(lockedEnemy)
    ) {
      const inRange = s.enemies.filter((e) => e.hp > 0 && T.inBowRange(stage, s.hero, e, T.heroRange));
      const at =
        device === 'keyboard' && cursor && inRange.some((e) => T.distance(e, cursor) < 24)
          ? cursor
          : s.hero;
      lockedEnemy = inRange.sort((a, b) => T.distance(a, at) - T.distance(b, at))[0] || null;
    }
    keys.focusEnemy = lockedEnemy;
  }
  window.addEventListener('blur', clearKeys);
  document.addEventListener('visibilitychange', () => {
    clearKeys();
    lastFrame = performance.now();
    if (document.hidden) save();
  });
  window.addEventListener('pagehide', save);
  let lastLoss = null;
  let lastFrame = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!document.hidden) pollPad();
    if (document.hidden || modal) {
      lastFrame = now;
      return;
    }
    const elapsed = now - lastFrame;
    if (elapsed < 1000 / 35) return;
    lastFrame = now;
    const dt = Math.min(0.1, elapsed / 1000),
      before = s.phase;
    readMovement();
    const substeps = s.phase === 'night' ? speed : 1;
    for (let i = 0; i < substeps && s.phase === before; i++) T.update(s, dt, keys);
    if (s.phase !== before) controls.clear();
    else controls.tick();
    if (
      followCamera &&
      !touches.size &&
      (s.target || keys.steerTo || keys.axisX || keys.axisY || keys.left || keys.right || keys.up || keys.down)
    ) {
      const cam = renderer.camera,
        blend = 1 - Math.exp(-6 * dt);
      renderer.center({
        x: cam.cx + (s.hero.x - cam.cx) * blend,
        y: cam.cy + (s.hero.y - cam.cy) * blend,
      });
    }
    refresh();
    draw();
    if (s.phase === 'night' && s.log[0]?.text.endsWith('被摧毁。') && lastLoss !== s.log[0]) {
      lastLoss = s.log[0];
      toast(lastLoss.text);
    }
    if (s.phase !== before) {
      save();
      if (s.phase === 'day') {
        tone(sounds.dawn);
        toast('天亮了 · 领地收入 +' + s.lastIncome + ' 金 · 敌军掉金 +' + s.ledger[s.day - 2].bounty);
      } else if (s.phase === 'lost' || s.phase === 'won') {
        tone(s.phase === 'won' ? sounds.dawn : sounds.fail);
        showModal(s.phase);
      }
    }
    if (now - lastSave > 3000) {
      lastSave = now;
      save();
    }
  }
  renderer.center(s.hero);
  resize();

  refresh(true);
  requestAnimationFrame(frame);
  if (restored) save();
  if (['won', 'lost'].includes(s.phase)) showModal(s.phase);
  else if (!restored) showModal('muster');
  else if (restored && s.phase === 'night') showModal('pause');
})();
