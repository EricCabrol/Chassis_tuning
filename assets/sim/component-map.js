// Who acts on what. Ratings are indicative and meant to be argued about in class.
//   <div data-sim="component-map"></div>  module 0: pick a component, see its four bars
//   <div data-sim="matrix"></div>         module 11: the whole table at once
//   <div data-sim="compare"></div>        part 2: saloon against sports car, criterion by criterion
(function () {
  const ATTR = ["Handling", "Ride comfort", "Steering", "Braking"];
  const WORD = ["none", "weak", "medium", "strong"];
  // [name, influence 0-3 on each attribute, one-line explanation, when it is frozen]
  const DATA = [
    ["Tyres", [3, 3, 3, 3], "The only contact with the road. Every other component works through the tyres.", "Size early, final specification late"],
    ["Suspension kinematics", [3, 1, 3, 2], "Where the wheel goes and how it tilts as the suspension moves. Frozen with the architecture.", "Very early"],
    ["Bushings (compliance)", [3, 3, 2, 2], "Rubber joints that filter impacts, and let the wheel steer slightly under load.", "Early to mid-project"],
    ["Springs", [2, 3, 1, 1], "Carry the car and set the body frequency: the foundation of ride comfort.", "Mid-project"],
    ["Anti-roll bars", [3, 2, 1, 0], "Limit roll and split the load transfer front to rear: the main balance tool.", "Mid-project"],
    ["Bump stops", [2, 2, 0, 1], "Progressive extra springs at the end of travel. Active earlier than most people think.", "Mid to late"],
    ["Dampers", [3, 3, 2, 1], "Control how fast the body and wheels move. The most iterated component.", "Late"],
    ["Steering system", [1, 0, 3, 0], "Ratio and assistance shape effort and feedback at the steering wheel.", "Hardware early, calibration late"],
    ["Brakes", [1, 0, 0, 3], "Front-to-rear balance and pedal feel; stability when braking in a corner.", "Sizing early, feel late"],
    ["Static alignment", [2, 0, 2, 1], "Toe and camber at rest: the final trim, set last.", "Very late"]
  ];
  // [criterion, saloon 1-10, sports car 1-10, why]
  const COMPARE = [
    ["Ride on rough roads", 8, 4, "Stiffer springs, firmer dampers, low-profile tyres and harder bushings all pass more of the road to the cabin."],
    ["Body control", 6, 9, "Higher ride frequencies and more low-speed damping: the body follows the road instead of floating over it."],
    ["Roll in corners", 5, 9, "A lower centre of gravity, a wider track and about twice the roll stiffness."],
    ["Steering precision", 6, 9, "Stiffer front bushings, a quicker ratio, shorter tyre sidewalls and no drive torque through the front wheels."],
    ["Agility", 5, 9, "Less understeer by design, even weight split, lower yaw inertia for its size."],
    ["Stability for an ordinary driver", 9, 6, "The saloon's strong understeer forgives mistakes. The sports car's balance must be managed, or handed to the electronics."],
    ["Grip", 6, 9, "Wider, softer tyres kept upright by the suspension geometry."],
    ["Braking endurance", 6, 9, "Larger discs and better cooling, paid for in cost and unsprung mass."],
    ["Road noise", 8, 4, "Wide tyres and stiff bushings: the same choices that give precision."],
    ["Behaviour when fully laden", 8, 5, "The saloon is tuned for four people and luggage. The sports car is tuned around its driver."]
  ];

  document.querySelectorAll('[data-sim="component-map"]').forEach(el => {
    el.innerHTML = `<div class="cmap">
      <div class="list">${DATA.map((d, i) => `<button data-i="${i}">${d[0]}</button>`).join("")}</div>
      <div>${ATTR.map((a, k) => `<div class="row r${k + 1}"><span>${a}</span><span class="bar" role="img"><i></i><i></i><i></i></span></div>`).join("")}
        <p class="why"></p></div></div>`;
    const pick = i => {
      const d = DATA[i];
      el.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === i));
      el.querySelectorAll(".bar").forEach((bar, k) => {
        bar.setAttribute("aria-label", `${ATTR[k]}: ${WORD[d[1][k]]} influence`);
        bar.title = WORD[d[1][k]] + " influence";
        [...bar.children].forEach((seg, n) => seg.classList.toggle("on", n < d[1][k]));
      });
      el.querySelector(".why").textContent = d[2];
    };
    el.addEventListener("click", e => { if (e.target.dataset.i) pick(Number(e.target.dataset.i)); });
    pick(0);
  });

  document.querySelectorAll('[data-sim="matrix"]').forEach(el => {
    const cell = (v, k) => `<td class="r${k + 1}" title="${WORD[v]} influence"><span class="bar" role="img" aria-label="${WORD[v]}">${[0, 1, 2].map(n => `<i${n < v ? ' class="on"' : ""}></i>`).join("")}</span></td>`;
    el.innerHTML = `<table class="matrix cmap"><tr><th>Component</th>${ATTR.map(a => `<th>${a}</th>`).join("")}<th>Frozen</th></tr>
      ${DATA.map((d, i) => `<tr data-i="${i}"><td><button data-i="${i}">${d[0]}</button></td>${d[1].map(cell).join("")}<td class="small">${d[3]}</td></tr>`).join("")}</table>
      <p class="why"></p>`;
    const pick = i => {
      el.querySelectorAll("tr[data-i]").forEach(r => r.classList.toggle("sel", Number(r.dataset.i) === i));
      el.querySelector(".why").textContent = DATA[i][2];
    };
    el.addEventListener("click", e => { const r = e.target.closest("[data-i]"); if (r) pick(Number(r.dataset.i)); });
    pick(0);
  });

  document.querySelectorAll('[data-sim="compare"]').forEach(el => {
    el.innerHTML = `<div class="legend"><span><b class="dotk k1"></b>Saloon</span><span><b class="dotk k2"></b>Sports car</span><span>1 = poor, 10 = excellent</span></div>
      <div class="dumb">${COMPARE.map((c, i) => `<button class="drow" data-i="${i}"><span>${c[0]}</span>
        <span class="track" role="img" aria-label="Saloon ${c[1]}, sports car ${c[2]}">
          <i class="link" style="left:${Math.min(c[1], c[2]) * 10 - 5}%;width:${Math.abs(c[1] - c[2]) * 10}%"></i>
          <b class="dotk k1" style="left:${c[1] * 10 - 5}%" title="Saloon: ${c[1]}"></b><b class="dotk k2" style="left:${c[2] * 10 - 5}%" title="Sports car: ${c[2]}"></b></span></button>`).join("")}</div>
      <p class="why"></p>`;
    const pick = i => {
      el.querySelectorAll(".drow").forEach((b, k) => b.classList.toggle("on", k === i));
      el.querySelector(".why").textContent = COMPARE[i][3];
    };
    el.addEventListener("click", e => { const b = e.target.closest(".drow"); if (b) pick(Number(b.dataset.i)); });
    pick(0);
  });
})();
