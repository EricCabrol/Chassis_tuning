// Module 1: lateral force of a tyre, and of a pair of tyres sharing an axle.
// Usage: <div data-sim="tyre-curve"></div>, after chart.js, ui.js, tyre.js.
(function () {
  const T = window.Tyre;
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

  document.querySelectorAll('[data-sim="tyre-curve"]').forEach(el => simUI(el, {
    main: `<div class="two">
      <div><h3>Lateral force against slip angle</h3><div data-l="a"></div><svg class="chart" data-c="a"></svg></div>
      <div><h3>Peak lateral force against load</h3>${simLegend([["s-1", "This tyre"], ["s-dash", "If grip were proportional to load"]])}<svg class="chart" data-c="b"></svg></div>
    </div>`,
    presets: {
      one: { label: "One front tyre, straight line load", v: { Fz: 3600, dF: 0, p: 2.3, cam: 0, a: 4 } },
      c5: { label: "Axle pair, cornering at 0.5 g", v: { Fz: 3600, dF: 1300, p: 2.3, cam: 0, a: 4 } },
      c8: { label: "Axle pair, cornering at 0.8 g", v: { Fz: 3600, dF: 2200, p: 2.3, cam: 0, a: 6 } }
    },
    sliders: [
      { k: "Fz", label: "Load per tyre", min: 1500, max: 7000, step: 100, unit: "N" },
      { k: "dF", label: "Load moved inside → outside", min: 0, max: 3000, step: 100, unit: "N" },
      { k: "a", label: "Slip angle marker", min: 0, max: 12, step: 0.5, unit: "°", dec: 1 },
      { k: "p", label: "Pressure", min: 1.8, max: 3, step: 0.1, unit: "bar", dec: 1 },
      { k: "cam", label: "Camber", min: -4, max: 2, step: 0.5, unit: "°", dec: 1 }
    ],
    readouts: [["cs", "Cornering stiffness"], ["mu", "Peak friction"], ["f", "Force at the marker"],
               ["pair", "Pair, per tyre"], ["loss", "Lost to load transfer"]]
  }, (s, api) => {
    const o = { p: s.p, cam: s.cam }, xs = range(0, 14, 112);
    const curve = Fz => xs.map(a => [a, T.fy(a, Fz, o)]);
    const out = s.Fz + s.dF, inn = Math.max(0, s.Fz - s.dF);
    const avg = a => (T.fy(a, out, o) + T.fy(a, inn, o)) / 2;
    let series, legend;
    if (s.dF) {
      series = [{ pts: curve(s.Fz), cls: "s-dash", label: "No transfer" }, { pts: curve(inn), cls: "s-2", label: "Inside" },
                { pts: curve(out), cls: "s-1", label: "Outside" }, { pts: xs.map(a => [a, avg(a)]), cls: "s-3", label: "Average" }];
      legend = [["s-1", "Outside tyre"], ["s-2", "Inside tyre"], ["s-3", "Average of the pair"], ["s-dash", "Without load transfer"]];
    } else {
      series = [{ pts: curve(s.Fz), cls: "s-1", label: "Tyre" }];
      legend = [["s-1", "Tyre"]];
    }
    api.$('[data-l="a"]').innerHTML = simLegend(legend);
    lineChart(api.$('[data-c="a"]'), {
      w: 470, h: 340,
      x: { min: 0, max: 14, ticks: [0, 2, 4, 6, 8, 10, 12, 14], label: "Slip angle (°)", unit: "°" },
      y: { min: 0, max: 8000, ticks: [0, 2000, 4000, 6000, 8000], label: "Lateral force (N)", dec: 0 },
      series, marks: [{ x: s.a, y: s.dF ? avg(s.a) : T.fy(s.a, s.Fz, o), cls: s.dF ? "s-3" : "s-1" }]
    });
    const loads = range(0, 10000, 100), k = T.mu(1000, o);
    lineChart(api.$('[data-c="b"]'), {
      w: 470, h: 340,
      x: { min: 0, max: 10000, ticks: [0, 2000, 4000, 6000, 8000, 10000], label: "Vertical load (N)", unit: "N" },
      y: { min: 0, max: 10000, ticks: [0, 2000, 4000, 6000, 8000, 10000], label: "Peak lateral force (N)", dec: 0 },
      series: [{ pts: loads.map(F => [F, k * F]), cls: "s-dash", label: "Proportional" }, { pts: loads.map(F => [F, T.peak(F, o)]), cls: "s-1", label: "Tyre" }],
      marks: s.dF ? [{ x: inn, y: T.peak(inn, o), cls: "s-2" }, { x: out, y: T.peak(out, o), cls: "s-1" }] : [{ x: s.Fz, y: T.peak(s.Fz, o), cls: "s-1" }]
    });
    const single = T.fy(s.a, s.Fz, o);
    api.out("cs", Math.round(T.stiffness(s.Fz, o)) + " N/°");
    api.out("mu", T.mu(s.Fz, o).toFixed(2));
    api.out("f", Math.round(single) + " N");
    api.out("pair", s.dF ? Math.round(avg(s.a)) + " N" : "–");
    api.out("loss", s.dF ? ((1 - avg(s.a) / single) * 100).toFixed(1) + " %" : "–");
  }));
})();
