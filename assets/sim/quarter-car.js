// Quarter-car simulator: one corner of the car as two masses.
//   body (sprung mass) -- spring + bump stop + damper -- wheel (unsprung mass) -- tyre -- road
// Three modes, chosen with data-mode on the mount element:
//   (default)  linear spring and damper; second chart = transmissibility      (modules 4, 7)
//   "stops"    adds load and a progressive bump stop; second chart = force / travel   (module 6)
//   "damper"   separate compression and rebound, with blow-off; second chart = force / velocity (module 7)
// Usage: <div data-sim="quarter-car" data-mode="stops"></div>, after chart.js.
(function () {
  const G = 9.81;
  const KT = 220000;            // tyre vertical stiffness, N/m
  const DT = 0.001, T_END = 3;  // integration step and duration, s
  const KEEP = 5;               // keep one sample in 5 for plotting (5 ms)
  const HS = 0.35;              // damper slope above the blow-off speed, as a share of the low-speed slope

  const ROADS = {
    step: { label: "Kerb step, 30 mm", z: t => 0.03 * Math.min(1, Math.max(0, (t - 0.3) / 0.02)),
            y: { min: -10, max: 60, ticks: [0, 20, 40, 60] } },
    bump: { label: "Bump, 50 mm high, 0.2 s long", z: t => hump(t, 0.05, 0.2),
            y: { min: -30, max: 80, ticks: [-20, 0, 20, 40, 60, 80] } },
    big:  { label: "Large bump, 90 mm high, 0.3 s long", z: t => hump(t, 0.09, 0.3),
            y: { min: -60, max: 140, ticks: [-50, 0, 50, 100] } }
  };
  function hump(t, h, d) { const u = (t - 0.3) / d; return u > 0 && u < 1 ? h / 2 * (1 - Math.cos(2 * Math.PI * u)) : 0; }

  // Sliders available; each mode picks some. [label, min, max, step, unit, decimals]
  const SLIDERS = {
    ms:  ["Sprung mass, per corner", 200, 450, 5, "kg", 0],
    ks:  ["Wheel rate", 8, 60, 1, "N/mm", 0],
    c:   ["Damper", 600, 5000, 100, "N·s/m", 0],
    dm:  ["Added load on this wheel", 0, 160, 10, "kg", 0],
    gap: ["Clearance to the bump stop, empty", 10, 70, 5, "mm", 0],
    fb:  ["Stop force, 30 mm into the stop", 0, 8, 0.5, "kN", 1],
    cb:  ["Compression damping", 400, 4000, 100, "N·s/m", 0],
    cr:  ["Rebound damping", 400, 6000, 100, "N·s/m", 0],
    vk:  ["Blow-off speed", 0.1, 1.5, 0.1, "m/s", 1]
  };

  // Orders of magnitude for teaching, per corner. ks in N/mm, damping in N.s/m, masses in kg.
  const FRONT = { ms: 330, ks: 19, c: 1500, mu: 40 }, REAR = { ms: 270, ks: 21, c: 1400, mu: 35 };
  const MODES = {
    linear: {
      sliders: ["ms", "ks", "c"], roads: ["step", "bump"], second: "freq",
      presets: {
        saloonF:  ["Saloon · front", FRONT],
        saloonR:  ["Saloon · rear, empty", REAR],
        saloonRL: ["Saloon · rear, laden", { ms: 420, ks: 21, c: 1400, mu: 35 }],
        sport:    ["Sports car · front", { ms: 340, ks: 42, c: 3400, mu: 45 }]
      },
      readouts: [["f", "Ride frequency"], ["d", "Static deflection"], ["z", "Damping ratio ζ"], ["fw", "Wheel-hop frequency"], ["a", "Peak body acceleration"]]
    },
    stops: {
      sliders: ["dm", "gap", "fb"], roads: ["big", "bump", "step"], second: "spring",
      presets: {
        empty: ["Saloon rear · empty", Object.assign({ dm: 0, gap: 45, fb: 1.5 }, REAR)],
        laden: ["Saloon rear · laden", Object.assign({ dm: 150, gap: 45, fb: 1.5 }, REAR)],
        none:  ["Laden, bump stop removed", Object.assign({ dm: 150, gap: 45, fb: 0 }, REAR)],
        hard:  ["Laden, short hard stop", Object.assign({ dm: 150, gap: 70, fb: 8 }, REAR)]
      },
      readouts: [["sag", "Sag under the load"], ["f", "Ride frequency, around rest"], ["left", "Clearance left at rest"], ["xm", "Deepest compression"], ["a", "Peak body acceleration"]]
    },
    damper: {
      sliders: ["cb", "cr", "vk"], roads: ["bump", "step"], second: "damp",
      presets: {
        lin:   ["Same force both ways, no blow-off", Object.assign({ cb: 1500, cr: 1500, vk: 1.5 }, FRONT)],
        road:  ["Road car: firm rebound, blow-off", Object.assign({ cb: 1100, cr: 2600, vk: 0.3 }, FRONT)],
        soft:  ["Too little damping", Object.assign({ cb: 500, cr: 800, vk: 1.5 }, FRONT)],
        sport: ["Sports car", { ms: 340, ks: 42, mu: 45, cb: 2400, cr: 4600, vk: 0.4 }]
      },
      readouts: [["z", "Low-speed damping ratio ζ"], ["ratio", "Rebound ÷ compression"], ["a", "Peak body acceleration"], ["ft", "Tyre load variation"], ["osc", "Body overshoot"]]
    }
  };

  // Forces of the suspension, written for x = compression from rest and v = compression speed.
  function model(p) {
    const ks = p.ks * 1000, dm = p.dm || 0;
    const gap = (p.gap == null ? 1e6 : p.gap) / 1000, kb = (p.fb || 0) * 1000 / (0.03 * 0.03);
    const stop = c => c > gap ? kb * (c - gap) * (c - gap) : 0;          // progressive: grows with the square
    let lo = 0, hi = 0.5;                                                // rest position under the added load
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (ks * m + stop(m) < dm * G) lo = m; else hi = m; }
    const xs = dm ? (lo + hi) / 2 : 0;
    const cb = p.cb == null ? p.c : p.cb, cr = p.cr == null ? p.c : p.cr, vk = p.vk == null ? 1e6 : p.vk;
    const leg = (v, c) => v < vk ? c * v : c * (vk + HS * (v - vk));
    return {
      M: p.ms + dm, xs, gap, cb, cr, stop, ks,
      spring: x => ks * x + stop(xs + x) - stop(xs),
      damp: v => v >= 0 ? leg(v, cb) : -leg(-v, cr),
      kLocal: ks + (xs > gap ? 2 * kb * (xs - gap) : 0)
    };
  }

  // State s = [zs, vs, zu, vu], displacements from rest, positive up.
  function simulate(p, road) {
    const m = model(p);
    const f = (s, t) => {
      const fs = m.spring(s[2] - s[0]) + m.damp(s[3] - s[1]);            // force pushing the body up
      return [s[1], fs / m.M, s[3], (-fs - KT * (s[2] - road(t))) / p.mu];
    };
    const add = (s, k, h) => s.map((v, i) => v + k[i] * h);
    const out = { t: [], zs: [], zu: [], zr: [], aMax: 0, xMax: 0, tyre: 0 };
    let s = [0, 0, 0, 0], sum = 0;
    const n = Math.round(T_END / DT);
    for (let i = 0; i <= n; i++) {
      const t = i * DT, k1 = f(s, t);
      if (i % KEEP === 0) { out.t.push(t); out.zs.push(s[0] * 1000); out.zu.push(s[2] * 1000); out.zr.push(road(t) * 1000); }
      out.aMax = Math.max(out.aMax, Math.abs(k1[1]));
      out.xMax = Math.max(out.xMax, s[2] - s[0]);
      sum += Math.pow(KT * (s[2] - road(t)), 2);
      const k2 = f(add(s, k1, DT / 2), t + DT / 2), k3 = f(add(s, k2, DT / 2), t + DT / 2), k4 = f(add(s, k3, DT), t + DT);
      s = s.map((v, j) => v + DT / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    }
    out.tyre = Math.sqrt(sum / n);                                       // RMS change of the tyre's load, N
    return out;
  }

  // |Zs/Zr| of the linear model: kt.A / (D1.D2 - A²), with A = ks + jwc.
  function transmissibility(p) {
    const ks = p.ks * 1000, pts = [];
    for (let i = 0; i <= 200; i++) {
      const fr = 0.5 * Math.pow(60, i / 200), w = 2 * Math.PI * fr;
      const ar = ks, ai = w * p.c, d1 = ks - p.ms * w * w, d2 = ks + KT - p.mu * w * w;
      const re = d1 * d2 - ai * ai - (ar * ar - ai * ai), im = d1 * ai + ai * d2 - 2 * ar * ai;
      pts.push([fr, KT * Math.hypot(ar, ai) / Math.hypot(re, im)]);
    }
    return pts;
  }

  function mount(el) {
    const mode = MODES[el.dataset.mode] || MODES.linear, keys = Object.keys(mode.presets), REF = keys[0];
    const titles = { freq: "Transmissibility: body movement ÷ road movement", spring: "Force at the wheel against suspension travel", damp: "Damper force against speed" };
    el.innerHTML = `
      <div class="sim-grid">
        <div class="sim-anim">
          <svg class="qc" viewBox="0 0 240 390" role="img" aria-label="Animated quarter-car model">
            <line class="ground" x1="10" x2="230" y1="330" y2="330"/>
            <polyline class="spring"/>
            <line class="rod" x1="150" x2="150"/>
            <rect class="cyl" x="142" width="16" height="40" rx="2"/>
            <g class="g-body"><rect x="40" y="110" width="160" height="60" rx="6"/><text x="120" y="146" text-anchor="middle">Body</text></g>
            <g class="g-wheel">
              <line class="upright" x1="80" x2="160" y1="-48" y2="-48"/>
              <line class="upright" x1="120" x2="120" y1="-48" y2="0"/>
              <circle class="tyre" cx="120" r="38"/><circle class="rim" cx="120" r="15"/>
            </g>
            <rect class="post" x="60" width="120" height="70"/>
          </svg>
          <button data-a="play">▶ Replay</button>
        </div>
        <div class="sim-charts">
          <div class="legend">
            <span><i class="s-body"></i>Body</span><span><i class="s-wheel"></i>Wheel</span>
            <span><i class="s-road"></i>Road</span><span><i class="s-ref"></i>Reference: ${mode.presets[REF][0]}</span>
          </div>
          <h3>Response in time</h3>
          <svg class="chart" data-c="time"></svg>
          <h3>${titles[mode.second]}</h3>
          <svg class="chart" data-c="two"></svg>
        </div>
        <div class="sim-ctrl">
          <div class="presets">${keys.map(k => `<button data-p="${k}">${mode.presets[k][0]}</button>`).join("")}</div>
          <div>${mode.sliders.map(k => { const d = SLIDERS[k]; return `<label><span>${d[0]} <output data-o="${k}"></output></span><input type="range" data-k="${k}" min="${d[1]}" max="${d[2]}" step="${d[3]}"></label>`; }).join("")}
          <label><span>Road input</span><select data-k="road">${mode.roads.map(k => `<option value="${k}">${ROADS[k].label}</option>`).join("")}</select></label></div>
          <dl class="readouts">${mode.readouts.map(r => `<dt>${r[1]}</dt><dd data-r="${r[0]}"></dd>`).join("")}</dl>
        </div>
      </div>`;

    const $ = q => el.querySelector(q);
    const ref = mode.presets[REF][1], p = Object.assign({}, ref);
    let road = mode.roads[0], preset = REF, sim, cursor, raf;

    function pose(i) {
      const yb = 170 - sim.zs[i], yw = 292 - sim.zu[i], bottom = yw - 48, len = bottom - yb;
      let pts = `95,${yb}`;
      for (let k = 1; k < 10; k++) pts += ` ${95 + (k % 2 ? 12 : -12)},${(yb + len * k / 10).toFixed(1)}`;
      $(".spring").setAttribute("points", pts + ` 95,${bottom}`);
      $(".rod").setAttribute("y1", yb); $(".rod").setAttribute("y2", bottom - 20);
      $(".cyl").setAttribute("y", bottom - 40);
      $(".g-body").setAttribute("transform", `translate(0 ${-sim.zs[i]})`);
      $(".g-wheel").setAttribute("transform", `translate(0 ${yw})`);
      $(".post").setAttribute("y", 330 - sim.zr[i]);
      const cx = cursor(sim.t[i]), line = $('[data-c="time"] .cursor');
      line.setAttribute("x1", cx); line.setAttribute("x2", cx);
    }

    function play() {
      cancelAnimationFrame(raf);
      const t0 = performance.now(), last = sim.t.length - 1;
      const tick = now => {
        const t = Math.max(0, (now - t0) / 1000);   // the first frame's timestamp can precede t0
        pose(Math.min(last, Math.round(t / (DT * KEEP))));
        if (t < T_END) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    const second = {
      freq(isRef) {
        const s = isRef ? [] : [{ pts: transmissibility(ref), cls: "s-ref", label: "Reference" }];
        lineChart($('[data-c="two"]'), {
          h: 250,
          x: { min: 0.5, max: 30, log: true, ticks: [0.5, 1, 2, 5, 10, 20], label: "Frequency (Hz, log scale)", unit: "Hz" },
          y: { min: 0, max: 4, ticks: [0, 1, 2, 3, 4], label: "Gain", dec: 2 },
          series: s.concat([{ pts: transmissibility(p), cls: "s-body", label: "Body" }])
        });
      },
      spring(isRef, m) {      // x = compression measured from the empty ride height, in mm
        const xs = Array.from({ length: 181 }, (_, i) => -60 + i);
        const total = c => (p.ms * G + m.ks * c / 1000 + m.stop(c / 1000)) / 1000;
        const here = m.xs * 1000;
        lineChart($('[data-c="two"]'), {
          h: 250,
          x: { min: -60, max: 120, ticks: [-40, 0, 40, 80, 120], label: "Compression from the empty ride height (mm)", unit: "mm" },
          y: { min: 0, max: 10, ticks: [0, 2, 4, 6, 8, 10], label: "Force at the wheel (kN)", dec: 2 },
          series: [{ pts: xs.map(c => [c, (p.ms * G + m.ks * c / 1000) / 1000]), cls: "s-ref", label: "Spring alone" },
                   { pts: xs.map(c => [c, total(c)]), cls: "s-body", label: "Spring + stop" }],
          marks: [{ x: here, y: total(here), cls: "s-body" }, { x: here + sim.xMax * 1000, y: total(here + sim.xMax * 1000), cls: "s-wheel" }]
        });
      },
      damp(isRef, m) {        // rebound drawn upwards, compression downwards, as on a damper dyno sheet
        const vs = Array.from({ length: 121 }, (_, i) => -1.5 + i * 0.025);
        const curve = k => vs.map(v => [v, -k.damp(-v) / 1000]);
        const s = isRef ? [] : [{ pts: curve(model(ref)), cls: "s-ref", label: "Reference" }];
        lineChart($('[data-c="two"]'), {
          h: 250,
          x: { min: -1.5, max: 1.5, ticks: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5], label: "Speed (m/s):  compression ◂   ▸ rebound", unit: "m/s" },
          y: { min: -3, max: 5, ticks: [-2, 0, 2, 4], label: "Force (kN)", dec: 2 },
          series: s.concat([{ pts: curve(m), cls: "s-body", label: "Damper" }])
        });
      }
    };

    function update() {
      cancelAnimationFrame(raf);
      const R = ROADS[road], m = model(p);
      sim = simulate(p, R.z);
      const base = simulate(ref, R.z);
      const isRef = Object.keys(ref).every(k => p[k] === ref[k]);
      const col = a => sim.t.map((t, i) => [t, a[i]]);

      const time = [{ pts: col(sim.zr), cls: "s-road", label: "Road" }];
      if (!isRef) time.push({ pts: base.t.map((t, i) => [t, base.zs[i]]), cls: "s-ref", label: "Reference" });
      time.push({ pts: col(sim.zu), cls: "s-wheel", label: "Wheel" }, { pts: col(sim.zs), cls: "s-body", label: "Body" });
      cursor = lineChart($('[data-c="time"]'), {
        h: 270,
        x: { min: 0, max: T_END, ticks: [0, 0.5, 1, 1.5, 2, 2.5, 3], label: "Time (s)", unit: "s" },
        y: Object.assign({ label: "Displacement (mm)", dec: 1 }, R.y),
        series: time
      }).sx;
      second[mode.second](isRef, m);

      mode.sliders.forEach(k => {
        const d = SLIDERS[k];
        $(`[data-k="${k}"]`).value = p[k];
        $(`[data-o="${k}"]`).textContent = (k === "fb" && !p.fb) ? "no stop" : p[k].toFixed(d[5]) + " " + d[4];
      });
      el.querySelectorAll("[data-p]").forEach(b => b.classList.toggle("on", b.dataset.p === preset));

      const set = (k, t) => { const e = $(`[data-r="${k}"]`); if (e) e.textContent = t; };
      // For the body mode the spring and the tyre act in series; for wheel hop, in parallel.
      set("f", (Math.sqrt(m.kLocal * KT / (m.kLocal + KT) / m.M) / (2 * Math.PI)).toFixed(2) + " Hz");
      set("d", Math.round(p.ms * G / m.ks * 1000) + " mm");
      set("z", ((m.cb + m.cr) / 2 / (2 * Math.sqrt(m.ks * m.M))).toFixed(2));
      set("fw", (Math.sqrt((m.ks + KT) / p.mu) / (2 * Math.PI)).toFixed(1) + " Hz");
      set("a", sim.aMax.toFixed(1) + " m/s²");
      set("sag", Math.round(m.xs * 1000) + " mm");
      set("left", m.xs > m.gap || !p.fb ? (p.fb ? "on the stop" : "–") : Math.round((m.gap - m.xs) * 1000) + " mm");
      set("xm", Math.round((m.xs + sim.xMax) * 1000) + " mm");
      set("ratio", (m.cr / m.cb).toFixed(1));
      set("ft", Math.round(sim.tyre) + " N rms");
      const end = sim.zr[sim.zr.length - 1], top = Math.max(...sim.zs);
      set("osc", end > 1 ? Math.round((top / end - 1) * 100) + " %" : Math.round(top) + " mm peak");
      pose(sim.t.length - 1);
    }

    el.addEventListener("input", e => {
      const k = e.target.dataset.k;
      if (!k) return;
      if (k === "road") road = e.target.value; else { p[k] = Number(e.target.value); preset = null; }
      update();
    });
    el.addEventListener("change", e => { if (e.target.dataset.k) play(); });
    el.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.p) {
        preset = b.dataset.p;
        Object.keys(p).forEach(k => delete p[k]);
        Object.assign(p, mode.presets[preset][1]);
        update();
      }
      play();
    });
    update();
  }

  document.querySelectorAll('[data-sim="quarter-car"]').forEach(mount);
  window.QuarterCar = { simulate, transmissibility, model, MODES, ROADS };  // exposed for checks
})();
