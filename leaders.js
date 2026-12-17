/* ============================================================
   Home page: the top three clans, hung as banners.
   Uses getGlory, fmtNum, COMING_SOON and cleanName from script.js.
   ============================================================ */

(() => {
  const list = document.getElementById('banners');
  const note = document.getElementById('arena-note');
  if (!list) return;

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
})();
