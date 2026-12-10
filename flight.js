/* ============================================================
   Home page: the flight through the dragon ring.
   Scrolling moves the camera forward and lands on the top three clans.
   Uses getStandings and cleanName from script.js.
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
  const count = window.innerWidth < 760 ? 60 : 130;
  for (let i = 0; i < count && sky.childElementCount < count; i++) {
    const s = document.createElement('span');
    const glint = i % 14 === 0;
    s.className = glint ? 'star glint' : 'star';
    s.style.cssText = `left:${rand(0, 100)}%;top:${rand(0, 100)}%;--s:${(glint ? rand(2.5, 3.5) : rand(1, 2.6)).toFixed(1)}px;`
      + `--d:${rand(1.2, 3.6).toFixed(2)}s;--dl:-${rand(0, 4).toFixed(2)}s`;
    sky.appendChild(s);
  }

  // A pine drawn as tiers of branches, wider toward the ground.
  function pine() {
    const tiers = 8, left = [], right = [];
    for (let i = 1; i <= tiers; i++) {
      const y = 8 + i * 21, w = 7 + i * 5;
      left.push(`${50 - w - rand(0, 5)},${y + rand(-3, 4)}`, `${50 - w * 0.42},${y - 6}`);
      right.unshift(`${50 + w * 0.42},${y - 6}`, `${50 + w + rand(0, 5)},${y + rand(-3, 4)}`);
    }
    return `<polygon points="50,0 ${left.join(' ')} 46,174 46,200 54,200 54,174 ${right.join(' ')}"/>`;
  }
  // [how far in from the edge, height, colour]; far trees first so near ones sit on top
  const GROVE = [['22%', '62%', '#0a3b33'], ['52%', '40%', '#0a3b33'], ['2%', '98%', '#031d19'],
                 ['30%', '50%', '#041f1b'], ['68%', '28%', '#052520'], ['12%', '70%', '#021512']];
  flight.querySelectorAll('.grove').forEach(grove => {
    if (grove.childElementCount) return;
    grove.innerHTML = GROVE.map(([x, h, c]) =>
      `<svg class="tree" viewBox="0 0 100 200" style="--x:${x};--h:${h};--c:${c};--d:${rand(2.6, 4.4).toFixed(2)}s;--dl:-${rand(0, 4).toFixed(2)}s">${pine()}</svg>`
    ).join('');
  });

  /* ---------- the banners ---------- */
  const list = document.getElementById('banners');
  const note = document.getElementById('arena-note');

  getStandings('clans').then(({ rows, live }) => {
    const top = rows.slice(0, 3);
    if (!live) { note.textContent = "The standings can't be loaded right now. Please check back soon."; return; }
    if (!top.length) { note.textContent = "No Banner Points have been awarded yet. The first clan to score hangs its banner here."; return; }
    note.hidden = true;
    top.forEach((r, i) => {
      const li = document.createElement('li');
      li.className = 'banner p' + (i + 1);
      li.innerHTML = `<div class="banner-cloth"><span class="banner-rank">${i + 1}</span><span class="banner-name"></span>
        <span class="banner-score">${Number(r.score).toLocaleString()}<small>Banner Points</small></span></div>`;
      li.querySelector('.banner-name').textContent = cleanName(r.name);
      list.appendChild(li);
    });
  });

  /* ---------- the flight ---------- */
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  let live = false, frame = 0;
  let at = 0, mx = 0, my = 0, tx = 0, ty = 0;   // eased values and pointer targets

  const clamp = v => Math.min(1, Math.max(0, v));
  const span = (v, from, to) => clamp((v - from) / (to - from));
  const distance = () => flight.offsetHeight - stage.offsetHeight;
  const target = () => clamp((stage.getBoundingClientRect().top - flight.getBoundingClientRect().top) / distance());

  function draw() {
    flight.style.setProperty('--go', span(at, 0.04, 0.30).toFixed(4));
    flight.style.setProperty('--pass', span(at, 0.10, 0.58).toFixed(4));
    flight.style.setProperty('--land', span(at, 0.22, 0.80).toFixed(4));
    flight.style.setProperty('--mx', mx.toFixed(3));
    flight.style.setProperty('--my', my.toFixed(3));
    // keep invisible buttons out of reach of clicks and the keyboard
    intro.inert = at > 0.22;
    arrival.inert = at < 0.58;
  }

  function tick() {
    frame = 0;
    if (!live) return;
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
    live = !still.matches && window.innerHeight >= 560;
    flight.classList.toggle('live', live);
    if (live) { at = target(); draw(); return; }
    ['--go', '--pass', '--land', '--mx', '--my'].forEach(p => flight.style.removeProperty(p));
    intro.inert = arrival.inert = false;
  }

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
