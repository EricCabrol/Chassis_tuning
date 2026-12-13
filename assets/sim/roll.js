// Module 5: steady cornering. Roll angle, load transfer per axle, and what load sensitivity
// of the tyres then does to the balance. Left-hand corner: the right-hand wheels are outside.
// Usage: <div data-sim="roll"></div>, after chart.js, ui.js, tyre.js.
(function () {
  const G = 9.81, DEG = 180 / Math.PI, T = window.Tyre;

  // Roll stiffness in N.m/deg, lengths in m. ksf, ksr: what the springs alone give.
  const SALOON = { m: 1350, front: 0.55, t: 1.55, h: 0.55, hf: 0.07, hr: 0.12, ksf: 398, ksr: 440, gF: 1, sF: 1, gR: 1, sR: 1 };
  const SPORT = { m: 1550, front: 0.5, t: 1.6, h: 0.48, hf: 0.04, hr: 0.09, ksf: 938, ksr: 804, gF: 1.15, sF: 1.5, gR: 1.18, sR: 1.75 };

  function corner(s, ay) {            // ay in g
    const ms = 0.89 * s.m, ha = s.h - (s.hf + (s.hr - s.hf) * (1 - s.front));    // sprung mass, its arm above the roll axis
    const Kf = s.ksf + s.kf, Kr = s.ksr + s.kr, Ktot = (Kf + Kr) * DEG;       // N.m/rad
    const roll = ms * ay * G * ha / (Ktot - ms * G * ha);                    // rad
    const elastic = roll * Ktot;                                             // moment carried by springs and bars
    const mF = s.m * s.front, mR = s.m - mF;
    const dF = (elastic * Kf / (Kf + Kr) + mF * ay * G * s.hf) / s.t;
    const dR = (elastic * Kr / (Kf + Kr) + mR * ay * G * s.hr) / s.t;
    const FzF = mF * G / 2, FzR = mR * G / 2;
    return {
      roll: roll * DEG, share: Kf / (Kf + Kr), dF, dR, FzF, FzR,
      aF: T.axleSlip(mF * ay * G, FzF, dF, { grip: s.gF, stiff: s.sF }),
      aR: T.axleSlip(mR * ay * G, FzR, dR, { grip: s.gR, stiff: s.sR })
    };
  }
  function sweep(s) {
    const f = [], r = [], u = [];
    let limit = null;
    for (let i = 2; i <= 56 && !limit; i++) {
      const ay = i * 0.025, c = corner(s, ay);
      if (c.aF == null || c.aR == null) { limit = { ay: ay - 0.025, axle: c.aF == null ? "front" : "rear" }; break; }
      f.push([ay, c.aF]); r.push([ay, c.aR]); u.push([ay, c.aF - c.aR]);
    }
    return { f, r, u, limit: limit || { ay: 1.4, axle: "–" } };
  }

  document.querySelectorAll('[data-sim="roll"]').forEach(el => simUI(el, {
    main: `<div class="two">
      <div><h3>Slip angle each axle needs</h3>${simLegend([["s-1", "Front axle"], ["s-2", "Rear axle"]])}<svg class="chart" data-c="a"></svg></div>
      <div><h3>Understeer: front minus rear slip angle</h3>${simLegend([["s-3", "This setting"], ["s-dash", "Reference saloon"]])}<svg class="chart" data-c="u"></svg></div>
    </div>
    <h3>Load on each tyre, left-hand corner (N)</h3><div class="loads" data-w></div>`,
    presets: {
      saloon: { label: "Saloon, as tuned", v: Object.assign({ kf: 350, kr: 110, ay: 0.5 }, SALOON) },
      none: { label: "Saloon, springs only", v: Object.assign({ kf: 0, kr: 0, ay: 0.5 }, SALOON) },
      rear: { label: "Saloon, much stiffer rear beam", v: Object.assign({ kf: 350, kr: 500, ay: 0.5 }, SALOON) },
      front: { label: "Saloon, much stiffer front bar", v: Object.assign({ kf: 800, kr: 110, ay: 0.5 }, SALOON) },
      sport: { label: "Sports car", v: Object.assign({ kf: 600, kr: 250, ay: 0.5 }, SPORT) }
    },
    sliders: [
      { k: "kf", label: "Front anti-roll bar", min: 0, max: 900, step: 10, unit: "N·m/°" },
      { k: "kr", label: "Rear bar or beam", min: 0, max: 900, step: 10, unit: "N·m/°" },
      { k: "ay", label: "Lateral acceleration", min: 0.1, max: 1, step: 0.05, unit: "g", dec: 2 }
    ],
    readouts: [["roll", "Roll angle"], ["grad", "Roll gradient"], ["share", "Front share of roll stiffness"],
               ["lt", "Load transfer, front / rear"], ["us", "Front minus rear slip"], ["lim", "Grip limit"]]
  }, (s, api) => {
    const c = corner(s, s.ay), sw = sweep(s), ref = sweep(api.ref), same = api.isRef(Object.assign({}, s, { ay: api.ref.ay }));
    const x = { min: 0, max: 1.2, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2], label: "Lateral acceleration (g)", unit: "g" };
    const ok = c.aF != null && c.aR != null;
    lineChart(api.$('[data-c="a"]'), {
      w: 470, h: 290, x, y: { min: 0, max: 10, ticks: [0, 2, 4, 6, 8, 10], label: "Slip angle (°)", dec: 2 },
      series: [{ pts: sw.r, cls: "s-2", label: "Rear" }, { pts: sw.f, cls: "s-1", label: "Front" }],
      marks: ok ? [{ x: s.ay, y: c.aR, cls: "s-2" }, { x: s.ay, y: c.aF, cls: "s-1" }] : []
    });
    lineChart(api.$('[data-c="u"]'), {
      w: 470, h: 290, x, y: { min: -2, max: 4, ticks: [-2, -1, 0, 1, 2, 3, 4], label: "Front − rear (°)", dec: 2 },
      series: (same ? [] : [{ pts: ref.u, cls: "s-dash", label: "Reference" }]).concat([{ pts: sw.u, cls: "s-3", label: "This setting" }]),
      marks: ok ? [{ x: s.ay, y: c.aF - c.aR, cls: "s-3" }] : []
    });
    const loads = [["Front inside", c.FzF - c.dF], ["Front outside", c.FzF + c.dF], ["Rear inside", c.FzR - c.dR], ["Rear outside", c.FzR + c.dR]];
    api.$("[data-w]").innerHTML = loads.map((l, i) =>
      `<div><span>${l[0]}</span><i style="width:${Math.max(0, l[1]) / 80}%" class="${i < 2 ? "f" : "r"}"></i><b>${l[1] > 0 ? Math.round(l[1]) : "lifted"}</b></div>`).join("");
    api.out("roll", c.roll.toFixed(1) + " °");
    api.out("grad", (c.roll / s.ay).toFixed(1) + " °/g");
    api.out("share", Math.round(c.share * 100) + " %");
    api.out("lt", Math.round(c.dF) + " / " + Math.round(c.dR) + " N");
    api.out("us", ok ? (c.aF - c.aR).toFixed(2) + " °" : "beyond the limit");
    api.out("lim", sw.limit.ay.toFixed(2) + " g, " + sw.limit.axle + " first");
  }));
})();
