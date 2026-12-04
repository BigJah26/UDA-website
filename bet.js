/* ============================================================
   Bet page: log in with Discord, see open matches, place bets.
   Scales and bets live in Herald (the Discord bot), so they're the
   same as in the server. Uses HERALD from script.js.
   ============================================================ */

(() => {
  const TOKEN_KEY = 'herald_token';
  const QUICK = [100, 500, 1000];
  const REFRESH_MS = 20000;

  const $ = id => document.getElementById(id);
  const scales = n => 'ꌚ' + Number(n || 0).toLocaleString();
  let me = null;           // the signed-in person, or null
  const picks = {};        // market id -> { option, amount }

  function show(text, good) {
    const box = $('bet-msg');
    box.textContent = text;
    box.className = 'bet-msg ' + (good ? 'ok' : 'bad');
    box.hidden = !text;
  }

  // ----- sign-in token -----
  // Login starts here: the page makes a random nonce, keeps it in this tab, and sends it to Herald.
  // Herald sends people back with #token=...&nonce=... (or #error=...&nonce=...). The page only accepts
  // a reply whose nonce matches the one it made, so a link someone shares can't sign you in as them.
  const NONCE_KEY = 'herald_login_nonce';
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.has('token') || hash.has('error')) {
    history.replaceState(null, '', location.pathname + location.search);  // clear it from the address bar
    let expected = null;
    try { expected = sessionStorage.getItem(NONCE_KEY); sessionStorage.removeItem(NONCE_KEY); } catch (e) { /* ignore */ }
    if (!expected || hash.get('nonce') !== expected) {
      show('That sign-in link was not started from this browser. Please log in again.', false);
    } else if (hash.get('token')) {
      try { localStorage.setItem(TOKEN_KEY, hash.get('token')); } catch (e) { /* private mode */ }
    } else {
      show(hash.get('error'), false);
    }
  }
  const token = () => { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } };
  const forget = () => { try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ } };

  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (token()) headers.Authorization = 'Bearer ' + token();
    const res = await fetch(HERALD + path, { ...options, headers });
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty reply */ }
    return { status: res.status, data };
  }

  // ----- account -----
  $('login-btn').href = HERALD + '/auth/login';
  $('login-btn').addEventListener('click', ev => {
    ev.preventDefault();
    let nonce = '';
    try {
      nonce = crypto.randomUUID ? crypto.randomUUID()
        : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem(NONCE_KEY, nonce);
    } catch (e) {
      return show('Your browser is blocking storage, so logging in won\'t work here. Try a normal (not private) window.', false);
    }
    location.href = HERALD + '/auth/login?nonce=' + encodeURIComponent(nonce);
  });
  $('logout-btn').addEventListener('click', () => { forget(); me = null; renderAccount(); loadMarkets(); });

  function renderAccount() {
    $('account-out').hidden = !!me;
    $('account-in').hidden = !me;
    if (!me) return;
    $('me-name').textContent = me.name;
    $('me-balance').textContent = 'Balance: ' + scales(me.balance)
      + (me.max_bet ? ' · up to ' + scales(me.max_bet) + ' per match' : '');
    $('me-avatar').hidden = !me.avatar;
    if (me.avatar) $('me-avatar').src = me.avatar;
    if (me.blocked) show(me.blocked, false);
  }

  async function loadMe() {
    if (!token()) { me = null; return renderAccount(); }
    try {
      const { status, data } = await api('/api/me');
      if (status === 200) me = data;
      else { me = null; if (status === 401) forget(); if (data.error) show(data.error, false); }
    } catch (e) { me = null; }
    renderAccount();
  }

  // ----- matches -----
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function marketCard(m) {
    const pick = picks[m.id] || (picks[m.id] = { option: m.my_option || null, amount: null });
    const card = el('div', 'card market');
    card.append(el('h3', '', m.code + ' · ' + m.title), el('div', 'about', m.about));

    m.options.forEach(o => {
      const done = !!m.my_stake;                            // one bet per match
      const b = el('button', 'opt' + ((done ? m.my_option : pick.option) === o.key ? ' picked' : ''));
      b.type = 'button';
      b.disabled = !me || done;
      b.append(el('span', 'name', o.label),
               el('span', 'pays', Math.round(o.share * 100) + '% · ' + scales(o.pool) + ' · ꌚ100 pays ~' + scales(o.pays_per_100)));
      const meter = el('span', 'meter'); const fill = el('span'); fill.style.width = Math.round(o.share * 100) + '%';
      meter.append(fill); b.append(meter);
      b.addEventListener('click', () => { pick.option = o.key; render(); });
      card.append(b);
    });

    if (me && !m.my_stake) {
      const room = me.max_bet || Infinity;
      const max = Math.min(me.balance, room);
      const row = el('div', 'amounts');
      QUICK.forEach(n => {
        const c = el('button', 'chip' + (pick.amount === n ? ' picked' : ''), scales(n));
        c.type = 'button'; c.disabled = n > max;
        c.addEventListener('click', () => { pick.amount = n; render(); });
        row.append(c);
      });
      if (max > 0 && Number.isFinite(max)) {
        const c = el('button', 'chip' + (pick.amount === max ? ' picked' : ''), 'Max ' + scales(max));
        c.type = 'button';
        c.addEventListener('click', () => { pick.amount = max; render(); });
        row.append(c);
      }
      const input = el('input'); input.type = 'number'; input.min = '1'; input.placeholder = 'Other';
      if (pick.amount && !QUICK.includes(pick.amount) && pick.amount !== max) input.value = pick.amount;
      input.addEventListener('input', () => { pick.amount = Math.floor(Number(input.value)) || null; });
      row.append(input);
      card.append(row);

      const go = el('button', 'btn btn-primary', 'Place bet');
      go.type = 'button';
      go.addEventListener('click', () => {
        const name = (m.options.find(o => o.key === pick.option) || {}).label;
        if (pick.option && pick.amount && !confirm('Bet ' + scales(pick.amount) + ' on ' + name + '? It\'s one bet per match, and it can\'t be changed.')) return;
        placeBet(m, pick, go);
      });
      card.append(go);
    }

    const foot = el('div', 'foot');
    foot.append(el('span', '', 'Pool ' + scales(m.total) + ' from ' + m.bettors + ' bettor' + (m.bettors === 1 ? '' : 's')));
    if (m.my_stake) {
      const mine = m.options.find(o => o.key === m.my_option);
      foot.append(el('span', 'mine', 'Your bet: ' + scales(m.my_stake) + ' on ' + (mine ? mine.label : '?')));
    } else if (!me) {
      foot.append(el('span', '', 'Log in to bet'));
    }
    card.append(foot);
    return card;
  }

  let markets = [];
  function render() {
    const box = $('markets');
    box.innerHTML = '';
    markets.forEach(m => box.append(marketCard(m)));
    $('markets-note').textContent = markets.length ? '' : 'No matches are open for betting right now. Check back soon.';
  }

  async function loadMarkets() {
    try {
      const { status, data } = await api('/api/markets');
      if (status !== 200) throw new Error(status);
      markets = data.markets || [];
      render();
    } catch (e) {
      $('markets-note').textContent = 'Betting is unavailable right now. Please check back soon.';
    }
  }

  async function placeBet(m, pick, button) {
    if (!pick.option) return show('Pick who you think will win first.', false);
    if (!pick.amount || pick.amount < 1) return show('Pick an amount, or type one.', false);
    button.disabled = true;
    try {
      const { status, data } = await api('/api/bet', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ market_id: m.id, option: pick.option, amount: pick.amount })
      });
      if (status === 401) { forget(); me = null; renderAccount(); }
      show(data.message || 'Something went wrong. Please try again.', !!data.ok);
      if (data.ok) {
        pick.amount = null;
        if (me) me.balance = data.balance;
        renderAccount();
        show(data.message + ' If they win right now, you would get about ' + scales(data.estimate) + ' back.', true);
      }
    } catch (e) {
      show("Couldn't reach Herald. Please try again.", false);
    }
    button.disabled = false;
    await loadMarkets();
  }

  loadMe().then(loadMarkets);
  setInterval(loadMarkets, REFRESH_MS);
})();
