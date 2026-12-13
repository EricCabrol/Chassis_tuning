// Module 2: front-view kinematics of one wheel, MacPherson strut or double wishbone.
// Lengths in mm. y = outboard from the car centreline, z = up from the ground.
// The body is fixed and the wheel moves; the drawing then shifts everything so the ground stays put.
// Usage: <div data-sim="kinematics"></div>, after chart.js and ui.js.
(function () {
  const HALF_TRACK = 775, R_TYRE = 310;
  const B0 = { y: 720, z: 190 };      // lower ball joint at design height
  const D0 = { y: 680, z: 520 };      // upper ball joint (double wishbone only)
  const W0 = { y: HALF_TRACK, z: R_TYRE }, P0 = { y: HALF_TRACK, z: 0 };
  const DEG = 180 / Math.PI;

  const sub = (a, b) => ({ y: a.y - b.y, z: a.z - b.z });
  const len = v => Math.hypot(v.y, v.z);
  const rot = (v, t) => ({ y: v.y * Math.cos(t) - v.z * Math.sin(t), z: v.y * Math.sin(t) + v.z * Math.cos(t) });
  const cross = (a, b) => a.y * b.z - a.z * b.y;

  // One position of the mechanism, for a rotation `dt` of the lower arm from design.
  function position(s, dt) {
    const A = { y: 380, z: s.zA }, U = { y: s.yU, z: s.zU };
    const arm0 = sub(B0, A), arm = rot(arm0, dt);
    const B = { y: A.y + arm.y, z: A.z + arm.z };
    let top0, top, d2;                       // top = point that fixes the knuckle's angle
    if (s.type === 1) {                      // double wishbone: U is the upper arm's inner pivot
      const ru = len(sub(D0, U)), lk = len(sub(D0, B0)), d = len(sub(U, B));
      const a = (lk * lk - ru * ru + d * d) / (2 * d), h2 = lk * lk - a * a;
      if (h2 < 0) return null;
      const e = { y: (U.y - B.y) / d, z: (U.z - B.z) / d }, h = Math.sqrt(h2);
      const c1 = { y: B.y + a * e.y - h * e.z, z: B.z + a * e.z + h * e.y };
      const c2 = { y: B.y + a * e.y + h * e.z, z: B.z + a * e.z - h * e.y };
      top = len(sub(c1, D0)) < len(sub(c2, D0)) ? c1 : c2;
      top0 = D0; d2 = sub(top, U);           // second line: along the upper arm
    } else {                                 // strut: U is the top mount, the strut slides through it
      top = U; top0 = U;
      const ax = sub(U, B); d2 = { y: -ax.z, z: ax.y };   // second line: perpendicular to the strut
    }
    const ang = v => Math.atan2(v.z, v.y);
    const dphi = ang(sub(top, B)) - ang(sub(top0, B0));
    const move = p => { const v = rot(sub(p, B0), dphi); return { y: B.y + v.y, z: B.z + v.z }; };
    const W = move(W0), P = move(P0);
    // Instant centre: where the lower-arm line meets the second line. Roll centre: on the
    // centreline, on the line from the contact patch to the instant centre.
    const den = cross(arm, d2);
    let rc;
    if (Math.abs(den) < 1e-9) rc = -P.y * arm.z / arm.y;
    else {
      const k = cross(sub(top, A), d2) / den, IC = { y: A.y + k * arm.y, z: A.z + k * arm.z };
      rc = (IC.z - P.z) * (0 - P.y) / (IC.y - P.y);
    }
    return { A, B, U, top, W, P, dphi, travel: W.z - W0.z, camber: -dphi * DEG, rc };
  }

  function sweep(s) {
    const out = [];
    for (let i = -140; i <= 140; i++) {
      const q = position(s, i * 0.0025);
      if (q && Math.abs(q.travel) <= 92) out.push(q);
    }
    return out.sort((a, b) => a.travel - b.travel);
  }
  const at = (list, travel) => list.reduce((a, b) => Math.abs(b.travel - travel) < Math.abs(a.travel - travel) ? b : a);

  function drawing(svg, s, q) {
    const g = 900 + q.P.z;                                    // keeps the ground at Y = 900
    const X = p => p.y.toFixed(1), Y = p => (g - p.z).toFixed(1), pt = p => X(p) + "," + Y(p);
    const corner = (dy, dz) => { const v = rot({ y: dy, z: dz }, q.dphi); return pt({ y: q.W.y + v.y, z: q.W.z + v.z }); };
    const rcPt = { y: 0, z: q.P.z + q.rc }, far = { y: q.P.y + (rcPt.y - q.P.y) * 1.25, z: q.P.z + (rcPt.z - q.P.z) * 1.25 };
    let h = `<line class="thin" stroke-width="4" x1="-230" x2="930" y1="900" y2="900"/>
      <line class="dash" stroke-width="3" x1="0" x2="0" y1="20" y2="900"/>
      <text class="t2" x="14" y="50" font-size="42">car centreline</text>
      <polygon class="tyrefill" points="${corner(-102, -310)} ${corner(102, -310)} ${corner(102, 310)} ${corner(-102, 310)}"/>
      <line class="dash" stroke-width="4" x1="${X(q.P)}" y1="${Y(q.P)}" x2="${X(far)}" y2="${Y(far)}"/>
      <line class="ln" stroke-width="12" x1="${X(q.A)}" y1="${Y(q.A)}" x2="${X(q.B)}" y2="${Y(q.B)}"/>`;
    if (s.type === 1) {
      h += `<line class="ln" stroke-width="12" x1="${X(q.U)}" y1="${Y(q.U)}" x2="${X(q.top)}" y2="${Y(q.top)}"/>
            <line class="ln" stroke-width="18" x1="${X(q.B)}" y1="${Y(q.B)}" x2="${X(q.top)}" y2="${Y(q.top)}"/>`;
    } else {
      h += `<line class="ln" stroke-width="20" x1="${X(q.B)}" y1="${Y(q.B)}" x2="${X(q.U)}" y2="${Y(q.U)}"/>`;
    }
    [q.A, q.U].forEach(p => { h += `<rect class="pt" stroke-width="5" x="${p.y - 14}" y="${g - p.z - 14}" width="28" height="28"/>`; });
    [q.B].concat(s.type === 1 ? [q.top] : []).forEach(p => { h += `<circle class="pt" stroke-width="5" cx="${X(p)}" cy="${Y(p)}" r="14"/>`; });
    h += `<circle class="hot" stroke-width="5" cx="0" cy="${Y(rcPt)}" r="18"/>
      <text x="-28" y="${(g - rcPt.z + 10).toFixed(1)}" font-size="46" text-anchor="end">Roll centre</text>
      <text class="t2" x="-220" y="948" font-size="40">□ fixed to the body   ○ moves with the wheel</text>`;
    svg.innerHTML = h;
  }

  document.querySelectorAll('[data-sim="kinematics"]').forEach(el => simUI(el, {
    main: `<div class="two">
      <svg class="draw" data-d viewBox="-240 0 1180 960" role="img" aria-label="Front view of the suspension"></svg>
      <div>${simLegend([["s-1", "This geometry"], ["s-dash", "Reference strut"]])}
        <h3>Camber change against wheel travel</h3><svg class="chart" data-c="cam"></svg>
        <h3>Roll centre height against wheel travel</h3><svg class="chart" data-c="rc"></svg></div>
    </div>`,
    presets: {
      strut: { label: "MacPherson strut (saloon)", v: { type: 0, zA: 200, yU: 610, zU: 830, tr: 0 } },
      low: { label: "Same strut, car lowered 40 mm", v: { type: 0, zA: 200, yU: 610, zU: 830, tr: 40 } },
      dw: { label: "Double wishbone (sports car)", v: { type: 1, zA: 200, yU: 450, zU: 500, tr: 0 } },
      par: { label: "Wishbones equal and parallel", v: { type: 1, zA: 190, yU: 340, zU: 520, tr: 0 } }
    },
    sliders: [
      { k: "tr", label: "Wheel travel (bump +)", min: -80, max: 80, step: 5, unit: "mm" },
      { k: "zA", label: "Lower arm: inner pivot height", min: 140, max: 260, step: 5, unit: "mm" },
      { k: "yU", label: "Upper point: distance from centre", min: 340, max: 680, step: 10, unit: "mm" },
      { k: "zU", label: "Upper point: height", min: 440, max: 860, step: 10, unit: "mm" }
    ],
    readouts: [["cam", "Camber change, now"], ["rc", "Roll centre height, now"], ["gain", "Camber gain"], ["rec", "Camber recovered in roll"]]
  }, (s, api) => {
    const list = sweep(s), q = at(list, s.tr), ref = sweep(api.ref), same = ["type", "zA", "yU", "zU"].every(k => s[k] === api.ref[k]);
    drawing(api.$("[data-d]"), s, q);
    const chart = (name, key, y) => lineChart(api.$(`[data-c="${name}"]`), {
      w: 470, h: 230,
      x: { min: -90, max: 90, ticks: [-80, -40, 0, 40, 80], label: "Wheel travel (mm), bump positive", unit: "mm" },
      y,
      series: (same ? [] : [{ pts: ref.map(p => [p.travel, p[key]]), cls: "s-dash", label: "Reference" }])
        .concat([{ pts: list.map(p => [p.travel, p[key]]), cls: "s-1", label: "This geometry" }]),
      marks: [{ x: q.travel, y: q[key], cls: "s-1" }]
    });
    chart("cam", "camber", { min: -3, max: 3, ticks: [-3, -2, -1, 0, 1, 2, 3], label: "Camber change (°)", dec: 2 });
    chart("rc", "rc", { min: -150, max: 250, ticks: [-100, 0, 100, 200], label: "Height (mm)", dec: 0 });
    // Slope of camber against travel around the current position, in degrees per mm.
    const a = at(list, s.tr - 10), b = at(list, s.tr + 10), slope = (b.camber - a.camber) / (b.travel - a.travel);
    api.out("cam", q.camber.toFixed(2) + " °");
    api.out("rc", Math.round(q.rc) + " mm");
    api.out("gain", (slope * 10 + 0).toFixed(2).replace("-0.00", "0.00") + " ° per 10 mm");
    // In roll the wheel travels (half track) x (roll angle): the share of body roll the camber change gives back.
    api.out("rec", Math.round(-slope / DEG * HALF_TRACK * 100) + " %");
  }));
})();
