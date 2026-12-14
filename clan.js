/* ============================================================
   Clan page: one clan's Glory, rank and Honor over time.
   Reads Herald's /clan?c=<key>. Uses HERALD, fmtNum, fmtChange, changeClass,
   fmtUpdated and cleanName from script.js.
   ============================================================ */

(() => {
  const key = new URLSearchParams(location.search).get('c') || '';
  const $ = id => document.getElementById(id);
  const msg = $('clan-msg');

  function fail(text) {
    $('clan-name').textContent = 'Clan';
    $('clan-sub').textContent = '';
    msg.textContent = text;
    msg.hidden = false;
  }

  if (!key) { fail('Pick a clan on the leaderboard to see its page.'); return; }

  fetch(HERALD + '/clan?c=' + encodeURIComponent(key))
    .then(res => res.status === 404 ? null : res.ok ? res.json() : Promise.reject(res.status))
    .then(data => data ? show(data) : fail("That clan isn't on the Glory standings right now."))
    .catch(() => fail("The clan can't be loaded right now. Please check back soon."));

  const SVG = 'http://www.w3.org/2000/svg';
  const LINE = '#2fb47e';       // validated against the chart surface (dark): lightness band + 3:1 contrast
  const SURFACE = '#0a2c28';

  const shortDate = iso => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const longDate = iso => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' });

  function show(d) {
    const c = d.clan;
    const name = cleanName(c.name);
    document.title = name + ' | United Dueling Amity';
    $('clan-name').textContent = name;
    $('clan-sub').textContent = fmtUpdated(d.updated) || 'Official Dueling Grounds stats';
    $('s-rank').textContent = '#' + c.rank;
    $('s-rank-sub').textContent = 'of ' + d.total + ' clans';
    $('s-glory').textContent = fmtNum(c.glory);
    const gs = $('s-glory-sub');
    gs.innerHTML = '<span></span> since the last update';
    gs.firstChild.className = changeClass(c.change);
    gs.firstChild.textContent = fmtChange(c.change);
    if (c.change === null || c.change === undefined) gs.textContent = 'New this update';
    $('s-honor').textContent = fmtNum(c.honor) + '%';
    $('s-region').textContent = c.region || '—';
    $('s-tag').textContent = c.tag ? 'Tag [' + c.tag + ']' : '';
    $('clan-body').hidden = false;

    const h = d.history;
    $('glory-hint').textContent = h.length < 2
      ? 'This is the first update with this clan. The line grows with every new update.'
      : h.length + ' updates, from ' + longDate(h[0].at) + ' to ' + longDate(h[h.length - 1].at) + '.';

    const glory = { el: $('glory-chart'), points: h, value: p => p.glory, label: 'Glory',
                    fmt: v => fmtNum(v), invert: false };
    const rank = { el: $('rank-chart'), points: h, value: p => p.rank, label: 'Rank',
                   fmt: v => '#' + v, invert: true, max: Math.max(...h.map(p => p.of)) };
    const draw = () => { lineChart(glory); lineChart(rank); };
    draw();
    let t;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 120); });

    // The table view: every update, newest first
    const body = $('history-body');
    body.innerHTML = '';
    [...h].reverse().forEach((p, i, rows) => {
      const older = rows[i + 1];
      const tr = document.createElement('tr');
      tr.innerHTML = '<td></td><td class="score"></td><td class="score"><span></span></td><td class="score"></td><td class="score honor wide-only"></td>';
      const td = tr.children;
      td[0].textContent = longDate(p.at);
      td[1].textContent = fmtNum(p.glory);
      const ch = older ? p.glory - older.glory : null;
      td[2].firstChild.className = changeClass(ch);
      td[2].firstChild.textContent = older ? fmtChange(ch) : 'First';
      if (!older) td[2].firstChild.className = 'chg';
      td[3].textContent = '#' + p.rank + ' of ' + p.of;
      td[4].textContent = fmtNum(p.honor) + '%';
      body.appendChild(tr);
    });
  }

  // Round tick steps: 1, 2, 2.5, 5 x 10^n
  function niceTicks(lo, hi, count) {
    if (lo === hi) { const pad = Math.max(10, Math.abs(lo) * 0.1); lo -= pad; hi += pad; }
    const raw = (hi - lo) / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = Math.max(1, [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw));  // Glory is whole numbers
    const ticks = [];
    for (let v = Math.floor(lo / step) * step; v <= hi + step * 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
    if (ticks[ticks.length - 1] < hi) ticks.push(ticks[ticks.length - 1] + step);
    return ticks;
  }

  function node(tag, attrs, parent) {
    const n = document.createElementNS(SVG, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function lineChart(cfg) {
    const { el, points, value, fmt, invert } = cfg;
    el.innerHTML = '';
    const W = Math.max(280, el.clientWidth), H = W < 520 ? 210 : 260;
    const m = { top: 18, right: W < 520 ? 52 : 64, bottom: 30, left: W < 520 ? 46 : 58 };
    const pw = W - m.left - m.right, ph = H - m.top - m.bottom;

    let ticks;
    if (invert) {  // rank: whole numbers, #1 at the top
      const max = Math.max(cfg.max || 1, ...points.map(value));
      const step = Math.max(1, Math.ceil((max - 1) / 4));
      ticks = [];
      for (let v = 1; v <= max; v += step) ticks.push(v);
      if (ticks[ticks.length - 1] !== max) ticks.push(max);
    } else {
      const vals = points.map(value);
      ticks = niceTicks(Math.min(...vals), Math.max(...vals), 4);
    }
    const lo = Math.min(...ticks), hi = Math.max(...ticks);
    const y = v => invert
      ? m.top + (hi === lo ? ph / 2 : (v - lo) / (hi - lo) * ph)
      : m.top + ph - (hi === lo ? ph / 2 : (v - lo) / (hi - lo) * ph);

    const times = points.map(p => new Date(p.at).getTime());
    const t0 = Math.min(...times), t1 = Math.max(...times);
    const x = i => points.length < 2 ? m.left + pw / 2 : m.left + (times[i] - t0) / (t1 - t0 || 1) * pw;

    const svg = node('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img',
                              'aria-label': `${cfg.label} over time. The full numbers are in the table below.` }, el);

    // recessive grid and y axis labels
    ticks.forEach(v => {
      node('line', { x1: m.left, x2: m.left + pw, y1: y(v), y2: y(v), class: 'grid' }, svg);
      const t = node('text', { x: m.left - 10, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }, svg);
      t.textContent = invert ? '#' + v : fmtNum(v);
    });

    // x axis: a few dates, never overlapping
    const maxLabels = Math.max(2, Math.floor(pw / 80));
    const every = Math.max(1, Math.ceil(points.length / maxLabels));
    points.forEach((p, i) => {
      if (i % every && i !== points.length - 1) return;
      if (i !== points.length - 1 && points.length - 1 - i < every && i !== 0) return;
      const t = node('text', { x: x(i), y: H - 8, 'text-anchor': points.length < 2 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle', class: 'axis' }, svg);
      t.textContent = shortDate(p.at);
    });

    // the line, then the dots with a surface ring
    if (points.length > 1) {
      node('path', { d: points.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(value(p)).toFixed(1)).join(' '),
                     fill: 'none', stroke: LINE, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    }
    const dots = points.map((p, i) => node('circle', { cx: x(i), cy: y(value(p)), r: 4, fill: LINE, stroke: SURFACE, 'stroke-width': 2 }, svg));

    // the latest value, labeled at the end of the line
    const last = points.length - 1;
    const endLabel = node('text', { x: x(last) + 10, y: y(value(points[last])) + 4, class: 'end-label' }, svg);
    endLabel.textContent = fmt(value(points[last]));

    // hover and keyboard: crosshair snaps to the nearest update
    const cross = node('line', { y1: m.top, y2: m.top + ph, class: 'crosshair', visibility: 'hidden' }, svg);
    const hit = node('rect', { x: m.left - 12, y: 0, width: pw + 24, height: H, fill: 'transparent' }, svg);
    const tip = document.createElement('div');
    tip.className = 'chart-tip';
    tip.hidden = true;
    el.appendChild(tip);
    el.tabIndex = 0;
    let at = -1;

    function focusOn(i) {
      at = Math.max(0, Math.min(last, i));
      const p = points[at];
      cross.setAttribute('x1', x(at)); cross.setAttribute('x2', x(at));
      cross.setAttribute('visibility', 'visible');
      dots.forEach((d, j) => d.setAttribute('r', j === at ? 6 : 4));
      tip.innerHTML = '<span class="tip-date"></span><span class="tip-row"><span class="tip-key"></span><strong></strong> <span class="tip-name"></span></span><span class="tip-extra"></span>';
      tip.querySelector('.tip-date').textContent = longDate(p.at);
      tip.querySelector('.tip-key').style.background = LINE;
      tip.querySelector('strong').textContent = fmt(value(p));
      tip.querySelector('.tip-name').textContent = invert ? 'of ' + p.of : 'Glory';
      const prev = points[at - 1];
      const extra = tip.querySelector('.tip-extra');
      if (!invert && prev) extra.textContent = fmtChange(p.glory - prev.glory) + ' since ' + shortDate(prev.at);
      else if (invert) extra.textContent = 'Honor ' + fmtNum(p.honor) + '%';
      else extra.remove();
      tip.hidden = false;
      const px = x(at) / W * el.clientWidth;
      const left = Math.min(Math.max(px - tip.offsetWidth / 2, 0), el.clientWidth - tip.offsetWidth);
      tip.style.left = left + 'px';
      tip.style.top = Math.max(0, y(value(p)) / H * el.clientHeight - tip.offsetHeight - 14) + 'px';
    }
    function clear() {
      at = -1;
      cross.setAttribute('visibility', 'hidden');
      dots.forEach(d => d.setAttribute('r', 4));
      tip.hidden = true;
    }
    function nearest(evt) {
      const r = svg.getBoundingClientRect();
      const px = (evt.clientX - r.left) / r.width * W;
      let best = 0;
      points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
      return best;
    }
    hit.addEventListener('pointermove', e => focusOn(nearest(e)));
    hit.addEventListener('pointerdown', e => focusOn(nearest(e)));
    hit.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') clear(); });
    el.onfocus = () => focusOn(at < 0 ? last : at);
    el.onblur = clear;
    el.onkeydown = e => {
      if (e.key === 'ArrowLeft') { focusOn(at - 1); e.preventDefault(); }
      if (e.key === 'ArrowRight') { focusOn(at + 1); e.preventDefault(); }
      if (e.key === 'Escape') el.blur();
    };
  }
})();
