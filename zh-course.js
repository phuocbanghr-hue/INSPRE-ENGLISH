/* Giáo trình HSK 3: nghe bài khoá + làm sách bài tập, tự chấm điểm */
const A = 'docs/zh/audio/', P = 'docs/zh/sbt/p-';
let data = null, mock = null, gram = null, cur = 0, view = 'nghe', timer = null;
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
      const [c, g] = await Promise.all([get('docs/zh/hsk3.json?v=2'), get('docs/zh/hsk3-nguphap.json?v=1')]); data = c.lessons; mock = c.mock; gram = g;
    }
    catch (e) { box.innerHTML = '<p class="muted">Không tải được giáo trình. Em kiểm tra mạng rồi mở lại tab này.</p>'; return; }
  }
  const draw = () => {
    clearInterval(timer); if (window.speechSynthesis) speechSynthesis.cancel();
    if (view === 'thi') return exam();
    const S = store(), L = data[cur], id = String(L.n).padStart(2, '0'), done = data.filter(x => S[x.n] && S[x.n].best != null).length;
    box.innerHTML = `<p class="muted">Đã làm bài tập ${done}/20 bài. Mỗi bài: nghe bài khoá, đọc theo, rồi làm sách bài tập.</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">${data.map((x, i) => { const b = S[x.n] && S[x.n].best; return `<button class="btn ${i === cur ? '' : 'soft'} sm" data-les="${i}" title="${esc(x.t)}" style="min-width:52px">${x.n}${b != null ? ` <small>${b}%</small>` : ''}</button>`; }).join('')}</div>
      <p><button class="btn soft sm" data-view="thi">Thi thử HSK 3 (80 câu, 85 phút)${S.mock && S.mock.best != null ? ` · điểm cao nhất ${S.mock.best}/300` : ''}</button></p>
      <h3 style="margin:6px 0 10px">Bài ${L.n}: ${esc(L.t)}</h3>
      <div class="dl-tabs" style="margin-bottom:12px">${[['nghe', '1. Nghe và đọc theo'], ['np', '2. Ngữ pháp'], ['lam', '3. Làm bài tập']].map(v => `<button class="btn ${v[0] === view ? '' : 'soft'} sm" data-view="${v[0]}">${v[1]}</button>`).join('')}</div>
      <div id="h3-b">${view === 'nghe' ? listen(id) : view === 'np' ? grammar(L) : work(L, S[L.n] || {})}</div>`;
    box.querySelectorAll('[data-les]').forEach(b => b.onclick = () => { cur = +b.dataset.les; draw(); });
    box.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { view = b.dataset.view; draw(); });
    view === 'nghe' ? bindListen() : view === 'np' ? bindGrammar(L) : bindWork(L);
  };
  const listen = id => `<p class="muted">Cách học: lần 1 nghe không nhìn sách; lần 2 chỉnh chậm 0.75 và đọc đuổi theo; lần 3 nghe tốc độ thường. Bật "Lặp lại" để luyện một đoạn nhiều lần.</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px">${[0.75, 1, 1.25].map(r => `<button class="btn soft sm" data-rate="${r}">${r}×</button>`).join('')}<label style="margin-left:8px"><input type="checkbox" id="h3-loop"> Lặp lại</label></div>
    <div style="display:grid;gap:10px">${['Bài khoá 1', 'Bài khoá 2', 'Bài khoá 3', 'Bài khoá 4', 'Luyện đọc'].map((n, k) => `<div style="border:1px solid #E5E9F0;border-radius:12px;padding:10px 12px"><b>${n}</b><audio controls preload="none" src="${A}${id}-${k + 1}.mp3" style="width:100%;margin-top:6px"></audio></div>`).join('')}</div>
    <p style="margin-top:12px"><a href="${A}00.mp3" target="_blank" rel="noopener">Nghe lời giới thiệu giáo trình</a></p>`;
  const bindListen = () => {
    const au = [...box.querySelectorAll('audio')]; let rate = 1;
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
    box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const good = +b.dataset.k === gram[L.n][b.dataset.g][6], r = box.querySelector(`[data-gr="${b.dataset.g}"]`); r.textContent = good ? '✓ Đúng' : '✗ Chưa đúng, em thử lại.'; r.style.color = good ? '#13795b' : '#B3122A'; });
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
