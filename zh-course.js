/* Giáo trình HSK 3: nghe bài khoá + làm sách bài tập, tự chấm điểm */
const A = 'docs/zh/audio/', P = 'docs/zh/sbt/p-';
let data = null, cur = 0, view = 'nghe';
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
    try { const r = await fetch('docs/zh/hsk3.json'); if (!r.ok) throw 0; data = await r.json(); }
    catch (e) { box.innerHTML = '<p class="muted">Không tải được giáo trình. Em kiểm tra mạng rồi mở lại tab này.</p>'; return; }
  }
  const draw = () => {
    const S = store(), L = data[cur], id = String(L.n).padStart(2, '0'), done = data.filter(x => S[x.n] && S[x.n].best != null).length;
    box.innerHTML = `<p class="muted">Đã làm bài tập ${done}/20 bài. Mỗi bài: nghe bài khoá, đọc theo, rồi làm sách bài tập.</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">${data.map((x, i) => { const b = S[x.n] && S[x.n].best; return `<button class="btn ${i === cur ? '' : 'soft'} sm" data-les="${i}" title="${esc(x.t)}" style="min-width:52px">${x.n}${b != null ? ` <small>${b}%</small>` : ''}</button>`; }).join('')}</div>
      <h3 style="margin:6px 0 10px">Bài ${L.n}: ${esc(L.t)}</h3>
      <div class="dl-tabs" style="margin-bottom:12px">${[['nghe', '1. Nghe và đọc theo'], ['lam', '2. Làm bài tập']].map(v => `<button class="btn ${v[0] === view ? '' : 'soft'} sm" data-view="${v[0]}">${v[1]}</button>`).join('')}</div>
      <div id="h3-b">${view === 'nghe' ? listen(id) : work(L, S[L.n] || {})}</div>`;
    box.querySelectorAll('[data-les]').forEach(b => b.onclick = () => { cur = +b.dataset.les; draw(); });
    box.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { view = b.dataset.view; draw(); });
    view === 'nghe' ? bindListen() : bindWork(L);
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
  const field = (n, opts, v) => opts
    ? `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="min-width:30px">${n}.</b>${[...opts].map(c => `<label style="border:1px solid #E5E9F0;border-radius:8px;padding:5px 10px;cursor:pointer"><input type="radio" name="q${n}" value="${c}" ${v === c ? 'checked' : ''}> ${lab(c)}</label>`).join('')}<span data-r="${n}"></span></div>`
    : `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="min-width:30px">${n}.</b><input name="q${n}" value="${esc(v || '')}" autocomplete="off" lang="zh" style="flex:1;min-width:180px;max-width:420px"><span data-r="${n}"></span></div>`;
  const work = (L, rec) => { const pages = []; for (let p = L.p[0]; p <= L.p[1]; p++) pages.push(`<img src="${P}${String(p).padStart(3, '0')}.jpg" loading="lazy" alt="Sách bài tập trang ${p}" style="width:100%;border:1px solid #E5E9F0;border-radius:8px;margin-bottom:8px">`);
    return `<p class="muted">Xem đề ở khung sách, chọn đáp án bên dưới rồi bấm Chấm điểm. Phần nghe (câu 1–20) cần file nghe của sách bài tập; khi chưa có thì em bỏ qua, điểm chỉ tính những câu em đã trả lời.</p>
      <div style="max-height:65vh;overflow:auto;border:1px solid #E5E9F0;border-radius:12px;padding:8px;margin-bottom:14px">${pages.join('')}</div>
      <form id="h3-f">${PARTS.map(p => { let h = ''; for (let n = p[1]; n <= p[2]; n++) h += field(n, p[3], (rec.ans || {})[n]); return `<fieldset style="border:1px solid #E5E9F0;border-radius:12px;padding:10px 12px;margin:0 0 10px"><legend><b>${p[0]}</b></legend><div style="display:grid;gap:8px">${h}</div></fieldset>`; }).join('')}
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Chấm điểm</button><button class="btn soft" type="button" id="h3-re">Làm lại</button></div><div id="h3-s" style="margin-top:10px" aria-live="polite"></div></form>`; };
  const bindWork = L => {
    const f = box.querySelector('#h3-f');
    const read = () => { const o = {}; for (let n = 1; n <= 50; n++) { const el = f.elements['q' + n]; const v = el && (el.value || '').trim(); if (v) o[n] = v; } return o; };
    f.onchange = () => { const S = store(); S[L.n] = { ...S[L.n], ans: read() }; save(S); };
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
  draw();
}
