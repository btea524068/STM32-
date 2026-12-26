/* STM32 學習入口：單頁網站，內容全由 content/ 底下的 JSON 決定。
   進度、打勾、筆記、卡關都存在這台電腦瀏覽器的 localStorage（鍵：lp.v1），不會上傳。 */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 簡易標記：**粗體**、`程式字`、換行；程式字裡的 \n 保留原樣
  const md = s => String(s == null ? '' : s).split(/(`[^`]+`)/).map(seg => seg.length > 1 && seg[0] === '`' && seg.endsWith('`')
    ? '<code>' + E(seg.slice(1, -1)) + '</code>'
    : E(seg).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\\n/g, '<br>').replace(/\n/g, '<br>')).join('');
  const app = $('#app');
  const WD = ['日', '一', '二', '三', '四', '五', '六'];
  const SEC = { video: '影片', material: '教材互動頁', deep: '深入原理', why: '程式為什麼這樣寫', mods: '改成你要的', tries: '改改看', wiring: '接線與操作', checks: '上機檢核', faq: '常見問題', stuck: '卡關與筆記', sources: '出處' };

  /* ---------- 狀態 ---------- */
  const KEY = 'lp.v1';
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
  S.theme = S.theme || 'dark'; S.size = S.size || 'normal'; S.cur = S.cur || 'stm32'; S.subj = S.subj || {};
  function P() {
    const p = S.subj[S.cur] = S.subj[S.cur] || {};
    p.done = p.done || {}; p.checks = p.checks || {}; p.notes = p.notes || {}; p.stuck = p.stuck || []; p.visited = p.visited || {};
    p.have = p.have || {}; p.log = p.log || {}; p.plan = p.plan || { min: 40, days: [1, 2, 3, 4, 5] }; p.stuckMin = p.stuckMin || 12;
    return p;
  }
  let saveT = 0;
  function save(now) {
    clearTimeout(saveT);
    const w = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 容量滿或被封鎖時只在這次開啟有效 */ } };
    if (now) w(); else saveT = setTimeout(w, 300);
  }
  function applyLook() { document.documentElement.dataset.theme = S.theme; document.documentElement.dataset.size = S.size; }
  applyLook();

  /* ---------- 日期 ---------- */
  const dkey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtD = d => `${d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + ' 年 ' : ''}${d.getMonth() + 1} 月 ${d.getDate()} 日（${WD[d.getDay()]}）`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  /* ---------- 資料 ---------- */
  let subjects = [], cat = null, order = [], idx = {}, parts = null;
  const lessonCache = {};
  const base = () => subjects.find(s => s.id === S.cur).catalog.replace(/catalog\.json$/, '');
  async function getJSON(u) { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }
  async function loadCatalog() {
    if (!subjects.length) subjects = await getJSON('content/subjects.json');
    if (!subjects.find(s => s.id === S.cur)) S.cur = subjects[0].id;
    cat = await getJSON(subjects.find(s => s.id === S.cur).catalog);
    order = []; idx = {};
    cat.series.forEach(se => se.lessons.forEach(l => { l.series = se; idx[l.id] = order.length; order.push(l); }));
    parts = null;
  }
  async function lesson(id) {
    if (!lessonCache[id]) lessonCache[id] = getJSON(base() + order[idx[id]].data);
    return lessonCache[id];
  }

  /* ---------- 共用元件 ---------- */
  function topbar() {
    const p = P(); const open = p.stuck.filter(s => !s.resolved).length;
    const cont = nextLesson();
    return `<header class="top">
      <a class="brand" href="#/">STM32 學習入口</a>
      <label class="hide-m"><span class="muted small">科目 </span><select class="in" id="subj" style="min-height:40px;padding:4px 8px">${subjects.map(s => `<option value="${E(s.id)}" ${s.id === S.cur ? 'selected' : ''}>${E(s.name)}</option>`).join('')}</select></label>
      <span class="sp"></span>
      ${cont ? `<a class="btn pri" href="#/l/${cont.id}?resume=1">繼續：${E(shortName(cont))}</a>` : ''}
      <a class="btn" href="#/faq">找問題</a>
      <a class="btn" href="#/parts">零件總表</a>
      <a class="btn" href="#/stuck">卡關記錄 ${open ? `<span class="badge">${open}</span>` : ''}</a>
      <a class="btn" href="#/data">資料</a>
      <a class="btn" href="#/settings">設定</a>
      <button class="btn ghost" id="theme" type="button">${S.theme === 'dark' ? '淺色' : '深色'}</button>
    </header>`;
  }
  const foot = () => `<footer class="foot">本站僅供個人學習使用，<b>禁止販售、商業使用或轉載營利</b>。內容依 <a href="#/about">CC BY-NC-SA 4.0</a> 授權；ST 官方程式庫等第三方檔案依其原授權。接線與通電請自行確認安全，使用風險自負。</footer>`;
  const shortName = l => `${l.series.name.slice(0, 2) === '實作' ? '麵包板' : l.series.name.slice(0, 2)} ${l.label}`;
  function setTopH() { const t = document.querySelector('.top'); if (t) document.documentElement.style.setProperty('--toph', t.offsetHeight + 'px'); }
  window.addEventListener('resize', () => setTopH());
  function bindTop() { setTopH();
    $('#theme').onclick = () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; applyLook(); save(); $('#theme').textContent = S.theme === 'dark' ? '淺色' : '深色'; };
    const sj = $('#subj'); if (sj) sj.onchange = async () => { S.cur = sj.value; save(true); await loadCatalog(); location.hash = '#/'; route(); };
  }
  function copyText(text, btn) {
    const done = () => { if (btn) { const o = btn.textContent; btn.textContent = '已複製'; setTimeout(() => btn.textContent = o, 1500); } };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => fallback());
    else fallback();
    function fallback() { const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { } t.remove(); }
  }
  const stripMarks = c => c.replace(/[ \t]*\/\*\s*[①-⑳]+\s*\*\/[ \t]*/g, '').replace(/[ \t]+$/gm, '');
  function codeBlock(title, code) {
    const hl = E(code).replace(/\/\*\s*([①-⑳]+)\s*\*\//g, '<span class="mk">/* $1 */</span>');
    return `<div class="code"><div class="h"><span>${E(title)}</span><button class="btn sm" type="button" data-copy="${E(stripMarks(code))}">複製</button></div><pre>${hl}</pre></div>`;
  }
  function bindCopies(root = document) { $$('[data-copy]', root).forEach(b => b.onclick = () => copyText(b.dataset.copy, b)); }

  /* ---------- 進度計算 ---------- */
  const isDone = id => !!P().done[id];
  function nextLesson() {
    const p = P();
    if (p.last && idx[p.last.id] != null && !isDone(p.last.id)) return order[idx[p.last.id]];
    return order.find(l => !isDone(l.id)) || null;
  }
  function secList(l, d) {
    const a = [];
    if (l.video) a.push(['video', Math.ceil(parseInt(l.videoLen) + 1) || 2]);
    if (l.page) a.push(['material', 10]);
    if (d.deep && d.deep.length) a.push(['deep', 3 * d.deep.length]);
    if (d.why && d.why.length) a.push(['why', 3 * d.why.length]);
    if (d.mods && d.mods.length) a.push(['mods', 3]);
    if (d.tries && d.tries.length) a.push(['tries', 5 * d.tries.length]);
    a.push(['wiring', l.id.startsWith('bb') ? 10 : 5]);
    const used = a.reduce((s, x) => s + x[1], 0);
    a.push(['checks', Math.max(8, (l.minutes || 40) - used)]);
    return a;
  }
  function seenSec(id, sec) {
    const p = P();
    return ((p.visited[id] || {})[sec] || 0) >= 60000;
  }
  function studyLeftDays(from, to, days) { let n = 0; for (let d = new Date(from); d <= to; d = addDays(d, 1)) if (days.includes(d.getDay())) n++; return n; }

  /* ---------- 首頁 ---------- */
  async function viewHome() {
    const p = P();
    const nl = nextLesson();
    let todayHtml = '';
    if (nl) {
      const d = await lesson(nl.id);
      const secs = secList(nl, d).filter(([k]) => !seenSec(nl.id, k));
      let budget = p.plan.min, pick = [], sum = 0;
      for (const s of secs) { if (sum > 0 && sum + s[1] > budget * 1.2) break; pick.push(s); sum += s[1]; }
      const rest = !p.plan.days.includes(new Date().getDay());
      const lastSec = p.last && p.last.id === nl.id && p.last.sec ? `上次看到「${SEC[p.last.sec] || p.last.sec}」。` : '';
      todayHtml = `<section class="hero" aria-label="今日建議">
        <div class="t"><div class="small">今天建議（${fmtD(today())}${rest ? '，你設定的休息日' : ''}）</div>
        <h1>${E(shortName(nl))}　${E(nl.title)}</h1>
        <div>${lastSec}${E(nl.goal || '')}</div>
        <div class="chips">${pick.map(([k, m]) => `<span class="chip">${k === 'checks' ? '動手做與檢核' : SEC[k]} ${m} 分</span>`).join('')}</div>
        <div class="small" style="margin-top:8px">今天這樣排約 ${sum} 分鐘（你設定每天 ${p.plan.min} 分鐘，可在<a href="#/settings">設定</a>改）</div></div>
        <a class="btn pri" style="min-height:52px;font-size:18px;padding:0 24px" href="#/l/${nl.id}?resume=1">從上次的地方開始</a></section>`;
    } else todayHtml = `<section class="hero"><div class="t"><h1>全部課程都完成了</h1><div>可以回頭複習，或在資料區看外殼與完整專案。</div></div></section>`;

    // 目標
    const doneN = order.filter(l => isDone(l.id)).length;
    let goalHtml;
    const g = p.goal;
    if (!g || idx[g.lesson] == null || !g.date) {
      goalHtml = `<section class="card"><h2>離目標還有多遠</h2><p class="muted">還沒設定目標。設定「要學到哪一課、哪天前」，這裡就會算出還差多少、每天要學多久。</p>
      <div class="stats"><div class="stat"><div class="k">已完成</div><div class="v">${Math.round(doneN * 100 / order.length)}%</div><div class="s">${doneN} / ${order.length} 課</div></div></div>
      <a class="btn pri" href="#/settings">設定我的目標</a></section>`;
    } else {
      const t = idx[g.lesson], tl = order[t];
      const rem = order.slice(0, t + 1).filter(l => !isDone(l.id));
      const remMin = rem.reduce((s, l) => s + (l.minutes || 40), 0);
      const gd = parseD(g.date), td = today();
      const daysLeft = Math.round((gd - td) / 864e5);
      const sdl = studyLeftDays(td, gd, p.plan.days);
      const need = sdl > 0 ? Math.ceil(remMin / sdl) : null;
      // 照設定的速度推算完成日
      let left = remMin, proj = new Date(td), guard = 0;
      while (left > 0 && guard < 3650 && p.plan.days.length && p.plan.min > 0) { if (p.plan.days.includes(proj.getDay())) left -= p.plan.min; if (left > 0) proj = addDays(proj, 1); guard++; }
      const diff = Math.round((proj - gd) / 864e5);
      let wk = 0; for (let i = 0; i < 28; i++) wk += (p.log[dkey(addDays(td, -i))] || 0); wk = Math.round(wk / 60000 / 4);
      let msg;
      if (!rem.length) msg = `<div class="note ok">目標課已經完成了，可以到<a href="#/settings">設定</a>訂下一個目標。</div>`;
      else if (daysLeft < 0) msg = `<div class="note">目標日 ${fmtD(gd)} 已經過了，還差 ${rem.length} 課。可以到設定改新的日期。</div>`;
      else if (diff <= 0) msg = `<div class="note ok">照你設定每天 ${p.plan.min} 分鐘的速度，預計 ${fmtD(proj)} 學到目標課，比目標早 ${-diff} 天。</div>`;
      else msg = `<div class="note">照每天 ${p.plan.min} 分鐘，預計 ${fmtD(proj)} 學到目標課，比目標晚 ${diff} 天。要準時，每個學習日要學約 ${need} 分鐘。</div>`;
      goalHtml = `<section class="card"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:baseline"><h2 style="margin:0">離目標還有多遠</h2><a class="btn sm ghost" href="#/settings">改目標</a></div>
      <div class="muted small">目標：${E(g.text || '')}${g.text ? '　' : ''}${fmtD(gd)} 前學完 ${E(shortName(tl))} ${E(tl.title)}</div>
      <div class="stats">
        <div class="stat"><div class="k">全部已完成</div><div class="v">${Math.round(doneN * 100 / order.length)}%</div><div class="s">${doneN} / ${order.length} 課</div></div>
        <div class="stat"><div class="k">到目標課還剩</div><div class="v">${rem.length} 課</div><div class="s">約 ${Math.round(remMin / 6) / 10} 小時</div></div>
        <div class="stat"><div class="k">離目標日</div><div class="v">${Math.max(0, daysLeft)} 天</div><div class="s">學習日 ${sdl} 天${need ? `，每天要 ${need} 分` : ''}</div></div>
        <div class="stat"><div class="k">最近 4 週實際</div><div class="v">${wk} 分</div><div class="s">平均每週（停在課程頁才算）</div></div>
      </div>
      <div class="small muted" style="margin-bottom:6px">每格一課，點格子直接進那課</div>
      <div class="cells">${order.map((l, i) => `<a href="#/l/${l.id}" title="${E(shortName(l) + ' ' + l.title)}" aria-label="${E(shortName(l) + ' ' + l.title)}" class="${isDone(l.id) ? 'd' : ''} ${nl && nl.id === l.id ? 'now' : ''} ${i === t ? 'goal' : ''}"></a>`).join('')}</div>
      <div class="small muted" style="margin:6px 0 12px">藍＝做完　白框＝今天這課　橘框＝目標課</div>${msg}</section>`;
    }
    // 最近筆記、未買零件
    const notes = Object.entries(p.notes).filter(([, v]) => v && v.trim()).slice(-3).reverse();
    const ps = await getParts();
    const need = nl ? ps.filter(x => x.lessons.includes(nl.id) && !p.have[x.key]) : [];
    const side = cat.series.map(se => {
      const dn = se.lessons.filter(l => isDone(l.id)).length;
      const openIt = se.lessons.some(l => nl && l.id === nl.id) || se.id !== 'bb';
      return `<div class="card ser"><details ${openIt ? 'open' : ''}><summary><h3><span>${E(se.name)}</span><span class="muted small">${dn} / ${se.lessons.length}</span></h3>
        <div class="muted small">${E(se.board)}</div><div class="bar"><i style="width:${Math.round(dn * 100 / se.lessons.length)}%"></i></div></summary>
        ${se.lessons.map(l => `<a class="ls ${isDone(l.id) ? 'done' : ''} ${nl && nl.id === l.id ? 'cur' : ''}" href="#/l/${l.id}"><b>${isDone(l.id) ? '✓' : (nl && nl.id === l.id ? '▶' : '·')}</b><span>${E(l.label)}　${E(l.title)}</span></a>`).join('')}</details></div>`;
    }).join('');
    app.innerHTML = topbar() + `<div class="wrap"><p class="legal">本站<b>僅供個人學習使用</b>，禁止販售、商業使用或轉載營利。內容依 <a href="#/about">CC BY-NC-SA 4.0</a> 授權。</p>
      <div class="cols"><nav class="side" aria-label="課程選單">${side}
        <div class="card ser"><h3>資料</h3><a class="ls" href="#/data#boards"><b>·</b><span>板子腳位：白羊座、H563ZI</span></a><a class="ls" href="#/data#cases"><b>·</b><span>外殼 3D 列印檔</span></a><a class="ls" href="#/data#enc"><b>·</b><span>編碼器模擬器完整流程影片</span></a><a class="ls" href="#/data#bb"><b>·</b><span>麵包板課程 PDF 與購買清單</span></a></div></nav>
      <main class="main">${todayHtml}${goalHtml}
        <section class="grid2"><div class="card"><h2>最近的筆記</h2>${notes.length ? notes.map(([id, v]) => `<p><a href="#/l/${id}">${E(order[idx[id]] ? shortName(order[idx[id]]) : id)}</a>：${E(v.slice(0, 80))}${v.length > 80 ? '…' : ''}</p>`).join('') : '<p class="empty">在課程頁最下面寫筆記，會出現在這裡。</p>'}</div>
        <div class="card"><h2>這課要準備的零件</h2>${need.length ? need.map(x => `<p>${E(x.name)} ×${x.qty}　<span class="muted small">${E(x.spec)}</span></p>`).join('') + '<a href="#/parts">看零件總表</a>' : '<p class="empty">這課不用另外買零件。</p><a href="#/parts">看零件總表</a>'}</div></section>
      </main></div></div>` + foot();
    bindTop();
  }

  /* ---------- 課程頁 ---------- */
  let live = null; // 這次在課程頁的計時器與偵測狀態
  function leaveLesson() { if (live) { clearInterval(live.tick); window.removeEventListener('scroll', live.onScroll); live = null; } const t = $('#toast'); if (t) t.remove(); }

  async function viewLesson(id, q) {
    const l = order[idx[id]];
    if (!l) { app.innerHTML = topbar() + `<div class="wrap"><p>找不到這課。</p><a href="#/">回首頁</a></div>`; bindTop(); return; }
    const d = await lesson(id);
    const p = P();
    if (!p.last || p.last.id !== id) { p.last = { id, sec: null, ts: Date.now() }; save(); }
    const i = idx[id], prev = order[i - 1], next = order[i + 1];
    const secs = [];
    const add = (k, html) => { secs.push(k); return `<section class="s" id="sec-${k}" data-sec="${k}">${html}</section>`; };
    let body = '';
    body += `<div><div class="crumb">${E(cat.name)} › ${E(l.series.name)} › ${E(l.label)}（${i + 1} / ${order.length}）　${E(l.board)}</div>
      <h1>${E(l.title)}</h1><p class="muted">${E(d.goal || l.goal || '')}</p>
      ${l.learn ? `<div class="kv small" style="margin-top:6px"><div><b>學會</b>　${E(l.learn)}</div><div><b>做出來</b>　${E(l.make)}</div></div>` : ''}
      <div class="chips">${secList(l, d).map(([k, m]) => `<span class="chip">${k === 'checks' ? '動手做與檢核' : SEC[k]} ${m} 分</span>`).join('')}<span class="chip">整課約 ${d.minutes || l.minutes} 分</span></div></div>`;
    if (l.video) body += add('video', `<h2><span class="n">▶</span>影片（${E(l.videoLen)}）</h2><video id="vid" controls preload="metadata" src="${base() + l.video}"></video>`);
    if (l.page) body += add('material', `<h2><span class="n">◆</span>教材互動頁</h2><p class="muted small">原理動畫、CubeMX 設定、本課程式都在這裡，可以拖拉、按按鈕。<a href="${base() + l.page}" target="_blank" rel="noopener">另開新分頁看</a>　<a href="${base() + l.zip}" download="${E(l.zipName)}">下載本課程式（含 hex）</a></p><iframe class="mat" id="mat" loading="lazy" title="教材互動頁" src="${base() + l.page}"></iframe>`);
    if (d.deep && d.deep.length) body += add('deep', `<h2><span class="n">1</span>深入原理</h2>` + d.deep.map(x => `<div class="card deep" style="margin-bottom:12px"><h3 style="margin-top:0">${E(x.h)}</h3><div>${md(x.body)}</div>${x.plc ? `<div class="plc"><b>對照 PLC</b>　${md(x.plc)}</div>` : ''}${x.src ? `<div class="src">出處：${E(x.src)}</div>` : ''}</div>`).join('') +
      (d.regs && d.regs.length ? `<h3>本課的關鍵暫存器</h3><div class="scroll"><table class="t"><thead><tr><th style="width:24%">暫存器</th><th style="width:38%">位元</th><th>為什麼</th></tr></thead><tbody>${d.regs.map(r => `<tr><th scope="row"><code>${E(r.reg)}</code></th><td>${md(r.bits)}</td><td>${md(r.why)}${r.src ? `<div class="srcs">${E(r.src)}</div>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''));
    if (d.why && d.why.length) body += add('why', `<h2><span class="n">2</span>程式為什麼這樣寫</h2><p class="muted small">程式碼逐字取自本課專案；橘色 ① ② 是對照下面說明的標記，按「複製」會自動拿掉標記。</p>` + d.why.map(w => codeBlock(`${w.title}${w.file ? '　' + w.file : ''}`, w.code) + `<ol class="notes">${(w.notes || []).map(n => `<li>${md(n)}</li>`).join('')}</ol>`).join('<div style="height:14px"></div>'));
    if (d.mods && d.mods.length) body += add('mods', `<h2><span class="n">3</span>想改成你要的，改這裡</h2><div class="scroll"><table class="t"><thead><tr><th style="width:36%">想要</th><th>改哪裡</th></tr></thead><tbody>${d.mods.map(m => `<tr><th scope="row" style="font-weight:500">${md(m.want)}</th><td>${md(m.how)}</td></tr>`).join('')}</tbody></table></div>`);
    if (d.tries && d.tries.length) body += add('tries', `<h2><span class="n">4</span>改改看</h2><p class="muted small">先自己改，卡住再看提示，最後才看答案。${d.tries.some(t => t.answer_code) ? '答案程式都在本課專案上實際編譯過（0 錯誤 0 警告）。' : ''}</p>` + d.tries.map((t, k) => `<details class="try" open><summary>${k + 1}. ${md(t.q)}</summary>
      ${t.hint ? `<details class="sub"><summary>看提示</summary><p>${md(t.hint)}</p></details>` : ''}
      <details class="sub"><summary>看參考答案</summary><p>${md(t.answer || '')}</p>${t.answer_code ? codeBlock('參考答案', t.answer_code) : ''}</details></details>`).join(''));
    // 接線
    const w = d.wiring || {};
    let wh = `<h2><span class="n">5</span>接線與操作</h2>${w.summary ? `<p>${md(w.summary)}</p>` : ''}`;
    if (w.jumpers && w.jumpers.length) wh += `<h3>板上跳線帽</h3><ul>${w.jumpers.map(j => `<li>${md(j)}</li>`).join('')}</ul>`;
    if (w.circuits && w.circuits.length) wh += `<h3>電路圖</h3><div class="circs">${w.circuits.map(c => window.renderCircuit(c)).join('')}</div>`;
    if (d.figs && d.figs.length) wh += `<h3>麵包板接線圖</h3>${d.figs.map(f => `<div class="fig" style="margin-bottom:10px"><img loading="lazy" src="${base() + f}" alt="麵包板接線圖"></div>`).join('')}`;
    if (w.links && w.links.length) wh += `<h3>接線表</h3><div class="scroll"><table class="t"><thead><tr><th style="width:30%">從</th><th style="width:50%">接到</th><th>方式</th></tr></thead><tbody>${w.links.map(k => `<tr><th scope="row" style="font-weight:500">${E(k.mcu)}</th><td>${E(k.to)}</td><td class="muted">${E({ onboard: '板上已接', jumper: '跳線帽', wire: '杜邦線', breadboard: '麵包板' }[k.kind] || k.kind || '')}</td></tr>`).join('')}</tbody></table></div>`;
    if (w.breadboard && w.breadboard.length) wh += `<h3>麵包板逐步插法</h3><ol>${w.breadboard.map(s => `<li>${md(String(s).replace(/^\d+\.\s*/, ''))}</li>`).join('')}</ol>`;
    if (w.parts && w.parts.length) wh += `<h3>要另外準備的零件</h3><ul>${w.parts.map(x => `<li>${E(x.name)} ×${E(x.qty)}　<span class="muted">${E(x.spec || '')}${x.note ? '，' + E(x.note) : ''}</span></li>`).join('')}</ul>`;
    if (w.operate && w.operate.length) wh += `<h3>怎麼燒錄、怎麼操作</h3><ol>${w.operate.map(s => `<li>${md(String(s).replace(/^\d+\.\s*/, ''))}</li>`).join('')}</ol>`;
    body += add('wiring', wh);
    const ck = p.checks[id] || {};
    body += add('checks', `<h2><span class="n">6</span>上機檢核：看到這些才算做對</h2><div class="checks">${(d.checks || []).map((c, k) => `<label class="${ck[k] ? 'on' : ''}"><input type="checkbox" data-ck="${k}" ${ck[k] ? 'checked' : ''}><span>${md(c)}</span></label>`).join('')}</div>`);
    body += add('faq', `<h2><span class="n">?</span>常見問題</h2><div class="faqbar"><input id="fq" type="search" placeholder="打字找問題，例如：燒錄、沒反應、亂碼" aria-label="搜尋常見問題"><select id="fsel" aria-label="選常見問題"><option value="">選一個常見問題…</option>${(d.faq || []).map((f, k) => `<option value="${k}">${E(f.q)}</option>`).join('')}</select></div><div id="flist"></div>`);
    body += add('stuck', `<h2><span class="n">✎</span>卡關與筆記</h2><div class="grid2"><div class="stuck"><h3>卡住了？</h3><label class="small" for="stx">寫下卡在哪、看到什麼（序列埠印了什麼、燈怎樣）</label><textarea class="in" id="stx" style="margin-top:6px"></textarea><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"><button class="btn warn" id="stb" type="button">記下這個卡關</button><a class="btn ghost" href="#/stuck">看全部卡關</a></div><div id="stmsg" class="small" style="margin-top:6px"></div></div>
      <div class="card"><h3 style="margin-top:0">我的筆記</h3><label class="small muted" for="note">打字就自動存，下次打開還在</label><textarea class="in" id="note" style="margin-top:6px">${E(p.notes[id] || '')}</textarea></div></div>`);
    if (d.sources && d.sources.length) body += add('sources', `<h2>出處</h2><ul class="small muted">${d.sources.map(s => `<li>${E(s)}</li>`).join('')}</ul>`);
    const nck = (d.checks || []).length, nok = Object.values(ck).filter(Boolean).length;
    body += `<div class="pager">${prev ? `<a class="btn" href="#/l/${prev.id}">‹ 上一課　${E(prev.title)}</a>` : ''}<span class="sp"></span>
      <span class="small muted" id="ckn">上機檢核 ${nok} / ${nck}</span>
      ${isDone(id) ? `<button class="btn" id="undone" type="button">取消完成</button>` : ''}
      <button class="btn pri" id="done" type="button">${isDone(id) ? (next ? '下一課　' + E(next.title) + ' ›' : '回首頁') : (next ? '完成本課，下一課　' + E(next.title) + ' ›' : '完成本課')}</button></div>`;

    const nav = `<nav class="secnav" aria-label="本課段落">${secs.map(k => `<a href="#sec-${k}" data-go="${k}">${SEC[k]}</a>`).join('')}</nav>`;
    app.innerHTML = topbar() + `<div class="top" style="position:static;border:0;background:transparent;padding:10px 24px 0"><a class="btn" href="#/">☰ 選單</a><span class="sp"></span>${prev ? `<a class="btn" href="#/l/${prev.id}">‹ 上一課</a>` : ''}${next ? `<a class="btn" href="#/l/${next.id}">下一課 ›</a>` : ''}</div>` + nav + `<div class="wrap"><main class="main" style="max-width:980px;margin:0 auto">${body}</main></div>` + foot();
    bindTop(); bindCopies();

    // 段落導覽：自己捲動，不改網址
    $$('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); goSec(a.dataset.go); });
    // 上機檢核
    $$('[data-ck]').forEach(c => c.onchange = () => { const m = p.checks[id] = p.checks[id] || {}; m[c.dataset.ck] = c.checked; c.parentElement.classList.toggle('on', c.checked); save(); $('#ckn').textContent = `上機檢核 ${Object.values(m).filter(Boolean).length} / ${nck}`; });
    // 完成
    $('#done').onclick = () => { if (!isDone(id)) { p.done[id] = Date.now(); save(true); } location.hash = next ? '#/l/' + next.id : '#/'; };
    if ($('#undone')) $('#undone').onclick = () => { delete p.done[id]; save(true); route(); };
    // 筆記
    $('#note').oninput = e => { p.notes[id] = e.target.value; save(); };
    // 卡關
    $('#stb').onclick = () => {
      const tx = $('#stx').value.trim(); if (!tx) { $('#stmsg').textContent = '先寫一下卡在哪。'; return; }
      p.stuck.push({ id, sec: live ? live.cur : '', text: tx, ts: Date.now(), resolved: false }); save(true);
      $('#stx').value = ''; $('#stmsg').textContent = '已記下。到「卡關記錄」可以一次複製給 Claude。'; const a = $('.top a[href="#/stuck"]'); if (a) a.innerHTML = `卡關記錄 <span class="badge">${p.stuck.filter(s => !s.resolved).length}</span>`;
    };
    // 常見問題
    renderFaq(d, '', null);
    $('#fq').oninput = e => renderFaq(d, e.target.value, null);
    $('#fsel').onchange = e => { if (e.target.value !== '') { $('#fq').value = ''; renderFaq(d, '', +e.target.value); } };
    // 教材 iframe 高度
    const mat = $('#mat');
    if (mat) window.onmessage = e => { if (e.source === mat.contentWindow && e.data && e.data.lpH) { mat.style.height = Math.max(600, e.data.lpH + 20) + 'px'; if (live && live.target && Date.now() < live.target.until) { const s = $('#sec-' + live.target.k); if (s) { live.hold = Date.now() + 600; s.scrollIntoView({ block: 'start' }); } } } };

    startLive(id);
    const tgt = (q.resume && p.last && p.last.id === id && p.last.sec) ? p.last.sec : (q.sec || null);
    if (tgt) {
      // 教材頁載入後會變高，把要去的段落往下推；載入完成前再對準一次，使用者自己捲動就取消
      if (live && mat && ['video', 'material'].indexOf(tgt) < 0) { live.target = { k: tgt, until: Date.now() + 6000 }; const stop = () => { if (live) live.target = null; ['wheel', 'touchstart', 'keydown'].forEach(ev => window.removeEventListener(ev, stop)); }; ['wheel', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, stop, { passive: true })); }
      setTimeout(() => goSec(tgt), 50);
    }
    else window.scrollTo(0, 0);
  }
  function goSec(k) { const s = $('#sec-' + k); if (live) { live.cur = k; $$('[data-go]').forEach(a => a.classList.toggle('on', a.dataset.go === k)); live.hold = Date.now() + 1200; const pp = P(); if (pp.last && pp.last.id) { pp.last.sec = k; pp.last.ts = Date.now(); save(); } } if (s) s.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }

  function renderFaq(d, query, openK, boostSec) {
    const list = (d.faq || []).map((f, k) => ({ f, k }));
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let res = terms.length ? list.filter(({ f }) => { const h = (f.q + ' ' + f.a + ' ' + (f.tags || []).join(' ')).toLowerCase(); return terms.every(t => h.includes(t)); }) : list;
    const bs = boostSec || (live && live.boost);
    if (bs) res = res.slice().sort((a, b) => (b.f.where === bs) - (a.f.where === bs));
    const el = $('#flist'); if (!el) return;
    el.innerHTML = res.length ? res.map(({ f, k }) => `<details class="faq" id="faq-${k}" ${openK === k ? 'open' : ''}><summary>${bs && f.where === bs ? `<span class="tag" style="border-color:var(--warn);color:var(--warn-ink)">跟「${SEC[bs] || bs}」有關</span> ` : ''}${md(f.q)}</summary><div class="a">${md(f.a)}</div>${(f.tags || []).map(t => `<span class="tag">${E(t)}</span>`).join('')}</details>`).join('')
      : `<p class="empty">這課沒找到「${E(query)}」。<a href="#/faq?q=${encodeURIComponent(query)}">到全部課程找</a>，或在下面「卡住了？」記下來。</p>`;
    if (openK != null) { const x = $('#faq-' + openK); if (x) x.scrollIntoView({ block: 'center' }); }
  }

  /* 停留偵測：在同一段停太久（真的有在動滑鼠/鍵盤/播影片才算）→ 小提示 */
  function startLive(id) {
    const p = P();
    live = { id, cur: null, dwell: {}, prompted: {}, lastAct: Date.now(), back: 0, boost: null };
    const v = $('#vid');
    if (v) {
      let lastT = 0;
      v.addEventListener('timeupdate', () => { if (v.currentTime + 2 < lastT) { live && live.back++; } lastT = v.currentTime; if (live) live.lastAct = Date.now(); });
      v.addEventListener('ended', () => { if (live) live.back++; });
    }
    live.onScroll = () => { if (live && live.hold && Date.now() < live.hold) return; const y = 240; const all = $$('section.s'); let cur = all.length ? all[0].dataset.sec : null; for (const s of all) { if (s.getBoundingClientRect().top <= y) cur = s.dataset.sec; }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && all.length) cur = all[all.length - 1].dataset.sec;
      if (live && cur !== live.cur) { live.cur = cur; $$('[data-go]').forEach(a => a.classList.toggle('on', a.dataset.go === cur)); if (cur) { p.last = { id, sec: cur, ts: Date.now() }; save(); } } };
    window.addEventListener('scroll', live.onScroll, { passive: true });
    setTimeout(() => { if (live) live.onScroll(); }, 400);
    const STEP = 15000;
    live.tick = setInterval(() => {
      if (!live || document.hidden) return;
      const playing = v && !v.paused && !v.ended;
      if (!playing && Date.now() - live.lastAct > 90000) return; // 沒在動就不算時間
      const k = live.cur || 'video';
      const tk = dkey(new Date()); p.log[tk] = (p.log[tk] || 0) + STEP;
      const vm = p.visited[id] = p.visited[id] || {}; vm[k] = (vm[k] || 0) + STEP;
      live.dwell[k] = (live.dwell[k] || 0) + STEP; save();
      const lim = p.stuckMin * 60000 * (k === 'material' || k === 'checks' ? 2 : 1);
      const n = live.prompted[k] || 0;
      if (live.dwell[k] >= lim * (n + 1)) { live.prompted[k] = n + 1; toast(k, Math.round(live.dwell[k] / 60000)); }
      else if (k === 'video' && live.back >= 3 && !live.prompted.vback) { live.prompted.vback = 1; toast('video', 0, true); }
    }, STEP);
  }
  function toast(sec, mins, vback) {
    if ($('#toast')) return;
    const t = document.createElement('div'); t.className = 'toast'; t.id = 'toast'; t.setAttribute('role', 'status');
    t.innerHTML = `<b>${vback ? '影片同一段看了好幾次' : `你在「${SEC[sec] || sec}」停了 ${mins} 分鐘`}，是不是哪裡卡住了？</b>
      <div class="row"><button class="btn pri sm" data-a="faq">看相關的常見問題</button><button class="btn warn sm" data-a="stuck">記下卡關</button><button class="btn ghost sm" data-a="x">沒事，繼續</button></div>`;
    document.body.appendChild(t);
    t.onclick = e => {
      const a = e.target.dataset && e.target.dataset.a; if (!a) return; t.remove();
      if (a === 'faq') { if (live) live.boost = sec; const d = lessonCache[live.id]; d.then(x => { renderFaq(x, '', null, sec); goSec('faq'); }); }
      if (a === 'stuck') { goSec('stuck'); const s = $('#stx'); if (s && !s.value) s.value = `卡在「${SEC[sec] || sec}」：`; setTimeout(() => s && s.focus(), 400); }
    };
  }

  /* ---------- 全部常見問題 ---------- */
  async function viewFaq(q) {
    app.innerHTML = topbar() + `<div class="wrap"><main class="main" style="max-width:980px;margin:0 auto"><h1>找問題</h1><p class="muted">在全部 ${order.length} 課的常見問題裡找。打幾個字就會列出來，點開就有解法。</p>
      <div class="faqbar"><input id="gq" type="search" placeholder="例如：燒錄失敗、COM、亂碼、CRC、ping" value="${E(q.q || '')}" aria-label="搜尋全部常見問題"></div><div id="glist"><p class="muted">載入中…</p></div></main></div>` + foot();
    bindTop();
    const all = [];
    await Promise.all(order.map(async l => { try { const d = await lesson(l.id); (d.faq || []).forEach((f, k) => all.push({ l, f, k })); } catch (e) { } }));
    all.sort((a, b) => idx[a.l.id] - idx[b.l.id] || a.k - b.k);
    const draw = () => {
      const terms = $('#gq').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const res = terms.length ? all.filter(({ f }) => { const h = (f.q + ' ' + f.a + ' ' + (f.tags || []).join(' ')).toLowerCase(); return terms.every(t => h.includes(t)); }) : [];
      $('#glist').innerHTML = !terms.length ? `<p class="muted">共 ${all.length} 條常見問題，輸入關鍵字開始找。</p>` : res.length ? `<p class="muted small">找到 ${res.length} 條</p>` + res.slice(0, 80).map(({ l, f }) => `<details class="faq"><summary>${md(f.q)}　<span class="tag">${E(shortName(l))}</span></summary><div class="a">${md(f.a)}</div><p style="margin-top:8px"><a href="#/l/${l.id}?sec=faq">到這課看</a></p></details>`).join('') : `<p class="empty">沒找到，換個說法試試，或到該課的「卡住了？」記下來。</p>`;
    };
    $('#gq').oninput = draw; draw();
  }

  /* ---------- 零件 ---------- */
  async function getParts() { if (!parts) { try { parts = await getJSON(base() + 'parts.json'); } catch (e) { parts = []; } } return parts; }
  async function viewParts(q) {
    const p = P(); const ps = await getParts();
    const f = q.f || 'all';
    const groups = [['課程 01～04 要準備的', ps.filter(x => !x.key.startsWith('bb:'))], ['麵包板編碼器模擬器（依購買清單）', ps.filter(x => x.key.startsWith('bb:'))]];
    const needAll = ps.filter(x => !p.have[x.key]);
    const cost = needAll.reduce((s, x) => s + (x.price || 0), 0);
    const rows = list => list.filter(x => f === 'all' || (f === 'need' ? !p.have[x.key] : p.have[x.key])).map(x => `<tr><th scope="row" style="font-weight:500">${E(x.name)}</th><td>${E(x.spec)}</td><td>${E(x.qty)}</td><td>${E(x.use)}${x.lessons && x.lessons.length ? '　' + x.lessons.slice(0, 3).map(id => `<a href="#/l/${id}">看</a>`).join(' ') : ''}</td><td><button type="button" class="pill ${p.have[x.key] ? 'st-have' : 'st-need'}" data-k="${E(x.key)}">${p.have[x.key] ? '已經有' : '還沒買'}</button></td></tr>`).join('');
    app.innerHTML = topbar() + `<div class="wrap"><main class="main"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:flex-end"><div><h1>零件總表</h1><p class="muted">所有課程和專案要用的零件。點狀態切換「已經有／還沒買」，自動記住。板子本身與板上元件不列。</p></div>
      <div class="note">還沒買 ${needAll.length} 項${cost ? `，有標價的約 NT$ ${cost}` : ''}</div></div>
      <div class="chips">${[['all', '全部'], ['need', '還沒買'], ['have', '已經有']].map(([k, n]) => `<a class="btn sm ${f === k ? 'pri' : 'ghost'}" href="#/parts?f=${k}">${n}</a>`).join('')}<button class="btn sm" id="cpy" type="button">複製購物清單</button></div>
      ${groups.map(([n, list]) => `<h2 style="margin-top:8px">${n}</h2><div class="scroll"><table class="t" style="min-width:720px"><thead><tr><th style="width:22%">零件</th><th style="width:26%">規格</th><th style="width:7%">數量</th><th style="width:30%">用在哪</th><th style="width:15%">狀態</th></tr></thead><tbody>${rows(list) || '<tr><td colspan="5" class="muted">沒有</td></tr>'}</tbody></table></div>`).join('')}
      <p class="small muted">價格是購買清單裡的台灣一般行情大約值。課程 01～04 的零件數量照各課接線說明。</p></main></div>` + foot();
    bindTop();
    $$('[data-k]').forEach(b => b.onclick = () => { p.have[b.dataset.k] = !p.have[b.dataset.k]; save(true); viewParts(q); });
    $('#cpy').onclick = e => copyText('STM32 學習零件（還沒買）\n' + needAll.map(x => `- ${x.name}　${x.spec}　×${x.qty}`).join('\n'), e.target);
  }

  /* ---------- 卡關記錄與備份 ---------- */
  function viewStuck() {
    const p = P();
    const showAll = location.hash.includes('all=1');
    const list = p.stuck.map((s, k) => ({ s, k })).filter(({ s }) => showAll || !s.resolved).reverse();
    const nm = id => order[idx[id]] ? `${shortName(order[idx[id]])} ${order[idx[id]].title}` : id;
    const exportTxt = () => { const o = p.stuck.filter(s => !s.resolved); return `【STM32 卡關記錄 ${o.length} 項】\n` + o.map((s, k) => `${k + 1}. ${nm(s.id)}${s.sec ? '（' + (SEC[s.sec] || s.sec) + '）' : ''}，${new Date(s.ts).toLocaleString('zh-TW', { hour12: false })}：${s.text}`).join('\n'); };
    app.innerHTML = topbar() + `<div class="wrap"><div class="cols"><main class="main"><h1>卡關記錄</h1><p class="muted">在課程頁按「記下這個卡關」就會出現在這裡。按「複製給 Claude」貼到聊天裡，就能針對卡的地方補教。</p>
      <div class="chips"><button class="btn warn" id="cp" type="button">複製未解決的給 Claude</button><a class="btn ghost" href="${showAll ? '#/stuck' : '#/stuck?all=1'}">${showAll ? '只看未解決' : '也顯示已解決'}</a></div>
      ${list.length ? list.map(({ s, k }) => `<div class="card"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px"><b>${E(nm(s.id))}${s.sec ? `　<span class="muted small">${E(SEC[s.sec] || s.sec)}</span>` : ''}</b><span class="muted small">${E(new Date(s.ts).toLocaleString('zh-TW', { hour12: false }))}${s.resolved ? '　已解決' : ''}</span></div><p style="margin:6px 0 10px">${E(s.text)}</p>
        <div class="chips"><a class="btn sm" href="#/l/${s.id}?sec=${s.sec || 'faq'}">回到這課</a><button class="btn sm ghost" data-r="${k}" type="button">${s.resolved ? '改回未解決' : '標記已解決'}</button><button class="btn sm ghost" data-del="${k}" type="button">刪除</button></div></div>`).join('') : '<p class="empty">目前沒有卡關記錄。</p>'}
      ${p.stuck.some(s => !s.resolved) ? `<div class="small muted">複製出來會長這樣：</div><pre class="card" style="white-space:pre-wrap;font:14px/1.6 'JetBrains Mono',monospace;margin:0">${E(exportTxt())}</pre>` : ''}</main>
      <aside class="side"><div class="card"><h2>進度備份</h2><p class="small">打勾、筆記、卡關、目標都存在這台電腦的瀏覽器。換電腦、換瀏覽器或清除瀏覽資料前先備份。</p>
        <div style="display:grid;gap:8px"><button class="btn pri" id="bk" type="button">下載備份檔</button><label class="btn" for="rs">從備份檔還原</label><input id="rs" type="file" accept="application/json,.json" style="position:absolute;opacity:0;width:1px;height:1px"></div><p id="bkm" class="small muted" style="margin-top:8px">${S.backupAt ? '上次備份：' + new Date(S.backupAt).toLocaleString('zh-TW', { hour12: false }) : '還沒備份過'}</p></div>
        <div class="card"><h2>所有筆記</h2>${Object.entries(p.notes).filter(([, v]) => v && v.trim()).map(([id, v]) => `<p><a href="#/l/${id}?sec=stuck">${E(nm(id))}</a><br><span class="small">${E(v)}</span></p>`).join('') || '<p class="empty">還沒有筆記。</p>'}</div></aside></div></div>` + foot();
    bindTop();
    $('#cp').onclick = e => copyText(exportTxt(), e.target);
    $$('[data-r]').forEach(b => b.onclick = () => { const s = p.stuck[+b.dataset.r]; s.resolved = !s.resolved; save(true); viewStuck(); });
    $$('[data-del]').forEach(b => b.onclick = () => { if (b.dataset.sure) { p.stuck.splice(+b.dataset.del, 1); save(true); viewStuck(); } else { b.dataset.sure = 1; b.textContent = '再按一次刪除'; } });
    $('#bk').onclick = () => {
      S.backupAt = Date.now(); save(true);
      const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `STM32學習進度_${dkey(new Date())}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      $('#bkm').textContent = '已下載備份檔。';
    };
    $('#rs').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(t => { const o = JSON.parse(t); if (!o || typeof o !== 'object' || !o.subj) throw new Error('bad'); S = o; save(true); applyLook(); $('#bkm').textContent = '已還原。'; route(); })
        .catch(() => { $('#bkm').textContent = '這個檔案不是學習進度備份檔，沒有還原。'; });
    };
  }

  /* ---------- 設定 ---------- */
  function viewSettings() {
    const p = P(); const g = p.goal || {};
    const defDate = dkey(addDays(today(), 90));
    app.innerHTML = topbar() + `<div class="wrap"><main class="main" style="max-width:760px;margin:0 auto"><h1>設定</h1>
      <section class="card"><h2>我的目標</h2><div class="form">
        <label>要學到哪一課<select class="in" id="gl">${cat.series.map(se => `<optgroup label="${E(se.name)}">${se.lessons.map(l => `<option value="${l.id}" ${g.lesson === l.id ? 'selected' : ''}>${E(l.label + '　' + l.title)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label>哪天前<input class="in" type="date" id="gd" value="${E(g.date || defDate)}"></label>
        <label>目標說明（選填）<input class="in" id="gt" maxlength="60" value="${E(g.text || '')}" placeholder="例如：做出編碼器模擬器裝上機台"></label></div></section>
      <section class="card"><h2>想學多久</h2><div class="form">
        <label>每個學習日學幾分鐘<input class="in" type="number" id="pm" min="5" max="600" step="5" value="${p.plan.min}"></label>
        <div><div style="margin-bottom:4px">哪幾天學</div><div class="days">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" data-d="${d}" ${p.plan.days.includes(d) ? 'checked' : ''}>星期${WD[d]}</label>`).join('')}</div></div>
        <label>同一段停留超過幾分鐘提示「是不是卡住了」<input class="in" type="number" id="sm" min="3" max="120" value="${p.stuckMin}"></label></div></section>
      <section class="card"><h2>外觀</h2><div class="chips"><button class="btn ${S.theme === 'dark' ? 'pri' : ''}" data-th="dark" type="button">深色</button><button class="btn ${S.theme === 'light' ? 'pri' : ''}" data-th="light" type="button">淺色</button><button class="btn ${S.size === 'normal' ? 'pri' : ''}" data-sz="normal" type="button">字一般</button><button class="btn ${S.size === 'large' ? 'pri' : ''}" data-sz="large" type="button">字大一點</button></div></section>
      <div class="chips"><button class="btn pri" id="sv" type="button">儲存設定</button><span id="svm" class="muted"></span></div>
      <section class="card"><h2>清除全部進度</h2><p class="small muted">會刪掉這台電腦裡的打勾、筆記、卡關和目標。建議先到「卡關記錄」頁下載備份。</p><button class="btn ghost" id="rst" type="button">清除全部進度</button></section></main></div>` + foot();
    bindTop();
    $$('[data-th]').forEach(b => b.onclick = () => { S.theme = b.dataset.th; applyLook(); save(true); viewSettings(); });
    $$('[data-sz]').forEach(b => b.onclick = () => { S.size = b.dataset.sz; applyLook(); save(true); viewSettings(); });
    $('#sv').onclick = () => {
      const days = $$('[data-d]').filter(c => c.checked).map(c => +c.dataset.d);
      const pm = Math.max(5, Math.min(600, parseInt($('#pm').value) || 40));
      p.goal = { lesson: $('#gl').value, date: $('#gd').value || defDate, text: $('#gt').value.trim() };
      p.plan = { min: pm, days: days.length ? days : [1, 2, 3, 4, 5] };
      p.stuckMin = Math.max(3, Math.min(120, parseInt($('#sm').value) || 12));
      save(true); $('#svm').textContent = '已儲存，回首頁看「離目標還有多遠」。';
    };
    $('#rst').onclick = e => { const b = e.target; if (b.dataset.sure) { S.subj[S.cur] = {}; save(true); route(); } else { b.dataset.sure = 1; b.textContent = '確定清除？再按一次'; } };
  }

  /* ---------- 資料 ---------- */
  function viewData() {
    const b = base();
    app.innerHTML = topbar() + `<div class="wrap"><main class="main" style="max-width:1040px;margin:0 auto"><h1>資料</h1>
      <section class="card" id="boards"><h2>板子腳位</h2>${cat.boards.map(bd => `<h3>${E(bd.title)}</h3><ul>${bd.items.map(i => `<li>${md(i)}</li>`).join('')}</ul>`).join('')}<p class="small muted">白羊座照原理圖 V1.2 核對；H563ZI 照 UM3115。</p></section>
      <section class="card" id="enc"><h2>編碼器模擬器（白羊座）完整開發流程</h2><p class="muted">從寫程式到燒錄的整套流程，約 8 分鐘。</p><video controls preload="metadata" src="${b + cat.files.encVideo}"></video>
        <div class="chips"><a class="btn" href="${b + cat.files.encPage}" target="_blank" rel="noopener">教材網頁</a><a class="btn" href="${b + cat.files.encZip}" download>下載程式 v1.0.0</a></div></section>
      <section class="card" id="bb"><h2>麵包板編碼器模擬器（NUCLEO-L432KC）</h2><p class="muted">16 關的完整 PDF 與分批購買清單，網站上的「實作」系列就是照這份做的。</p><div class="chips"><a class="btn" href="${b + cat.files.bbPdf}" target="_blank" rel="noopener">課程 PDF</a><a class="btn" href="${b + cat.files.bbXlsx}" download>購買清單 Excel</a></div></section>
      <section class="card" id="cases"><h2>外殼 3D 列印檔</h2>${cat.cases.map(c => `<h3>${E(c.board)}</h3>${c.files.filter(f => /\.png$/.test(f.path)).map(f => `<img loading="lazy" src="${b + f.path}" alt="${E(c.board)} 外殼${E(f.name)}" style="max-width:100%;border-radius:10px;background:#fff">`).join('')}<div class="chips">${c.files.filter(f => !/\.png$/.test(f.path)).map(f => `<a class="btn sm" href="${b + f.path}" download>${E(f.name)}</a>`).join('')}</div>`).join('')}</section>
      </main></div>` + foot();
    bindTop();
    const h = location.hash.split('#')[2]; if (h) setTimeout(() => { const el = document.getElementById(h); if (el) el.scrollIntoView(); }, 30);
  }

  function viewAbout() {
    app.innerHTML = topbar() + `<div class="wrap"><main class="main" style="max-width:820px;margin:0 auto"><h1>使用聲明與授權</h1>
      <section class="card"><h2>僅供個人學習使用</h2><p>這個網站是作者自己學 STM32 用的學習筆記，不收費、不營利。歡迎自學參考，但<b>禁止販售、拿去開課收費、放進付費產品，或任何商業用途</b>。</p>
      <p>網站裡作者自己寫的文字、圖、影片與範例程式，依 <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hant" target="_blank" rel="noopener">創用 CC 姓名標示－非商業性－相同方式分享 4.0 國際（CC BY-NC-SA 4.0）</a> 授權：轉載要標示來源、不可商業使用、改作後也要用同樣授權分享。</p>
      <p>程式壓縮檔裡由 CubeMX 產生的檔案、意法半導體 HAL／CMSIS 等第三方檔案，依它們自己的授權條款。晶片手冊頁碼只是出處標示，手冊本身請到原廠網站下載。</p></section>
      <section class="card"><h2>安全</h2><p>內容都對照官方手冊和原理圖整理，但沒有在每一塊板子上實測，可能有錯。接 24 V、PLC、繼電器前請自行確認接線與電壓，使用風險自負。</p></section>
      <section class="card"><h2>進度存在哪</h2><p>打勾、筆記、卡關記錄、目標只存在你這台電腦的瀏覽器（localStorage），不會上傳到任何地方。換電腦前請在「卡關記錄」頁下載備份檔。</p></section></main></div>` + foot();
    bindTop();
  }

  /* ---------- 路由 ---------- */
  function parseHash() {
    const h = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = h.split('?');
    const q = {}; (qs || '').split('&').filter(Boolean).forEach(kv => { const [k, v] = kv.split('='); q[decodeURIComponent(k)] = decodeURIComponent((v || '').split('#')[0]); });
    return { parts: path.split('#')[0].split('/').filter(Boolean), q };
  }
  async function route() {
    leaveLesson(); window.onmessage = null;
    const { parts: ps, q } = parseHash();
    try {
      if (!cat) await loadCatalog();
      if (ps[0] === 'l' && ps[1]) await viewLesson(ps[1], q);
      else if (ps[0] === 'parts') await viewParts(q);
      else if (ps[0] === 'stuck') viewStuck();
      else if (ps[0] === 'faq') await viewFaq(q);
      else if (ps[0] === 'settings') viewSettings();
      else if (ps[0] === 'data') viewData();
      else if (ps[0] === 'about') viewAbout();
      else { await viewHome(); window.scrollTo(0, 0); }
    } catch (e) {
      console.error(e);
      app.innerHTML = `<div class="wrap"><h1>載入失敗</h1><p>網站資料讀不到。若是直接雙擊 index.html 開啟，請改用 GitHub 網址開，或在資料夾執行本機伺服器（說明見 README）。</p><p class="muted small">${E(e.message)}</p></div>`;
    }
  }
  const act = () => { if (live) live.lastAct = Date.now(); };
  ['mousemove', 'keydown', 'scroll', 'touchstart', 'click'].forEach(ev => window.addEventListener(ev, act, { passive: true }));
  window.addEventListener('hashchange', route);
  route();
})();
