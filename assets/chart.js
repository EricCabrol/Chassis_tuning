// Minimal SVG line chart with a hover crosshair. One y-axis, a few series.
// lineChart(svg, {
//   w, h,
//   x: {min, max, ticks, label, log, unit},
//   y: {min, max, ticks, label, dec},
//   series: [{pts: [[x, y], ...], cls: "s-body", label: "Body"}],
//   marks: [{x, y, cls}]            optional dots, e.g. the current operating point
// }) -> {sx}   (sx maps a data x to an SVG x, for an external time cursor)
(function () {
  const M = { l: 58, r: 14, t: 12, b: 44 };

  function hover(svg) {
    const g = svg.querySelector(".hover"), c = svg._c, x = svg._hx;
    if (!g) return;
    if (x == null || x < c.o.x.min || x > c.o.x.max) { g.innerHTML = ""; return; }
    const px = c.sx(x);
    let s = `<line class="xhair" x1="${px}" x2="${px}" y1="${M.t}" y2="${c.H - M.b}"/>`;
    const rows = [`${x.toFixed(x < 10 ? 2 : 1)} ${c.o.x.unit || ""}`];
    c.o.series.forEach(se => {
      let best = se.pts[0];
      for (const p of se.pts) if (Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p;
      s += `<circle class="dot ${se.cls}" cx="${px}" cy="${c.sy(best[1])}" r="5"/>`;
      rows.push(`${se.label}: ${best[1].toFixed(c.o.y.dec == null ? 1 : c.o.y.dec)}`);
    });
    const bw = 210, bx = c.W - M.r - bw - 6, by = M.t + 6;
    s += `<rect class="tip-bg" x="${bx}" y="${by}" width="${bw}" height="${rows.length * 17 + 8}" rx="5"/>`;
    rows.forEach((r, i) => { s += `<text class="tip" x="${bx + 8}" y="${by + 18 + i * 17}">${r}</text>`; });
    g.innerHTML = s;
  }

  window.lineChart = function (svg, o) {
    const W = o.w || 640, H = o.h || 300, X = o.x, Y = o.y;
    const fx = X.log ? Math.log10 : v => v;
    const span = fx(X.max) - fx(X.min), pw = W - M.l - M.r, ph = H - M.t - M.b;
    const sx = v => M.l + (fx(v) - fx(X.min)) / span * pw;
    const inv = px => { const u = fx(X.min) + (px - M.l) / pw * span; return X.log ? Math.pow(10, u) : u; };
    const sy = v => H - M.b - (Math.min(Math.max(v, Y.min), Y.max) - Y.min) / (Y.max - Y.min) * ph;

    let s = "";
    X.ticks.forEach(t => {
      s += `<line class="grid" x1="${sx(t)}" x2="${sx(t)}" y1="${M.t}" y2="${H - M.b}"/>` +
           `<text class="tick" x="${sx(t)}" y="${H - M.b + 18}" text-anchor="middle">${t}</text>`;
    });
    Y.ticks.forEach(t => {
      s += `<line class="grid" x1="${M.l}" x2="${W - M.r}" y1="${sy(t)}" y2="${sy(t)}"/>` +
           `<text class="tick" x="${M.l - 8}" y="${sy(t) + 5}" text-anchor="end">${t}</text>`;
    });
    s += `<text class="axis-label" x="${M.l + pw / 2}" y="${H - 6}" text-anchor="middle">${X.label}</text>` +
         `<text class="axis-label" transform="translate(15 ${M.t + ph / 2}) rotate(-90)" text-anchor="middle">${Y.label}</text>`;
    o.series.forEach(se => {
      const d = se.pts.map((p, i) => (i ? "L" : "M") + sx(p[0]).toFixed(1) + "," + sy(p[1]).toFixed(1)).join("");
      s += `<path class="line ${se.cls}" d="${d}"/>`;
    });
    (o.marks || []).forEach(k => { s += `<circle class="dot ${k.cls}" cx="${sx(k.x)}" cy="${sy(k.y)}" r="7"/>`; });
    s += `<line class="cursor" y1="${M.t}" y2="${H - M.b}" x1="-10" x2="-10"/><g class="hover"></g>`;

    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = s;
    svg._c = { o, sx, sy, inv, W, H };
    if (!svg._bound) {
      svg._bound = true;
      svg.addEventListener("pointermove", e => {
        const r = svg.getBoundingClientRect();
        svg._hx = svg._c.inv((e.clientX - r.left) / r.width * svg._c.W);
        hover(svg);
      });
      svg.addEventListener("pointerleave", () => { svg._hx = null; hover(svg); });
    }
    hover(svg);
    return { sx };
  };
})();
