() => {
  const vis = e => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const inScroller = e => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1) return true; } return false; };
  const out = [];
  document.querySelectorAll('button, a.btn, .btn, .chip, [role=tab]').forEach(e => {
    if (!vis(e)) return; const t0 = (e.innerText || '').trim(); if (!t0) return;
    const r = e.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect();
    const over = (t.width > 0 && (t.left < r.left - 1 || t.right > r.right + 1 || t.bottom > r.bottom + 2)) || e.scrollWidth > e.clientWidth + 1;
    const lines = Math.round(t.height / parseFloat(getComputedStyle(e).lineHeight || 20));
    const off = !inScroller(e) && (r.right > innerWidth + 1 || r.left < -1);
    const cls = e.className && e.className.baseVal === undefined ? e.className : '';
    if (over || off) out.push({ t: t0.replace(/\s+/g, ' ').slice(0, 50), cls: String(cls).slice(0, 30), w: Math.round(r.width), tw: Math.round(t.width), off });
  });
  return out;
}
