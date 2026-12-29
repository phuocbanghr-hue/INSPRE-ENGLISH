/* Giáo trình HSK 3: nghe bài khoá + làm sách bài tập, tự chấm điểm */
const A = 'docs/zh/audio/', P = 'docs/zh/sbt/p-';
let data = null, mock = null, gram = null, voc = null, pic = null, cur = 0, view = 'nghe', timer = null;
const store = () => { try { return JSON.parse(localStorage.getItem('zh_hsk3') || '{}'); } catch (e) { return {}; } };
const save = o => { try { localStorage.setItem('zh_hsk3', JSON.stringify(o)); } catch (e) {} };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = s => String(s || '').replace(/[\s。，、？！；：“”"'.,?!;:]/g, '');
const PARTS = [
  ['Nghe 1: chọn hình', 1, 5, 'ABCDEF'], ['Nghe 2: đúng hay sai', 6, 10, 'VX'], ['Nghe 3: hội thoại ngắn', 11, 15, 'ABC'], ['Nghe 4: hội thoại dài', 16, 20, 'ABC'],
  ['Đọc 1: ghép câu trả lời', 21, 25, 'ABCDEF'], ['Đọc 2: điền từ', 26, 30, 'ABCDEF'], ['Đọc 3: chọn đáp án', 31, 35, 'ABC'],
  ['Viết 1: sắp xếp thành câu', 36, 40, ''], ['Viết 2: viết chữ Hán theo pinyin', 41, 45, ''], ['Viết 3: điền hai chữ (cách nhau dấu phẩy)', 46, 50, '']
];
const lab = c => c === 'V' ? '√ Đúng' : c === 'X' ? '× Sai' : c;

export async function renderHSK3(box, opt = {}) {
  if (!data) {
    box.innerHTML = '<p class="muted">Đang tải giáo trình...</p>';
    try {
      const get = async u => { const r = await fetch(u); if (!r.ok) throw 0; return r.json(); };
      const [c, g, v, h] = await Promise.all([get('docs/zh/hsk3.json?v=3'), get('docs/zh/hsk3-nguphap.json?v=1'), get('docs/zh/hsk3-tuvung.json?v=1'), get('docs/zh/hsk3-anh.json?v=1')]); data = c.lessons; mock = c.mock; gram = g; voc = v; pic = h;
    }
    catch (e) { box.innerHTML = '<p class="muted">Không tải được giáo trình. Em kiểm tra mạng rồi mở lại tab này.</p>'; return; }
  }
  const draw = () => {
    clearInterval(timer); if (window.speechSynthesis) speechSynthesis.cancel();
    if (view === 'thi') return exam();
    if (view === 'on') return review();
    const S = store(), L = data[cur], id = String(L.n).padStart(2, '0'), done = data.filter(x => S[x.n] && S[x.n].best != null).length;
    box.innerHTML = `${today()}<p class="muted">Đã làm bài tập ${done}/20 bài. Mỗi bài: nghe bài khoá, đọc theo, rồi làm sách bài tập.</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">${data.map((x, i) => { const b = S[x.n] && S[x.n].best; return `<button class="btn ${i === cur ? '' : 'soft'} sm" data-les="${i}" title="${esc(x.t)}" style="min-width:52px">${x.n}${b != null ? ` <small>${b}%</small>` : ''}</button>`; }).join('')}</div>
      <p><button class="btn soft sm" data-view="thi">Thi thử HSK 3 (80 câu, 85 phút)${S.mock && S.mock.best != null ? ` · điểm cao nhất ${S.mock.best}/300` : ''}</button></p>
      <h3 style="margin:6px 0 10px">Bài ${L.n}: ${esc(L.t)}</h3>
      <div class="dl-tabs" style="margin-bottom:12px">${[['nghe', '1. Nghe'], ['tu', '2. Từ vựng'], ['np', '3. Ngữ pháp'], ['lam', '4. Bài tập'], ['gc', '5. Ghép câu']].map(v => `<button class="btn ${v[0] === view ? '' : 'soft'} sm" data-view="${v[0]}">${v[1]}${isDone(S, L.n, v[0]) ? ' ✓' : ''}</button>`).join('')}</div>
      <div id="h3-b">${view === 'nghe' ? listen(id) : view === 'np' ? grammar(L) : view === 'tu' ? words(L) : view === 'gc' ? game(L) : work(L, S[L.n] || {})}</div>`;
    box.querySelectorAll('[data-les]').forEach(b => b.onclick = () => { cur = +b.dataset.les; draw(); });
    box.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { view = b.dataset.view; draw(); });
    view === 'nghe' ? bindListen(L) : view === 'np' ? bindGrammar(L) : view === 'tu' ? bindWords(L) : view === 'gc' ? bindGame(L) : bindWork(L);
    bindToday();
  };
  const listen = id => `<p class="muted">Cách học: lần 1 nghe không nhìn sách; lần 2 chỉnh chậm 0.75 và đọc đuổi theo; lần 3 nghe tốc độ thường. Bật "Lặp lại" để luyện một đoạn nhiều lần.</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px">${[0.75, 1, 1.25].map(r => `<button class="btn soft sm" data-rate="${r}">${r}×</button>`).join('')}<label style="margin-left:8px"><input type="checkbox" id="h3-loop"> Lặp lại</label></div>
    <div style="display:grid;gap:10px">${['Bài khoá 1', 'Bài khoá 2', 'Bài khoá 3', 'Bài khoá 4', 'Luyện đọc'].map((n, k) => `<div style="border:1px solid #E5E9F0;border-radius:12px;padding:10px 12px"><b>${n}</b><audio controls preload="none" src="${A}${id}-${k + 1}.mp3" style="width:100%;margin-top:6px"></audio></div>`).join('')}</div>
    <p style="margin-top:12px"><a href="${A}00.mp3" target="_blank" rel="noopener">Nghe lời giới thiệu giáo trình</a></p>`;
  const bindListen = L => {
    const au = [...box.querySelectorAll('audio')]; let rate = 1;
    au.forEach(a => a.onended = () => mark(L.n, 'nghe'));
    au.forEach(a => a.onplay = () => { au.forEach(o => o !== a && o.pause()); a.playbackRate = rate; a.loop = box.querySelector('#h3-loop').checked; });
    box.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => { rate = +b.dataset.rate; au.forEach(a => a.playbackRate = rate); box.querySelectorAll('[data-rate]').forEach(x => x.classList.toggle('soft', x !== b)); });
    box.querySelector('#h3-loop').onchange = e => au.forEach(a => a.loop = e.target.checked);
  };
  const speak = (lines, rate) => {
    if (!window.speechSynthesis) return alert('Trình duyệt này không có giọng đọc. Em dùng Chrome hoặc Safari nhé.');
    speechSynthesis.cancel();
    const v = speechSynthesis.getVoices().find(x => /^zh[-_]CN/i.test(x.lang)) || speechSynthesis.getVoices().find(x => /^zh/i.test(x.lang));
    lines.forEach(([who, text]) => { const u = new SpeechSynthesisUtterance((who === 'q' ? '问：' : '') + text); u.lang = 'zh-CN'; if (v) u.voice = v; u.rate = rate; u.pitch = who === 'm' ? 0.75 : who === 'f' ? 1.25 : 1; speechSynthesis.speak(u); });
  };
  const say = (l, n) => l && l[n] ? `<button type="button" class="btn soft sm" data-say="${n}" style="padding:4px 10px">Máy đọc</button>` : '';
  const bindSay = (f, l) => f.querySelectorAll('[data-say]').forEach(b => b.onclick = () => speak(l[b.dataset.say], 0.85));
  const grammar = L => `<p class="muted">Đọc cấu trúc, đọc to ví dụ, rồi chọn đáp án để tự kiểm tra.</p>${(gram[L.n] || []).map((g, i) => `<div style="border:1px solid #E5E9F0;border-radius:12px;padding:12px;margin-bottom:10px">
    <b style="font-size:1.1rem">${esc(g[0])}</b><div class="muted">${esc(g[1])}</div>
    <div style="margin:8px 0"><span style="font-size:1.25rem">${esc(g[2])}</span> <button type="button" class="btn soft sm" data-ex="${i}" style="padding:3px 9px">Nghe</button><div class="muted">${esc(g[3])}</div></div>
    <div style="margin-bottom:6px">${esc(g[4])}</div><div style="display:flex;gap:6px;flex-wrap:wrap">${g[5].map((o, k) => [o, k]).sort(() => Math.random() - 0.5).map(([o, k]) => `<button type="button" class="btn soft sm" data-g="${i}" data-k="${k}">${esc(o)}</button>`).join('')}</div><div data-gr="${i}" style="margin-top:6px" aria-live="polite"></div></div>`).join('')}`;
  const bindGrammar = L => {
    box.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => speak([['n', gram[L.n][b.dataset.ex][2]]], 0.85));
    box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const good = +b.dataset.k === gram[L.n][b.dataset.g][6], r = box.querySelector(`[data-gr="${b.dataset.g}"]`); r.textContent = good ? '✓ Đúng' : '✗ Chưa đúng, em thử lại.'; r.style.color = good ? '#13795b' : '#B3122A'; if (good) { r.dataset.ok = 1; if (box.querySelectorAll('[data-gr][data-ok]').length === gram[L.n].length) mark(L.n, 'np'); } });
  };
  const DAY = 864e5, GAP = [0, 1, 3, 7, 14, 30];
  const today0 = () => new Date().toDateString();
  const mark = (n, k) => { const S = store(); S[n] = { ...S[n], done: { ...(S[n] || {}).done, [k]: 1 } }; touch(S); save(S); };
  const touch = S => { const t = today0(); if (S.day !== t) { S.streak = S.day === new Date(Date.now() - DAY).toDateString() ? (S.streak || 0) + 1 : 1; S.day = t; } };
  const isDone = (S, n, k) => k === 'lam' ? !!(S[n] && S[n].best != null) : !!(S[n] && S[n].done && S[n].done[k]);
  const allWords = () => Object.values(voc).flat();
  const due = S => allWords().filter(w => S.w && S.w[w[0]] && S.w[w[0]].due <= Date.now());
  const answerWord = (w, good) => { const S = store(); S.w = S.w || {}; const b = good ? Math.min(((S.w[w] || {}).box || 0) + 1, 5) : 0; S.w[w] = { box: b, due: Date.now() + GAP[b] * DAY }; touch(S); save(S); };
  const today = () => {
    const S = store(), steps = [['nghe', 'nghe bài khoá'], ['tu', 'học từ vựng'], ['np', 'học ngữ pháp'], ['lam', 'làm bài tập'], ['gc', 'ghép câu ôn lại']];
    let next = null;
    for (let i = 0; i < data.length && !next; i++) for (const st of steps) if (!isDone(S, data[i].n, st[0])) { next = [i, st[0], st[1]]; break; }
    const d = due(S).length, learned = Object.values(S.w || {}).filter(x => x.box >= 3).length, live = S.day === today0() || S.day === new Date(Date.now() - DAY).toDateString();
    return `<div style="border:1px solid #F3C9D0;background:#FFF5F6;border-radius:14px;padding:12px 14px;margin-bottom:14px">
      <b>Hôm nay học gì?</b> <span class="muted">Chuỗi ${live ? S.streak || 0 : 0} ngày · đã nhớ chắc ${learned}/${allWords().length} từ</span>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${d ? `<button class="btn sm" data-view="on">Ôn ${d} từ đến hạn</button>` : ''}${next ? `<button class="btn ${d ? 'soft' : ''} sm" data-next="${next[0]}" data-step="${next[1]}">Bài ${data[next[0]].n}: ${next[2]}</button>` : '<span>Em đã học xong 20 bài. Làm thi thử nhé!</span>'}</div></div>`;
  };
  const bindToday = () => { const b = box.querySelector('[data-next]'); if (b) b.onclick = () => { cur = +b.dataset.next; view = b.dataset.step; draw(); }; };
  const shuffle = a => [...a].sort(() => Math.random() - 0.5);
  // Tu vung: the hoc + kiem tra
  const TINT = ['#FFE3E8', '#E3F1FF', '#E6F8E4', '#FFF1D6', '#F0E6FF', '#DFF7F5'];
  const INK = 'color:#1b1b22;font:inherit;cursor:pointer;border:0;border-radius:16px';
  // docs/zh/hsk3-anh.json: {"熊猫": "xiongmao.jpg"}, ảnh đặt trong docs/zh/img/
  const img = (w, h) => pic[w] ? `<img src="docs/zh/img/${encodeURIComponent(pic[w])}" alt="" style="width:100%;max-width:${h * 1.4}px;height:${h}px;object-fit:cover;border-radius:12px">` : '';
  const clue = (w, h, size) => img(w[0], h) || `<span style="display:inline-block;font-size:${size};font-weight:700;line-height:1.3">${esc(w[2])}</span>`;
  const words = L => `<p class="muted">${voc[L.n].length} từ mới. Đoán chữ Hán trước, rồi bấm thẻ để nghe và lật. Sau đó chơi trò cho nhớ.</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px">${voc[L.n].map((w, i) => `<button type="button" data-card="${i}" style="${INK};background:${TINT[i % 6]};min-height:150px;padding:10px 6px"><span data-front>${clue(w, 100, '1.15rem')}<br><small>Bấm để lật</small></span><span data-back hidden><span style="display:block;font-size:2rem;font-weight:700">${w[0]}</span><span style="display:block;color:#0B5CA8">${esc(w[1])}</span><span style="display:block">${esc(w[2])}</span></span></button>`).join('')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button type="button" class="btn" id="h3-pair">Lật cặp chữ – nghĩa</button><button type="button" class="btn" id="h3-race">Đoán từ nhanh 60 giây</button><button type="button" class="btn soft" id="h3-qgo">Kiểm tra từ vựng</button></div>
    <div id="h3-q" style="margin-top:14px" aria-live="polite"></div>`;
  const bindWords = L => {
    box.querySelectorAll('[data-card]').forEach(b => b.onclick = () => { const w = voc[L.n][b.dataset.card], f = b.querySelector('[data-front]'), k = b.querySelector('[data-back]'); f.hidden = !f.hidden; k.hidden = !k.hidden; if (!k.hidden) speak([['n', w[0]]], 0.8); });
    const el = box.querySelector('#h3-q'), go = fn => () => { clearInterval(timer); fn(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    box.querySelector('#h3-qgo').onclick = go(() => quiz(el, voc[L.n], (ok, n) => { if (ok >= n * 0.8) { if (!isDone(store(), L.n, 'tu') && opt.onXP) opt.onXP(ok); mark(L.n, 'tu'); } }));
    box.querySelector('#h3-pair').onclick = go(() => pairs(el, voc[L.n]));
    box.querySelector('#h3-race').onclick = go(() => race(el, voc[L.n], L.n));
  };
  const pairs = (el, list) => {
    const set = shuffle(list).slice(0, 6), cards = shuffle(set.flatMap(w => [{ w, pic: true }, { w, pic: false }]));
    let open = [], found = 0, moves = 0, busy = false;
    el.innerHTML = `<b data-st>Tìm 6 cặp chữ và nghĩa</b><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;max-width:460px">${cards.map((c, i) => `<button type="button" data-c="${i}" aria-label="Thẻ úp" style="${INK};background:#B10B32;color:#fff;height:96px;font-size:2rem">?</button>`).join('')}</div>`;
    const face = (b, c, up) => { b.innerHTML = up ? (c.pic ? clue(c.w, 76, '1rem') : `<b style="font-size:${c.w[0].length > 2 ? '1.4rem' : '2rem'}">${c.w[0]}</b>`) : '?'; b.style.background = up ? '#FFF1D6' : '#B10B32'; b.style.color = up ? '#1b1b22' : '#fff'; b.setAttribute('aria-label', up ? (c.pic ? c.w[2] : c.w[0]) : 'Thẻ úp'); };
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const c = cards[b.dataset.c];
      if (busy || c.done || open.some(o => o.b === b)) return;
      face(b, c, true); open.push({ b, c }); if (open.length < 2) return;
      moves++; const [x, y] = open;
      if (x.c.w === y.c.w) {
        x.c.done = y.c.done = true; x.b.style.background = y.b.style.background = '#CDEFD9'; speak([['n', c.w[0]]], 0.85); open = []; found++;
        el.querySelector('[data-st]').textContent = found === set.length ? `Giỏi quá! Đủ 6 cặp sau ${moves} lượt. Bấm “Lật cặp” để chơi tiếp.` : `${c.w[0]} (${c.w[1]}): ${c.w[2]} · còn ${set.length - found} cặp`;
      } else { busy = true; setTimeout(() => { face(x.b, x.c, false); face(y.b, y.c, false); open = []; busy = false; }, 900); }
    });
  };
  const race = (el, list, n) => {
    let score = 0, combo = 0, end = Date.now() + 60000, q = null, last = null;
    el.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;font-weight:700;max-width:460px"><span data-time></span><span data-score></span></div><div data-q></div>';
    const head = () => { el.querySelector('[data-score]').textContent = `${score} điểm${combo > 1 ? ` · ${combo} câu đúng liên tiếp` : ''}`; };
    const ask = () => {
      let w; do { w = shuffle(list)[0]; } while (w === last && list.length > 1); last = q = w;
      const os = shuffle([w, ...shuffle(allWords().filter(x => x[0] !== w[0] && x[2] !== w[2])).slice(0, 3)]);
      el.querySelector('[data-q]').innerHTML = `<div style="text-align:center;max-width:460px;margin:12px 0">${clue(w, 180, '1.8rem')}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;max-width:460px">${os.map((o, k) => `<button type="button" data-o="${k}" style="${INK};background:${TINT[k]};padding:14px;font-size:1.7rem;font-weight:700">${o[0]}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
        const o = os[b.dataset.o], good = o === q; answerWord(q[0], good);
        if (good) { combo++; score += combo > 4 ? 3 : combo > 2 ? 2 : 1; head(); speak([['n', q[0]]], 1); ask(); }
        else { combo = 0; head(); b.style.opacity = 0.35; b.disabled = true; b.textContent = o[0] + ' ✗'; }
      });
    };
    const tick = () => {
      if (!el.isConnected) return clearInterval(timer);
      const left = Math.ceil((end - Date.now()) / 1000);
      if (left > 0) return void (el.querySelector('[data-time]').textContent = `Còn ${left} giây`);
      clearInterval(timer);
      const S = store(), best = Math.max(score, (S.race || {})[n] || 0), record = score > ((S.race || {})[n] || 0); S.race = { ...S.race, [n]: best }; save(S);
      el.innerHTML = `<h3>${record ? 'Kỷ lục mới!' : 'Hết giờ!'} ${score} điểm</h3><p class="muted">Cao nhất bài này: ${best} điểm. Từ đoán sai đã vào danh sách ôn.</p>`;
    };
    clearInterval(timer); timer = setInterval(tick, 250); head(); ask(); tick();
  };
  const quiz = (el, list, end) => {
    const qs = shuffle(list).slice(0, 20); let i = 0, ok = 0;
    const next = () => {
      if (i >= qs.length) { el.innerHTML = `<h3>Đúng ${ok}/${qs.length}</h3><p class="muted">Từ sai sẽ quay lại ngay trong phần ôn. Từ đúng được hẹn ôn thưa dần: 1, 3, 7, 14, 30 ngày.</p><button class="btn" data-again>Làm lại</button>`; el.querySelector('[data-again]').onclick = () => quiz(el, list, end); if (end) end(ok, qs.length); return; }
      const w = qs[i], type = i % 3, pool = shuffle(allWords().filter(x => x[0] !== w[0] && x[2] !== w[2])).slice(0, 3), os = shuffle([w, ...pool]);
      el.innerHTML = `<div class="muted">Câu ${i + 1}/${qs.length}</div><div style="font-size:${type === 0 ? '2.4rem' : '1.25rem'};font-weight:700;margin:8px 0">${type === 0 ? w[0] : type === 1 ? (img(w[0], 160) ? img(w[0], 160) + '<br>' : '') + esc(w[2]) : 'Nghe và chọn nghĩa <button type="button" class="btn soft sm" data-hear>Nghe lại</button>'}</div><div style="display:grid;gap:8px;max-width:460px">${os.map((o, k) => `<button type="button" class="btn soft" data-o="${k}" style="justify-content:flex-start;text-align:left">${type === 1 ? o[0] : esc(o[2])}</button>`).join('')}</div><div data-fb style="margin-top:8px;min-height:44px" aria-live="polite"></div>`;
      if (type === 2) { const h = () => speak([['n', w[0]]], 0.8); el.querySelector('[data-hear]').onclick = h; h(); }
      el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
        const good = os[b.dataset.o][0] === w[0]; if (good) ok++; answerWord(w[0], good);
        el.querySelectorAll('[data-o]').forEach(x => x.disabled = true);
        el.querySelector('[data-fb]').innerHTML = `<span style="color:${good ? '#13795b' : '#B3122A'}">${good ? '✓ Đúng' : '✗ Sai'}: <b>${w[0]}</b> ${esc(w[1])}, ${esc(w[2])}</span>`;
        i++; setTimeout(() => el.isConnected && next(), good ? 700 : 2000);
      });
    };
    next();
  };
  const review = () => {
    const d = due(store());
    box.innerHTML = `<p><button class="btn soft sm" id="h3-back">← Về bài học</button></p><h3>Ôn từ đến hạn (${d.length} từ)</h3><div id="h3-q"></div>`;
    box.querySelector('#h3-back').onclick = () => { view = 'nghe'; draw(); };
    if (d.length) quiz(box.querySelector('#h3-q'), d); else box.querySelector('#h3-q').textContent = 'Không có từ nào đến hạn.';
  };
  // Ghep cau
  const sentences = L => [...[36, 37, 38, 39, 40].map(n => L.a[n]), ...(gram[L.n] || []).map(g => g[2])].filter(Boolean);
  const split = t => { const c = t.replace(/[。？！，、“”]/g, ''); return window.Intl && Intl.Segmenter ? [...new Intl.Segmenter('zh', { granularity: 'word' }).segment(c)].map(x => x.segment) : [...c]; };
  const game = () => `<p class="muted">Bấm các mảnh theo đúng thứ tự để ghép thành câu. Bấm mảnh đã chọn để bỏ ra.</p><div id="h3-g"></div>`;
  const bindGame = L => {
    const el = box.querySelector('#h3-g'), list = shuffle(sentences(L)); let i = 0, ok = 0;
    const next = () => {
      if (i >= list.length) { el.innerHTML = `<h3>Ghép đúng ngay lần đầu ${ok}/${list.length} câu</h3><button class="btn" data-again>Chơi lại</button>`; el.querySelector('[data-again]').onclick = () => draw(); if (ok >= list.length / 2) { if (!isDone(store(), L.n, 'gc') && opt.onXP) opt.onXP(ok); mark(L.n, 'gc'); } return; }
      const toks = split(list[i]), mix = shuffle(toks.map((t, k) => ({ t, k }))); let pick = [], tried = false;
      const show = msg => {
        el.innerHTML = `<div class="muted">Câu ${i + 1}/${list.length}</div><div style="min-height:52px;border-bottom:2px solid #E5E9F0;display:flex;flex-wrap:wrap;gap:6px;padding:8px 0">${pick.map((p, x) => `<button type="button" class="btn sm" data-un="${x}" style="font-size:1.2rem">${p.t}</button>`).join('')}</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin:12px 0">${mix.filter(m => !pick.includes(m)).map(m => `<button type="button" class="btn soft sm" data-put="${m.k}" style="font-size:1.2rem">${m.t}</button>`).join('')}</div><div aria-live="polite">${msg || ''}</div><p><button type="button" class="btn soft sm" data-skip>Xem đáp án</button></p>`;
        el.querySelectorAll('[data-un]').forEach(b => b.onclick = () => { pick.splice(+b.dataset.un, 1); show(); });
        el.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => { tried = true; done(); });
        el.querySelectorAll('[data-put]').forEach(b => b.onclick = () => {
          pick.push(mix.find(m => m.k === +b.dataset.put));
          if (pick.length < toks.length) return show();
          if (pick.map(p => p.t).join('') === toks.join('')) { if (!tried) ok++; done(); } else { tried = true; show('<span style="color:#B3122A">Chưa đúng. Bấm vào mảnh đặt sai để sửa.</span>'); }
        });
      };
      const done = () => { el.innerHTML = `<div style="font-size:1.5rem;font-weight:700;margin:10px 0">${esc(list[i])}</div><button type="button" class="btn" data-next2>Câu tiếp</button>`; speak([['n', list[i]]], 0.85); el.querySelector('[data-next2]').onclick = () => { i++; next(); }; };
      show();
    };
    next();
  };
  const field = (n, opts, v, l) => opts
    ? `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="min-width:30px">${n}.</b>${[...opts].map(c => `<label style="border:1px solid #E5E9F0;border-radius:8px;padding:5px 10px;cursor:pointer"><input type="radio" name="q${n}" value="${c}" ${v === c ? 'checked' : ''}> ${lab(c)}</label>`).join('')}${say(l, n)}<span data-r="${n}"></span></div>`
    : `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="min-width:30px">${n}.</b><input name="q${n}" value="${esc(v || '')}" autocomplete="off" lang="zh" style="flex:1;min-width:180px;max-width:420px"><span data-r="${n}"></span></div>`;
  const work = (L, rec) => { const pages = []; for (let p = L.p[0]; p <= L.p[1]; p++) pages.push(`<img src="${P}${String(p).padStart(3, '0')}.jpg" loading="lazy" alt="Sách bài tập trang ${p}" style="width:100%;border:1px solid #E5E9F0;border-radius:8px;margin-bottom:8px">`);
    return `<p class="muted">Xem đề ở khung sách, chọn đáp án bên dưới rồi bấm Chấm điểm. Phần nghe (câu 1–20): bấm Máy đọc cạnh từng câu, nghe 2 lần như khi thi. Đây là giọng máy, không phải băng của sách. Điểm chỉ tính những câu em đã trả lời.</p>
      <div style="max-height:65vh;overflow:auto;border:1px solid #E5E9F0;border-radius:12px;padding:8px;margin-bottom:14px">${pages.join('')}</div>
      <form id="h3-f">${PARTS.map(p => { let h = ''; for (let n = p[1]; n <= p[2]; n++) h += field(n, p[3], (rec.ans || {})[n], L.l); return `<fieldset style="border:1px solid #E5E9F0;border-radius:12px;padding:10px 12px;margin:0 0 10px"><legend><b>${p[0]}</b></legend><div style="display:grid;gap:8px">${h}</div></fieldset>`; }).join('')}
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Chấm điểm</button><button class="btn soft" type="button" id="h3-wrong">Chỉ làm lại câu sai</button><button class="btn soft" type="button" id="h3-re">Làm lại từ đầu</button></div><div id="h3-s" style="margin-top:10px" aria-live="polite"></div></form>`; };
  const bindWork = L => {
    const f = box.querySelector('#h3-f');
    const read = () => { const o = {}; for (let n = 1; n <= 50; n++) { const el = f.elements['q' + n]; const v = el && (el.value || '').trim(); if (v) o[n] = v; } return o; };
    f.onchange = () => { const S = store(); S[L.n] = { ...S[L.n], ans: read() }; save(S); };
    bindSay(f, L.l);
    box.querySelector('#h3-wrong').onclick = () => {
      const ans = read(), keep = {}; let bad = 0;
      Object.keys(ans).forEach(n => { if (norm(ans[n]) === norm(L.a[n])) keep[n] = ans[n]; else bad++; });
      if (!bad) { box.querySelector('#h3-s').textContent = 'Không có câu sai nào để làm lại.'; return; }
      const S = store(); S[L.n] = { ...S[L.n], ans: keep }; save(S); draw();
    };
    f.onsubmit = e => {
      e.preventDefault(); const ans = read(), ks = Object.keys(ans);
      if (!ks.length) { box.querySelector('#h3-s').textContent = 'Em chưa trả lời câu nào.'; return; }
      let ok = 0;
      for (let n = 1; n <= 50; n++) { const s = f.querySelector(`[data-r="${n}"]`); s.textContent = ''; if (!ans[n]) continue;
        const good = norm(ans[n]) === norm(L.a[n]); if (good) ok++; s.textContent = good ? '✓ Đúng' : '✗ Đáp án: ' + lab(L.a[n]); s.style.color = good ? '#13795b' : '#B3122A'; }
      const pc = Math.round(ok * 100 / ks.length), S = store(), old = S[L.n] || {}, full = ks.length >= 30;
      const first = old.best == null;
      S[L.n] = { ans, best: full ? Math.max(pc, old.best || 0) : old.best }; save(S);
      box.querySelector('#h3-s').innerHTML = `<b>Đúng ${ok}/${ks.length} câu (${pc}%).</b> ${full ? '' : 'Trả lời từ 30 câu trở lên thì bài mới được tính là đã làm. '}Câu sai thì xem lại trang sách rồi bấm Làm lại.<br><a href="docs/zh/hsk3-dap-an-sach-bai-tap.pdf" target="_blank" rel="noopener">Xem lời bài nghe và đáp án sách bài tập</a> · <a href="docs/zh/hsk3-dap-an-sach-bai-hoc.pdf" target="_blank" rel="noopener">Đáp án sách bài học</a>`;
      if (full && first && opt.onXP && ok) opt.onXP(ok);
    };
    box.querySelector('#h3-re').onclick = () => { const S = store(); S[L.n] = { ...S[L.n], ans: {} }; save(S); draw(); };
  };
  const MP = [['Nghe 1', 1, 5, 'ABCDEF'], ['Nghe 1 (tiếp)', 6, 10, 'ABCDE'], ['Nghe 2: đúng hay sai', 11, 20, 'VX'], ['Nghe 3', 21, 30, 'ABC'], ['Nghe 4', 31, 40, 'ABC'],
    ['Đọc 1', 41, 45, 'ABCDEF'], ['Đọc 1 (tiếp)', 46, 50, 'ABCDE'], ['Đọc 2: điền từ', 51, 60, 'ABCDEF'], ['Đọc 3', 61, 70, 'ABC'], ['Viết 1: sắp xếp thành câu', 71, 75, ''], ['Viết 2: viết chữ Hán theo pinyin', 76, 80, '']];
  const exam = () => {
    const S = store(), rec = S.mock || {}, running = rec.end > 0;
    const back = () => { view = 'nghe'; draw(); };
    if (!running) {
      box.innerHTML = `<p><button class="btn soft sm" id="h3-back">← Về bài học</button></p><h3>Thi thử HSK 3</h3><p>80 câu trong 85 phút: nghe 40, đọc 30, viết 10. Tổng 300 điểm, từ 180 điểm là đạt (điểm ở đây là ước tính). Hết giờ bài tự nộp. Phần nghe dùng giọng máy.</p>${rec.last ? `<p><b>Lần gần nhất:</b> ${esc(rec.last)}</p>` : ''}<button class="btn" id="h3-go">Bắt đầu tính giờ</button>`;
      box.querySelector('#h3-back').onclick = back;
      box.querySelector('#h3-go').onclick = () => { const s = store(); s.mock = { ...s.mock, ans: {}, end: Date.now() + 85 * 60000 }; save(s); draw(); };
      return;
    }
    const pages = []; for (let p = mock.p[0]; p <= mock.p[1]; p++) pages.push(`<img src="${P}${String(p).padStart(3, '0')}.jpg" loading="lazy" alt="Đề thi thử trang ${p}" style="width:100%;margin-bottom:8px">`);
    box.innerHTML = `<div style="position:sticky;top:0;background:#fff;padding:8px 0;z-index:5;display:flex;justify-content:space-between;align-items:center;gap:8px"><button class="btn soft sm" id="h3-back">← Về bài học</button><b id="h3-t" style="font-size:1.2rem"></b></div>
      <div style="max-height:60vh;overflow:auto;border:1px solid #E5E9F0;border-radius:12px;padding:8px;margin-bottom:12px">${pages.join('')}</div>
      <form id="h3-m">${MP.map(p => { let h = ''; for (let n = p[1]; n <= p[2]; n++) h += field(n, p[3], (rec.ans || {})[n], mock.l); return `<fieldset style="border:1px solid #E5E9F0;border-radius:12px;padding:10px 12px;margin:0 0 10px"><legend><b>${p[0]}</b></legend><div style="display:grid;gap:8px">${h}</div></fieldset>`; }).join('')}<button class="btn" type="submit">Nộp bài</button></form><div id="h3-ms" aria-live="polite" style="margin-top:10px"></div>`;
    const f = box.querySelector('#h3-m');
    const read = () => { const o = {}; for (let n = 1; n <= 80; n++) { const v = (f.elements['q' + n].value || '').trim(); if (v) o[n] = v; } return o; };
    f.oninput = f.onchange = () => { const s = store(); s.mock = { ...s.mock, ans: read() }; save(s); };
    const finish = () => {
      clearInterval(timer); if (window.speechSynthesis) speechSynthesis.cancel();
      const ans = read(); let c = [0, 0, 0];
      for (let n = 1; n <= 80; n++) { const good = ans[n] && norm(ans[n]) === norm(mock.a[n]); if (good) c[n <= 40 ? 0 : n <= 70 ? 1 : 2]++; const r = f.querySelector(`[data-r="${n}"]`); r.textContent = good ? '✓' : '✗ Đáp án: ' + lab(mock.a[n]); r.style.color = good ? '#13795b' : '#B3122A'; }
      const pts = [Math.round(c[0] * 100 / 40), Math.round(c[1] * 100 / 30), c[2] * 10], total = pts[0] + pts[1] + pts[2];
      const last = `${total}/300 (${total >= 180 ? 'đạt' : 'chưa đạt'}) · nghe ${pts[0]}, đọc ${pts[1]}, viết ${pts[2]}`;
      const s = store(), first = !s.mock || s.mock.best == null; s.mock = { ans, end: 0, last, best: Math.max(total, (s.mock && s.mock.best) || 0) }; save(s);
      box.querySelector('#h3-ms').innerHTML = `<b>${esc(last)}</b>`; f.querySelector('[type=submit]').disabled = true; box.querySelector('#h3-t').textContent = 'Đã nộp';
      if (first && opt.onXP && c[0] + c[1] + c[2]) opt.onXP(c[0] + c[1] + c[2]);
      box.querySelector('#h3-ms').scrollIntoView({ block: 'center' });
    };
    f.onsubmit = e => { e.preventDefault(); if (confirm('Em chắc chắn nộp bài?')) finish(); };
    bindSay(f, mock.l);
    box.querySelector('#h3-back').onclick = back;
    const tick = () => { const el = box.querySelector('#h3-t'); if (!el || !el.isConnected) return clearInterval(timer); const left = Math.max(0, Math.round((rec.end - Date.now()) / 1000)); el.textContent = `Còn ${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`; if (!left) finish(); };
    timer = setInterval(tick, 1000); tick();
  };
  draw();
}
