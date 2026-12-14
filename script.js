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
document.querySelector('.menu-btn')?.addEventListener('click', () => links.classList.toggle('open'));
links?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => links.classList.remove('open')));

// Fade sections in as they scroll into view
const io = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

/* ---------- Button click animation ---------- */

function playClick(el, e) {
  const r = el.getBoundingClientRect();
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.left = (e.clientX ? e.clientX - r.left : r.width / 2) + 'px';
  dot.style.top = (e.clientY ? e.clientY - r.top : r.height / 2) + 'px';
  el.appendChild(dot);
  el.classList.remove('clicked'); void el.offsetWidth; el.classList.add('clicked');
  setTimeout(() => { dot.remove(); el.classList.remove('clicked'); }, 600);
}

const CLICK_DELAY = 380; // milliseconds to wait so the animation is visible
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('a.btn').forEach(btn => {
  btn.addEventListener('click', e => {
    if (reduceMotion || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    playClick(btn, e);
    const href = btn.getAttribute('href');
    setTimeout(() => {
      if (href.startsWith('#')) {
        document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
      } else if (btn.target === '_blank') {
        window.open(href, '_blank', 'noopener');
      } else {
        window.location.href = href;
      }
    }, CLICK_DELAY);
  });
});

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
      <p class="result-line"><span>&#127942; Champion:</span> <strong class="champ"></strong></p>
      <p class="result-line runner"><span>&#129352; Runner-up:</span> <strong class="ru"></strong></p>
      <p class="result-line scoreline"><span>&#9876;&#65039; Final score:</span> <strong class="sc"></strong></p>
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
    card.style.padding = '0';
    nextEvent.appendChild(card);
  });
}
