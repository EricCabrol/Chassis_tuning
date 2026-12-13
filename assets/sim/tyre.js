// Teaching tyre model shared by several simulators. Not a fitted tyre: a simplified
// "Magic Formula" shape with the three effects the course needs:
//   - cornering stiffness that grows less and less with load,
//   - peak friction that falls as load rises (load sensitivity),
//   - small effects of pressure and camber.
// Angles in degrees, forces in N, pressure in bar.
window.Tyre = (function () {
  const FZ0 = 4000, C = 1.5;

  // o: {p: pressure, cam: camber (negative = top towards the corner centre), grip, stiff}
  function stiffness(Fz, o) {
    o = o || {};
    const c2 = 6500 * (o.p || 2.3) / 2.3;          // load at which stiffness peaks moves up with pressure
    return 1250 * (o.stiff || 1) * Math.sin(2 * Math.atan(Fz / c2));   // N/deg
  }
  function mu(Fz, o) {
    o = o || {};
    return 1.05 * (o.grip || 1) * (1 - 0.15 * (Fz - FZ0) / FZ0)
      * (1 - 0.05 * ((o.p || 2.3) - 2.3)) * (1 - 0.01 * (o.cam || 0));
  }
  function fy(alpha, Fz, o) {
    if (Fz <= 0) return 0;
    const D = mu(Fz, o) * Fz, B = stiffness(Fz, o) / (C * D);
    return D * Math.sin(C * Math.atan(B * (alpha - 0.1 * ((o && o.cam) || 0))));
  }
  // Slip angle at which a pair of tyres (loads Fz + d and Fz - d) produces the force F.
  // Returns null if the pair cannot produce it.
  function axleSlip(F, Fz, d, o) {
    const pair = a => fy(a, Fz + d, o) + fy(a, Math.max(0, Fz - d), o);
    let lo = 0, hi = 0, best = 0;
    for (let a = 0; a <= 16; a += 0.25) if (pair(a) > best) { best = pair(a); hi = a; }
    if (F > best) return null;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (pair(m) < F) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  return { stiffness, mu, fy, axleSlip, peak: (Fz, o) => mu(Fz, o) * Fz };
})();
