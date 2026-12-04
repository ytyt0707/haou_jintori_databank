/* =========================================================
   スマホ表示用（画面幅600px以下のときだけ動く。PC幅では何もしない）

   1) 列が多すぎる表は、上下2つの表に分けて並べる
      対象の表に data-m-split="見出し列の数" を付けておく
      （見出し列はどの表にも残し、データの列を分ける）
      data-m-parts="3" のように付けると3つ以上にも分けられる（省略時は2つ）
   2) それでも画面からはみ出す表は、表ごと縮小して画面幅に収める
   ========================================================= */
(function () {
    const MOBILE_MAX = 600;
    let scheduled = false;

    // 表のセルごとに「何列目から始まるか」を求める（rowspan / colspan を考慮）
    function cellStarts(table) {
        const occ = [];
        return [...table.rows].map((row, r) => {
            occ[r] = occ[r] || [];
            let col = 0;
            return [...row.cells].map(cell => {
                while (occ[r][col]) col++;
                const start = col;
                for (let i = 0; i < cell.rowSpan; i++) {
                    occ[r + i] = occ[r + i] || [];
                    for (let j = 0; j < cell.colSpan; j++) occ[r + i][col + j] = true;
                }
                col += cell.colSpan;
                return start;
            });
        });
    }

    function makePart(src, starts, labelCols, from, to) {
        const part = src.cloneNode(true);
        part.removeAttribute('id');
        part.removeAttribute('data-m-split');
        part.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
        part.classList.add('m-split-part');
        part.classList.remove('m-split-src');
        [...part.rows].forEach((row, r) => {
            [...row.cells].forEach((cell, c) => {
                const d = starts[r][c] - labelCols;
                if (d >= 0 && (d < from || d >= to)) cell.remove();
            });
        });
        return part;
    }

    function splitTables(mobile) {
        document.querySelectorAll('table[data-m-split]').forEach(src => {
            const old = src._mParts || [];
            if (!mobile) {
                old.forEach(p => p.remove()); src._mParts = null; src._mSig = null;
                src.classList.remove('m-split-src');
                return;
            }
            const sig = src.innerHTML;
            if (src._mSig === sig && old.length) return; // 中身が変わっていなければ作り直さない
            old.forEach(p => p.remove());
            const labelCols = Number(src.dataset.mSplit) || 0;
            const starts = cellStarts(src);
            const total = Math.max(0, ...[...src.rows].map((row, r) => [...row.cells].map((c, i) => starts[r][i] + c.colSpan)).flat()) - labelCols;
            const n = Math.min(Number(src.dataset.mParts) || 2, total);
            if (n < 2) return;
            const size = Math.ceil(total / n);
            const parts = [];
            for (let from = 0; from < total; from += size) {
                parts.push(makePart(src, starts, labelCols, from, Math.min(from + size, total)));
            }
            src.after(...parts);
            src.classList.add('m-split-src');
            src._mParts = parts;
            src._mSig = sig;
        });
    }

    function fitTables(mobile) {
        document.querySelectorAll('table').forEach(t => {
            if (t.parentElement && t.parentElement.closest('table')) return; // 入れ子の表は外側に任せる
            t.style.zoom = '';
            if (!mobile || !t.offsetParent) return;
            const avail = t.parentElement.clientWidth;
            const need = t.scrollWidth;
            if (!(avail > 0 && need > avail + 1)) return;
            // 縮小後の端数で右端の線が切れないよう、実際に描かれた幅を測り直して収まるまで詰める
            let z = (avail - 2) / need;
            for (let i = 0; i < 4; i++) {
                t.style.zoom = String(Math.floor(z * 1000) / 1000);
                const w = t.getBoundingClientRect().width;
                if (w <= avail - 1) break;
                z *= (avail - 2) / w;
            }
        });
    }

    function run() {
        scheduled = false;
        // CSS の @media (max-width: 600px) と同じ判定にする
        const mobile = window.matchMedia('(max-width: ' + MOBILE_MAX + 'px)').matches;
        observer.disconnect();               // 自分の書き換えで再実行されないように
        splitTables(mobile);
        fitTables(mobile);
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    function schedule() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(run);
    }

    // 表の中身は後からJSで描画されるので、変化があるたびに測り直す
    const observer = new MutationObserver(schedule);
    window.addEventListener('resize', schedule);
    document.addEventListener('DOMContentLoaded', schedule);
})();
