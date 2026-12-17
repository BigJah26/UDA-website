/* ============================================================
   Home page: the flight through the dragon ring.
   Scrolling moves the camera forward and lands on the top three clans.
   Uses getGlory, fmtNum, COMING_SOON and cleanName from script.js.
   ============================================================ */

(() => {
  const flight = document.getElementById('flight');
  if (!flight) return;
  const stage = flight.querySelector('.stage');
  const intro = flight.querySelector('.intro');
  const arrival = flight.querySelector('.arrival');

  /* ---------- stars and trees ---------- */
  // A fixed "random" sequence, so the sky and trees look the same on every visit.
  let seed = 7;
  const rand = (from, to) => { seed = (seed * 16807) % 2147483647; return from + (seed / 2147483647) * (to - from); };

  const sky = document.getElementById('stars');
  const count = window.innerWidth < 760 ? 40 : 100;
  for (let i = 0; i < count && sky.childElementCount < count; i++) {
    const s = document.createElement('span');
    const glint = i % 14 === 0;
    s.className = glint ? 'star glint' : 'star';
    s.style.cssText = `left:${rand(0, 100)}%;top:${rand(0, 100)}%;--s:${(glint ? rand(2.5, 3.5) : rand(1, 2.6)).toFixed(1)}px;`
      + `--d:${rand(1.2, 3.6).toFixed(2)}s;--dl:-${rand(0, 4).toFixed(2)}s`;
    sky.appendChild(s);
  }

  // [how far in from the edge, height, picture]; far trees first so near ones sit on top
  const GROVE = [['22%', '66%', 'pine-far'], ['52%', '44%', 'pine-far'], ['2%', '100%', 'pine-1'],
                 ['30%', '54%', 'pine-2'], ['68%', '30%', 'pine-2'], ['12%', '74%', 'pine-1']];
  flight.querySelectorAll('.grove').forEach(grove => {
    if (grove.childElementCount) return;
    grove.innerHTML = GROVE.map(([x, h, pic]) =>
      `<img class="tree" src="${pic}.webp?v=19" width="480" height="960" alt="" style="--x:${x};--h:${h};--d:${rand(2.8, 4.6).toFixed(2)}s;--dl:-${rand(0, 4).toFixed(2)}s">`
    ).join('');
  });

  /* ---------- the banners ---------- */
  const list = document.getElementById('banners');
  const note = document.getElementById('arena-note');

  getGlory().then(({ rows, live }) => {
    const top = rows.slice(0, 3);
    if (!live) { note.textContent = "The standings can't be loaded right now. Please check back soon."; return; }
    if (!top.length) { note.textContent = COMING_SOON; return; }
    note.hidden = true;
    top.forEach((r, i) => {
      const li = document.createElement('li');
      li.className = 'banner p' + (i + 1);
      li.innerHTML = `<div class="banner-cloth"><span class="banner-rank">${i + 1}</span><a class="banner-name"></a>
        <span class="banner-score"><span class="glory"></span><small>Glory</small></span></div>`;
      li.querySelector('.banner-name').textContent = cleanName(r.name);
      if (r.key) li.querySelector('.banner-name').href = 'clan.html?c=' + encodeURIComponent(r.key);
      li.querySelector('.glory').textContent = fmtNum(r.glory);
      list.appendChild(li);
    });
  });

  /* ---------- the flight ---------- */
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  let live = false, frame = 0, unpinned = false;
  let at = 0, mx = 0, my = 0, tx = 0, ty = 0;   // eased values and pointer targets

  const clamp = v => Math.min(1, Math.max(0, v));
  const span = (v, from, to) => clamp((v - from) / (to - from));
  const distance = () => flight.offsetHeight - stage.offsetHeight;
  const target = () => clamp((stage.getBoundingClientRect().top - flight.getBoundingClientRect().top) / distance());

  // Only touch a value when it changes: each change makes the browser restyle the whole hero
  const shown = {};
  function put(name, value) {
    if (shown[name] === value) return;
    shown[name] = value;
    flight.style.setProperty(name, value);
  }
  function draw() {
    put('--go', span(at, 0.04, 0.30).toFixed(3));
    put('--pass', span(at, 0.10, 0.58).toFixed(3));
    put('--land', span(at, 0.22, 0.80).toFixed(3));
    put('--mx', mx.toFixed(3));
    put('--my', my.toFixed(3));
    // keep invisible buttons out of reach of clicks and the keyboard
    if (intro.inert !== at > 0.22) intro.inert = at > 0.22;
    if (arrival.inert !== at < 0.58) arrival.inert = at < 0.58;
  }

  // If the browser won't keep the stage pinned while the hero scrolls, fall back to the plain stacked layout
  // instead of leaving an empty gap under it.
  function pinWorks() {
    const f = flight.getBoundingClientRect(), s = stage.getBoundingClientRect();
    const inside = f.top < -60 && f.bottom > window.innerHeight + 60;
    return !inside || s.top > -40;   // a pinned stage stays on screen under the top bar
  }

  function tick() {
    frame = 0;
    if (!live) return;
    if (!pinWorks()) { unpinned = true; setMode(); return; }
    const goal = target();
    at += (goal - at) * 0.14;
    mx += (tx - mx) * 0.08;
    my += (ty - my) * 0.08;
    const moving = Math.abs(goal - at) > 0.0005 || Math.abs(tx - mx) > 0.002 || Math.abs(ty - my) > 0.002;
    if (!moving) { at = goal; mx = tx; my = ty; }
    draw();
    if (moving) wake();
  }
  function wake() { if (live && !frame) frame = requestAnimationFrame(tick); }

  function setMode() {
    live = !unpinned && !still.matches && window.innerHeight >= 560;
    flight.classList.toggle('live', live);
    if (live) { at = target(); draw(); return; }
    ['--go', '--pass', '--land', '--mx', '--my'].forEach(p => { flight.style.removeProperty(p); delete shown[p]; });
    intro.inert = arrival.inert = false;
  }

  // Pause the hero while it's off screen
  new IntersectionObserver(([e]) => flight.classList.toggle('asleep', !e.isIntersecting)).observe(flight);

  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', () => { setMode(); wake(); });
  still.addEventListener('change', setMode);
  if (finePointer) {
    stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width * 2 - 1;
      ty = (e.clientY - r.top) / r.height * 2 - 1;
      wake();
    });
    stage.addEventListener('pointerleave', () => { tx = ty = 0; wake(); });
  }

  document.getElementById('enter').addEventListener('click', () => {
    window.scrollTo({ top: flight.offsetTop + distance() * 0.9, behavior: 'smooth' });
  });

  setMode();
})();
