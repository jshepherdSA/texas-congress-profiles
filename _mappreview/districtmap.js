/* districtmap.js — standalone contextual district map.
   Plain ES module. Requires global `d3` (load d3.min.js before this).
   Reads only from data/geo/. */

const VB_W = 1600, VB_H = 1000;          // 16:10 viewBox
const DIAG = Math.hypot(VB_W, VB_H);      // frame diagonal, in viewBox units
const EDGE_REACH = 0.60;                  // FIX 2: max reach beyond the frame
const PAD = 14;                           // label inset from frame edge
const FONT_CITY = 27, FONT_COUNTY = 23, FONT_HWY = 22, FONT_DIST = 30;

const _cache = new Map();
function getJSON(path) {
  if (!_cache.has(path)) {
    _cache.set(path, fetch(path).then(r => {
      if (!r.ok) throw new Error(path + ' HTTP ' + r.status);
      return r.json();
    }));
  }
  return _cache.get(path);
}

const _chamber = new Map();
function loadChamber(root, folder, total) {
  if (!_chamber.has(folder)) {
    const run = async () => {
      const out = [];
      for (let i = 1; i <= total; i += 25) {           // chunked, not 150 at once
        const batch = [];
        for (let n = i; n < i + 25 && n <= total; n++) {
          batch.push(getJSON(`${root}/${folder}/${n}.json`));
        }
        out.push(...await Promise.all(batch));
      }
      return out;
    };
    _chamber.set(folder, run());
  }
  return _chamber.get(folder);
}

/* ---- mercator helpers, for correcting the frame to 16:10 ---------------- */
const myy = lat => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const inv = y => ((Math.atan(Math.exp(y)) - Math.PI / 4) * 360) / Math.PI;

function buildFrame(bbox, expand) {
  let [w, s, e, n] = bbox;
  const dx = (e - w) * expand, dy = (n - s) * expand;
  w -= dx; e += dx; s -= dy; n += dy;
  // Match the 16:10 viewport in *projected* space so the frame fills it.
  // Both axes must be in the same units: spherical Mercator uses x = lon in
  // RADIANS and y = ln(tan(pi/4 + lat/2)). Comparing degrees against that y
  // silently inflates the frame by ~57x.
  const R = Math.PI / 180;
  let x0 = w * R, x1 = e * R, y0 = myy(s), y1 = myy(n);
  const target = VB_W / VB_H;
  const aspect = (x1 - x0) / (y1 - y0);
  if (aspect < target) {
    const need = (y1 - y0) * target, mid = (x0 + x1) / 2;
    x0 = mid - need / 2; x1 = mid + need / 2;
    w = x0 / R; e = x1 / R;
  } else {
    const need = (x1 - x0) / target, mid = (y0 + y1) / 2;
    y0 = mid - need / 2; y1 = mid + need / 2;
    s = inv(y0); n = inv(y1);
  }
  // Ring winding matters: d3-geo treats polygons as SPHERICAL, so a ring wound
  // the wrong way describes the whole globe minus the rectangle. Wound the
  // other way, d3.geoBounds returns [[-180,-90],[180,90]] and fitExtent
  // silently leaves the projection at its default scale.
  return {
    bounds: [w, s, e, n],
    feature: {
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon',
        coordinates: [[[w, s], [w, n], [e, n], [e, s], [w, s]]] },
    },
  };
}

const bboxHit = (a, b) =>
  !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);

/* ---- FIX 1: distance from a point to a polygon BOUNDARY ------------------
   Ranking edge candidates by distance to the district centroid buries the big
   enclosing city behind nearby suburbs. Measuring to the district's boundary
   instead pulls it forward. Longitude is scaled by cos(lat) so the two axes
   are comparable. */
function makeGeoDist(midLat) {
  const kx = Math.cos((midLat * Math.PI) / 180);
  const d2 = (a, b) => Math.hypot((a[0] - b[0]) * kx, a[1] - b[1]);
  const seg = (p, a, b) => {
    const vx = b[0] - a[0], vy = b[1] - a[1];
    const L = vx * vx + vy * vy;
    let t = L ? ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return d2(p, [a[0] + t * vx, a[1] + t * vy]);
  };
  return function toBoundary(pt, g) {
    const rings = g.type === 'Polygon' ? g.coordinates : g.coordinates.flat();
    let m = Infinity;
    for (const r of rings)
      for (let i = 0; i < r.length - 1; i++) {
        const d = seg(pt, r[i], r[i + 1]);
        if (d < m) m = d;
      }
    return m;
  };
}

/* how far a projected point lies outside the frame rectangle */
const rectDist = p => Math.hypot(
  Math.max(0 - p[0], 0, p[0] - VB_W),
  Math.max(0 - p[1], 0, p[1] - VB_H));

/* ---- FIX 4: TIGER writes interstates as "I- 20" ------------------------- */
const tidyHwy = s => (s || '').replace(/\bI-\s+/g, 'I-').trim();

/* ---- label collision ---------------------------------------------------- */
function makePlacer() {
  const boxes = [];
  const box = (x, y, text, size, anchor) => {
    const w = text.length * size * 0.55, h = size * 1.1;
    const x1 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    return { x1: x1 - 7, y1: y - h * 0.8, x2: x1 + w + 7, y2: y + h * 0.35 };
  };
  const free = b => {
    if (b.x1 < -40 || b.x2 > VB_W + 40 || b.y1 < -20 || b.y2 > VB_H + 20)
      return false;
    for (const p of boxes)
      if (!(b.x2 < p.x1 || b.x1 > p.x2 || b.y2 < p.y1 || b.y1 > p.y2))
        return false;
    return true;
  };
  return {
    test: (x, y, t, s, a) => free(box(x, y, t, s, a)),
    place(x, y, t, s, a) {
      const b = box(x, y, t, s, a);
      if (!free(b)) return false;
      boxes.push(b);
      return true;
    },
    count: () => boxes.length,
    boxes,
  };
}

export async function drawDistrictMap(opts) {
  const root = opts.dataRoot || '../data/geo';
  const folder = opts.chamber === 'Senate' ? 'senate' : 'house';
  const total = opts.chamber === 'Senate' ? 31 : 150;
  const party = opts.party || 'R';

  const [target, state, counties, highways, cities, sibs] = await Promise.all([
    getJSON(`${root}/${folder}/${opts.district}.json`),
    getJSON(`${root}/state-outline.json`),
    getJSON(`${root}/counties.json`),
    getJSON(`${root}/highways.json`),
    getJSON(`${root}/cities.json`),
    loadChamber(root, folder, total),
  ]);

  const frame = buildFrame(target.bbox, 0.075);
  const fb = frame.bounds;

  const proj = d3.geoMercator().fitExtent([[0, 0], [VB_W, VB_H]], frame.feature);
  proj.clipExtent([[0, 0], [VB_W, VB_H]]);   // clips geometry AND lets
  const path = d3.geoPath(proj);             // path.area/measure report *visible* size

  const svg = d3.create('svg')
    .attr('viewBox', `0 0 ${VB_W} ${VB_H}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .attr('class', 'dmap');

  const feat = g => ({ type: 'Feature', geometry: g, properties: {} });

  /* a) frame background */
  svg.append('rect').attr('class', 'dm-bg')
    .attr('width', VB_W).attr('height', VB_H);

  /* b) neighbouring counties */
  const cIn = counties.features
    .map(f => ({ f, a: path.area(feat(f.geometry)) }))
    .filter(o => o.a > 0)
    .sort((a, b) => b.a - a.a);
  svg.append('g').attr('class', 'dm-county')
    .selectAll('path').data(cIn).join('path')
    .attr('d', o => path(feat(o.f.geometry)));

  /* c) sibling districts */
  const sIn = sibs.filter(s => s.district !== target.district &&
                               bboxHit(s.bbox, fb));
  svg.append('g').attr('class', 'dm-sib')
    .selectAll('path').data(sIn).join('path')
    .attr('d', s => path(feat(s.geometry)));

  /* d) target district */
  svg.append('path').attr('class', 'dm-target dm-' + party)
    .attr('d', path(feat(target.geometry)));

  /* e) highways */
  const hIn = highways.features
    .map(f => ({ f, len: path.measure(feat(f.geometry)) }))
    .filter(o => o.len > 0);
  const isI = n => /^I-\s*\d/.test(n || '');
  svg.append('g').attr('class', 'dm-hwy')
    .selectAll('path').data(hIn).join('path')
    .attr('class', o => isI(o.f.name) ? 'dm-i' : 'dm-us')
    .attr('d', o => path(feat(o.f.geometry)));

  /* f) FIX 5: the dot group is created here to hold z-order, but is only
        populated after labelling — a city gets a dot iff it gets a label. */
  const ptG = svg.append('g').attr('class', 'dm-pt');

  /* ---- LABELS ---------------------------------------------------------- */
  const placer = makePlacer();
  const L = svg.append('g').attr('class', 'dm-lab');
  const stats = { county: 0, highway: 0, cityIn: 0, cityEdge: 0, district: 0,
                  edgeDropped: 0, countyNudged: 0 };

  const put = (x, y, text, size, cls, anchor = 'middle') => {
    if (!placer.place(x, y, text, size, anchor)) return false;
    L.append('text').attr('x', x).attr('y', y).attr('class', cls)
      .attr('text-anchor', anchor).attr('font-size', size).text(text);
    return true;
  };

  // 1. target district (highest priority)
  const tc = proj(target.centroid);
  if (tc && put(tc[0], tc[1],
      `${opts.chamber === 'Senate' ? 'SD' : 'HD'} ${target.district}`,
      FONT_DIST, 'dm-l-dist')) stats.district = 1;

  const [cx, cy] = target.centroid;
  const midLat = (target.bbox[1] + target.bbox[3]) / 2;
  const toBoundary = makeGeoDist(midLat);
  const kx = Math.cos((midLat * Math.PI) / 180);
  const centDist = c => Math.hypot((c[0] - cx) * kx, c[1] - cy);

  const pts = cities.features.map((c, i) => {
    const p = proj(c.point);
    return { i, name: c.name, kind: c.kind, xy: p, pt: c.point,
             inFrame: !!p && p[0] >= 0 && p[0] <= VB_W &&
                      p[1] >= 0 && p[1] <= VB_H };
  });

  // in-frame ranking unchanged: proximity to the district centroid
  const incIn = pts.filter(p => p.inFrame && p.kind === 'city')
                   .sort((a, b) => centDist(a.pt) - centDist(b.pt));
  const cdpIn = pts.filter(p => p.inFrame && p.kind === 'cdp')
                   .sort((a, b) => centDist(a.pt) - centDist(b.pt));

  // FIX 1 + FIX 2: edge candidates ranked by distance to the district POLYGON,
  // then filtered to those within EDGE_REACH of the frame diagonal.
  const edgeAll = pts.filter(p => !p.inFrame && p.kind === 'city' && p.xy)
    .map(p => ({ ...p, gd: toBoundary(p.pt, target.geometry),
                 reach: rectDist(p.xy) / DIAG }))
    .sort((a, b) => a.gd - b.gd)
    .slice(0, 8);
  const incOut = edgeAll.filter(p => p.reach <= EDGE_REACH);
  stats.edgeDropped = edgeAll.length - incOut.length;
  stats.edgeCandidates = edgeAll.map(p => ({ name: p.name,
    reach: +p.reach.toFixed(3), kept: p.reach <= EDGE_REACH }));

  const CITY_CAP = 6;
  let cityLabels = 0;
  const labelled = [];                    // FIX 5: dots follow labels

  // 2. incorporated, in frame
  for (const p of incIn) {
    if (cityLabels >= CITY_CAP) break;
    if (put(p.xy[0], p.xy[1] - 12, p.name, FONT_CITY, 'dm-l-city')) {
      cityLabels++; stats.cityIn++; labelled.push(p);
    }
  }
  // 3. incorporated, edge-clamped with an off-frame chevron
  for (const p of incOut) {
    if (cityLabels >= CITY_CAP) break;
    const [px, py] = p.xy;
    const ox = px < 0 ? -px : px > VB_W ? px - VB_W : 0;
    const oy = py < 0 ? -py : py > VB_H ? py - VB_H : 0;
    let x, y, txt, anchor;
    if (ox >= oy) {
      const right = px > VB_W;
      x = right ? VB_W - PAD : PAD;
      y = Math.min(VB_H - PAD, Math.max(PAD + FONT_CITY, py));
      txt = right ? p.name + ' ›' : '‹ ' + p.name;
      anchor = right ? 'end' : 'start';
    } else {
      const bottom = py > VB_H;
      y = bottom ? VB_H - PAD : PAD + FONT_CITY;
      x = Math.min(VB_W - PAD, Math.max(PAD, px));
      txt = bottom ? p.name + ' ⌄' : p.name + ' ⌃';
      anchor = 'middle';
    }
    if (put(x, y, txt, FONT_CITY, 'dm-l-city dm-l-edge', anchor)) {
      cityLabels++; stats.cityEdge++;      // edge cities are off-frame: no dot
    }
  }

  /* 4. counties — FIX 3: nudge before dropping.
        Candidate positions are sampled across the county's *visible* bounds and
        accepted only if they fall inside the county (tested by un-projecting
        back to lon/lat), so a label never escapes its own shape. */
  const topC = cIn.slice(0, 3);
  for (const o of topC) {
    const f = feat(o.f.geometry);
    const txt = o.f.name.toUpperCase();
    const c = path.centroid(f);
    const cands = [];
    if (c && !isNaN(c[0])) cands.push(c);
    const b = path.bounds(f);                       // clipped to the frame
    if (b && isFinite(b[0][0])) {
      const [[x0, y0], [x1, y1]] = b;
      const N = 6;
      for (let i = 1; i < N; i++)
        for (let jj = 1; jj < N; jj++)
          cands.push([x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * jj) / N]);
      if (c && !isNaN(c[0]))
        cands.sort((p, q) => Math.hypot(p[0] - c[0], p[1] - c[1]) -
                             Math.hypot(q[0] - c[0], q[1] - c[1]));
    }
    let done = false;
    for (let k = 0; k < cands.length; k++) {
      const p = cands[k];
      if (p[0] < 0 || p[0] > VB_W || p[1] < 0 || p[1] > VB_H) continue;
      const ll = proj.invert ? proj.invert(p) : null;
      if (!ll || !d3.geoContains(f, ll)) continue;   // must sit inside the county
      if (!placer.test(p[0], p[1], txt, FONT_COUNTY, 'middle')) continue;
      put(p[0], p[1], txt, FONT_COUNTY, 'dm-l-county');
      stats.county++; if (k > 0) stats.countyNudged++;
      done = true; break;
    }
    if (!done) stats.countyDropped = (stats.countyDropped || 0) + 1;
  }

  // 5. highways — up to 3 distinct names, on the longest visible feature
  const byName = new Map();
  for (const o of hIn) {
    const nm = tidyHwy(o.f.name);                    // FIX 4
    if (!nm) continue;
    if (!byName.has(nm) || byName.get(nm).len < o.len) byName.set(nm, o);
  }
  const topH = [...byName.entries()].sort((a, b) => b[1].len - a[1].len).slice(0, 3);
  for (const [nm, o] of topH) {
    const c = path.centroid(feat(o.f.geometry));
    if (!c || isNaN(c[0])) continue;
    if (put(c[0], c[1], nm, FONT_HWY, 'dm-l-hwy')) stats.highway++;
  }

  // 6. cdps — lowest priority, still inside the 6-city cap
  for (const p of cdpIn) {
    if (cityLabels >= CITY_CAP) break;
    if (put(p.xy[0], p.xy[1] - 10, p.name, FONT_CITY - 3, 'dm-l-cdp')) {
      cityLabels++; stats.cityIn++; labelled.push(p);
    }
  }

  // guarantee: never a blank frame
  if (placer.count() === 0 && cIn.length) {
    const o = cIn[0];
    const c = path.centroid(feat(o.f.geometry));
    if (c && !isNaN(c[0])) {
      L.append('text').attr('x', c[0]).attr('y', c[1])
        .attr('class', 'dm-l-county').attr('text-anchor', 'middle')
        .attr('font-size', FONT_COUNTY).text(o.f.name.toUpperCase());
      stats.county++; stats.fallback = true;
    }
  }

  /* FIX 5: dots for labelled cities only */
  ptG.selectAll('circle').data(labelled).join('circle')
    .attr('cx', p => p.xy[0]).attr('cy', p => p.xy[1])
    .attr('r', p => (p.kind === 'city' ? 6 : 4))
    .attr('class', p => 'dm-' + p.kind);
  stats.dots = labelled.length;

  /* ---- locator: Texas outline + dot, bottom-right ----------------------- */
  const LW = 190, LH = 172;
  const g = svg.append('g').attr('class', 'dm-loc')
    .attr('transform', `translate(${VB_W - LW - 18},${VB_H - LH - 18})`);
  g.append('rect').attr('class', 'dm-loc-bg')
    .attr('width', LW).attr('height', LH).attr('rx', 4);
  const lp = d3.geoMercator()
    .fitExtent([[10, 10], [LW - 10, LH - 10]], feat(state.geometry));
  g.append('path').attr('class', 'dm-loc-state')
    .attr('d', d3.geoPath(lp)(feat(state.geometry)));
  const lc = lp(target.centroid);
  g.append('circle').attr('class', 'dm-loc-dot')
    .attr('cx', lc[0]).attr('cy', lc[1]).attr('r', 6);

  return { node: svg.node(), stats };
}
