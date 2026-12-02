// Orthographic battlefield. World models, the atlas, and toolbar portraits use
// the same geometry, projection, and four-colour material definitions.
(() => {
  const T = window.Tidewatch,
    A = T.art3d,
    { asset, depth, lift, tau } = A;
  const stampCache = new WeakMap(),
    floorCache = new Map();
  const light = A.unit(A.sunlight);
  function tint(material, normal, theme, night) {
    const [sun, shade, moon, dark] = A.palette[theme][material];
    const direct = A.lightBand(
      normal.reduce((sum, v, i) => sum + v * light[i], 0),
      normal[1],
    );
    const lit = night ? moon : sun,
      low = night ? dark : shade;
    return 'rgb(' + low.map((n, i) => Math.round((n + (lit[i] - n) * direct) * 255)).join(',') + ')';
  }
  function rotated(p, yaw) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    return [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s];
  }
  function polygon(ctx, pts, col, edge = false) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.19;
      ctx.stroke();
    }
  }
  function makeCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w);
    canvas.height = Math.ceil(h);
    return canvas;
  }
  function stamp(model, yaw, theme, night) {
    let cache = stampCache.get(model);
    if (!cache) {
      cache = new Map();
      stampCache.set(model, cache);
    }
    const key = theme + ':' + yaw.toFixed(3) + ':' + night;
    if (cache.has(key)) return cache.get(key);
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    const faces = model.faces
      .map((f) => {
        const pts = f.points.map((p) => rotated(p, yaw)),
          normal = rotated(f.normal, yaw);
        const poly = pts.map((p) => {
          const q = A.project(p);
          minX = Math.min(minX, q[0]);
          minY = Math.min(minY, q[1]);
          maxX = Math.max(maxX, q[0]);
          maxY = Math.max(maxY, q[1]);
          return q;
        });
        return {
          poly,
          d: pts.reduce((a, p) => a + p[2] * lift + p[1] * depth, 0) / pts.length,
          col: tint(f.material, normal, theme, night),
        };
      })
      .sort((a, b) => a.d - b.d);
    const resolution = 2.5,
      x = Math.floor(minX) - 1,
      y = Math.floor(minY) - 1;
    const cn = makeCanvas((maxX - x + 2) * resolution, (maxY - y + 2) * resolution),
      ctx = cn.getContext('2d');
    ctx.scale(resolution, resolution);
    ctx.translate(-x, -y);
    for (const f of faces) polygon(ctx, f.poly, f.col, true);
    const sprite = { cn, x, y, w: cn.width / resolution, h: cn.height / resolution };
    cache.set(key, sprite);
    return sprite;
  }
  function drawSprite(ctx, pose, theme, night) {
    const s = stamp(pose.model, pose.yaw, theme, night),
      scale = pose.scale;
    ctx.drawImage(
      s.cn,
      pose.x + s.x * scale,
      pose.z * depth - pose.h * lift + s.y * scale,
      s.w * scale,
      s.h * scale,
    );
  }
  function hull(points) {
    const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    function half(pts) {
      const out = [];
      for (const p of pts) {
        while (out.length > 1) {
          const a = out.at(-2),
            b = out.at(-1);
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
          out.pop();
        }
        out.push(p);
      }
      return out;
    }
    return half(sorted)
      .slice(0, -1)
      .concat(half([...sorted].reverse()).slice(0, -1));
  }
  const shadowCache = new WeakMap();
  function shadow(ctx, o, ground) {
    let cache = shadowCache.get(o.model);
    if (!cache) {
      cache = new Map();
      shadowCache.set(o.model, cache);
    }
    const key = o.yaw.toFixed(3);
    let shape = cache.get(key);
    if (!shape) {
      const pts = o.model.faces.flatMap((f) =>
        f.points.map((p) => {
          const q = rotated(p, o.yaw);
          return [q[0] - A.sunlight[0] * q[1], (q[2] - A.sunlight[2] * q[1]) * depth];
        }),
      );
      shape = hull(pts);
      cache.set(key, shape);
    }
    const above = o.h - ground;
    const originX = o.x - A.sunlight[0] * above;
    const originY = (o.z - A.sunlight[2] * above) * depth - ground * lift;
    shape.forEach(([x, y], i) =>
      i
        ? ctx.lineTo(originX + x * o.scale, originY + y * o.scale)
        : ctx.moveTo(originX + x * o.scale, originY + y * o.scale),
    );
    ctx.closePath();
  }
  function groundShadow(theme, night) {
    const rgb = A.palette[theme].grass[night ? 3 : 1].map(v => Math.round(v * 255));
    return 'rgba(' + rgb.join(',') + ',' + (night ? 0.87 : 0.99) + ')';
  }
  function floor(world, night) {
    const key = world.stage.id + ':' + night;
    if (floorCache.has(key)) return floorCache.get(key);
    const cn = makeCanvas(1632, 987),
      c = cn.getContext('2d'),
      scale = 1.4,
      x = -180,
      y = -155;
    c.scale(scale, scale);
    c.translate(-x, -y);
    for (const model of [world.sea, world.land]) {
      // Draw the cliff ring and roads after the underlying sea and land cap.
      for (const f of model.faces)
        polygon(c, f.points.map(A.project), tint(f.material, f.normal, world.stage.theme, night), true);
    }
    c.beginPath();
    for (const o of world.scenery) shadow(c, o, world.heightAt(o.x, o.z * depth));
    c.fillStyle = groundShadow(world.stage.theme, night);
    c.fill();
    if (night)
      for (const [x, , z] of world.lamps) {
        c.save();
        c.translate(x, z * depth);
        c.scale(1, depth);
        const pool = c.createRadialGradient(0, 0, 0, 0, 0, 21);
        pool.addColorStop(0, '#ffb55350');
        pool.addColorStop(1, '#ffab4000');
        c.fillStyle = pool;
        c.fillRect(-21, -21, 42, 42);
        c.restore();
      }
    const result = { cn, x, y, w: cn.width / scale, h: cn.height / scale };
    floorCache.set(key, result);
    return result;
  }
  function software(ctx, world, actors, cam, night) {
    const phase = night > 0.5 ? 1 : 0,
      theme = world.stage.theme;
    const background = floor(world, phase);
    ctx.fillStyle = tint('sea', [0, 1, 0], theme, phase);
    ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
    ctx.drawImage(background.cn, background.x, background.y, background.w, background.h);
    ctx.beginPath();
    for (const o of actors) if (!o.noShadow) shadow(ctx, o, world.heightAt(o.x, o.z * depth));
    ctx.fillStyle = groundShadow(theme, phase);
    ctx.fill();
    const layers = [...world.scenery, ...actors].sort((a, b) => (a.sortZ ?? a.z) - (b.sortZ ?? b.z));
    for (const o of layers) drawSprite(ctx, o, theme, phase);
  }
  const postcardCache = new Map();
  T.drawPostcard = (canvas, stage) => {
    canvas.width = 480;
    canvas.height = 216;
    const c = canvas.getContext('2d');
    if (!postcardCache.has(stage.id)) {
      const cn = makeCanvas(480, 216),
        ctx = cn.getContext('2d');
      ctx.scale(0.6, 0.6);
      ctx.translate(0, -27);
      const world = A.world(stage);
      const models = stage.farm ? [sailPose(...stage.farm, -0.27, 1, 0, world.heightAt(...stage.farm))]
        : [pose(asset('hall'), stage.keep.x, 0, stage.keep.y / depth, -0.38, 1.3)];
      software(ctx, world, models, { x: 0, y: 27, w: 800, h: 360 }, 0);
      postcardCache.set(stage.id, cn);
    }
    c.drawImage(postcardCache.get(stage.id), 0, 0);
  };
  function portrait(canvas, models, w, h, scaleMax = 5) {
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const items = models.map((o) => ({ o, s: stamp(o.model, o.yaw, 'green', 0) }));
    const xs = items.flatMap(({ o, s }) => [o.x + s.x, o.x + s.x + s.w]);
    const ys = items.flatMap(({ o, s }) => [
      o.z * depth - o.h * lift + s.y,
      o.z * depth - o.h * lift + s.y + s.h,
    ]);
    const x = Math.min(...xs),
      y = Math.min(...ys),
      bw = Math.max(...xs) - x,
      bh = Math.max(...ys) - y;
    const scale = Math.min((w - 7) / bw, (h - 7) / bh, scaleMax);
    ctx.translate((w - bw * scale) / 2 - x * scale, (h - bh * scale) / 2 - y * scale);
    ctx.scale(scale, scale);
    for (const { o } of items) drawSprite(ctx, o, 'green', 0);
  }
  const pose = (model, x = 0, h = 0, z = 0, yaw = 0, scale = 1) => ({ model, x, h, z, yaw, scale });
  function sailPose(x, y, yaw, scale, t, ground = 0) {
    const z = y / depth,
      frame = Math.floor(((t * 0.62 + 0.7) / tau) * 48) % 48;
    const o = pose(
      asset('sail', 1, frame),
      x + Math.sin(yaw) * 6.6 * scale,
      ground + 16.8 * scale,
      z + Math.cos(yaw) * 6.6 * scale,
      yaw,
      scale,
    );
    o.sortZ = z + 0.08;
    return o;
  }
  T.drawIcon = (canvas, type) => {
    const models = [pose(asset(type), 0, 0, 0, -0.48, 1)];
    if (type === 'mill' || type === 'windmill') models.push(sailPose(0, 0, -0.48, 1, 0));
    portrait(canvas, models, 112, 91);
  };
  T.drawEnemyIcon = (canvas, type) =>
    portrait(canvas, [pose(asset(type), 0, 0, 0, -0.47, 1)], 50, 42, 3);
  const flagPost = new A.Model();
  A.flag(flagPost, 0, 0, 0, 12, 'blue');
  const wreck = new A.Model();
  for (let i = 0; i < 4; i++) wreck.add(asset('rock', 1, i), i * 3 - 5, 0, (i % 2) * 3, i, 0.29);
  wreck.beam([-3, 0, -1], [2, 3, 4], 0.8, 'ruin');
  const pad = new A.Model();
  for (const [x, z] of [
    [-7, -5],
    [7, -5],
    [-7, 5],
    [7, 5],
  ])
    pad.box(x, 0, z, 2, 1.1, 2, 'ledge');
  pad.box(-4.6, 0, -0.8, 0.8, 6, 0.8, 'wood');
  pad.face(
    [
      [-4.6, 6, -0.8],
      [1, 5.25, -1.1],
      [-4.6, 3.5, -0.8],
    ],
    'mark',
  );
  pad.box(1.2, 0.05, 1.6, 5.4, 0.72, 1.3, 'wood', 'ledge');
  function actorsFor(s, stage, heightAt) {
    const actors = [],
      t = s.time,
      add = (m, x, y, yaw = 0, scale = 1, h = 0) => {
        const o = pose(m, x, heightAt(x, y) + h, y / depth, yaw, scale);
        actors.push(o);
        return o;
      };
    if (stage.farm) actors.push(sailPose(...stage.farm, -0.27, 1, t, heightAt(...stage.farm)));
    for (const b of s.buildings) {
      const p = stage.plots[b.index],
        yaw = b.type === 'wall' ? gateAngle(stage, p) : b.type === 'barracks' ? 0.48 : -0.38;
      const model = b.type === 'castle' && b.level === 1 ? 'hall' : b.type;
      add(b.hp > 0 ? asset(model, b.level) : wreck, p.x, p.y, yaw, model === 'hall' ? 1.35 : 1);
      if (b.hp > 0 && (b.type === 'mill' || b.type === 'windmill')) actors.push(sailPose(p.x, p.y, yaw, 1, t, heightAt(p.x, p.y)));
    }
    if (s.phase === 'day')
      stage.plots.forEach((p, i) => {
        if (T.siteOpen(s, p) && !s.buildings.some((b) => b.index === i)) {
          const o = add(pad, p.x, p.y, -0.38);
          o.noShadow = true;
        }
      });
    for (const a of [...s.enemies, ...s.guards]) {
      const type = a.kind || a.role || (a.power === 9 ? 'elite' : 'guard'),
        gait = Math.floor((a.step || 0) * 1.7) % 8;
      const o = add(
        asset(type, 1, gait),
        a.x,
        a.y,
        a.face < 0 ? Math.PI + 0.12 : -0.12,
        type === 'ram' ? 1 : 1.13,
      );
      o.flash = a.flash > 0 ? 1 : 0;
    }
    const h = s.hero;
    if (h.down > 0) add(flagPost, h.x, h.y, 0, 0.74);
    else
      add(
        asset('rider', 1, Math.floor((h.step || 0) * 1.7) % 8),
        h.x,
        h.y,
        h.face < 0 ? Math.PI - 0.22 : 0.22,
        1.32,
      );
    if (s.phase === 'day')
      stage.village.slice(0, 3).forEach(([x, y], i) => {
        const walk = Math.sin(t * 0.27 + i);
        add(
          asset('villager', 1, Math.floor(t * 5 + i) % 8),
          x + 11 + walk * 4.5,
          y + 9,
          Math.cos(t * 0.27 + i) > 0 ? -0.2 : Math.PI,
          1,
        );
      });
    if (s.post && s.guards.some((g) => !g.follow && g.post && T.distance(g.post, s.post) < 24))
      add(flagPost, s.post.x, s.post.y);
    return actors;
  }
  function gateAngle(stage, p) {
    const gate = stage.gates[p.side],
      r = stage.routes[p.side],
      a = r[gate.leg - 1],
      b = r[gate.leg + 1];
    return -Math.atan2((b[1] - a[1]) / depth, b[0] - a[0]) + Math.PI / 2;
  }
  function ellipse(c, x, y, rx, ry, color, width = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, tau);
    c.stroke();
  }
  function effects(c, s, stage, hover, input, night, cam, groundY) {
    const h = s.hero,
      heroY = groundY(h.x, h.y),
      t = s.time;
    if (!h.down) {
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2 + 0.15;
        c.beginPath();
        c.ellipse(h.x, heroY, 11.5, 11.5 * depth, 0, angle, angle + 1.04);
        c.strokeStyle = night > 0.5 ? '#ffe17cc7' : '#fff2bdca';
        c.lineWidth = 0.93;
        c.stroke();
      }
    } else ellipse(c, h.x, heroY, 10, 10 * depth, '#d9eaf4cc');
    if (s.target) ellipse(c, s.target.x, groundY(s.target.x, s.target.y), 4.5, 2.8, '#fff5c7c7');
    if (input.command && !input.command.place) ellipse(c, h.x, heroY, 48, 48 * depth, '#fff1adbb', 1.2);
    for (const g of s.guards) {
      if (g.follow) ellipse(c, g.x, groundY(g.x, g.y), 5, 5 * depth, '#fff4a4');
      else if (g.fixed && g.post) ellipse(c, g.post.x, groundY(g.post.x, g.post.y), 5, 5 * depth, '#e7f0edac');
    }
    if (input.command?.place && input.command.elapsed >= 0.5) {
      const units = s.guards.filter(
        (g) => g.follow && (!input.command.single || T.guardGroup(g) === input.command.power),
      );
      units.forEach((g, i) =>
        ellipse(
          c,
          h.x + ((i % 3) - (Math.min(3, units.length) - 1) / 2) * 10,
          heroY + 6 + Math.floor(i / 3) * 5,
          5,
          5 * depth,
          '#fff4cf',
        ),
      );
    }
    if (input.lockedEnemy)
      ellipse(c, input.lockedEnemy.x, groundY(input.lockedEnemy.x, input.lockedEnemy.y), 8, 8 * depth, '#ff9a7c', 1.4);
    if (s.phase === 'day') {
      for (const side of T.wave(s).sides) {
        const [sx, sy] = stage.routes[side][0];
        const px = Math.max(cam.x + 13, Math.min(cam.x + cam.w - 13, sx));
        const py = Math.max(cam.y + 28, Math.min(cam.y + cam.h - 27, sy - 12));
        const offscreen = px !== sx || py !== sy - 12;
        const cy = py + Math.sin(t * 2) * 0.45;
        c.save();
        c.translate(px, cy);
        c.beginPath();
        c.arc(0, 0, 5.8, 0, tau);
        c.fillStyle = '#7b2835';
        c.fill();
        c.strokeStyle = '#ffe6ba';
        c.lineWidth = 0.8;
        c.stroke();
        c.fillStyle = '#fff1c6';
        c.fillRect(-0.51, -3, 1.02, 3.55);
        c.fillRect(-0.61, 1.25, 1.22, 1.22);
        c.rotate(offscreen ? Math.atan2(sy - 12 - py, sx - px) : Math.PI / 2);
        polygon(
          c,
          [
            [6.5, -2.3],
            [9.5, 0],
            [6.5, 2.3],
          ],
          '#ffe2aa',
        );
        c.restore();
      }
      if (hover !== null && stage.plots[hover]) {
        const p = stage.plots[hover],
          b = s.buildings.find((b) => b.index === hover),
          r = (b?.type || p.type) === 'tower' ? (b?.level === 2 ? 169 : T.types.tower.range) : 15;
        c.setLineDash([3, 4]);
        ellipse(c, p.x, r === 15 ? groundY(p.x, p.y) : p.y, r, r * depth, '#fff3c2ba', 0.9);
        if (r !== 15 && T.highGround(stage, p)) {
          const downhill = T.downhillRange(r);
          ellipse(c, p.x, p.y, downhill, downhill * depth, '#ffcd60da', 1);
        }
        c.setLineDash([]);
      }
    }
    for (const v of s.shots) {
      const f = Math.min(1, v.age / v.life),
        p = Math.max(0, f - 0.3),
        startY = groundY(v.x, v.y + (v.height || 0)) - (v.height || 0),
        endY = groundY(v.tx, v.ty + 5) - 5,
        point = k => [v.x + (v.tx - v.x) * k, startY + (endY - startY) * k - Math.sin(k * Math.PI) * 8];
      const a = point(p),
        b = point(f);
      c.beginPath();
      c.moveTo(...a);
      c.lineTo(...b);
      c.lineWidth = night > 0.5 ? 3.2 : 2;
      c.strokeStyle = night > 0.5 ? '#eb94615c' : '#3e374752';
      c.stroke();
      c.lineWidth = 1.05;
      c.strokeStyle = night > 0.5 && !v.hostile ? '#fff0a7' : v.color;
      c.stroke();
      if (f > 0.78) {
        const k = 1 - (f - 0.78) / 0.22;
        polygon(
          c,
          [
            [b[0] - 2.6 * k, b[1]],
            [b[0], b[1] - 3.3 * k],
            [b[0] + 2.6 * k, b[1]],
            [b[0], b[1] + 2.2 * k],
          ],
          v.hostile ? v.color : '#ffe49a',
        );
      }
    }
    for (const coin of s.drops || []) {
      const y = groundY(coin.x, coin.y) - 3 + Math.sin(t * 5 + coin.x);
      c.beginPath();
      c.ellipse(coin.x, y, 2.7, 3.4, 0, 0, tau);
      c.fillStyle = '#ffe082';
      c.fill();
      c.strokeStyle = '#ab7837';
      c.lineWidth = 0.7;
      c.stroke();
    }
    for (const q of s.rings) {
      const f = q.age / q.life;
      c.globalAlpha = 1 - f;
      ellipse(c, q.x, groundY(q.x, q.y), 2 + q.max * f, 1 + q.max * f * depth, q.color, 1.2);
    }
    c.globalAlpha = 1;
    function health(x, y, n, max, w, friendly) {
      if (n >= max || n <= 0) return;
      c.fillStyle = '#171e32';
      c.fillRect(x - w / 2, y - 1, w, 1.8);
      c.fillStyle = friendly ? '#9cda93' : '#ef746b';
      c.fillRect(x - w / 2, y - 1, (w * n) / max, 1.3);
    }
    for (const a of s.enemies)
      health(a.x, groundY(a.x, a.y) - (a.kind === 'ram' ? 18 : 12), a.hp, a.maxHp, a.kind === 'ram' ? 16 : 9, false);
    for (const g of s.guards) health(g.x, groundY(g.x, g.y) - 12, g.hp, g.maxHp, 9, true);
    if (!h.down) health(h.x, heroY - 23, h.hp, T.heroMaxHp(s), 14, true);
    for (const b of s.buildings) {
      const p = stage.plots[b.index];
      health(p.x, groundY(p.x, p.y) + 5, b.hp, T.durability(b), 17, true);
    }
    for (const q of s.floats) {
      c.font = 'bold 8px sans-serif';
      c.textAlign = 'center';
      c.fillStyle = '#fff1ad';
      c.fillText(q.text, q.x, groundY(q.x, q.y + 25) - 25 - q.age * 9);
    }
  }
  const mapBounds = { x: 398, y: 204, w: 812, h: 430 };
  T.createRenderer = (canvas, el) => {
    const c = canvas.getContext('2d');
    let surface = null,
      gpu = null;
    function initializeGPU() {
      try {
        gpu = A.gpu(surface);
      } catch {
        gpu = null;
      }
      surface.hidden = !gpu;
      canvas.dataset.renderer = gpu ? 'webgl' : 'canvas';
    }
    if (canvas.parentElement) {
      surface = document.createElement('canvas');
      surface.className = 'world-surface';
      surface.setAttribute('aria-hidden', 'true');
      canvas.before(surface);
      initializeGPU();
      surface.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        gpu = null;
        surface.hidden = true;
        canvas.dataset.renderer = 'canvas';
      });
      surface.addEventListener('webglcontextrestored', initializeGPU);
    }
    function startingZoom() {
      if (el.clientHeight > el.clientWidth) return 2.18;
      return el.clientWidth < 650 ? 1.06 : 1.38;
    }
    const camera = {
      scale: 1,
      x: 0,
      y: 0,
      w: 800,
      h: 440,
      zoom: startingZoom(),
      cx: mapBounds.x,
      cy: mapBounds.y,
    };
    function place(x, y) {
      const halfW = Math.min(camera.w / 2, 405),
        halfH = Math.min(camera.h / 2, 220);
      camera.cx = Math.max(-36 + halfW, Math.min(836 - halfW, x));
      camera.cy = Math.max(-46 + halfH, Math.min(458 - halfH, y));
      camera.x = Math.round(camera.cx - camera.w / 2);
      camera.y = Math.round(camera.cy - camera.h / 2);
    }
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      const fit = Math.min(w / mapBounds.w, h / mapBounds.h);
      camera.scale = fit * camera.zoom;
      camera.w = Math.round(w / camera.scale);
      camera.h = Math.round(h / camera.scale);
      place(camera.cx, camera.cy);
      const ratio = Math.min(1.75, window.devicePixelRatio || 1);
      const pw = Math.max(1, Math.round(w * ratio)),
        ph = Math.max(1, Math.round(h * ratio));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      if (surface && (surface.width !== pw || surface.height !== ph)) {
        surface.width = pw;
        surface.height = ph;
      }
      c.imageSmoothingEnabled = true;
    }
    function zoom(factor, anchor) {
      const old = camera.scale,
        p = anchor ? { x: anchor.x, y: groundY(anchor.x, anchor.y) } : { x: camera.cx, y: camera.cy },
        cx = camera.cx,
        cy = camera.cy;
      const limit = el.clientHeight > el.clientWidth ? 3.1 : 2.25;
      camera.zoom = Math.max(0.72, Math.min(limit, camera.zoom * factor));
      resize();
      place(p.x + ((cx - p.x) * old) / camera.scale, p.y + ((cy - p.y) * old) / camera.scale);
    }
    function pan(dx, dy) {
      place(camera.cx - dx / camera.scale, camera.cy - dy / camera.scale);
    }
    function center(p) {
      place(p.x, p.y);
    }
    function reset(frameStage = false) {
      camera.zoom = frameStage ? startingZoom() : 1;
      camera.cx = mapBounds.x;
      camera.cy = mapBounds.y;
      resize();
    }
    let terrain = null;
    function groundY(x, y) {
      return terrain ? y - terrain.heightAt(x, y) * lift : y;
    }
    function location(x, y) {
      return { left: ((x - camera.x) / camera.w) * 100, top: ((groundY(x, y) - camera.y) / camera.h) * 100 };
    }
    function worldAt(clientX, clientY) {
      const box = canvas.getBoundingClientRect();
      const x = camera.x + ((clientX - box.left) / box.width) * camera.w;
      const y = camera.y + ((clientY - box.top) / box.height) * camera.h;
      return { x, y: terrain ? y + terrain.pickedHeight(x, y) * lift : y };
    }
    let phaseMix = 0,
      lastTime = -1,
      lastStage = null;
    const hoofprints = [];
    let lastHoof = null;
    function trail(s, resetTrail) {
      const h = s.hero;
      if (resetTrail || h.down) {
        hoofprints.length = 0;
        lastHoof = null;
      }
      if (!h.down && lastHoof) {
        const distance = T.distance(lastHoof, h);
        if (distance > 32) {
          hoofprints.length = 0;
          lastHoof = null;
        } else if (distance >= 6) {
          hoofprints.push({
            x: lastHoof.x,
            y: lastHoof.y,
            time: s.time,
            side: Math.floor(h.step) % 2 ? 1 : -1,
          });
          lastHoof = null;
        }
      }
      if (!lastHoof && !h.down) lastHoof = { x: h.x, y: h.y };
      while (hoofprints.length && s.time - hoofprints[0].time > 0.48) hoofprints.shift();
      for (const mark of hoofprints) {
        const age = (s.time - mark.time) / 0.48,
          k = 1 - age,
          x = mark.x + age * 2.5,
          y = groundY(mark.x, mark.y) + mark.side * 1.5 - age * 2.2;
        c.globalAlpha = k * 0.55;
        polygon(
          c,
          [
            [x - 1.5, y],
            [x, y - 0.8],
            [x + 1.6, y],
            [x + 0.3, y + 0.6],
          ],
          phaseMix > 0.5 ? '#8a91be' : '#fff1b0',
        );
      }
      c.globalAlpha = 1;
    }
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    function weather(world, t) {
      if (reducedMotion?.matches) return;
      const snow = world.stage.theme === 'snow';
      for (const mote of world.weather) {
        const life = (t * mote.speed + mote.phase) % 1;
        const x = mote.x + life * (snow ? 9 : 13) + Math.sin(life * 8 + mote.phase) * 2.3;
        const y = mote.y - (1 - life) * (snow ? 30 : 19);
        c.globalAlpha = Math.sin(life * Math.PI) * 0.64;
        const w = snow ? 0.7 : 1.5,
          h = snow ? 0.7 : 0.85;
        polygon(
          c,
          [
            [x - w, y],
            [x, y - h],
            [x + w, y],
            [x, y + h],
          ],
          snow ? '#e9f4ff' : phaseMix > 0.5 ? '#98728b' : '#b95531',
        );
      }
      c.globalAlpha = 1;
    }
    function draw(s, hover = null, input = {}) {
      const stage = T.stage(s.stageId),
        world = A.world(stage),
        night = s.phase === 'night' || s.phase === 'lost' ? 1 : 0;
      terrain = world;
      const dt = s.time - lastTime;
      const newScene = lastStage !== stage.id || dt < 0 || lastTime < 0;
      if (newScene) phaseMix = night;
      else if (dt > 0)
        phaseMix += Math.sign(night - phaseMix) * Math.min(Math.abs(night - phaseMix), dt / 1.15);
      lastTime = s.time;
      lastStage = stage.id;
      const actors = actorsFor(s, stage, world.heightAt);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(canvas.width / camera.w, 0, 0, canvas.height / camera.h, 0, 0);
      c.translate(-camera.x, -camera.y);
      if (gpu) gpu.render(world, actors, camera, phaseMix, s.time);
      else software(c, world, actors, camera, phaseMix);
      if (!reducedMotion?.matches) trail(s, newScene);
      weather(world, s.time);
      effects(c, s, stage, hover, input, phaseMix, camera, groundY);
    }
    resize();
    return { draw, resize, location, worldAt, zoom, pan, center, reset, camera };
  };
})();
