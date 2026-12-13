// Shared scaffold for simulators: presets, sliders, readouts, redraw on change.
// simUI(el, {
//   main: "<html for the drawing / charts area>",
//   presets: {key: {label, v: {param: value, ...}}},   // first one is the start and the reference
//   sliders: [{k, label, min, max, step, unit, dec}],
//   readouts: [[key, label], ...]
// }, draw)        draw(state, api, presetKey)
// api: $(selector), out(readoutKey, text), ref (reference state), isRef(state)
(function () {
  window.simLegend = items =>
    `<div class="legend">${items.map(i => `<span><i class="${i[0]}"></i>${i[1]}</span>`).join("")}</div>`;

  window.simUI = function (el, cfg, draw) {
    const keys = Object.keys(cfg.presets);
    let preset = keys[0];
    const st = Object.assign({}, cfg.presets[preset].v);
    el.innerHTML = `<div class="sim2"><div class="sim-main">${cfg.main}</div><div class="sim-ctrl">
      <div class="presets">${keys.map(k => `<button data-p="${k}">${cfg.presets[k].label}</button>`).join("")}</div>
      <div>${cfg.sliders.map(s => `<label><span>${s.label} <output data-o="${s.k}"></output></span>
        <input type="range" data-k="${s.k}" min="${s.min}" max="${s.max}" step="${s.step}"></label>`).join("")}</div>
      <dl class="readouts">${cfg.readouts.map(r => `<dt>${r[1]}</dt><dd data-r="${r[0]}"></dd>`).join("")}</dl>
    </div></div>`;
    const $ = q => el.querySelector(q);
    const ref = Object.assign({}, cfg.presets[keys[0]].v);
    const api = {
      $, ref,
      out(k, t) { $(`[data-r="${k}"]`).textContent = t; },
      isRef: s => Object.keys(ref).every(k => s[k] === ref[k])
    };
    function refresh() {
      cfg.sliders.forEach(s => {
        $(`[data-k="${s.k}"]`).value = st[s.k];
        $(`[data-o="${s.k}"]`).textContent = st[s.k].toFixed(s.dec || 0) + (s.unit ? " " + s.unit : "");
      });
      el.querySelectorAll("[data-p]").forEach(b => b.classList.toggle("on", b.dataset.p === preset));
      draw(st, api, preset);
    }
    el.addEventListener("input", e => {
      const k = e.target.dataset.k;
      if (!k) return;
      st[k] = Number(e.target.value);
      preset = null;
      refresh();
    });
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-p]");
      if (!b) return;
      preset = b.dataset.p;
      Object.assign(st, cfg.presets[preset].v);
      refresh();
    });
    refresh();
    return api;
  };
})();
