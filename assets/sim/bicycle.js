// Modules 3 and 11: linear "bicycle" model. Each axle is one equivalent tyre.
// Step of 1 degree at the front wheels; yaw rate against time and against speed.
// Compliance steer changes the *effective* cornering stiffness of an axle.
// Usage: <div data-sim="bicycle"></div>, after chart.js and ui.js.
(function () {
  const G = 9.81, RAD = Math.PI / 180;

  // s: m (kg), front (front weight share), L (m), Iz (kg.m2), Cf, Cr (axle stiffness, N/deg),
  //    ef, er (compliance steer, deg/kN; ef > 0 = front steers out of the corner,
  //    er > 0 = rear toes in under side force; both are understeer effects)
  function car(s) {
    const a = (1 - s.front) * s.L, b = s.front * s.L;
    const Cf = s.Cf / (1 + s.Cf * s.ef / 1000) / RAD;        // N/rad
    const Cr = s.Cr / Math.max(0.2, 1 - s.Cr * s.er / 1000) / RAD;
    const K = s.m / s.L * (b / Cf - a / Cr);                 // understeer gradient, rad per m/s2
    return { a, b, Cf, Cr, K, m: s.m, Iz: s.Iz, L: s.L };
  }
  const gain = (c, V) => { const d = c.L + c.K * V * V; return d > 0.05 ? V / d : NaN; };   // yaw rate per unit steer, 1/s

  function step(c, V) {
    const dt = 0.001, pts = [], delta = RAD;
    let beta = 0, r = 0;
    for (let i = 0; i <= 2500; i++) {
      const t = i * dt, d = delta * Math.min(1, Math.max(0, (t - 0.2) / 0.1));
      if (i % 10 === 0) pts.push([t, Math.max(-50, Math.min(50, r / RAD))]);
      const Ff = c.Cf * (d - beta - c.a * r / V), Fr = c.Cr * (-beta + c.b * r / V);
      beta += dt * ((Ff + Fr) / (c.m * V) - r);
      r += dt * (c.a * Ff - c.b * Fr) / c.Iz;
      if (Math.abs(r) > 5) r = Math.sign(r) * 5;             // unstable car: stop the numbers running away
    }
    return pts;
  }

  const SALOON = { m: 1350, front: 0.55, L: 2.65, Iz: 2300, Cf: 2130, Cr: 1890 };
  const SPORT = { m: 1550, front: 0.5, L: 2.75, Iz: 2500, Cf: 3300, Cr: 3900 };

  document.querySelectorAll('[data-sim="bicycle"]').forEach(el => simUI(el, {
    main: `${simLegend([["s-1", "This car"], ["s-dash", "Reference saloon"]])}<div class="two">
      <div><h3>Yaw rate after a 1° step at the front wheels</h3><svg class="chart" data-c="t"></svg></div>
      <div><h3>Steady yaw rate per degree of steer, against speed</h3><svg class="chart" data-c="v"></svg></div></div>`,
    presets: {
      saloon: { label: "Saloon, as tuned", v: Object.assign({ V: 100, ef: 0.2, er: 0.03 }, SALOON) },
      rigid: { label: "Saloon, no compliance steer", v: Object.assign({ V: 100, ef: 0, er: 0 }, SALOON) },
      beam: { label: "Twist beam left uncorrected", v: Object.assign({ V: 100, ef: 0.2, er: -0.1 }, SALOON) },
      sport: { label: "Sports car", v: Object.assign({ V: 100, ef: 0.06, er: 0.03 }, SPORT) }
    },
    sliders: [
      { k: "V", label: "Speed", min: 40, max: 200, step: 10, unit: "km/h" },
      { k: "ef", label: "Front compliance steer", min: 0, max: 0.4, step: 0.02, unit: "°/kN", dec: 2 },
      { k: "er", label: "Rear compliance steer (toe-in +)", min: -0.16, max: 0.16, step: 0.01, unit: "°/kN", dec: 2 }
    ],
    readouts: [["k", "Understeer gradient"], ["g", "Yaw rate gain"], ["ay", "Lateral acceleration gain"], ["t90", "Time to 90 % of yaw rate"], ["os", "Overshoot"]]
  }, (s, api) => {
    const c = car(s), V = s.V / 3.6, pts = step(c, V);
    const refCar = car(api.ref), same = api.isRef(Object.assign({}, s, { V: api.ref.V }));
    lineChart(api.$('[data-c="t"]'), {
      w: 470, h: 320,
      x: { min: 0, max: 2.5, ticks: [0, 0.5, 1, 1.5, 2, 2.5], label: "Time (s)", unit: "s" },
      y: { min: 0, max: 16, ticks: [0, 4, 8, 12, 16], label: "Yaw rate (°/s)", dec: 1 },
      series: (same ? [] : [{ pts: step(refCar, V), cls: "s-dash", label: "Reference" }]).concat([{ pts, cls: "s-1", label: "This car" }])
    });
    const speeds = Array.from({ length: 91 }, (_, i) => 20 + i * 2);
    const curve = k => speeds.map(v => [v, gain(k, v / 3.6)]).filter(p => p[1] > 0 && p[1] < 40);
    lineChart(api.$('[data-c="v"]'), {
      w: 470, h: 320,
      x: { min: 20, max: 200, ticks: [40, 80, 120, 160, 200], label: "Speed (km/h)", unit: "km/h" },
      y: { min: 0, max: 16, ticks: [0, 4, 8, 12, 16], label: "Yaw rate gain (°/s per °)", dec: 1 },
      series: (same ? [] : [{ pts: curve(refCar), cls: "s-dash", label: "Reference" }]).concat([{ pts: curve(c), cls: "s-1", label: "This car" }]),
      marks: gain(c, V) < 16 ? [{ x: s.V, y: gain(c, V), cls: "s-1" }] : []
    });
    const g = gain(c, V), end = pts[pts.length - 1][1], peak = Math.max(...pts.map(p => p[1]));
    const stable = isFinite(g) && Math.abs(end - g) < 0.05 * g;
    const t90 = pts.find(p => p[1] >= 0.9 * g);
    api.out("k", (c.K * G / RAD).toFixed(2) + " °/g");
    api.out("g", stable ? g.toFixed(1) + " °/s per °" : "unstable");
    api.out("ay", stable ? (g * RAD * V / G).toFixed(2) + " g per °" : "–");
    api.out("t90", stable && t90 ? (t90[0] - 0.2).toFixed(2) + " s" : "–");
    api.out("os", stable ? Math.max(0, (peak / g - 1) * 100).toFixed(0) + " %" : "–");
  }));
})();
