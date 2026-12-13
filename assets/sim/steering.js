// Module 8: steering-wheel torque and angle in steady cornering.
// Torque comes from the front tyres' side force acting at a distance behind the steering axis:
// mechanical trail (geometry) + pneumatic trail (tyre, shrinking towards the grip limit).
// Usage: <div data-sim="steering"></div>, after chart.js, ui.js, tyre.js.
(function () {
  const G = 9.81, RAD = Math.PI / 180, TP0 = 0.045;      // pneumatic trail at small slip, m

  function curves(s) {
    const fmax = 2 * Tyre.peak(s.FzF, { grip: s.grip }), V = s.V / 3.6;
    const manual = [], assisted = [], angle = [];
    let limit = 0;
    for (let i = 0; i <= 240; i++) {
      const ay = i * 0.005, Fy = s.mF * ay * G, u = Fy / fmax;
      if (u > 1) break;
      limit = ay;
      const tm = Fy * (s.trail / 1000 + TP0 * Math.pow(1 - u, 1.5)) / s.ratio;   // N.m at the wheel, no assistance
      // Assistance grows with the square of the driver's torque: td + k.td² = tm
      const td = s.k > 0 ? (-1 + Math.sqrt(1 + 4 * s.k * tm)) / (2 * s.k) : tm;
      manual.push([ay, tm]); assisted.push([ay, td]);
      // Road-wheel angle = geometry (wheelbase / radius) + understeer; times the ratio at the steering wheel
      angle.push([ay, s.ratio * (s.L * ay * G / (V * V) / RAD + s.K * ay)]);
    }
    return { manual, assisted, angle, limit };
  }
  const at = (pts, x) => pts.reduce((a, b) => Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a)[1];

  const SALOON = { L: 2.65, K: 1.9, mF: 742, FzF: 3642, grip: 1 };
  const SPORT = { L: 2.75, K: 1.0, mF: 775, FzF: 3801, grip: 1.15 };

  document.querySelectorAll('[data-sim="steering"]').forEach(el => simUI(el, {
    main: `<div class="two">
      <div><h3>Steering-wheel torque</h3>${simLegend([["s-1", "With assistance"], ["s-2", "Without"], ["s-dash", "Reference saloon"]])}<svg class="chart" data-c="t"></svg></div>
      <div><h3>Steering-wheel angle, at the chosen speed</h3>${simLegend([["s-3", "This car"], ["s-dash", "Reference saloon"]])}<svg class="chart" data-c="a"></svg></div></div>`,
    presets: {
      saloon: { label: "Saloon, as tuned", v: Object.assign({ trail: 12, ratio: 15, k: 0.4, V: 80 }, SALOON) },
      manual: { label: "Saloon, assistance off", v: Object.assign({ trail: 12, ratio: 15, k: 0, V: 80 }, SALOON) },
      light: { label: "Saloon, very light steering", v: Object.assign({ trail: 12, ratio: 15, k: 1.2, V: 80 }, SALOON) },
      sport: { label: "Sports car", v: Object.assign({ trail: 16, ratio: 12.5, k: 0.2, V: 80 }, SPORT) }
    },
    sliders: [
      { k: "trail", label: "Mechanical trail (caster)", min: 0, max: 40, step: 1, unit: "mm" },
      { k: "ratio", label: "Steering ratio", min: 11, max: 19, step: 0.5, unit: ": 1", dec: 1 },
      { k: "k", label: "Assistance level", min: 0, max: 1.2, step: 0.05, dec: 2 },
      { k: "V", label: "Speed", min: 40, max: 160, step: 10, unit: "km/h" }
    ],
    readouts: [["t1", "Torque at 0.1 g"], ["t4", "Torque at 0.4 g"], ["pk", "Torque peaks at"], ["lim", "Grip limit"], ["a4", "Wheel angle at 0.4 g"]]
  }, (s, api) => {
    const c = curves(s), r = curves(Object.assign({}, api.ref, { V: s.V })), same = api.isRef(Object.assign({}, s, { V: api.ref.V }));
    const x = { min: 0, max: 1.2, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2], label: "Lateral acceleration (g)", unit: "g" };
    lineChart(api.$('[data-c="t"]'), {
      w: 470, h: 320, x, y: { min: 0, max: 10, ticks: [0, 2, 4, 6, 8, 10], label: "Torque (N·m)", dec: 1 },
      series: (same ? [] : [{ pts: r.assisted, cls: "s-dash", label: "Reference" }])
        .concat(s.k > 0 ? [{ pts: c.manual, cls: "s-2", label: "Without" }] : [], [{ pts: c.assisted, cls: "s-1", label: s.k > 0 ? "With" : "Torque" }])
    });
    lineChart(api.$('[data-c="a"]'), {
      w: 470, h: 320, x, y: { min: 0, max: 120, ticks: [0, 30, 60, 90, 120], label: "Steering-wheel angle (°)", dec: 0 },
      series: (same ? [] : [{ pts: r.angle, cls: "s-dash", label: "Reference" }]).concat([{ pts: c.angle, cls: "s-3", label: "This car" }])
    });
    // First local maximum of the torque: the point where the steering starts to go light.
    const pi = c.assisted.findIndex((p, i, a) => i > 0 && i < a.length - 1 && p[1] > a[i + 1][1]);
    api.out("t1", at(c.assisted, 0.1).toFixed(1) + " N·m");
    api.out("t4", at(c.assisted, 0.4).toFixed(1) + " N·m");
    api.out("pk", pi > 0 ? c.assisted[pi][0].toFixed(2) + " g" : "no peak before the limit");
    api.out("lim", c.limit.toFixed(2) + " g");
    api.out("a4", Math.round(at(c.angle, 0.4)) + " °");
  }));
})();
