(() => {
  const T = window.Tidewatch,
    A = T.art3d,
    { Model, asset, depth, tau, rand } = A;
  const stages = new Map();
  const surface = T.groundSurface;
  function road(model, points, width, stage, mat, height) {
    const route = points.map(([x, y]) => [x, y / depth]);
    const ends = route.map(([x, z], i) => {
      const a = route[Math.max(0, i - 1)],
        b = route[Math.min(route.length - 1, i + 1)];
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        l = Math.hypot(dx, dz) || 1;
      return [
        [x - (dz / l) * width, height, z + (dx / l) * width],
        [x + (dz / l) * width, height, z - (dx / l) * width],
      ];
    });
    for (let i = 1; i < route.length; i++) {
      let [a, b] = ends[i - 1],
        [d, c] = ends[i];
      const mix = (p, q, t) => p.map((v, k) => v + t * (q[k] - v));
      // The first few metres are the pier. Trim the road to dry land.
      let start = 0,
        end = 1;
      while (
        start < 1 &&
        !T.onLand(stage, a[0] + (d[0] - a[0]) * start, (a[2] + (d[2] - a[2]) * start) * depth)
      )
        start += 0.04;
      while (
        end > start &&
        !T.onLand(stage, a[0] + (d[0] - a[0]) * end, (a[2] + (d[2] - a[2]) * end) * depth)
      )
        end -= 0.04;
      if (start < end)
        model.face([mix(a, d, start), mix(a, d, end), mix(b, c, end), mix(b, c, start)], mat);
    }
  }
  function shelf(m, outline) {
    surface(m, outline, 0, 'grass');
    // Adjacent faces share the same rim vertices, including at concave corners.
    const rim = outline.map(([x, y], i) => {
      const prev = outline[(i + outline.length - 1) % outline.length];
      const next = outline[(i + 1) % outline.length];
      const dx = next[0] - prev[0], dz = (next[1] - prev[1]) / depth;
      const len = Math.hypot(dx, dz) || 1;
      const offset = (out, height) => [x + out * dz / len, height, y / depth - out * dx / len];
      const fracture = Math.sin(x * 0.13 + y * 0.23);
      return [offset(0, 0), offset(1.5, -2.2), offset(0.8 + fracture, -9 + 3 * fracture), offset(3, -16)];
    });
    rim.forEach(([a, b, c, d], i) => {
      const [e, f, g, h] = rim[(i + 1) % rim.length];
      m.face([a, e, f, b], 'ledge');
      m.face([b, f, g], 'cliff');
      m.face([b, g, c], 'cliff');
      m.face([c, g, h, d], 'cliffDark');
    });
  }

  // One long escarpment has a grassy upper terrace and staggered rock buttresses.
  // Its profile also places trees on the plateau at the actual model height.
  function escarpment(r, width, height, family) {
    const m = new Model(), stations = [];
    for (let i = 0; i < 6; i++) {
      const x = width * (i / 5 * 2 - 1);
      const shoulder = [0.31, 0.83, 1, 0.91, 0.67, 0.23][i];
      const h = height * shoulder * (0.91 + r() * 0.11);
      const front = width * (0.19 + r() * 0.14) * shoulder;
      const back = -width * (0.21 + r() * 0.12) * shoulder;
      const row = [
        [x, 0, back - 5], [x - 1, h, back], [x + 1, h - 1, front - 4],
        [x + 1.5, h - 4, front], [x + 3, h * 0.27, front + 2], [x + 4, 0, front + 8],
      ];
      stations.push(row);
      if (i > 0 && i < 5 && r() < 0.76) {
        m.add(asset(family, 1 + i % 3, i * 3), x, h - 0.65, (back + front - 4) / 2, r() * tau, 0.48 + r() * 0.23);
      }
    }
    const layers = ['cliffDark', 'grass', 'ledge', 'cliff', 'cliffDark'];
    for (let i = 1; i < stations.length; i++) {
      const prev = stations[i - 1], next = stations[i];
      for (let k = 0; k < layers.length; k++) {
        m.face([prev[k], prev[k + 1], next[k + 1]], layers[k]);
        m.face([prev[k], next[k + 1], next[k]], layers[k]);
      }
    }
    m.face([...stations[0]].reverse(), 'cliffDark');
    m.face(stations.at(-1), 'cliff');
    return m;
  }
  // A tilted stone cap, a fractured upright face and a foot shelf form one bluff.
  function bluff(r, w, d, h, cap = 'ledge') {
    const m = new Model(),
      n = 5 + Math.floor(r() * 3),
      angle = r() * 0.96,
      taper = 0.45 + r() * 0.25,
      shift = (r() - 0.5) * w * 0.38,
      tilt = (r() - 0.45) * 0.48;
    m.topAt = (x, z) => h * (0.9 + (tilt * x) / w - (0.09 * z) / d);
    const foot = [],
      waist = [],
      lip = [],
      crown = [];
    for (let i = 0; i < n; i++) {
      const a = angle + (i * tau) / n,
        x = Math.cos(a) * w * (0.82 + r() * 0.29),
        z = Math.sin(a) * d * (0.87 + r() * 0.23);
      const rimX = x * taper + shift,
        rimZ = z * 0.65 - 1.2,
        high = m.topAt(rimX, rimZ);
      foot.push([x * 1.07, 0, z * 1.08]);
      waist.push([x * 0.95 + 1.1, h * (0.15 + r() * 0.15), z * 0.97]);
      lip.push([rimX + x * 0.15, high - h * (0.14 + r() * 0.13), rimZ + z * 0.12]);
      crown.push([rimX, high, rimZ]);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      m.face([foot[i], waist[i], waist[j]], 'cliffDark');
      m.face([foot[i], waist[j], foot[j]], 'cliffDark');
      m.face([waist[i], lip[i], waist[j]], i % 4 === 1 ? 'cliffDark' : 'cliff');
      m.face([lip[i], lip[j], waist[j]], 'cliff');
      m.face([lip[i], crown[i], crown[j]], 'ledge');
      m.face([lip[i], crown[j], lip[j]], 'ledge');
    }
    m.face([...crown].reverse(), cap);
    m.cap = crown;
    return m;
  }
  function distanceToRoad(x, y, routes) {
    let min = Infinity;
    for (const path of routes)
      for (let i = 1; i < path.length; i++) {
        const [ax, ay] = path[i - 1],
          [bx, by] = path[i],
          dx = bx - ax,
          dz = (by - ay) / depth;
        const t = Math.max(
          0,
          Math.min(1, ((x - ax) * dx + ((y - ay) / depth) * dz) / (dx * dx + dz * dz || 1)),
        );
        min = Math.min(min, Math.hypot(x - ax - t * dx, (y - ay) / depth - t * dz));
      }
    return min;
  }
  function pier() {
    const m = new Model();
    for (let i = 0; i < 8; i++) m.box(i * 4.2, -1.3, 0, 4, 1.8, 10.5, 'wood');
    for (const x of [0, 13, 27])
      for (const z of [-4.8, 4.8]) m.box(x, -15, z, 1.8, 17.7, 1.8, 'timber', 'wood');
    return m;
  }
  function skiff() {
    const m = new Model();
    m.rings(
      0,
      0,
      [
        [0, 9, 2.3],
        [2.7, 12, 4],
        [3.4, 11.5, 3.5],
      ],
      6,
      'wood',
      0,
      'timber',
    );
    m.box(0, 3, 0, 0.65, 13, 0.65, 'wood');
    m.face(
      [
        [0.4, 15, 0],
        [7.8, 5, 0.6],
        [0.4, 4, 0.7],
      ],
      'trim',
    );
    return m;
  }
  function field(m, x, z) {
    m.box(x + 10, 0, z + 15, 30, 0.35, 17, 'soil');
    for (let i = 0; i < 7; i++) m.box(x - 2 + i * 4, 0.4, z + 15, 2.8, 2.1, 16, 'crop', 'wheat');
    for (const end of [-6, 25]) m.box(x + end, 0, z + 24, 1.3, 5, 1.2, 'wood');
    m.box(x + 9.5, 2.8, z + 24, 32, 0.9, 0.8, 'wood');
    m.box(x + 20, 0.5, z + 1, 5, 3.5, 3.5, 'crop', 'wheat');
    m.box(x + 23, 0.5, z + 3, 4.5, 3, 3, 'crop', 'wheat');
  }
  function world(stage) {
    if (stages.has(stage.id)) return stages.get(stage.id);
    const relief = T.terrain(stage);
    const r = rand(stage.seed * 37),
      land = new Model(),
      scenery = [],
      fx = stage.farm?.[0];
    const place = (model, x, y, yaw = 0, scale = 1, h = relief.heightAt(x, y)) =>
      scenery.push({ model, x, h, z: y / depth, yaw, scale });
    const sea = new Model();
    sea.face(
      [
        [-2600, -15, -2600],
        [-2600, -15, 3400],
        [3200, -15, 3400],
        [3200, -15, -2600],
      ],
      'sea',
    );
    // Shallow-water bands hug each edge of the rock shelf.
    for (const [scale, level, color] of [
      [1.045, -14.4, 'shoal'],
      [1.012, -14.1, 'shoal'],
    ]) {
      surface(
        sea,
        stage.coast.map(([x, y]) => [400 + (x - 400) * scale, 210 + (y - 210) * scale]),
        level,
        color,
      );
    }
    if (stage.reference) {
      // A second bank closes the water into a river around the valley. The north
      // edge joins the mainland behind the cliffs. Only the inner bank is playable.
      const center = [400, 211];
      const bank = stage.coast.map(([x, y]) => {
        const width = y < 110 ? 0 : 30 + 7 * Math.sin(x * 0.025);
        const dx = x - center[0], dz = (y - center[1]) / depth;
        const length = Math.hypot(dx, dz);
        return [x + width * dx / length, y + width * dz * depth / length];
      });
      bank.forEach(([x, y], i) => {
        const [bx, by] = bank[(i + 1) % bank.length];
        const far = (x, y) => [center[0] + 5 * (x - center[0]), center[1] + 5 * (y - center[1])];
        surface(land, [[x,y], far(x,y), far(bx,by), [bx,by]], -1, 'grass');
        land.face([[x,-1,y/depth],[bx,-1,by/depth],[bx,-16,by/depth],[x,-16,y/depth]], 'cliff');
        for (let j = 0; j < 9; j++) {
          const t = r(), k = 1.06 + r() * 0.46;
          const tx = center[0] + ((x + (bx - x) * t) - center[0]) * k;
          const ty = center[1] + ((y + (by - y) * t) - center[1]) * k;
          place(asset('spruce', 1 + j % 3, j), tx, ty, r() * tau, 0.65 + r() * 0.5, -1);
        }
      });
    }
    shelf(land, stage.coast);
    // Break the continuous shoreline with short pale crests at exposed edges.
    for (let i = 0; i < stage.coast.length; i += 2) {
      const [ax, ay] = stage.coast[i],
        [bx, by] = stage.coast[(i + 1) % stage.coast.length];
      const dx = bx - ax,
        dz = (by - ay) / depth,
        len = Math.hypot(dx, dz) || 1;
      const nx = dz / len,
        nz = -dx / len,
        offset = 4 + r() * 5;
      const tip = (t, n) => [ax + dx * t + nx * n, -13.86, ay / depth + dz * t + nz * n];
      sea.face(
        [tip(0.14, offset), tip(0.34, offset + 1.1), tip(0.83, offset + 0.65), tip(0.7, offset - 0.2)],
        'foam',
      );
    }
    // Broad, low-contrast clearings under the settlement and forest margins.
    const clearing = (x, y, rx, ry, material) => {
      const points = [[-1, -0.14], [-0.65, -0.7], [0.08, -1], [0.78, -0.54],
        [1, 0.05], [0.64, 0.72], [-0.13, 1], [-0.81, 0.5]].map(([u, v]) => [x + u * rx, y + v * ry]);
      if (points.every(([px, py]) => T.onLand(stage, px, py))) surface(land, points, 0.06, material);
    };
    for (const [x, y, scale] of stage.village) clearing(x, y, 22 * scale, 7 * scale, 'meadow');
    for (const farm of stage.farms || []) {
      const [x, y] = farm[0];
      clearing(x, y, 34, 13, 'meadow');
    }
    if (stage.farm) clearing(fx + 3, stage.farm[1], 35, 15, 'meadow');
    const routes = [
      ...stage.roadLines,
      ...(stage.farmTracks || []),
      ...stage.village.slice(0, 3).map(([x, y]) => [
        [stage.keep.x, stage.keep.y + 15],
        [x, y + 6],
      ]),
    ];
    if (stage.farm) routes.push([[stage.keep.x, stage.keep.y + 15], [fx - 10, stage.farm[1] + 11]]);
    routes.forEach((path, i) => {
      const w = i < stage.routes.length ? 4.4 : 2.1;
      road(land, path, w + 0.5, stage, 'roadEdge', 0.13 + i * 0.025);
      road(land, path, w, stage, 'road', 0.16 + i * 0.025);
    });
    const gateX = stage.keep.x + 8, gateY = stage.keep.y + 14;
    const yard = [[-18, -4], [-7, -10], [12, -6], [15, 1], [4, 7], [-12, 5]];
    surface(land, yard.map(([x, y]) => [gateX + x, gateY + y]), 0.39, 'road');
    for (const [x, y, width] of [[-10, 1, 2.4], [-5, 3, 2], [3, 3.8, 2.7], [8, 1.5, 2.1]]) {
      surface(land, [[x - width, y], [x, y - 0.8], [x + width, y], [x + 0.5, y + 0.8]]
        .map(([dx, dy]) => [gateX + dx, gateY + dy]), 0.46, 'ledge');
    }
    const forest = stage.forests || [
      [150, 162, 34, 24, 19],
      [211, 129, 41, 20, 22],
      [265, 107, 30, 16, 13],
      [352, 101, 30, 14, 11],
      [430, 105, 20, 11, 9],
      [550, 119, 33, 19, 19],
      [633, 149, 31, 17, 13],
      [681, 176, 22, 8, 8],
      [634, 279, 23, 15, 13],
      [524, 307, 21, 13, 10],
      [379, 332, 32, 13, 13],
      [235, 294, 34, 14, 14],
      [140, 261, 22, 11, 8],
      [104, 177, 13, 7, 4],
    ];
    for (const [x, y, rx, ry] of forest) clearing(x, y, rx * 1.16, ry * 1.04, 'patch');
    const family = stage.reference || stage.theme === 'snow' ? 'spruce' : stage.theme === 'autumn' ? 'grove' : 'tree';
    const trees = [];
    const openRock = (x, y, radius) =>
      distanceToRoad(x, y, routes) > radius + 4 &&
      stage.plots.every((p) => Math.hypot(p.x - x, (p.y - y) / depth) > radius + 17) &&
      stage.village.every(([hx, hy]) => Math.hypot(hx - x, (hy - y) / depth) > radius + 14) &&
      Math.hypot(stage.keep.x - x, (stage.keep.y - y) / depth) > radius + 42;
    const shelves = [];
    for (const [cx, cy, rx, ry] of forest.filter((_, i) => i % 3 === 1)) {
      const x = cx - rx * 0.28,
        y = cy - ry * 0.22;
      if (!openRock(x, y, 19)) continue;
      const w = 20 + r() * 11,
        d = 13 + r() * 5,
        h = 12 + r() * 9;
      const rock = bluff(r, w, d, h);
      place(rock, x, y);
      place(bluff(r, w * 0.54, d * 0.78, h * 0.43), x + w * 0.62, y + 3);
      shelves.push({ x, y, w, d, rock });
    }
    for (const [cx, cy, rx, ry, count] of forest)
      for (let i = 0; i < count * 1.12; i++) {
        const a = r() * tau,
          rad = Math.sqrt(r()),
          x = cx + Math.cos(a) * rx * rad,
          y = cy + Math.sin(a) * ry * rad;
        if (
          !T.onLand(stage, x, y) ||
          stage.plots.some((p) => Math.abs(p.x - x) < 15 && Math.abs(p.y - y) < 9) ||
          trees.some((p) => Math.abs(p[0] - x) < 4 && Math.abs(p[1] - y) < 3)
        )
          continue;
        if (distanceToRoad(x, y, routes) < 8) continue;
        const shelf = shelves.find(
          (s) => ((x - s.x) / s.w) ** 2 + ((y - s.y) / (s.d * depth)) ** 2 < 1.1,
        );
        let ground = relief.heightAt(x, y);
        if (shelf) {
          const tx = x - shelf.x,
            tz = (y - shelf.y) / depth;
          if (
            !shelf.rock.cap.every(([ax, , az], i, cap) => {
              const [bx, , bz] = cap[(i + 1) % cap.length];
              return (bx - ax) * (tz - az) - (bz - az) * (tx - ax) > 0;
            })
          )
            continue;
          ground = Math.max(ground, shelf.rock.topAt(tx, tz));
        }
        trees.push([x, y]);
        const kind = stage.theme === 'snow' ? (r() < 0.43 ? 1 : 2) : r() < 0.22 ? 1 : r() < 0.65 ? 2 : 3;
        place(asset(family, kind, Math.floor(r() * 17)), x, y, r() * 4, 0.57 + r() * 0.64, ground);
      }
    const groveRandom = rand(stage.seed * 97);
    for (const [x, y, rx, ry] of stage.plateaus.flatMap(p => p.woods)) {
      for (let i = 0; i < 33; i++) {
        const angle = groveRandom() * tau, radius = Math.sqrt(groveRandom());
        const px = x + Math.cos(angle) * radius * rx, py = y + Math.sin(angle) * radius * ry;
        const h = relief.heightAt(px, py), scale = 0.46 + groveRandom() * 0.53;
        // Grow in valley soil, on the grassy ramps and on broad upper clearings.
        // Keep trunks off vertical rock and away from buildings at both elevations.
        if (!T.onLand(stage, px, py) || Math.abs(relief.heightAt(px + 2, py + 1) - h) > 3 ||
            stage.village.some(([hx, hy]) => Math.hypot(px - hx, (py - hy) / depth) < 16) ||
            (stage.starter && Math.hypot(px - stage.starter.x, (py - stage.starter.y) / depth) < 13) ||
            Math.hypot(px - stage.keep.x, (py - stage.keep.y) / depth) < 43) continue;
        const crownY = py - (h + 23 * scale) * A.lift;
        if (distanceToRoad(px, py, routes) < 10 || distanceToRoad(px, crownY, routes) < 7 ||
            trees.some(([tx, ty]) => Math.hypot(tx - px, (ty - py) / depth) < 7) ||
            stage.plots.some(p => Math.hypot(px - p.x, (py - p.y) / depth) < 15 ||
              (Math.abs(p.x - px) < 12 && p.y - relief.heightAt(p.x, p.y) * A.lift >= crownY - 4 && p.y <= py + 4))) continue;
        place(asset(family, 1 + i % 3, i % 17), px, py, angle, scale, h);
        trees.push([px, py]);
      }
    }
    // Short fans of fallen rock sit below exposed faces; grass ramps stay open.
    for (const { rim } of stage.plateaus) {
      rim.forEach(([x, y, run = 5], i) => {
        const [bx, by, nextRun = 5] = rim[(i + 1) % rim.length];
        if (run + nextRun >= 25 || i % 3 !== 1) return;
        const dx = bx - x, dz = (by - y) / depth, length = Math.hypot(dx, dz);
        for (let k = 0; k < 3; k++) {
          const t = 0.29 + k * 0.18, out = 6 + groveRandom() * 3;
          const px = x + dx * t + dz / length * out, py = y + (dz * t - dx / length * out) * depth;
          if (!openRock(px, py, 2) || !T.onLand(stage, px, py)) continue;
          place(asset('rock', 1, i % 7), px, py, t * tau, 0.52 - k * 0.13);
        }
      });
    }
    const rocks = stage.rocks || [
      [112, 154, 6, 1],
      [285, 104, 7, 1.3],
      [455, 96, 8, 1.1],
      [594, 126, 6, 1.1],
      [677, 259, 7, 1.2],
      [446, 331, 6, 0.95],
      [179, 279, 5, 0.85],
      [86, 228, 4, 0.55],
    ];
    for (const [x, y, n, k] of rocks) {
      if (T.onLand(stage, x, y)) place(bluff(r, 18 * k, 13 * k, 21 * k), x, y, r() * 0.5, 1);
      for (let i = 0; i < n - 1; i++) {
        const ax = x + (r() - 0.5) * 32,
          ay = y + (r() - 0.5) * 13;
        place(asset('rock', 1, i % 6), ax, ay, r() * 3, (0.28 + r() * 0.67) * k);
      }
    }
    // Tall fractured headlands rise behind the treeline. Following the
    // northern coastline keeps their silhouettes away from the roads.
    const ridge =
      stage.theme === 'snow'
        ? [
            [145, 38, 55],
            [210, 32, 70],
            [305, 49, 47],
            [397, 37, 79],
            [516, 44, 57],
            [625, 35, 60],
          ]
        : stage.theme === 'autumn'
          ? [
              [170, 44, 35],
              [256, 56, 41],
              [382, 42, 51],
              [477, 33, 32],
              [566, 57, 48],
              [645, 33, 40],
            ]
          : [
              [171, 39, 38],
              [228, 55, 48],
              [335, 48, 38],
              [406, 38, 45],
              [530, 59, 59],
              [612, 41, 42],
            ];
    for (const [i, [cx, w, h]] of ridge.entries()) {
      const pts = stage.coast.filter(([x]) => Math.abs(x - cx) < 27).sort((a, b) => a[1] - b[1]);
      if (!pts.length) continue;
      const [x, y] = pts[0],
        z = y - 5;
      const yaw = (i % 3 - 1) * 0.22;
      place(escarpment(r, w, h, family), x, z, yaw, 1, -9);
      place(bluff(r, w * 0.39, w * 0.3, h * 0.45), x + w * 0.57, z + 7, yaw, 1, -5);
    }
    // These offshore headlands frame the playable basin and provide a sense
    // of surrounding terrain, particularly when the camera is pulled back.
    for (const [x, y, sz] of [
      [-37, 98, 1.15],
      [790, 27, 1.04],
      [869, 339, 0.98],
      [-58, 403, 0.9],
    ]) {
      const island = [];
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12;
        island.push([x + Math.cos(a) * sz * (56 + r() * 15), y + Math.sin(a) * sz * (23 + r() * 7)]);
      }
      shelf(land, island);
      place(bluff(r, 43 * sz, 25 * sz, 42 * sz), x - 9, y - 0.5);
      for (let i = 0; i < 10; i++)
        place(
          asset(family, 1 + (i % 3), i % 8),
          x + (r() - 0.5) * 80 * sz,
          y + (r() - 0.5) * 20 * sz,
          r() * 2,
          0.55 + r() * 0.48,
        );
    }
    const keepYaw = 0.52;
    if (!stage.reference) place(asset('castle'), stage.keep.x, stage.keep.y, keepYaw, 1.28);
    if (stage.starter) place(asset('tower'), stage.starter.x, stage.starter.y, -0.38, 1.15);
    for (const [i, [x, y, size]] of stage.village.entries())
      place(asset('house', 1 + (i % 2)), x, y, (i % 3 === 1 ? -0.46 : 0.48) + r() * 0.22, size * 1.24);
    const lamps = [];
    const lamp = new Model();
    lamp.box(0, 0, 0, 2, 1.3, 2, 'stoneCool');
    lamp.box(0, 1.3, 0, 0.65, 6, 0.65, 'timber');
    lamp.box(0, 6.5, 0, 2.1, 0.7, 2.1, 'dark');
    lamp.box(0, 7.2, 0, 1.2, 1.8, 1.2, 'window');
    lamp.rings(
      0,
      0,
      [
        [9, 1.55, 1.55],
        [10.5, 0, 0],
      ],
      4,
      'tile',
      Math.PI / 4,
    );
    function lantern(x, y) {
      place(lamp, x, y);
      lamps.push([x, 7.8, y / depth]);
    }
    for (const side of [-1, 1]) {
      const a = keepYaw,
        x = side * 12,
        z = 23;
      lantern(
        stage.keep.x + 1.28 * (x * Math.cos(a) + z * Math.sin(a)),
        stage.keep.y + 1.28 * (z * Math.cos(a) - x * Math.sin(a)) * depth,
      );
    }
    if (stage.village.length) lantern(stage.village[0][0] + 8, stage.village[0][1] + 7);
    if (stage.farm) lantern(fx + 9, stage.farm[1] + 6);
    // Unused shader lights stay far outside this map.
    const lightPositions = new Float32Array(12).fill(100000);
    lightPositions.set(lamps.flat());
    if (stage.farm) {
      place(asset('mill'), fx, stage.farm[1], -0.27, 1);
      const farm = new Model();
      field(farm, 0, 0);
      place(farm, fx, stage.farm[1], -0.28);
    }
    for (const [x, y, dir] of stage.docks) {
      const yaw = dir === 0 ? -Math.PI / 2 : dir < 0 ? Math.PI + 0.12 : -0.12;
      place(pier(), x, y, yaw);
      place(skiff(), x + (dir || 0.65) * 28, y + 17, 0.35 + dir * 0.2, 1, -15);
    }
    for (const [x, y, k] of [
      [58, 109, 0.92],
      [44, 112, 0.43],
      [32, 285, 0.62],
      [100, 316, 0.7],
      [148, 350, 0.48],
      [311, 390, 0.84],
      [323, 393, 0.34],
      [563, 366, 0.47],
      [699, 311, 0.97],
      [712, 314, 0.43],
      [745, 117, 0.8],
      [729, 124, 0.44],
      [546, 61, 0.55],
      [273, 43, 0.58],
    ]) {
      if (!T.onLand(stage, x, y)) place(asset('rock', 1, Math.floor(r() * 9)), x, y, r() * 3, k, -14.7);
    }
    // Small islands of stones and grass leave broad, quiet spaces between roads.
    for (let i = 0; i < 138; i++) {
      const x = 60 + r() * 684,
        y = 78 + r() * 273;
      if (!T.onLand(stage, x, y) || stage.plots.some((p) => Math.hypot(x - p.x, y - p.y) < 13)) continue;
      if (i % 6 === 0 && distanceToRoad(x, y, routes) > 12) {
        const w = 4 + r() * 7,
          d = 2 + r() * 3;
        land.face(
          [
            [x - w, 0.08, y / depth],
            [x - 2, 0.08, y / depth + d],
            [x + w, 0.08, y / depth + 0.8],
            [x + 2, 0.08, y / depth - d],
          ],
          'patch',
        );
      }
      for (let j = 0; j < 2 + (i % 3); j++) {
        const tx = x + (r() - 0.5) * 9,
          tz = y / depth + (r() - 0.5) * 6,
          sz = 0.5 + r() * 1.25;
        land.face(
          [
            [tx, 0.45, tz],
            [tx + sz * 0.6, 0.45, tz + 0.75 * sz],
            [tx + sz * 2, 0.45, tz + 0.23 * sz],
            [tx + sz, 0.45, tz - 0.38 * sz],
          ],
          i % 4 === 0 ? 'ledge' : 'patch',
        );
      }
    }
    // Small, widely spaced tufts give scale without introducing a texture.
    for (let i = 0; i < 85; i++) {
      const x = 70 + r() * 660,
        y = 90 + r() * 246;
      if (!T.onLand(stage, x, y) || stage.plots.some((p) => Math.hypot(p.x - x, p.y - y) < 18)) continue;
      const z = y / depth,
        sz = 0.6 + r();
      land.face(
        [
          [x, 0.12, z],
          [x + 1.2 * sz, 2.4 * sz, z],
          [x + 1.5 * sz, 0.12, z - 0.4],
        ],
        'soil',
      );
    }
    for (const face of relief.faces) land.face(face.points, face.material);
    const merged = new Model();
    for (const o of scenery) merged.add(o.model, o.x, o.h, o.z, o.yaw, o.scale);
    const weather = [];
    if (stage.theme === 'snow' || stage.theme === 'autumn') {
      const snow = stage.theme === 'snow';
      for (let i = 0; i < (snow ? 72 : 24); i++) {
        const [x, y] = snow ? [45 + r() * 710, 65 + r() * 290] : trees[Math.floor(r() * trees.length)];
        weather.push({ x, y, phase: r(), speed: 0.18 + r() * 0.14 });
      }
    }
    const result = { sea, land, scenery, merged, stage, lamps, lightPositions, weather,
      heightAt: relief.heightAt, pickedHeight: relief.pickedHeight };
    stages.set(stage.id, result);
    return result;
  }
  A.world = world;
})();
