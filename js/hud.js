// The HUD is a transparent, high-DPI game canvas. Native buttons share its
// exact hit rectangles so the same artwork works with mouse, touch and Tab.
(() => {
  const T = window.Tidewatch;
  const serif = '"Songti SC","STSong","SimSun",Georgia,serif',
    sans = '"PingFang SC","Microsoft Yahei",sans-serif';
  const mono = 'Menlo,Consolas,monospace',
    gold = '#ffda79',
    cream = '#fff3ce',
    muted = '#c5d4d9',
    ink = '#102b40';
  const words = ['一', '二', '三', '四', '五'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  T.createHUD = (canvas, host, makeIcon, dispatch, invalidate) => {
    const c = canvas.getContext('2d'),
      sprites = {},
      icons = new Map(),
      buttons = new Map();
    let w = 0,
      h = 0,
      u = 1,
      dpr = 1,
      pointed = '',
      used = new Set();
    for (const type of Object.keys(T.types)) {
      const cn = document.createElement('canvas');
      T.drawIcon(cn, type);
      sprites[type] = cn;
    }
    for (const kind of Object.keys(T.enemyTypes)) {
      const cn = document.createElement('canvas');
      T.drawEnemyIcon(cn, kind);
      sprites[kind] = cn;
    }
    function resize() {
      const cssW = canvas.clientWidth,
        cssH = canvas.clientHeight;
      u = cssH < 500 ? 0.76 : clamp(cssW / 1350, 0.86, 1.16);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = cssW / u;
      h = cssH / u;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    function icon(name, x, y, size, color = gold) {
      const key = name + color;
      if (!icons.has(key)) {
        const img = new Image(64, 64);
        img.onload = () => invalidate();
        img.src =
          'data:image/svg+xml,' +
          encodeURIComponent(
            makeIcon(name)
              .replaceAll('currentColor', color)
              .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" '),
          );
        icons.set(key, img);
      }
      const img = icons.get(key);
      if (img.complete && img.naturalWidth) c.drawImage(img, x, y, size, size);
    }
    function label(
      text,
      x,
      y,
      size = 13,
      color = cream,
      font = sans,
      weight = 550,
      align = 'left',
      shadow = false,
    ) {
      c.save();
      c.font = weight + ' ' + size + 'px ' + font;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.fillStyle = color;
      if (shadow) {
        c.shadowColor = '#0c2827';
        c.shadowBlur = 4;
        c.shadowOffsetY = 1;
      }
      c.fillText(text, x, y);
      c.restore();
    }
    function path(points, fill, stroke, width = 1) {
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke();
      }
    }
    function plate(x, y, bw, bh, fill = '#1d293ae8', edge = '#a6aa846e', cut = 5) {
      path(
        [
          [x + cut, y],
          [x + bw - cut, y],
          [x + bw, y + cut],
          [x + bw, y + bh - cut],
          [x + bw - cut, y + bh],
          [x + cut, y + bh],
          [x, y + bh - cut],
          [x, y + cut],
        ],
        fill,
        edge,
      );
    }
    function rule(x, y, bw, color) {
      c.fillStyle = color;
      c.fillRect(x, y, bw, 1);
    }
    function diamond(x, y, r, color) {
      path(
        [
          [x, y - r],
          [x + r, y],
          [x, y + r],
          [x - r, y],
        ],
        color,
      );
    }
    function crest(x, y, size) {
      c.save();
      c.translate(x, y);
      c.scale(size / 32, size / 32);
      path(
        [
          [0, 0],
          [32, 0],
          [32, 32],
          [16, 41],
          [0, 32],
        ],
        '#112f43',
      );
      path(
        [
          [2, 1],
          [5, 1],
          [5, 32],
          [2, 30],
        ],
        gold,
      );
      path(
        [
          [8, 11],
          [14, 16],
          [19, 7],
          [23, 14],
          [29, 10],
          [26, 23],
          [11, 23],
        ],
        gold,
      );
      rule(12, 25, 13, '#ffeda4');
      c.restore();
    }
    function fitLabel(text, x, y, maxWidth, color) {
      c.save();
      c.font = '500 10px ' + sans;
      c.fillStyle = color;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(text, x, y, maxWidth);
      c.restore();
    }
    function hit(id, x, y, bw, bh, title, disabled = false, pressed = null, key = null) {
      used.add(id);
      let el = buttons.get(id);
      if (!el) {
        el = document.createElement('button');
        el.type = 'button';
        el.id = id;
        el.className = 'hud-hit';
        host.append(el);
        buttons.set(id, el);
        el.onclick = () => dispatch(id);
        el.onpointerenter = () => {
          pointed = id;
          invalidate();
        };
        el.onpointerleave = () => {
          pointed = '';
          invalidate();
        };
        el.onfocus = () => {
          pointed = id;
          invalidate();
        };
        el.onblur = () => {
          if (pointed === id) pointed = '';
          invalidate();
        };
      }
      el.hidden = false;
      el.disabled = disabled;
      el.title = title;
      el.setAttribute('aria-label', title);
      if (pressed !== null) el.setAttribute('aria-pressed', String(pressed));
      if (key) el.setAttribute('aria-keyshortcuts', key);
      Object.assign(el.style, {
        left: x * u + 'px',
        top: y * u + 'px',
        width: bw * u + 'px',
        height: bh * u + 'px',
      });
    }
    function iconButton(id, x, y, size, art, title, enabled = true) {
      plate(
        x,
        y,
        size,
        size,
        pointed === id ? '#355168f5' : '#142e42df',
        pointed === id ? gold : null,
        4,
      );
      icon(art, x + size * 0.245, y + size * 0.245, size * 0.51, enabled ? cream : muted);
      hit(id, x, y, size, size, title);
    }
    function stageTitle(s, v, p, small) {
      const size = small ? 24 : 31,
        tx = p + size + 9;
      const bw = small ? 139 : 168,
        bh = small ? 27 : 34;
      plate(p + 1, p, bw, bh, '#102b40e6', null, 3);
      crest(p, p, size);
      label(v.stage.name, tx, p + bh / 2, small ? 16 : 20, cream, serif, 700);
      const cx = p + bw - 11;
      path(
        [
          [cx - 3, p + bh / 2 - 1],
          [cx + 3, p + bh / 2 - 1],
          [cx, p + bh / 2 + 2],
        ],
        gold,
      );
      hit('atlas', p, p, bw, bh + 5, '查看北岩战况（M）');
      const y = p + bh + 7,
        rw = small ? 137 : 165;
      plate(p, y, rw, 24, '#102b40dc', null, 3);
      icon('coin', p + 5, y + 4, 16);
      label(s.coins, p + 25, y + 12, 14, cream, mono, 700);
      label('+' + T.income(s), p + 49, y + 12, 10, gold, mono);
      icon('castle', p + (small ? 75 : 86), y + 5, 14, cream);
      const bx = p + (small ? 94 : 107),
        bar = rw - (bx - p) - 8;
      label(T.castle(s) ? s.health + '%' : '待建', bx, y + 8, 10, cream, mono, 600);
      c.fillStyle = '#5b6f78';
      c.fillRect(bx, y + 16, bar, 2.5);
      c.fillStyle = s.health < 35 ? '#ff966c' : '#ffdb82';
      c.fillRect(bx, y + 16, T.castle(s) ? (bar * s.health) / 100 : 0, 2.5);
      if (!s.hero.down && T.highGround(v.stage, s.hero)) {
        const by = y + (s.hero.hp < T.heroMaxHp(s) && s.phase === 'night' ? 55 : 28);
        plate(p, by, 139, 21, '#142f3ee8', null, 3);
        label('高地俯射  ·  射程 +25%', p + 8, by + 10, 11, gold, sans, 600);
      }
      if (s.hero.hp < T.heroMaxHp(s) && s.phase === 'night')
        label(
          s.hero.down
            ? '移动王旗 · ' + Math.ceil(s.hero.down) + ' 秒后重整'
            : '领主体力 ' + Math.ceil(s.hero.hp) + ' / ' + T.heroMaxHp(s),
          p + 6,
          y + 44,
          12,
          cream,
          sans,
          600,
          'left',
          true,
        );
    }
    function phase(s, v, p, small) {
      const night = s.phase === 'night',
        cx = small ? w - p - 47 : w / 2,
        y = small ? p + 41 : p;
      const bw = small ? 92 : 112,
        bh = small ? 23 : 28;
      plate(cx - bw / 2, y, bw, bh, '#10293ce5', null, 3);
      icon(night ? 'moon' : 'sun', cx - bw / 2 + 9, y + 5, small ? 14 : 18, gold);
      label(
        '第' + words[s.day - 1] + (night ? '夜' : '日'),
        cx + 7,
        y + bh / 2,
        small ? 13 : 16,
        cream,
        serif,
        700,
        'center',
      );
      const gap = (bw - 12) / v.stage.waves.length;
      for (let i = 0; i < v.stage.waves.length; i++) {
        c.fillStyle = i < s.day ? gold : '#637681';
        c.fillRect(cx - bw / 2 + 6 + i * gap, y + bh - 2, gap - 2, 2);
      }
    }
    function tools(v, p, small) {
      const size = small ? 30 : 36,
        gap = 5;
      const list = [
        ['sound', v.sound ? 'sound' : 'mute', v.sound ? '关闭音效' : '开启音效'],
        ['help', 'book', '领主手册（H）'],
        ['fullscreen', 'expand', '切换全屏'],
        ['pause', 'pause', '暂停游戏（P）'],
      ];
      let x = w - p - (size + gap) * list.length + gap;
      for (const [id, art, title] of list) {
        iconButton(id, x, p, size, art, title);
        x += size + gap;
      }
    }
    function cameraTools(v, p, y, small) {
      const bw = small ? 109 : 133,
        bh = small ? 27 : 30;
      plate(p, y, bw, bh, '#132d42de', null, 3);
      const btn = small ? 25 : 30;
      label('−', p + btn / 2, y + bh / 2, 17, cream, sans, 500, 'center');
      label(
        Math.round(v.zoom * 100) + '%',
        p + bw / 2,
        y + bh / 2,
        small ? 10 : 11,
        muted,
        mono,
        600,
        'center',
      );
      label('+', p + bw - btn / 2, y + bh / 2, 17, cream, sans, 500, 'center');
      hit('zoom-out', p, y, btn, bh, '缩小视野');
      hit('zoom-home', p + btn, y, bw - btn * 2, bh, '查看北岩全图');
      hit('zoom-in', p + bw - btn, y, btn, bh, '放大视野');
      if (!small) iconButton('focus', p + bw + 5, y, bh, 'compass', '定位领主');
    }
    function forecast(s, v, x, y, bw, small) {
      const night = s.phase === 'night',
        wave = T.wave(s),
        rest = wave.size - s.spawned + s.enemies.length;
      const complete = ['won', 'lost'].includes(s.phase),
        ch = small ? 34 : 43;
      if (!complete) {
        const bh = small ? 39 : 57;
        plate(x, y - bh - 2, bw, bh + 2, '#112c40dc', null, 3);
        const title = night
          ? '敌军剩余 ' + rest + ' / ' + wave.size
          : '第' + words[s.day - 1] + '夜 · ' + T.waveSide(s);
        icon(night ? 'swords' : 'compass', x + 8, y - bh + (small ? 0 : 2), small ? 13 : 16, '#dfb892');
        label(
          title,
          x + (small ? 25 : 30),
          y - bh + (small ? 7 : 11),
          small ? 10 : 12,
          cream,
          sans,
          600,
        );
        if (night) {
          const bx = x + bw - 33,
            by = y - bh - 3;
          plate(bx, by, 29, 17, '#243448', '#acb29a', 2);
          label(v.speed + '×', bx + 14, by + 9, 10, cream, mono, 600, 'center');
          hit('speed', bx, by, 29, 17, '切换战斗速度');
        }
        const remaining = night
          ? [...wave.lineup.slice(s.spawned), ...s.enemies.map((e) => e.kind)]
          : wave.lineup;
        const counts = Object.entries(T.enemyTypes)
          .map(([kind, unit]) => ({
            kind,
            name: unit.name,
            n: remaining.filter((k) => k === kind).length,
          }))
          .filter((item) => item.n);
        const cell = (bw - 12) / Math.max(1, counts.length),
          iy = y - (small ? 28 : 43);
        counts.forEach((foe, i) => {
          const bx = x + 5 + i * cell,
            sz = small ? 15 : 24;
          c.imageSmoothingEnabled = true;
          c.drawImage(sprites[foe.kind], 7, 2, 35, 38, bx, iy + (small ? 6 : 8), sz, (sz * 38) / 35);
          c.imageSmoothingEnabled = true;
          const word = counts.length <= 2 ? foe.name + ' ×' + foe.n : '×' + foe.n;
          label(word, bx + sz + 1, y - (small ? 13 : 19), small ? 9 : 11, muted, sans, 550);
        });
      }
      const offer = v.nearIndex !== null ? T.siteOffer(s, v.nearIndex) : null;
      const disabled = night
        ? s.skillCool > 0 || s.hero.down > 0
        : offer && (offer.max || offer.cost > s.coins);
      const action = complete
        ? '查看战报'
        : night
          ? s.hero.down
            ? '领主重整中'
            : s.skillCool
              ? '冷却 ' + Math.ceil(s.skillCool) + ' 秒'
              : '匕首刺击'
          : offer
            ? offer.max
              ? '最高等级'
              : offer.cost > s.coins
                ? '金币不足'
                : offer.upgrade
                  ? '长按升级'
                  : '长按建造'
            : !T.castle(s) ? '先建主堡' : '长按入夜';
      plate(x, y, bw, ch, disabled ? '#364456ed' : '#112c40f2', null, 3);
      c.fillStyle = disabled ? '#768492' : gold;
      c.fillRect(x + 3, y + 7, 2, ch - 14);
      icon(
        complete ? 'crown' : night ? 'swords' : offer ? 'hammer' : 'moon',
        x + 9,
        y + (ch - 19) / 2,
        19,
        disabled ? muted : gold,
      );
      label(action, x + 35, y + ch / 2, small ? 13 : 16, disabled ? muted : gold, serif, 700);
      if (!complete)
        label(
          v.device === 'pad' ? 'A' : v.device === 'touch' ? (night ? '轻触' : '按住') : '空格',
          x + bw - 9,
          y + ch / 2,
          11,
          disabled ? muted : gold,
          sans,
          600,
          'right',
        );
      if (v.hold) {
        c.fillStyle = gold;
        c.fillRect(x + 4, y + ch - 5, (bw - 8) * v.progress, 3);
      }
      hit('action', x, y, bw, ch, action, !!disabled, null, 'Space');
    }
    function fieldSites(s, v, small) {
      if (s.phase !== 'day') return;
      for (const [i, p] of v.stage.plots.entries()) {
        if (!T.siteOpen(s, p)) continue;
        const near = i === v.nearIndex;
        if (!near && !v.overview) continue;
        const offer = T.siteOffer(s, i),
          at = v.location(p.x, p.y);
        const x = (w * at.left) / 100,
          y = (h * at.top) / 100 - (offer.upgrade ? 39 : 13) * v.pixelScale;
        if (x < 0 || x > w || y < 0 || y > h) continue;
        if (!near) {
          const text = (offer.highTower ? '高地 · ' : '') + offer.name + (offer.max ? p.type === 'field' ? '  已耕种' : '  Ⅱ' : '  ·  ' + offer.cost);
          const bw = 22 + text.length * 10;
          plate(x - bw / 2, y - 18, bw, 19, '#182736e8', '#d4c38c80', 3);
          label(text, x, y - 8, 10, cream, sans, 550, 'center');
          continue;
        }
        const bw = small ? 176 : 203,
          bh = 81;
        const left = clamp(x - bw / 2, 5, w - bw - 5),
          top = clamp(y - bh - 7, 8, h - bh - 8);
        plate(left, top, bw, bh, '#1d293bf2', '#e5c383', 4);
        const type = s.buildings.find((b) => b.index === i)?.type || p.type;
        c.drawImage(sprites[type], left + 6, top + 4, 40, 37);
        label(
          (offer.upgrade && !offer.max ? '升级 · ' : '') + offer.name,
          left + 49,
          top + 14,
          14,
          cream,
          serif,
          700,
        );
        label(
          offer.max
            ? '最高等级'
            : s.coins < offer.cost
              ? '还差 ' + (offer.cost - s.coins) + ' 金币'
              : '长按' + (v.device === 'touch' ? '建造键' : v.device === 'pad' ? ' A' : '空格或左键'),
          left + 49,
          top + 32,
          11,
          muted,
        );
        fitLabel(offer.detail, left + 11, top + 49, bw - 22, muted);
        if (!offer.max) {
          const filled = v.hold?.kind === 'site' ? Math.floor(v.progress * offer.cost) : 0;
          for (let j = 0; j < offer.cost; j++) {
            c.beginPath();
            c.arc(left + 16 + j * 12, top + 67, 4, 0, 2 * Math.PI);
            c.fillStyle = j < filled ? gold : '#344250';
            c.fill();
            c.strokeStyle = j < s.coins ? '#d8b976' : '#737a7b';
            c.stroke();
          }
          label(String(offer.cost), left + bw - 10, top + 67, 12, gold, mono, 650, 'right');
        } else label(p.type === 'field' ? '已耕种' : 'Ⅱ', left + 12, top + 67, 11, gold, mono);
      }
    }
    function render(s, v) {
      if (!w || !h) return;
      used = new Set();
      const small = w < 770,
        p = small ? 12 : 23;
      c.setTransform(dpr * u, 0, 0, dpr * u, 0, 0);
      c.clearRect(0, 0, w, h);
      const top = c.createLinearGradient(0, 0, 0, small ? 155 : 185);
      top.addColorStop(0, '#12263739');
      top.addColorStop(0.57, '#14243610');
      top.addColorStop(1, '#202b3500');
      c.fillStyle = top;
      c.fillRect(0, 0, w, small ? 155 : 185);
      const base = c.createLinearGradient(0, h - 160, 0, h);
      base.addColorStop(0, '#18273a00');
      base.addColorStop(1, '#12223662');
      c.fillStyle = base;
      c.fillRect(0, h - 160, w, 160);
      stageTitle(s, v, p, small);
      phase(s, v, p, small);
      tools(v, p, small);
      const night = s.phase === 'night',
        complete = ['won', 'lost'].includes(s.phase);
      fieldSites(s, v, small);
      const bh = small ? 35 : 43,
        y = h - p - bh;
      forecast(s, v, w - p - (small ? 151 : 199), y, small ? 151 : 199, small);
      cameraTools(v, p, small ? y - 9 - 28 : y + bh - 30, small);
      if (!complete) {
        const bw = small ? 127 : 158,
          x = small ? p : (w - bw) / 2;
        if (s.guards.length) {
          const count = s.guards.filter((g) => g.follow).length;
          const cmd = v.command
            ? v.command.place
              ? v.command.elapsed >= 0.5
                ? '松开 · 坚守'
                : '松开 · 布防'
              : '集结中'
            : count
              ? '布防 · ' + count + ' 人'
              : '集结守军';
          plate(x, y, bw, bh, '#112c40e8', null, 3);
          icon('flag', x + 8, y + (bh - 17) / 2, 17);
          label(cmd, x + 30, y + bh / 2, small ? 11 : 13, cream);
          label(
            v.device === 'pad' ? 'X' : v.device === 'touch' ? '按住' : 'R',
            x + bw - 8,
            y + bh / 2,
            10,
            gold,
            mono,
            650,
            'right',
          );
          hit('command', x, y, bw, bh, cmd, false, null, 'R');
        }
        if (v.device === 'touch') {
          const sy = small ? y - 9 - 59 : y - 34;
          plate(p, sy, 85, 25);
          label(v.gallop ? '疾驰中' : '疾驰', p + 42, sy + 13, 12, gold, sans, 600, 'center');
          hit('gallop', p, sy, 85, 25, '切换疾驰', false, v.gallop);
          if (!night) {
            const ox = p + 89;
            plate(ox, sy, 73, 25);
            label('查看地基', ox + 36, sy + 13, 11, v.overview ? gold : cream, sans, 600, 'center');
            hit('overview', ox, sy, 73, 25, '显示所有地基', false, v.overview);
          }
        } else if (!small) {
          const tip =
            v.device === 'pad'
              ? '左摇杆移动  ·  RT 疾驰  ·  LB 查看'
              : 'WASD 移动  ·  Shift 疾驰  ·  Alt 查看';
          label(tip, p, y - 8, 11, muted, sans, 500, 'left', true);
        }
        if (!small && !night && !s.guards.length)
          label(
            '骑到地基旁，长按' +
              (v.device === 'pad' ? ' A ' : v.device === 'touch' ? '建造键' : '空格或左键') +
              '建造',
            w / 2,
            y + bh / 2,
            14,
            cream,
            sans,
            600,
            'center',
            true,
          );
        if (v.hold?.kind === 'night') {
          const bx = w / 2,
            by = h * 0.34;
          label(
            '夜幕将在 ' + Math.ceil(v.hold.duration - v.hold.elapsed) + ' 秒后降临',
            bx,
            by,
            23,
            cream,
            serif,
            700,
            'center',
            true,
          );
          label('松开取消', bx, by + 27, 12, cream, sans, 500, 'center', true);
        }
      }
      for (const [id, el] of buttons) if (!used.has(id)) el.hidden = true;
    }
    resize();
    return {
      resize,
      render,
      get scale() {
        return u;
      },
    };
  };
})();
