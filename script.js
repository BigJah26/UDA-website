/* ============================================================
   UDA website script (shared by every page)
   ============================================================ */

// Herald (Clan Glory standings and Match Predictions) runs on Railway.
// Paste Herald's Railway address here, with no slash at the end.
const HERALD = 'https://web-production-cc302.up.railway.app';

// Duke (tournaments) runs on Render.
const DUKE = 'https://ido-bot.onrender.com';

const API = {
  clans: HERALD.includes('YOUR-HERALD') ? '' : HERALD + '/leaderboard',
  tournaments: DUKE + '/tournaments',
  pastResults: DUKE + '/past-results'
};

const COMING_SOON = 'Glory standings are coming soon.';

// Clan roles end in '//' in Discord. Never show that on the website.
function cleanName(name) {
  return String(name || '').replace(/\s*\/\/\s*$/, '').trim();
}

const MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];

/* ---------- Shared page setup ---------- */

document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());

// Highlight the current page in the nav
const page = document.body.dataset.page;
document.querySelectorAll('.links a').forEach(a => {
  if (a.dataset.page === page) a.classList.add('active');
});

// Mobile menu
const links = document.querySelector('.links');
const menuBtn = document.querySelector('.menu-btn');
function setMenu(open) {
  links?.classList.toggle('open', open);
  menuBtn?.setAttribute('aria-expanded', String(open));
}
menuBtn?.addEventListener('click', () => setMenu(!links.classList.contains('open')));
links?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

/* ---------- Motion ---------- */

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Scroll reveal: groups of siblings come in one after another
const REVEAL = ['#happening .head-row', '.tiles > .tile', '.who-we-are > h2', '.who-we-are .sub', '.pillars > div',
  '.game-in > *', '.join-art', '.join-copy', '.foot-grid > *', 'main#main > section .stack > div > h2',
  '.grid > .card', '.callout', 'ol.rules > li', '.stat-row > .stat', '.chart-card', '.board', '.markets', '.account'];
if (!calm && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('motion');
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { threshold: 0.08, rootMargin: '0px 0px -8% 0px' });
  const groups = new Map();
  document.querySelectorAll(REVEAL.join(',')).forEach(el => {
    if (el.closest('.flight') || el.matches('h2')) return;   // headings get the word rise instead
    const n = groups.get(el.parentElement) || 0;
    groups.set(el.parentElement, n + 1);
    el.dataset.reveal = '';
    el.style.setProperty('--d', Math.min(n, 6));
    seen.observe(el);
  });
}

if (!calm && 'IntersectionObserver' in window) {
  // Headings: split into words that rise one by one
  const said = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('said'); said.unobserve(e.target); }
  }), { threshold: 0.3 });
  document.querySelectorAll('main h2, .join-band h2').forEach(h => {
    if (h.closest('.flight')) return;
    let i = 0;
    const wrap = node => { const w = document.createElement('span'); w.className = 'w'; const inner = document.createElement('span'); inner.style.setProperty('--i', i++); w.appendChild(inner); inner.appendChild(node); return w; };
    [...h.childNodes].forEach(node => {
      if (node.nodeType === 3) {
        const parts = node.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach(p => { if (!p) return; frag.appendChild(/^\s+$/.test(p) ? document.createTextNode(p) : wrap(document.createTextNode(p))); });
        h.replaceChild(frag, node);
      } else {
        const marker = document.createTextNode('');
        h.replaceChild(marker, node);
        h.replaceChild(wrap(node), marker);
      }
    });
    h.classList.add('words');
    said.observe(h);
  });

  // Top bar: gold progress line and a shadow once you scroll
  const bar = document.querySelector('nav.bar');
  const line = document.createElement('div');
  line.className = 'progress';
  if (bar) bar.appendChild(line);

  // Big photos and the trailer drift a little slower than the page
  const drifters = [...document.querySelectorAll('.hero-art img, .game-art video')];
  const onScreen = new Set();
  const peek = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target)));
  drifters.forEach(d => peek.observe(d.parentElement));

  let ticking = false;
  const frame = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    line.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
    if (bar) bar.classList.toggle('scrolled', scrollY > 8);
    const vh = innerHeight;
    drifters.forEach(d => {
      const box = d.parentElement;
      if (!onScreen.has(box)) return;
      const r = box.getBoundingClientRect();
      const t = (r.top + r.height / 2 - vh / 2) / (vh + r.height);   // -0.5 .. 0.5
      d.style.setProperty('--py', (t * r.height * 0.14).toFixed(1));
    });
  };
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  frame();

  // Tiles: a soft light follows the pointer
  if (matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.tile').forEach(t => t.addEventListener('pointermove', e => {
      const r = t.getBoundingClientRect();
      t.style.setProperty('--sx', (e.clientX - r.left) + 'px');
      t.style.setProperty('--sy', (e.clientY - r.top) + 'px');
    }));
  }
}

// Home page: the game trailer loops silently and plays by itself
const trailer = document.getElementById('trailer');
if (trailer) {
  trailer.muted = trailer.defaultMuted = true;
  trailer.setAttribute('muted', '');
  let seen = true, unlocked = false;
  const play = () => { const p = trailer.play(); if (p) p.then(() => { unlocked = true; }).catch(() => {}); };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? play() : trailer.pause(); }, { rootMargin: '200px 0px' }).observe(trailer);
  ['loadeddata', 'canplay'].forEach(ev => trailer.addEventListener(ev, () => { if (seen && trailer.paused) play(); }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && seen) play(); });
  // If the phone blocked autoplay (like iPhone Low Power Mode), the first tap or click anywhere unlocks it
  const unlock = () => {
    if (unlocked) return;
    trailer.play().then(() => { unlocked = true; if (!seen) trailer.pause(); }).catch(() => {});
  };
  ['touchend', 'click', 'keydown', 'scroll'].forEach(ev => window.addEventListener(ev, unlock, { passive: true }));
  play();
}

// Numbers count up from zero the first time they show (clan page stats)
function countUp(el) {
  const text = el.textContent;
  const m = text.match(/^(\D*)([\d,]+)(.*)$/);
  if (!m) return;
  const end = Number(m[2].replace(/,/g, ''));
  if (!end) return;
  const start = performance.now(), ms = 1600;
  const step = now => {
    const t = Math.min(1, (now - start) / ms), eased = 1 - Math.pow(1 - t, 4);
    el.textContent = m[1] + Math.round(end * eased).toLocaleString() + m[3];
    if (t < 1) requestAnimationFrame(step); else el.textContent = text;
  };
  requestAnimationFrame(step);
}
if (!calm) {
  document.querySelectorAll('.stat-value').forEach(el => {
    const watch = new MutationObserver(() => { if (/\d/.test(el.textContent)) { watch.disconnect(); countUp(el); } });
    watch.observe(el, { childList: true, characterData: true, subtree: true });
  });
}

/* ---------- Data helpers ---------- */

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

// Clan Glory from Herald's /leaderboard:
// { "updated": "2026-12-14T18:00:00Z", "clans": [{ "rank": 1, "name": "UDA", "tag": "UDA", "region": "NA",
//   "glory": 1200, "change": 40, "honor": 87 }] }   "change" is null for a clan new since the last update.
async function getGlory() {
  if (!API.clans) return { rows: [], updated: null, live: false };
  try {
    const data = await getJSON(API.clans);
    const rows = Array.isArray(data?.clans) ? data.clans : [];
    rows.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0) || b.glory - a.glory);
    return { rows, updated: data?.updated || null, live: true };
  } catch (e) {
    return { rows: [], updated: null, live: false, failed: true };
  }
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString();
}

// "+40", "-12", "±0", or "New" for a clan that wasn't in the last update
function fmtChange(change) {
  if (change === null || change === undefined) return 'New';
  return change > 0 ? '+' + fmtNum(change) : change < 0 ? '\u2212' + fmtNum(-change) : '\u00b10';
}

function changeClass(change) {
  if (change === null || change === undefined) return 'chg new';
  return change > 0 ? 'chg up' : change < 0 ? 'chg down' : 'chg';
}

function fmtUpdated(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  return 'Last updated ' + d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

// Tournament format from Duke:
// [{ "name": "Autumn Clan Cup", "date": "2026-11-08", "type": "Clan Cup", "description": "Best of 3." }]
async function getTournaments() {
  if (!API.tournaments) return [];
  try {
    const events = await getJSON(API.tournaments);
    if (!Array.isArray(events)) return [];
    // Finished tournaments belong in Past Results, not Upcoming
    return events
      .filter(ev => String(ev.status || '').toLowerCase() !== 'completed')
      .sort((x, y) => String(x.date).localeCompare(String(y.date)));
  } catch (e) {
    return [];
  }
}

function eventCard(ev) {
  const [, m, d] = String(ev.date || '').split('-');
  const card = document.createElement('div');
  card.className = 'card event';
  card.innerHTML = `<div class="date"><div class="m"></div><div class="d"></div></div>
    <div><span class="tag"></span><h3></h3><p></p></div>`;
  card.querySelector('.m').textContent = MONTHS[Number(m) - 1] || 'TBA';
  card.querySelector('.d').textContent = d || '--';
  const tag = card.querySelector('.tag');
  const open = String(ev.status || '').toLowerCase() === 'open';
  if (ev.type || open) tag.textContent = open ? `Open now${ev.type ? ' · ' + ev.type : ''}` : ev.type; else tag.remove();
  card.querySelector('h3').textContent = ev.name || 'Tournament';
  card.querySelector('p').textContent = ev.description || '';
  return card;
}

/* ---------- Leaderboard page (Clan Glory) ---------- */

const boardBody = document.getElementById('board-body');
if (boardBody) {
  const note = document.getElementById('board-note');
  getGlory().then(({ rows, updated, live, failed }) => {
    boardBody.innerHTML = '';
    if (rows.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="5" class="empty-row"></td>';
      tr.firstChild.textContent = failed ? "The standings can't be loaded right now." : COMING_SOON;
      boardBody.appendChild(tr);
    }
    rows.forEach((r, i) => {
      const tr = document.createElement('tr');
      const rank = r.rank || i + 1;
      tr.innerHTML = `<td class="rank ${rank <= 3 ? 'r' + rank : ''}"></td>`
        + '<td><a class="who"></a><span class="sub"></span><span class="sub narrow-only"></span></td>'
        + '<td class="score"></td><td class="score wide-only"><span></span></td><td class="score honor wide-only"></td>';
      const cells = tr.children;
      cells[0].textContent = '#' + rank;
      tr.querySelector('.who').textContent = cleanName(r.name);
      if (r.key) tr.querySelector('.who').href = 'clan.html?c=' + encodeURIComponent(r.key);
      const tagBits = [];
      if (r.tag && r.tag.toLowerCase() !== String(r.name).toLowerCase()) tagBits.push('[' + r.tag + ']');
      if (r.region) tagBits.push(r.region);
      const sub = tr.querySelectorAll('.sub');
      if (tagBits.length) sub[0].textContent = tagBits.join(' \u00b7 '); else sub[0].remove();
      sub[1].innerHTML = '<span></span> \u00b7 Honor <span></span>';
      sub[1].children[0].className = changeClass(r.change);
      sub[1].children[0].textContent = fmtChange(r.change);
      sub[1].children[1].textContent = fmtNum(r.honor) + '%';
      cells[2].textContent = fmtNum(r.glory);
      cells[3].firstChild.className = changeClass(r.change);
      cells[3].firstChild.textContent = fmtChange(r.change);
      cells[4].textContent = fmtNum(r.honor) + '%';
      boardBody.appendChild(tr);
    });

    // With no rows, the table itself says why, so the note under it stays empty
    note.textContent = rows.length ? (fmtUpdated(updated) || 'Official standings from Dueling Grounds.') : '';
  });
}

/* ---------- Tournaments page ---------- */

const tournamentList = document.getElementById('tournament-list');
if (tournamentList) {
  getTournaments().then(events => {
    if (events.length === 0) return;
    events.forEach(ev => tournamentList.appendChild(eventCard(ev)));
    document.getElementById('tournament-empty').style.display = 'none';
  });
}

/* ---------- Past results (from Duke's /past-results) ----------
   Expected format (the site sorts newest first):
   [{ "name": "Autumn Clan Cup", "date": "2026-11-08", "type": "Clan Cup",
      "champion": "Blue Fire", "runner_up": "Leviathans", "score": "3-1",
      "notes": "Championship Final" }]
   Also accepts "winner" for champion, "runnerUp", "final_score",
   and "description" in place of "notes". */

async function getPastResults() {
  if (!API.pastResults) return [];
  try {
    const rows = await getJSON(API.pastResults);
    if (!Array.isArray(rows)) return [];
    return rows.sort((x, y) => String(y.date).localeCompare(String(x.date)));
  } catch (e) {
    console.error('Failed to fetch past results:', e);
    return [];
  }
}

function resultCard(r) {
  const champion = cleanName(r.champion || r.winner || r.champion_clan) || 'TBD';
  const runnerUp = cleanName(r.runner_up || r.runnerUp || r.runner_up_clan);
  const score = r.score || r.final_score || r.finalScore || '';
  const notes = r.notes || r.description || '';
  const [, m, d] = String(r.date || '').split('-');

  const card = document.createElement('div');
  card.className = 'card event';
  card.innerHTML = `<div class="date"><div class="m"></div><div class="d"></div></div>
    <div style="flex: 1;">
      <span class="tag"></span><h3></h3>
      <p class="notes"></p>
      <p class="result-line"><span>Champion:</span> <strong class="champ"></strong></p>
      <p class="result-line runner"><span>Runner-up:</span> <strong class="ru"></strong></p>
      <p class="result-line scoreline"><span>Final score:</span> <strong class="sc"></strong></p>
    </div>`;
  card.querySelector('.m').textContent = MONTHS[Number(m) - 1] || 'DONE';
  card.querySelector('.d').textContent = d || '--';
  card.querySelector('.tag').textContent = r.type || 'Concluded';
  card.querySelector('h3').textContent = r.name || 'Tournament';
  if (notes) card.querySelector('.notes').textContent = notes; else card.querySelector('.notes').remove();
  card.querySelector('.champ').textContent = champion;
  if (runnerUp) card.querySelector('.ru').textContent = runnerUp; else card.querySelector('.runner').remove();
  if (score) card.querySelector('.sc').textContent = score; else card.querySelector('.scoreline').remove();
  return card;
}

const pastList = document.getElementById('past-results-list');
if (pastList) {
  getPastResults().then(results => {
    if (results.length === 0) return;
    results.forEach(r => pastList.appendChild(resultCard(r)));
    document.getElementById('past-results-empty').style.display = 'none';
  });
}

/* ---------- Home page previews ---------- */

const nextEvent = document.getElementById('preview-event');
if (nextEvent) {
  getTournaments().then(events => {
    if (events.length === 0) return;
    nextEvent.innerHTML = '';
    const card = eventCard(events[0]);
    card.classList.remove('card');
    nextEvent.appendChild(card);
  });
}
