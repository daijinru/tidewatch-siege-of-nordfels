// Local models use X for east, Y for height and Z for depth. A material has a
// sunlit and shaded colour for each time of day, keeping the silhouettes legible.
(() => {
  const T = window.Tidewatch;
  const swatches = {
    grass: ['#add063', '#294651', '#282e60', '#111638'],
    patch: ['#a0c35a', '#28464e', '#252c59', '#111738'],
    meadow: ['#bfd776', '#314b50', '#2c3365', '#151b40'],
    road: ['#ded398', '#485553', '#414269', '#252742'],
    roadEdge: ['#bfbf78', '#3d504c', '#33385e', '#1c203f'],
    soil: ['#ab9253', '#43483f', '#413651', '#242036'],
    cliff: ['#f0d9ae', '#303f57', '#6466a0', '#232448'],
    cliffDark: ['#c6b798', '#273a51', '#505389', '#1c2040'],
    ledge: ['#fff0c1', '#546274', '#8385b5', '#34395e'],
    stone: ['#ffe5aa', '#15354d', '#555b94', '#171b40'],
    stoneCool: ['#c3d1c1', '#102f48', '#465487', '#121936'],
    trim: ['#fff1c4', '#496277', '#9199c1', '#404b71'],
    roof: ['#93adb3', '#29485a', '#66749a', '#293454'],
    tile: ['#55768a', '#1e384e', '#495d83', '#202743'],
    thatch: ['#edd18a', '#826944', '#75708c', '#3b344e'],
    slate: ['#547c94', '#203a52', '#526285', '#202944'],
    canvas: ['#fff0c3', '#b6a482', '#a3a6cc', '#626280'],
    plaster: ['#ffedbc', '#243a4b', '#636990', '#242a49'],
    wood: ['#bd8750', '#263347', '#57465c', '#211d38'],
    timber: ['#83553a', '#14283a', '#41384e', '#17162c'],
    dark: ['#354859', '#0f2639', '#2c3051', '#11152d'],
    leaf: ['#edac24', '#7c642e', '#464579', '#222441'],
    leafLight: ['#ffcf43', '#977330', '#535284', '#2a2b50'],
    pine: ['#c88e2c', '#645932', '#3d406d', '#20233f'],
    crop: ['#f1b340', '#644c36', '#565177', '#29243b'],
    wheat: ['#ffdd75', '#93672e', '#72678a', '#342940'],
    sea: ['#307e91', '#16465d', '#263bb0', '#111b65'],
    shoal: ['#529996', '#255568', '#4758ba', '#202c79'],
    foam: ['#a7c7a7', '#587d83', '#7385d3', '#465a9b'],
    stripe: ['#78aba5', '#598f96', '#536aba', '#344d8a'],
    blue: ['#5eb6d2', '#275a79', '#8cd6f4', '#4782a7'],
    scarlet: ['#da4d44', '#913942', '#ff847b', '#bc4863'],
    gold: ['#ffc728', '#a9671b', '#ffd332', '#d88521'],
    goldEdge: ['#fff2ab', '#efad31', '#fff6af', '#ffbc37'],
    horse: ['#836148', '#382f36', '#847284', '#3f3650'],
    skin: ['#e8b38f', '#70514b', '#d5a9b5', '#69506b'],
    iron: ['#eef2de', '#355570', '#e1eafa', '#677ea6'],
    window: ['#18354a', '#102b3f', '#ffcf74', '#ffaf51'],
    mark: ['#fff3bc', '#d3ad69', '#b5c0de', '#8b9cc1'],
    ruin: ['#7d7060', '#303347', '#453d56', '#222332'],
  };
  const nordfels = {
    grass: ['#286864', '#123f47', '#293158', '#161d3b'],
    meadow: ['#32736a', '#194849', '#30365d', '#19213d'],
    patch: ['#296c65', '#154347', '#29345a', '#171d38'],
    road: ['#bc9175', '#624e4d', '#524664', '#2d293f'],
    roadEdge: ['#987c68', '#49494b', '#43415d', '#28283f'],
    cliff: ['#e1ddb5', '#1d3950', '#747e9c', '#25324c'],
    cliffDark: ['#a7b4a0', '#163648', '#586382', '#1d2941'],
    ledge: ['#f6eac3', '#314c55', '#8992ab', '#384555'],
    leaf: ['#82ac58', '#214b43', '#455f62', '#202e42'],
    leafLight: ['#adc777', '#335b47', '#5e716a', '#27384b'],
    pine: ['#59975c', '#143e42', '#374e5c', '#1a2a42'],
    sea: ['#59b2ca', '#29647b', '#364c9b', '#18265e'],
    shoal: ['#79c0ca', '#377889', '#4a65ad', '#253979'],
    roof: ['#ae7955', '#583b3f', '#735e79', '#3f334e'],
    thatch: ['#d29f6d', '#785643', '#7d6b80', '#463a51'],
    slate: ['#96684f', '#4e3e46', '#695b74', '#383148'],
  };
  const autumn = {
    roof: ['#bac0a9', '#4b515f', '#7a748d', '#37354e'],
    thatch: ['#f8c987', '#936646', '#857288', '#473448'],
    meadow: ['#e19369', '#453147', '#3d2b52', '#231b3a'],
    grass: ['#d9855e', '#3d2945', '#34254e', '#1e1736'],
    patch: ['#d07c59', '#3d2945', '#34254e', '#1e1736'],
    road: ['#e49a6a', '#4b354a', '#413150', '#231934'],
    roadEdge: ['#cf7d55', '#492d49', '#392b4e', '#211831'],
    cliff: ['#f6c295', '#392e49', '#665285', '#262043'],
    cliffDark: ['#bd8c77', '#302840', '#463b6a', '#1c1834'],
    ledge: ['#ffd6a1', '#573f50', '#78618e', '#302348'],
    leaf: ['#b64438', '#42283c', '#513455', '#211530'],
    leafLight: ['#ef853d', '#4e293c', '#674260', '#2b1835'],
    pine: ['#ac6144', '#302d3e', '#42395d', '#211d33'],
    sea: ['#457177', '#344660', '#413976', '#241d52'],
    shoal: ['#78958a', '#495868', '#534b80', '#2e2554'],
  };
  const snow = {
    roof: ['#c4d6d7', '#49637b', '#8195b8', '#354660'],
    thatch: ['#dbe0ca', '#6c7879', '#8e97b2', '#494e67'],
    tile: ['#829cad', '#3a536e', '#617a9c', '#2b3a5c'],
    meadow: ['#e3ede8', '#5b708f', '#7383af', '#394773'],
    grass: ['#d6e6e4', '#566889', '#6c7aa9', '#323d6b'],
    patch: ['#ccdddd', '#4e6488', '#6372a5', '#313a67'],
    road: ['#bfd1d4', '#536785', '#52668f', '#2c365d'],
    roadEdge: ['#c6d6d9', '#546381', '#596a93', '#303961'],
    leaf: ['#85a7a2', '#213f56', '#545f88', '#222c4f'],
    leafLight: ['#e7eddf', '#426075', '#96a1bf', '#414b70'],
    pine: ['#779891', '#193b51', '#3d5479', '#192847'],
    cliff: ['#eaf0e6', '#3c5371', '#8796bd', '#2b3759'],
    cliffDark: ['#acc0cc', '#324761', '#66769d', '#263151'],
    ledge: ['#f5f4dc', '#60738c', '#a2adcf', '#526184'],
    sea: ['#598ba6', '#344e76', '#35559b', '#1c2e6a'],
    shoal: ['#7da7b5', '#486587', '#4d70af', '#2d4279'],
  };
  const rgb = (hex) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const palette = Object.fromEntries(
    ['green', 'autumn', 'snow', 'nordfels'].map((theme) => [
      theme,
      Object.fromEntries(
        Object.entries({
          ...swatches,
          ...(theme === 'snow' ? snow : theme === 'autumn' ? autumn : theme === 'nordfels' ? nordfels : {}),
        }).map(([k, v]) => [k, v.map(rgb)]),
      ),
    ]),
  );
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const diff = (a, b) => a.map((n, i) => n - b[i]);
  const unit = (a) => {
    const len = Math.hypot(...a) || 1;
    return a.map((n) => n / len);
  };
  const sunlight = [0.94, 1, 0.48];
  function lightBand(incidence, up) {
    incidence += Math.max(up, 0) * 0.18;
    if (up > 0.98 || incidence > 0.73) return 1;
    if (incidence > 0.42) return 0.88;
    return incidence > 0.11 ? 0.36 : 0.025;
  }
  const tau = Math.PI * 2,
    depth = 0.66,
    lift = Math.sqrt(1 - depth * depth);
  const project = (p) => [p[0], p[2] * depth - p[1] * lift];
  // Faces are retained for thumbnails and the software renderer. The GPU
  // backend triangulates the same convex faces into one static vertex buffer.
  class Model {
    constructor() {
      this.faces = [];
    }
    face(points, material) {
      if (points.length < 3) return;
      this.faces.push({
        points,
        material,
        normal: unit(cross(diff(points[1], points[0]), diff(points[2], points[0]))),
      });
    }
    add(other, x = 0, y = 0, z = 0, yaw = 0, scale = 1) {
      const co = Math.cos(yaw),
        si = Math.sin(yaw);
      for (const f of other.faces) {
        const points = f.points.map(([a, b, c]) => [
          x + scale * (a * co + c * si),
          y + b * scale,
          z + scale * (c * co - a * si),
        ]);
        const [a, b, c] = f.normal;
        this.faces.push({ points, material: f.material, normal: [a * co + c * si, b, c * co - a * si] });
      }
    }
    box(x, y, z, w, h, d, m, top = m) {
      const a = x - w / 2,
        b = x + w / 2,
        l = z - d / 2,
        r = z + d / 2,
        t = y + h;
      this.face(
        [
          [a, t, l],
          [a, t, r],
          [b, t, r],
          [b, t, l],
        ],
        top,
      );
      this.face(
        [
          [a, y, r],
          [b, y, r],
          [b, t, r],
          [a, t, r],
        ],
        m,
      );
      this.face(
        [
          [b, y, r],
          [b, y, l],
          [b, t, l],
          [b, t, r],
        ],
        m,
      );
      this.face(
        [
          [b, y, l],
          [a, y, l],
          [a, t, l],
          [b, t, l],
        ],
        m,
      );
      this.face(
        [
          [a, y, l],
          [a, y, r],
          [a, t, r],
          [a, t, l],
        ],
        m,
      );
      this.face(
        [
          [a, y, l],
          [b, y, l],
          [b, y, r],
          [a, y, r],
        ],
        m,
      );
    }
    rings(x, z, rows, sides, m, angle = 0, top = m) {
      const rings = rows.map(([h, rx, rz, dx = 0, dz = 0]) =>
        Array.from({ length: sides }, (_, i) => {
          const a = angle + (i * tau) / sides;
          return [x + dx + Math.cos(a) * rx, h, z + dz + Math.sin(a) * rz];
        }),
      );
      for (let k = 0; k < rings.length - 1; k++)
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides,
            low = rings[k],
            high = rings[k + 1];
          const mat = Array.isArray(m) ? m[(k + i) % m.length] : m;
          if (rows[k + 1][1] < 0.001) this.face([low[i], high[i], low[j]], mat);
          else this.face([low[i], high[i], high[j], low[j]], mat);
        }
      if (rows.at(-1)[1] > 0.001) this.face([...rings.at(-1)].reverse(), top);
    }
    beam(a, b, r, m) {
      const axis = unit(diff(b, a)),
        u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])),
        v = cross(axis, u);
      const end = (p) =>
        [
          [1, 1],
          [-1, 1],
          [-1, -1],
          [1, -1],
        ].map(([i, j]) => p.map((n, k) => n + r * (i * u[k] + j * v[k])));
      const e = end(a),
        f = end(b);
      this.face(f, m);
      this.face([...e].reverse(), m);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        this.face([e[i], e[j], f[j], f[i]], m);
      }
    }
  }
  function roof(m, x, y, z, w, d, h, color = 'roof', ribs = true) {
    const a = x - w / 2,
      b = x + w / 2,
      l = z - d / 2,
      r = z + d / 2,
      t = y + h;
    m.face(
      [
        [a, y, r],
        [b, y, r],
        [b, t, z],
        [a, t, z],
      ],
      color,
    );
    m.face(
      [
        [b, y, l],
        [a, y, l],
        [a, t, z],
        [b, t, z],
      ],
      color,
    );
    m.face(
      [
        [a, y, l],
        [a, y, r],
        [a, t, z],
      ],
      'timber',
    );
    m.face(
      [
        [b, y, r],
        [b, y, l],
        [b, t, z],
      ],
      'timber',
    );
    if (ribs) {
      for (const edge of [l, r]) {
        m.box(x, y - 0.6, edge, w + 0.45, 0.65, 0.9, 'timber');
        const course = [0.43, 0.48].map(t => [y + h * t + 0.18, edge + (z - edge) * t]);
        const [[y0, z0], [y1, z1]] = course;
        const band = [[a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1]];
        m.face(edge === r ? band : band.reverse(), color === 'thatch' ? 'crop' : 'tile');
      }
      m.box(x, t, z, w + 0.65, 0.7, 1.05, 'wood');
    }
  }
  function panel(m, x, y, z, w, h, mat) {
    m.face(
      [
        [x - w / 2, y, z],
        [x + w / 2, y, z],
        [x + w / 2, y + h, z],
        [x - w / 2, y + h, z],
      ],
      mat,
    );
  }
  function flag(m, x, y, z, len = 10, color = 'gold') {
    m.box(x, y, z, 0.9, len + 3, 0.9, 'timber');
    const t = y + len + 2;
    m.face(
      [
        [x, t, z],
        [x + len * 0.62, t + 1, z + 1],
        [x + len * 0.6, t - 3, z + 1],
        [x, t - 4, z],
      ],
      color,
    );
    m.face(
      [
        [x + len * 0.62, t + 1, z + 1],
        [x + len * 1.3, t - 0.2, z],
        [x + len * 0.97, t - 1.7, z],
        [x + len * 1.26, t - 3.7, z],
        [x + len * 0.6, t - 3, z + 1],
      ],
      color,
    );
  }
  function turret(m, x, z, w, h, cap = true) {
    m.box(x, 0, z, w + 1.3, 2, w + 1.3, 'stoneCool');
    m.box(x, 2, z, w, h - 2, w, 'stone');
    m.box(x, h - 1, z, w + 1.8, 2, w + 1.8, 'stoneCool', 'trim');
    m.box(x, h + 1, z, w - 0.9, 0.5, w - 0.9, 'roof');
    if (cap)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          if (!i && !j) continue;
          m.box(x + i * (w / 2 - 1), h + 1.2, z + j * (w / 2 - 1), 2.3, 2.7, 2.3, 'stone', 'trim');
        }
    panel(m, x, h * 0.53, z + w / 2 + 0.03, 1.5, 4.4, 'dark');
  }
  function keep() {
    const m = new Model();
    // A tall square donjon, a lower hall and two flanking towers frame the gate.
    m.box(0, 0, 0, 49, 2.4, 36, 'stoneCool', 'road');
    m.box(-8, 2.4, -6, 18, 32, 18, 'stone');
    m.box(-8, 29, -6, 19.2, 1.4, 19.2, 'trim');
    m.box(-8, 34, -6, 20, 3, 20, 'stoneCool', 'trim');
    for (const dx of [-7.5, 0, 7.5]) {
      for (const dz of [-8, 8]) m.box(-8 + dx, 37, -6 + dz, 3.3, 3.6, 3.4, 'stone', 'trim');
      if (dx) m.box(-8 + dx, 37, -6, 3.3, 3.6, 3.4, 'stone', 'trim');
    }
    for (const x of [-12, -4]) panel(m, x, 21, 3.05, 2.4, 6.2, 'window');
    flag(m, -9, 37, -7, 15);
    m.box(8, 2.4, -4, 15.5, 15.3, 18, 'plaster');
    roof(m, 8, 17.7, -4, 18, 21, 11, 'slate');
    m.box(13, 19, -6, 2.8, 8.8, 3.4, 'stoneCool', 'trim');
    for (const side of [-1, 1]) {
      const x = side * 19;
      m.box(x, 2, 0, 4, 8, 23, 'stone', 'trim');
      turret(m, x, 11, 9.4, side < 0 ? 15 : 18);
      m.box(side * 11.9, 2, 12, 10.2, 9.8, 4, 'stone', 'trim');
      for (const offset of [-3, 3]) m.box(side * 11.9 + offset, 11.8, 12, 2.8, 2.6, 4, 'stone');
      panel(m, x, 6, 15.76, 4, 7.4, 'blue');
      m.face([[x - 2, 6, 15.77], [x + 2, 6, 15.77], [x, 3.5, 15.77]], 'blue');
      m.box(side * 5.6, 2, 13, 3.2, 12, 6, 'stoneCool');
    }
    m.box(0, 11.5, 13, 9, 3.8, 6, 'stone', 'trim');
    roof(m, 0, 15.3, 13, 16.2, 8, 4.6, 'slate', false);
    for (let i = -1; i <= 1; i++) m.box(i * 2.4, 8.1, 13, 0.65, 4.1, 0.65, 'timber');
    for (let i = 0; i < 3; i++)
      m.box(0, 0.08, 17.5 + i * 1.8, 10 + i, 2.6 - i * 0.83, 2.3, 'stoneCool', 'ledge');
    return m;
  }
  function house(variant = 1) {
    const m = new Model();
    m.box(0, 0, 0, 15, 1.8, 11, 'stoneCool');
    m.box(0, 1.8, 0, 14, 7.5, 10, 'plaster');
    roof(m, 0, 9.3, 0, 18, 14, 8.5, variant === 1 ? 'thatch' : 'roof');
    m.box(4.2, 9, -2.7, 2.3, 7.2, 2.5, 'stoneCool', 'dark');
    panel(m, -2, 1.8, 5.04, 3.2, 5.4, 'timber');
    panel(m, 3.9, 4.5, 5.16, 3, 2.8, 'window');
    if (variant === 2) {
      m.box(-6, 0, -3.8, 8, 6, 8, 'stoneCool');
      roof(m, -6, 6, -3.8, 10, 10, 4, 'thatch');
      m.box(0, 10, 3, 3.4, 3.1, 3.6, 'plaster');
      roof(m, 0, 13, 3, 4.6, 4.4, 2.5, 'roof', false);
    }
    m.box(-6, 1.8, 5.1, 0.6, 7, 0.6, 'wood');
    m.box(6, 1.8, 5.1, 0.6, 7, 0.6, 'wood');
    if (variant === 1) {
      // Split wood stacked beneath the gable.
      for (const [x, y] of [[8.3, 0.75], [10.1, 0.75], [9.2, 2.1]]) {
        m.beam([x, y, -2.6], [x, y, 2.8], 0.73, 'wood');
      }
    } else {
      // A short fence encloses the kitchen garden on the sunward side.
      m.box(11, 0.1, 1, 6.4, 0.35, 8, 'soil');
      for (const z of [-1.6, 1, 3.6]) m.box(11, 0.45, z, 5.6, 1.05, 1.1, 'crop');
      for (const z of [-4, 6]) m.box(15, 0, z, 0.9, 3.5, 0.9, 'timber');
      m.box(15, 2, 1, 0.65, 0.75, 10.3, 'wood');
    }
    return m;
  }
  function tower(level) {
    const m = new Model();
    const h = level === 2 ? 29 : 23,
      a = Math.PI / 8;
    m.rings(
      0,
      0,
      [
        [0, 7.7, 7.7],
        [2.5, 7.7, 7.7],
        [4, 6.7, 6.7],
        [h - 4, 5.8, 5.8],
        [h - 2, 7.4, 7.4],
        [h, 7.4, 7.4],
      ],
      8,
      'stone',
      a,
      'roof',
    );
    m.rings(
      0,
      0,
      [
        [h - 5, 6.25, 6.25],
        [h - 4, 6.35, 6.35],
      ],
      8,
      'stoneCool',
      a,
      'trim',
    );
    for (let i = 0; i < 8; i++) {
      const theta = (i * tau) / 8 + a,
        x = 6.1 * Math.cos(theta),
        z = 6.1 * Math.sin(theta);
      m.box(x, h, z, 2.5, 3, 2.5, 'stoneCool', 'trim');
    }
    // A projecting timber gallery breaks up the tall stone shaft.
    m.rings(0, 0, [[h - 3, 7.15, 7.15], [h - 1.2, 8.3, 8.3]], 8, 'timber', a, 'wood');
    panel(m, 0, h - 12, 5.91, 2, 5.4, 'dark');
    panel(m, 0, h - 6.7, 6.17, 3.25, 3.8, 'blue');
    m.face([[-1.625, h - 6.7, 6.19], [1.625, h - 6.7, 6.19], [0, h - 9, 6.19]], 'blue');
    if (level === 2) {
      m.box(0, h, 0, 2.4, 3.6, 2.6, 'timber');
      m.beam([-6, h + 4, 3.5], [5.8, h + 5, -4.5], 0.83, 'timber');
      m.beam([1.8, h + 5, -7.3], [5.8, h + 5, -4.5], 0.49, 'iron');
      m.beam([5.8, h + 5, -4.5], [7.7, h + 5, 0], 0.49, 'iron');
    } else flag(m, -2, h, 0, 8.5, 'blue');
    return m;
  }
  function mill(level) {
    const m = new Model();
    m.rings(
      0,
      0,
      [
        [0, 8.5, 8.5],
        [3, 8, 8],
        [19, 5.4, 5.4],
      ],
      8,
      'plaster',
      0.2,
      'plaster',
    );
    m.rings(
      0,
      0,
      [
        [18.8, 6.5, 6.5],
        [25, 0, 0],
      ],
      8,
      'timber',
      0.2,
    );
    panel(m, 0, 1, 7.55, 3, 6, 'timber');
    if (level === 2) {
      m.box(9, 0, -2, 11, 7, 10, 'plaster');
      roof(m, 9, 7, -2, 13, 12, 5);
    }
    return m;
  }
  function sails(time) {
    const m = new Model();
    for (let i = 0; i < 4; i++) {
      const a = time + (i * Math.PI) / 2,
        pt = (r, w) => [r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), 0];
      m.beam(pt(0, 0), pt(15.4, 0), 0.46, 'timber');
      m.face([pt(4.1, 0.35), pt(15, 0.35), pt(14.6, 4.1), pt(5.3, 3.3)], 'canvas');
      m.beam(pt(10.8, 0), pt(10.8, 3.8), 0.19, 'wood');
    }
    m.box(0, -1.2, 0.2, 2.6, 2.5, 1.2, 'timber');
    return m;
  }
  function barracks(level) {
    const m = new Model();
    m.box(0, 0, 0, 22, 2.2, 13, 'stoneCool');
    m.box(0, 2.2, 0, 21, 8, 12, 'plaster');
    roof(m, 0, 10.2, 0, 24, 16, 9, 'slate');
    m.box(0, 7.8, 7.5, 13, 0.8, 4, 'wood');
    for (const x of [-5, 5]) m.box(x, 0, 8.8, 1.1, 8, 1.1, 'timber');
    panel(m, 1, 2.2, 6.06, 5, 7, 'dark');
    for (const x of [-8, 8]) panel(m, x, 4, 6.08, 2.3, 5.5, 'blue');
    flag(m, -11, 0, 8, 14, 'blue');
    for (let i = 0; i < (level === 2 ? 5 : 2); i++)
      m.beam([7 + i * 1.3, 0, 8], [9 + i * 1.3, 10, 7], 0.35, 'iron');
    if (level === 2) turret(m, 11, -5, 6.5, 15);
    return m;
  }
  function gate(level) {
    const m = new Model();
    if (level === 2) {
      turret(m, -9, 0, 6.7, 13);
      turret(m, 9, 0, 6.7, 13);
      m.box(0, 9, 0, 15, 4, 5.3, 'stone', 'trim');
      for (let i = -2; i <= 2; i++) m.box(i * 2.1, 0.2, 0, 1, 9, 1, 'timber');
    } else {
      for (let i = -4; i <= 4; i++) {
        const x = i * 2.5,
          h = 7 + (i % 2 === 0 ? 2 : 0);
        m.rings(
          x,
          0,
          [
            [0, 1.55, 1.6],
            [h, 1.55, 1.6],
            [h + 2.5, 0, 0],
          ],
          5,
          'wood',
          0.25,
        );
      }
      for (const y of [2.8, 6]) m.box(0, y, 1.6, 23, 1, 1, 'timber');
    }
    // The wing walls join the road gate to its banks.
    for (const sign of [-1, 1]) {
      const wing = new Model();
      if (level === 2) {
        wing.box(sign * 7.4, 0, 0, 15, 7.2, 3.8, 'stoneCool', 'trim');
        for (let i = 0; i < 4; i++)
          wing.box(sign * (2 + i * 3.6), 7.2, 0, 1.8, 1.8, 3.8, 'stone', 'trim');
      } else {
        for (let i = 0; i < 5; i++) {
          const x = sign * (1.5 + i * 2.35),
            h = 5.6 + (i % 2) * 1.1;
          wing.rings(
            x,
            0,
            [
              [0, 1.3, 1.3],
              [h, 1.3, 1.3],
              [h + 1.7, 0, 0],
            ],
            4,
            'wood',
            0.73,
          );
        }
      }
      m.add(wing, sign * 10.4, 0, 0, sign * 0.23);
    }
    return m;
  }
  function rider(step = 0) {
    const m = new Model(),
      stride = Math.sin(step) * 1.45;
    // The horse faces local +X. Its four legs are offset in diagonal pairs.
    m.rings(
      -1,
      0,
      [
        [5.7, 4.8, 1.9],
        [7.4, 6, 2.5],
        [10, 4.8, 1.8],
      ],
      6,
      'horse',
      0.1,
      'horse',
    );
    for (const x of [-4.4, 3.3])
      for (const z of [-1.45, 1.45]) {
        const off = (x * z > 0 ? 1 : -1) * stride;
        m.beam([x, 7, z], [x + off, 2.1, z], 0.65, 'horse');
        m.beam([x + off, 2.1, z], [x + off - 0.45, 0.4, z], 0.52, 'dark');
      }
    m.rings(3.8, 0, [[7.8, 2.3, 2], [11.6, 1.6, 1.45, 1.1], [13.5, 1.25, 1.2, 1.8]], 6, 'horse');
    m.beam([5.6, 12.8, 0], [8.1, 11.3, 0], 1.18, 'horse');
    m.beam([3.3, 10, 0], [4.8, 13.6, 0], 0.7, 'dark');
    for (const z of [-0.72, 0.72]) m.beam([5.4, 13.4, z], [5, 15.2, z], 0.34, 'horse');
    m.beam([-5.4, 8.4, 0], [-8.5, 4.2, 0.4], 0.86, 'dark');
    m.box(-0.6, 9.4, 0, 4, 1.4, 4, 'timber');
    m.box(-0.6, 10.9, 0, 3.7, 5.1, 3.7, 'gold');
    m.beam([0.1, 11, 1.7], [0.7, 7, 2.2], 0.63, 'dark');
    m.beam([0.1, 11, -1.7], [0.7, 7, -2.2], 0.63, 'dark');
    const hem = Math.sin(step) * 0.75;
    const collar = [-1.4, 16.4, 0],
      left = [-1.3, 15.8, -1.75],
      right = [-1.3, 15.8, 1.75];
    const tip = [-10.6, 9.4 + hem, 0.7],
      fold = [-7.8, 12.7 + hem, 0];
    m.face([collar, right, [-8.6, 8.8 + hem, 3.3], tip, fold], 'gold');
    m.face([collar, fold, tip, [-8.4, 9.4 + hem, -3.1], left], 'goldEdge');
    m.box(-0.3, 15.7, 0, 2.8, 3.1, 2.6, 'dark');
    m.rings(-0.3, 0, [[18, 2.25, 2.1], [19.6, 2.8, 2.6]], 6, 'gold', 0.2, 'goldEdge');
    for (const x of [-1.7, 1])
      for (const z of [-1.25, 1.25]) m.box(x, 19.5, z, 1.05, 1.75, 1.05, 'goldEdge');
    m.beam([0.6, 13, 1.5], [3.9, 14.1, 2], 0.36, 'iron');
    return m;
  }
  function soldier(kind, step = 0) {
    const m = new Model(),
      guard = kind === 'guard' || kind === 'elite' || kind === 'archer',
      heavy = kind === 'shield' || kind === 'elite',
      fabric = guard ? 'blue' : 'scarlet';
    if (kind === 'racer') {
      const sides = 8;
      const ring = (z, radius) => Array.from({ length: sides }, (_, i) => {
        const a = step + tau * i / sides;
        return [Math.cos(a) * radius, 4.6 + Math.sin(a) * radius, z];
      });
      const left = ring(-2.4, 3.2), tread = ring(0, 4.7), right = ring(2.4, 3.2);
      m.face(left.slice().reverse(), 'cliffDark');
      m.face(right, 'scarlet');
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        m.face([left[i], left[j], tread[j], tread[i]], i % 2 ? 'timber' : 'scarlet');
        m.face([tread[i], tread[j], right[j], right[i]], i % 2 ? 'scarlet' : 'dark');
      }
      return m;
    }
    if (kind === 'hunterling') {
      m.rings(0, 0, [[2.8, 3.5, 1.6], [5, 4.2, 2.2], [6, 2.6, 1.6]], 5, 'dark');
      for (const x of [-2.7, 2.7]) for (const z of [-1.4, 1.4])
        m.beam([x, 4, z], [x + Math.sin(step + x + z), 0.4, z * 1.3], 0.55, 'dark');
      m.box(3.8, 4.1, 0, 3.2, 2.7, 3.1, 'scarlet');
      m.beam([-3.2, 4.6, 0], [-6.8, 6.2, 0], 0.64, 'dark');
      return m;
    }
    if (kind === 'ram') {
      for (const x of [-4.5, 4.5]) for (const z of [-3.8, 3.8]) m.box(x, 0, z, 3, 3, 1.6, 'dark');
      m.box(0, 2.3, 0, 15, 2, 8.2, 'wood');
      m.box(1, 5, 0, 18, 2.4, 2.8, 'timber');
      m.box(9.8, 5, 0, 2.5, 3, 3.4, 'iron');
      for (const x of [-5, 5])
        for (const z of [-3, 3]) m.beam([x, 4, z], [x, 11, z * 0.4], 0.63, 'wood');
      roof(m, 0, 10, 0, 16, 10, 3.7, 'scarlet');
      return m;
    }
    for (const z of [-0.75, 0.75]) {
      const foot = Math.sin(step) * (z > 0 ? 1 : -1) * 0.8;
      m.beam([0, 3.7, z], [foot, 0.3, z], 0.45, 'dark');
    }
    m.rings(0, 0, [[2.6, 2.35, 1.9], [4.7, 1.65, 1.5], [6.8, 1.95, 1.75]], 6, fabric);
    m.box(0.3, 6.6, 0, 2.55, 2.2, 2.65, 'dark');
    if (kind === 'archer' || kind === 'bowman') {
      m.rings(0, 0, [[7.4, 1.7, 1.65], [9.7, 0, 0, -1]], 5, fabric);
      m.beam([1.3, 2.2, 1.6], [3.5, 5.1, 1.6], 0.27, 'wood');
      m.beam([3.5, 5.1, 1.6], [2.2, 9, 1.6], 0.27, 'wood');
      m.beam([1.3, 2.2, 1.6], [2.2, 9, 1.6], 0.09, 'canvas');
      return m;
    }
    if (kind === 'scout') {
      m.rings(0, 0, [[7.6, 1.9, 1.8], [9.3, 1.75, 1.6], [10.1, 0, 0, -2.4]], 5, fabric);
      m.face([[-0.8, 6.8, -1.6], [-0.8, 6.8, 1.6], [-4.7, 3.6, 1.8], [-4.9, 4, -1.1]], fabric);
      m.beam([1.4, 4, 1.5], [4.8, 6.3, 1.7], 0.35, 'iron');
    } else {
      m.rings(0, 0, [[8, 2.25, 2.05], [8.7, 1.9, 1.75], [10, 0.8, 0.7]], 6, 'iron', 0.2);
      if (heavy) {
        // A broad kite shield and helmet crest distinguish armoured infantry at map scale.
        m.rings(1.1, 1.65, [[1.4, 0.1, 0.15], [3.5, 2.1, 0.6], [7.6, 2.15, 0.65]], 4, fabric);
        m.box(1.1, 3.1, 2.21, 0.65, 4.5, 0.3, 'iron');
        m.beam([-1.6, 10.3, 0], [1, 10.3, 0], 0.65, fabric);
      }
      if (kind === 'swordsman') {
        m.beam([1.8, 3.8, -1.5], [5, 8.5, -1.5], 0.52, 'iron');
        m.box(2.2, 4.4, -1.5, 2.4, 0.58, 0.8, 'wood');
        return m;
      }
      m.beam([1.9, 0.6, -1.6], [2.8, 11.1, -1.4], 0.27, 'wood');
      m.rings(2.8, -1.4, [[11, 0.81, 0.47], [13.3, 0, 0]], 4, 'iron');
    }
    return m;
  }
  function villager(step) {
    const m = new Model();
    for (const z of [-0.65, 0.65])
      m.beam([0, 2.9, z], [Math.sin(step) * (z > 0 ? 0.7 : -0.7), 0.2, z], 0.4, 'timber');
    m.rings(
      0,
      0,
      [
        [2.2, 1.7, 1.4],
        [5.6, 1.25, 1.15],
      ],
      5,
      'blue',
      0.2,
    );
    m.box(0, 5.5, 0, 1.9, 2, 1.7, 'skin');
    m.rings(
      0,
      0,
      [
        [7.1, 2.1, 2],
        [7.5, 1.5, 1.4],
        [8.2, 1, 1],
      ],
      6,
      'wood',
    );
    return m;
  }
  function tree(seed, variant, form) {
    const m = new Model(),
      h = 25 + (seed % 12),
      w = h * (0.232 + (seed % 4) * 0.012),
      a = seed * 0.8;
    m.rings(
      0,
      0,
      [
        [0, 1.15, 1.05],
        [h * 0.48, 0.84, 0.8],
      ],
      5,
      'timber',
      a,
    );
    if (form === 'grove') {
      const crown = (x, z, y, k, mat, tilt) =>
        m.rings(
          x,
          z,
          [
            [y, w * 0.64 * k, w * 0.59 * k],
            [y + 7 * k, w * k, w * 0.93 * k],
            [y + 13 * k, w * 0.65 * k, w * 0.58 * k, 1, -1],
            [y + 16.5 * k, w * 0.14 * k, w * 0.17 * k, 2, -1],
          ],
          6,
          mat,
          tilt,
        );
      crown(-2, 0.5, h * 0.25, 1.1, variant, a);
      crown(3, -1.8, h * 0.47, 0.96, variant === 'pine' ? 'leaf' : 'leafLight', a + 0.45);
    } else if (form === 'tree') {
      // Angular broadleaf crowns with an exposed trunk and an off-centre peak.
      const lean = (seed % 5 - 2) * 0.52;
      m.rings(0, 0, [
        [h * 0.22, w * 0.48, w * 0.42],
        [h * 0.41, w * 1.15, w],
        [h * 0.71, w * 0.77, w * 0.73, lean, -0.8],
        [h * 0.96, 0, 0, lean * 2 + 0.8, -0.4],
      ], 6, variant, a);
    } else {
      m.rings(
        0,
        0,
        [
          [h * 0.13, w * 0.72, w * 0.68],
          [h * 0.24, w, w * 0.9],
          [h * 0.61, w * 0.47, w * 0.48, 0.35, 0],
          [h * 0.75, 0, 0, 0.8, -0.5],
        ],
        5,
        variant,
        a,
      );
      m.rings(
        0,
        0,
        [
          [h * 0.44, w * 0.78, w * 0.72],
          [h * 0.54, w * 0.68, w * 0.62, 0.5, 0],
          [h, 0, 0, 1.45, -0.5],
        ],
        5,
        'leafLight',
        a + 0.11,
      );
    }
    return m;
  }
  function rock(seed) {
    const m = new Model(),
      a = seed * 0.78;
    m.rings(
      0,
      0,
      [
        [0, 8, 6],
        [3.6, 9, 6.4],
        [10, 4.3, 3.1, 2, -1],
        [11.5, 1.4, 1, 2.8, -0.7],
      ],
      5,
      ['cliff', 'cliffDark', 'cliff'],
      a,
      'ledge',
    );
    return m;
  }
  function rand(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  const cache = new Map();
  function asset(name, level = 1, frame = 0) {
    const key = name + '/' + level + '/' + frame;
    if (!cache.has(key)) {
      const build = {
        castle: keep,
        hall: () => {
          const m = house(2);
          m.box(-6, 0, -4, 10, 14, 10, 'stoneCool');
          roof(m, -6, 14, -4, 12, 12, 7, 'slate');
          flag(m, -6, 20, -4, 9);
          return m;
        },
        house,
        tower,
        mill,
        windmill: mill,
        field: () => {
          const m = new Model();
          m.box(0, 0, 0, 20, 0.5, 15, 'soil');
          for (let x = -7.5; x <= 7.5; x += 3.75)
            m.box(x, 0.5, 0, 2.5, 2.5, 13.5, 'crop', 'wheat');
          for (const x of [-10, 10]) m.box(x, 0, 8, 0.9, 3.1, 1, 'wood');
          m.box(0, 2.1, 8, 20, 0.7, 0.7, 'wood');
          return m;
        },
        barracks,
        archery: level => {
          const m = house(level);
          for (const x of level === 1 ? [13] : [13, 20]) {
            m.box(x, 0, 2, 1, 7, 1, 'timber');
            m.box(x, 4, 2, 5.8, 5.8, 1, 'canvas');
            m.box(x, 5.8, 2.6, 2.3, 2.3, 0.3, 'scarlet');
          }
          return m;
        },
        wall: gate,
        rider: () => rider((frame * tau) / 8),
        villager: () => villager((frame * tau) / 8),
        sail: () => sails((frame * tau) / 48),
        tree: () => tree(frame, ['pine', 'leaf', 'leafLight'][level - 1], name),
        spruce: () => tree(frame, ['pine', 'leaf', 'leafLight'][level - 1], name),
        grove: () => tree(frame, ['pine', 'leaf', 'leafLight'][level - 1], name),
        rock: () => rock(frame),
      };
      cache.set(key, build[name] ? build[name](level) : soldier(name, (frame * tau) / 8));
    }
    return cache.get(key);
  }
  T.art3d = {
    Model,
    asset,
    palette,
    sunlight,
    lightBand,
    project,
    rand,
    depth,
    lift,
    tau,
    unit,
    cross,
    roof,
    flag,
  };
})();
