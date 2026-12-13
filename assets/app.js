// Shared page behaviour: sidebar, screen-by-screen navigation, glossary tooltips,
// trainer notes, theme. Plain script (no modules) so the site opens from file://.
(function () {
  const MODULES = [
    { n: 0, t: "Targets & vocabulary", f: "00-targets.html", ready: true },
    { n: 1, t: "Tyres", f: "01-tyres.html", ready: true },
    { n: 2, t: "Suspension kinematics", f: "02-kinematics.html", ready: true },
    { n: 3, t: "Elasto-kinematics (K&C)", f: "03-compliance.html", ready: true },
    { n: 4, t: "Springs", f: "04-springs.html", ready: true },
    { n: 5, t: "Anti-roll bars", f: "05-anti-roll-bars.html", ready: true },
    { n: 6, t: "Bump stops", f: "06-bump-stops.html", ready: true },
    { n: 7, t: "Dampers", f: "07-dampers.html", ready: true },
    { n: 8, t: "Steering", f: "08-steering.html", ready: true },
    { n: 9, t: "Braking", f: "09-braking.html", ready: true },
    { n: 10, t: "Static alignment", f: "10-alignment.html", ready: true },
    { n: 11, t: "Validation & synthesis", f: "11-validation.html", ready: true },
    { n: 12, t: "Part 2 — The sports car", f: "12-sports-car.html", ready: true }
  ];

  const body = document.body;
  const root = body.dataset.root || "";
  const cur = body.dataset.module === undefined ? null : Number(body.dataset.module);
  const main = document.querySelector("main");
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };

  // ---- Equations: MathJax, local copy so the site works offline ----
  // Write LaTeX as \( inline \) or \[ display \] anywhere in a page.
  window.MathJax = { svg: { displayAlign: "left", fontCache: "global" } };
  const mj = document.createElement("script");
  mj.src = root + "assets/vendor/mathjax-tex-svg.js";
  mj.async = true;
  document.head.appendChild(mj);

  // ---- Theme ----
  const html = document.documentElement;
  if (store.get("theme")) html.dataset.theme = store.get("theme");
  function toggleTheme() {
    const now = html.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    html.dataset.theme = now === "dark" ? "light" : "dark";
    store.set("theme", html.dataset.theme);
  }

  // ---- Sidebar ----
  const nav = document.createElement("nav");
  nav.className = "side";
  nav.innerHTML =
    `<a class="brand" href="${root}index.html">Chassis Tuning</a><ol>` +
    MODULES.map(m => m.ready
      ? `<li><a href="${root}modules/${m.f}"${m.n === cur ? ' class="cur"' : ""}><b>${m.n}</b>${m.t}</a></li>`
      : `<li class="todo"><span><b>${m.n}</b>${m.t}</span></li>`).join("") +
    `</ol><a href="${root}glossary.html">Glossary EN–FR</a>`;
  body.prepend(nav);
  if (store.get("nav") === "hidden") body.classList.add("nav-hidden");

  // ---- Top bar ----
  const screens = main.classList.contains("deck") ? [...main.querySelectorAll(":scope > section.screen")] : [];
  const bar = document.createElement("header");
  bar.className = "topbar";
  const mod = MODULES.find(m => m.n === cur);
  bar.innerHTML =
    `<button data-a="menu" title="Show / hide the menu (M)">☰</button>` +
    `<span class="title">${mod ? "Module " + mod.n + " · " + mod.t : document.title}</span>` +
    (screens.length ? `<button class="step" data-a="prev" title="Previous (←)"></button><span class="count"></span><button class="step primary" data-a="next" title="Next (→ or Space)"></button>` : "") +
    `<button data-a="notes" title="Trainer notes (N)">Notes</button>` +
    `<button data-a="theme" title="Light / dark (D)">◐</button>`;
  main.before(bar);

  // ---- Screens ----
  // Previous / next cross over into the neighbouring module at either end.
  const ready = MODULES.filter(m => m.ready && cur !== null);
  const before = ready.filter(m => m.n < cur).pop();
  const after = ready.find(m => m.n > cur);

  // Sub-pages of the open module, listed under it in the sidebar.
  let subList = null;
  const modLink = nav.querySelector("a.cur");
  if (modLink && screens.length) {
    subList = document.createElement("ol");
    subList.className = "sub";
    screens.forEach((s, k) => {
      const li = document.createElement("li"), a = document.createElement("a");
      const h = s.querySelector("h1, h2");
      a.href = "#s" + (k + 1);
      a.textContent = k === 0 ? "Overview" : h ? h.textContent.trim() : "Screen " + (k + 1);
      li.append(a);
      subList.append(li);
    });
    modLink.after(subList);
    modLink.setAttribute("aria-expanded", "true");
    // A second click on the open module folds or unfolds its sub-pages.
    modLink.addEventListener("click", e => {
      e.preventDefault();
      subList.hidden = !subList.hidden;
      modLink.setAttribute("aria-expanded", String(!subList.hidden));
    });
  }

  let idx = 0;
  function show(i) {
    if (!screens.length) return;
    idx = Math.max(0, Math.min(screens.length - 1, i));
    screens.forEach((s, k) => s.classList.toggle("active", k === idx));
    bar.querySelector(".count").textContent = `${idx + 1} / ${screens.length}`;
    history.replaceState(null, "", "#s" + (idx + 1));
    main.scrollTop = 0;

    const first = idx === 0, last = idx === screens.length - 1;
    const prevBtn = bar.querySelector('[data-a="prev"]'), nextBtn = bar.querySelector('[data-a="next"]');
    prevBtn.textContent = first && before ? "← Previous module" : "← Previous";
    nextBtn.textContent = last && after ? "Next module →" : "Next →";
    prevBtn.disabled = first && !before;
    nextBtn.disabled = last && !after;
    bar.style.setProperty("--progress", (idx + 1) / screens.length);

    if (subList) {
      subList.querySelectorAll("a").forEach((a, k) => a.classList.toggle("here", k === idx));
      const here = subList.querySelector("a.here");
      // Keep the highlighted line visible without scrolling the page itself.
      const r = here.getBoundingClientRect(), box = nav.getBoundingClientRect();
      if (r.bottom > box.bottom) nav.scrollTop += r.bottom - box.bottom + 8;
      else if (r.top < box.top) nav.scrollTop -= box.top - r.top + 8;
    }
  }
  if (screens.length) {
    const next = MODULES.find(m => m.ready && cur !== null && m.n > cur);
    if (next) {
      screens[screens.length - 1].insertAdjacentHTML("beforeend",
        `<p class="next"><a href="${root}modules/${next.f}">Next: module ${next.n} — ${next.t} →</a></p>`);
    }
    const fromHash = () => show((parseInt(location.hash.slice(2), 10) || 1) - 1);
    window.addEventListener("hashchange", fromHash);
    fromHash();
  }

  const actions = {
    menu() { store.set("nav", body.classList.toggle("nav-hidden") ? "hidden" : "shown"); },
    prev() {
      if (idx > 0) show(idx - 1);
      else if (before) location.href = `${root}modules/${before.f}#s999`;   // clamped to its last screen
    },
    next() {
      if (idx < screens.length - 1) show(idx + 1);
      else if (after) location.href = `${root}modules/${after.f}`;
    },
    notes() { bar.querySelector('[data-a="notes"]').classList.toggle("on", body.classList.toggle("show-notes")); },
    theme: toggleTheme
  };
  bar.addEventListener("click", e => {
    const a = e.target.dataset.a;
    if (a) actions[a]();
  });
  document.addEventListener("keydown", e => {
    // Leave the keyboard alone while the trainer is driving a slider or fold-out.
    // A focused button keeps Space (it presses it) but not the arrows.
    if (e.target.closest("input, select, textarea, summary") || e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key;
    if (k === " " && e.target.closest("button")) return;
    if (k === "ArrowRight" || k === "PageDown" || k === " ") { actions.next(); e.preventDefault(); }
    else if (k === "ArrowLeft" || k === "PageUp") { actions.prev(); e.preventDefault(); }
    else if (k === "n" || k === "N") actions.notes();
    else if (k === "m" || k === "M") actions.menu();
    else if (k === "d" || k === "D") actions.theme();
  });

  // ---- Glossary tooltips ----
  const G = window.GLOSSARY || {};
  document.querySelectorAll(".term").forEach(el => {
    const k = (el.dataset.key || el.textContent).trim().toLowerCase().replace(/\s+/g, " ");
    const fr = G[k] || G[k.replace(/s$/, "")];
    if (fr) { el.dataset.fr = fr; el.tabIndex = 0; }
    else { el.classList.add("term-missing"); console.warn("Glossary: no entry for", k); }
  });

  // ---- Generated lists (glossary page, home page) ----
  const gt = document.getElementById("glossary-table");
  if (gt) {
    gt.innerHTML = "<tr><th>English</th><th>Français</th></tr>" +
      Object.keys(G).sort().map(k => `<tr><td>${k}</td><td>${G[k]}</td></tr>`).join("");
  }
  const grid = document.getElementById("module-grid");
  if (grid) {
    grid.innerHTML = MODULES.map(m => m.ready
      ? `<a class="card" href="modules/${m.f}"><b>${m.n}</b>${m.t}</a>`
      : `<div class="card todo"><b>${m.n}</b>${m.t}</div>`).join("");
  }
})();
