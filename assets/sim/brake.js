// Module 9: front-to-rear brake balance in a straight line.
// Loads and forces are expressed as shares of the car's weight; deceleration z in g.
// Usage: <div data-sim="brake"></div>, after chart.js and ui.js.
(function () {
  // s: phi (front share of brake force, %), front (static front weight share, %), h (m), L (m), mu (road grip)
  function calc(s) {
    const phi = s.phi / 100, f = s.front / 100, hl = s.h / s.L;
    const need = { f: [], r: [] }, ideal = [], line = [];
    for (let i = 0; i <= 120; i++) {
      const z = i * 0.01, nf = f + z * hl, nr = 1 - nf;          // axle loads under braking
      need.f.push([z, phi * z / nf]);
      if (nr > 0.02) need.r.push([z, (1 - phi) * z / nr]);
      if (nr > 0) ideal.push([z * nf, z * nr]);
      line.push([z * phi, z * (1 - phi)]);
    }
    const zf = s.mu * f / (phi - s.mu * hl);                     // deceleration at which the front locks
    const zr = s.mu * (1 - f) / (1 - phi + s.mu * hl);           // ... and the rear
    const frontFirst = zf > 0 && zf <= zr;
    const zFirst = frontFirst ? zf : zr;
    return { need, ideal, line, zFirst, frontFirst, zc: (phi - f) / hl, idealShare: f + s.mu * hl,
             point: [zFirst * phi, zFirst * (1 - phi)] };
  }

  const SALOON = { h: 0.55, L: 2.65 };
  document.querySelectorAll('[data-sim="brake"]').forEach(el => simUI(el, {
    main: `<div class="two">
      <div><h3>Brake force: installed split against the ideal</h3>${simLegend([["s-dash", "Ideal: both axles at their limit together"], ["s-3", "Installed split"]])}<svg class="chart" data-c="b"></svg></div>
      <div><h3>Grip each axle needs</h3>${simLegend([["s-1", "Front axle"], ["s-2", "Rear axle"], ["s-dash", "Grip available"]])}<svg class="chart" data-c="k"></svg></div></div>`,
    presets: {
      saloon: { label: "Saloon, driver only, dry road", v: Object.assign({ phi: 78, front: 55, mu: 1 }, SALOON) },
      wet: { label: "Same car, wet road", v: Object.assign({ phi: 78, front: 55, mu: 0.5 }, SALOON) },
      laden: { label: "Same car, fully laden", v: Object.assign({ phi: 78, front: 48, mu: 1 }, SALOON, { h: 0.58 }) },
      rear: { label: "Too much rear brake", v: Object.assign({ phi: 66, front: 55, mu: 1 }, SALOON) },
      sport: { label: "Sports car", v: { phi: 70, front: 50, mu: 1.1, h: 0.48, L: 2.75 } }
    },
    sliders: [
      { k: "phi", label: "Front share of brake force", min: 50, max: 90, step: 1, unit: "%" },
      { k: "front", label: "Front share of weight, at rest", min: 40, max: 65, step: 1, unit: "%" },
      { k: "h", label: "Centre of gravity height", min: 0.4, max: 0.75, step: 0.01, unit: "m", dec: 2 },
      { k: "mu", label: "Road grip", min: 0.2, max: 1.2, step: 0.05, dec: 2 }
    ],
    readouts: [["first", "First axle to lock"], ["z", "Deceleration when it locks"], ["eff", "Share of the grip used"],
               ["ideal", "Ideal front share at this grip"], ["zc", "Split is ideal at"]]
  }, (s, api) => {
    const c = calc(s);
    lineChart(api.$('[data-c="b"]'), {
      w: 470, h: 320,
      x: { min: 0, max: 1, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1], label: "Front brake force ÷ weight", unit: "" },
      y: { min: 0, max: 0.5, ticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5], label: "Rear brake force ÷ weight", dec: 2 },
      series: [{ pts: c.ideal, cls: "s-dash", label: "Ideal" }, { pts: c.line, cls: "s-3", label: "Installed" }],
      marks: [{ x: c.point[0], y: c.point[1], cls: "s-3" }]
    });
    lineChart(api.$('[data-c="k"]'), {
      w: 470, h: 320,
      x: { min: 0, max: 1.2, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2], label: "Deceleration (g)", unit: "g" },
      y: { min: 0, max: 1.4, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4], label: "Friction needed", dec: 2 },
      series: [{ pts: [[0, s.mu], [1.2, s.mu]], cls: "s-dash", label: "Available" }, { pts: c.need.r, cls: "s-2", label: "Rear" }, { pts: c.need.f, cls: "s-1", label: "Front" }],
      marks: [{ x: c.zFirst, y: s.mu, cls: c.frontFirst ? "s-1" : "s-2" }]
    });
    api.out("first", c.frontFirst ? "front (stable)" : "rear (unstable)");
    api.out("z", c.zFirst.toFixed(2) + " g");
    api.out("eff", Math.round(c.zFirst / s.mu * 100) + " %");
    api.out("ideal", Math.round(c.idealShare * 100) + " %");
    api.out("zc", c.zc > 0 ? c.zc.toFixed(2) + " g" : "never");
  }));
})();
