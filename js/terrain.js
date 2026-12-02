(() => {
  const T = window.Tidewatch;
  const depth = 0.66, verticalScale = Math.sqrt(1 - depth * depth);
  const cache = new WeakMap();
  // Ear clipping preserves the actual concave shoreline used by navigation.
  function surface(model, outline, height, material) {
    const pts = outline.filter(
      (v, i) => !i || Math.hypot(v[0] - outline[i - 1][0], v[1] - outline[i - 1][1]) > 0.01,
    );
    const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const sign =
      pts.reduce(
        (sum, p, i) => sum + p[0] * pts[(i + 1) % pts.length][1] - p[1] * pts[(i + 1) % pts.length][0],
        0,
      ) > 0
        ? 1
        : -1;
    const indices = pts.map((_, i) => i);
    while (indices.length > 2) {
      let clipped = false;
      for (let i = 0; i < indices.length; i++) {
        const a = indices[(i + indices.length - 1) % indices.length],
          b = indices[i],
          c = indices[(i + 1) % indices.length];
        if (Math.abs(area(pts[a], pts[b], pts[c])) < 0.00001) {
          indices.splice(i, 1);
          clipped = true;
          break;
        }
        if (sign * area(pts[a], pts[b], pts[c]) <= 0) continue;
        const inside = indices.some(
          (k) =>
            k !== a &&
            k !== b &&
            k !== c &&
            sign * area(pts[a], pts[b], pts[k]) >= -0.001 &&
            sign * area(pts[b], pts[c], pts[k]) >= -0.001 &&
            sign * area(pts[c], pts[a], pts[k]) >= -0.001,
        );
        if (inside) continue;
        const triangle = (sign > 0 ? [a, c, b] : [a, b, c]).map((k) => [
          pts[k][0],
          height,
          pts[k][1] / depth,
        ]);
        model.face(triangle, material);
        indices.splice(i, 1);
        clipped = true;
        break;
      }
      if (!clipped) break;
    }
  }
  // Triangles are indexed both on the map and in the orthographic view. A click on
  // a crest and a rider standing there then use exactly the same surface.
  function terrainSampler(faces, projected) {
    const columns = new Map();
    for (const { points } of faces) {
      const [[ax, ah, az], [bx, bh, bz], [cx, ch, cz]] = points;
      const lift = projected ? verticalScale : 0;
      const ay = az * depth - ah * lift, by = bz * depth - bh * lift, cy = cz * depth - ch * lift;
      const dx = bx - ax, dy = by - ay, ex = cx - ax, ey = cy - ay;
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 0.00001) continue;
      const triangle = { ax, ay, ah, dx, dy, ex, ey, det, dh: bh - ah, eh: ch - ah,
        low: Math.min(ay, by, cy), high: Math.max(ay, by, cy) };
      const end = Math.floor(Math.max(ax, bx, cx) / 32);
      for (let i = Math.floor(Math.min(ax, bx, cx) / 32); i <= end; i++) {
        if (!columns.has(i)) columns.set(i, []);
        columns.get(i).push(triangle);
      }
    }
    return (x, y) => {
      let height = 0;
      const column = columns.get(Math.floor(x / 32));
      if (!column) return height;
      for (const t of column) {
        if (y < t.low || y > t.high) continue;
        const rx = x - t.ax, ry = y - t.ay;
        const u = (rx * t.ey - ry * t.ex) / t.det, v = (t.dx * ry - t.dy * rx) / t.det;
        if (u >= -0.00001 && v >= -0.00001 && u + v <= 1.00001)
          height = Math.max(height, t.ah + u * t.dh + v * t.eh);
      }
      return height;
    };
  }

  T.groundSurface = surface;
  T.terrain = stage => {
    if (cache.has(stage)) return cache.get(stage);
    const faces = [];
    const mesh = { face(points, material) { faces.push({ points, material }); } };
    for (const { h, rim, cap = 'meadow' } of stage.plateaus) {
      surface(mesh, rim, h, cap);
      const rings = rim.map(([x, y, run = 5], i) => {
        const prev = rim[(i + rim.length - 1) % rim.length], next = rim[(i + 1) % rim.length];
        const dx = next[0] - prev[0], dz = (next[1] - prev[1]) / depth;
        const length = Math.hypot(dx, dz), nx = dz / length, nz = -dx / length;
        const point = (out, height) => [x + nx * out, height, y / depth + nz * out];
        const seam = 0.26 + 0.14 * Math.sin(x * 0.13 + y * 0.17);
        return [point(0, h), point(run * 0.19, h * (0.91 - seam * 0.32)),
          point(run * (0.31 + seam * 0.4), h * seam), point(run * 0.77, h * seam * 0.83), point(run, 0)];
      });
      rings.forEach((row, i) => {
        const j = (i + 1) % rings.length, next = rings[j];
        const ramp = (rim[i][2] || 5) + (rim[j][2] || 5) >= 25;
        const bands = ramp ? ['meadow', 'grass', 'grass', 'patch'] : ['ledge', 'cliff', 'cliffDark', 'cliffDark'];
        for (let k = 0; k < bands.length; k++) {
          mesh.face([row[k], next[k], row[k + 1]], bands[k]);
          mesh.face([next[k], next[k + 1], row[k + 1]], bands[k]);
        }
      });
    }
    const order = f => f.points.reduce((sum, p) => sum + p[2] * verticalScale + p[1] * depth, 0);
    faces.sort((a, b) => order(a) - order(b));
    const terrain = { faces, heightAt: terrainSampler(faces, false), pickedHeight: terrainSampler(faces, true) };
    cache.set(stage, terrain);
    return terrain;
  };
  // A cell belongs to the riding ground only if it connects to the keep.
  // Record both directions of each edge so anything the rider enters has an exit.
  const ridingMaps = new WeakMap();
  T.ridingGround = stage => {
    if (ridingMaps.has(stage)) return ridingMaps.get(stage);
    const size = 4, rowSize = size * depth;
    const left = Math.min(...stage.coast.map(p => p[0])) - size;
    const top = Math.min(...stage.coast.map(p => p[1])) - rowSize;
    const cols = Math.ceil((Math.max(...stage.coast.map(p => p[0])) - left) / size) + 2;
    const rows = Math.ceil((Math.max(...stage.coast.map(p => p[1])) - top) / rowSize) + 2;
    const count = cols * rows;
    const cell = (x, y) => {
      const i = Math.floor((x - left) / size), j = Math.floor((y - top) / rowSize);
      return i >= 0 && i < cols && j >= 0 && j < rows ? j * cols + i : -1;
    };
    const point = i => ({ x: left + (i % cols + 0.5) * size, y: top + (Math.floor(i / cols) + 0.5) * rowSize });
    const { heightAt } = T.terrain(stage);
    const heights = new Float32Array(count).fill(NaN);
    const edges = new Uint8Array(count), reached = new Uint8Array(count);
    const offsets = [1, cols, -1, -cols];
    for (let i = 0; i < count; i++) {
      const { x, y } = point(i);
      if (!T.onLand(stage, x, y) || ![-1,1].every(sign =>
        T.onLand(stage, x + sign * size / 2, y) && T.onLand(stage, x, y + sign * rowSize / 2))) continue;
      heights[i] = heightAt(x, y);
      for (const d of [0, 1]) {
        const j = i - offsets[d];
        if (!Number.isFinite(heights[j])) continue;
        const middle = heightAt(x - (d === 0 ? size / 2 : 0), y - (d === 1 ? rowSize / 2 : 0));
        if (Math.max(Math.abs(heights[i] - middle), Math.abs(heights[j] - middle)) > size * 0.65) continue;
        edges[j] |= 1 << d;
        edges[i] |= 1 << (d + 2);
      }
    }
    const queue = new Int32Array(count), parent = new Int32Array(count);
    function flood(start, end) {
      parent.fill(-1);
      queue[0] = start;
      parent[start] = start;
      let tail = 1;
      for (let head = 0; head < tail; head++) {
        const i = queue[head];
        if (i === end) break;
        for (let d = 0; d < 4; d++) {
          const j = i + offsets[d];
          if (!(edges[i] & (1 << d)) || parent[j] !== -1) continue;
          parent[j] = i;
          queue[tail++] = j;
        }
      }
      return tail;
    }
    const connected = flood(cell(stage.keep.x, stage.keep.y), -1);
    for (let i = 0; i < connected; i++) reached[queue[i]] = 1;
    const contains = (x, y) => reached[cell(x, y)] === 1;
    function closest(x, y) {
      if (contains(x, y)) return { x, y };
      const col = Math.min(cols - 1, Math.max(0, Math.floor((x - left) / size)));
      const row = Math.min(rows - 1, Math.max(0, Math.floor((y - top) / rowSize)));
      let best = Infinity, bestCell = cell(stage.keep.x, stage.keep.y);
      function consider(i, j) {
        if (i < 0 || i >= cols || j < 0 || j >= rows || !reached[j * cols + i]) return;
        const p = point(j * cols + i);
        const dist = (p.x - x) ** 2 + ((p.y - y) / depth) ** 2;
        if (dist < best) { best = dist; bestCell = j * cols + i; }
      }
      for (let r = 0; r < Math.max(rows, cols) && (Math.max(0, r - 1) * size) ** 2 <= best; r++) {
        for (let i = col - r; i <= col + r; i++) {
          consider(i, row - r);
          if (r) consider(i, row + r);
        }
        for (let j = row - r + 1; j < row + r; j++) {
          consider(col - r, j);
          consider(col + r, j);
        }
      }
      return point(bestCell);
    }
    // Traverse every crossed cell boundary, even for a long galloping frame.
    function clear(a, b) {
      let i = cell(a.x, a.y);
      const end = cell(b.x, b.y);
      if (!reached[i] || !reached[end]) return false;
      const dx = (b.x - a.x) / size, dy = (b.y - a.y) / rowSize;
      const stepX = dx > 0 ? 0 : 2, stepY = dy > 0 ? 1 : 3;
      const intervalX = dx ? 1 / Math.abs(dx) : Infinity;
      const intervalY = dy ? 1 / Math.abs(dy) : Infinity;
      const startX = (a.x - left) / size, startY = (a.y - top) / rowSize;
      let tx = dx ? ((dx > 0 ? Math.floor(startX) + 1 : Math.floor(startX)) - startX) / dx : Infinity;
      let ty = dy ? ((dy > 0 ? Math.floor(startY) + 1 : Math.floor(startY)) - startY) / dy : Infinity;
      while (i !== end) {
        const across = i % cols !== end % cols, down = Math.floor(i / cols) !== Math.floor(end / cols);
        if (across && down && Math.abs(tx - ty) < 1e-10) {
          const horizontal = offsets[stepX], vertical = offsets[stepY];
          if (!(edges[i] & (1 << stepX)) || !(edges[i] & (1 << stepY)) ||
              !(edges[i + horizontal] & (1 << stepY)) || !(edges[i + vertical] & (1 << stepX))) return false;
          i += horizontal + vertical;
          tx += intervalX; ty += intervalY;
        } else if (across && (!down || tx < ty)) {
          if (!(edges[i] & (1 << stepX))) return false;
          i += offsets[stepX]; tx += intervalX;
        } else {
          if (!(edges[i] & (1 << stepY))) return false;
          i += offsets[stepY]; ty += intervalY;
        }
      }
      return true;
    }
    function route(from, to) {
      const start = cell(from.x, from.y), end = cell(to.x, to.y);
      if (!reached[start] || !reached[end]) return [];
      flood(start, end);
      const steps = [to];
      for (let i = end; i !== start; i = parent[i]) steps.push(point(i));
      steps.push(point(start));
      steps.reverse();
      const turns = [];
      let anchor = from;
      for (let i = 1; i < steps.length; i++) {
        if (!clear(anchor, steps[i])) {
          anchor = steps[i - 1];
          turns.push(anchor);
        }
      }
      return [...turns, to];
    }
    const navigation = { contains, closest, clear, route };
    ridingMaps.set(stage, navigation);
    return navigation;
  };
})();
