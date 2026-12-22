// CapiTablas · Avance, repaso, panel de padres y fiesta — TechRep SRL
(() => {
const KEY = "capitablas_avance_v1", DAY = 864e5;
const $ = (s, r = document) => r.querySelector(s);
const LV = [["Sin empezar", 0, 0], ["Intentado", 0, 1], ["Familiar", 50, 1], ["Competente", 80, 3], ["Dominado", 100, 7]];
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return ymd(d); };
const nice = s => new Date(s + "T12:00").toLocaleDateString("es-BO", { weekday: "long", day: "numeric", month: "long" });
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const fresh = () => ({ name: "", t: {}, days: {}, errors: {}, log: [], last: null, music: true });
let db = fresh();
try { db = Object.assign(db, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
// Avance previo de la versión anterior
state.mastered.forEach(n => db.t[n] ||= { lv: 2, first: 80, best: 80, tries: 1, date: ymd(), due: ymd() });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
const today = () => db.days[ymd()] ||= { sec: 0, ok: 0, total: 0 };

/* ---------- Niveles (inspirados en Khan Academy) ---------- */
function grade(n, score) {
  const pct = score * 10, r = db.t[n] || { lv: 0, first: pct, best: 0, tries: 0 };
  const before = r.lv;
  if (pct === 100) r.lv = before >= 3 && (before === 4 || r.date !== ymd()) ? 4 : 3;
  else if (pct >= 70) r.lv = before >= 3 ? before - 1 : 2;
  else r.lv = before >= 3 ? 2 : 1;
  Object.assign(r, { tries: r.tries + 1, best: Math.max(r.best, pct), date: ymd(), due: addDays(LV[r.lv][2]) });
  db.t[n] = r;
  db.log = [...db.log, { d: ymd(), n, pct }].slice(-60);
  db.last = null;
  save();
}

/* ---------- Plan: cuándo y desde dónde seguir ---------- */
function plan() {
  const due = Object.entries(db.t).filter(([, r]) => r.due <= ymd()).sort((a, b) => a[1].lv - b[1].lv || a[0] - b[0]);
  const fresh = state.unlockedUpTo, isNew = !db.t[fresh] || db.t[fresh].lv < 2;
  const practiced = (db.days[ymd()]?.total || 0) > 0;
  if (db.last) return { n: db.last.n, when: "Ahora mismo", why: db.last.phase === 2 ? `Te quedaste en la práctica, pregunta ${db.last.q + 1}` : db.last.phase === 3 ? "Te faltó terminar el desafío" : "Te quedaste escuchando la tabla" };
  if (due.length) return { n: +due[0][0], when: "Hoy", why: "Toca repasar para que no se te olvide" };
  if (isNew && !practiced) return { n: fresh, when: "Hoy", why: "¡Nueva aventura!" };
  const next = Object.entries(db.t).sort((a, b) => a[1].due.localeCompare(b[1].due))[0];
  if (isNew || !next) return { n: fresh, when: nice(addDays(1)), why: "Mañana con la mente fresca" };
  return { n: +next[0], when: nice(next[1].due), why: "Ese día toca repaso" };
}
function go(p) {
  const l = db.last;
  startTable(p.n);
  if (l && l.n === p.n && l.phase > 1) {
    startQuizPhase(l.phase);
    if (l.phase === 2) { state.qIndex = l.q; state.score = l.score; }
  }
}
function renderPlan() {
  const p = plan();
  let box = $("#planCard");
  if (!box) { box = document.createElement("section"); box.id = "planCard"; $("#tablesGrid").before(box); }
  box.innerHTML = `<div><h2>${db.name ? esc(db.name) + ", t" : "T"}u próxima misión: Tabla del ${p.n}</h2><p><b>Cuándo:</b> ${p.when}. ${p.why}.</p></div>
  <button class="btn btn-primary btn-lg">${p.when === "Hoy" || p.when === "Ahora mismo" ? "¡Vamos! 🚀" : "Practicar igual 🌟"}</button>`;
  $("button", box).onclick = () => go(p);
}

/* ---------- Panel para padres ---------- */
const panel = document.createElement("main");
panel.id = "screenParent"; panel.className = "screen";
$(".app-footer").before(panel);
function renderPanel() {
  const rows = Array.from({ length: 10 }, (_, i) => [i + 1, db.t[i + 1] || { lv: 0 }]);
  const points = rows.reduce((s, [, r]) => s + LV[r.lv][1], 0);
  const course = rows.filter(([, r]) => r.lv >= 3).length * 10;
  const week = Array.from({ length: 7 }, (_, i) => { const k = addDays(i - 6); return [k, db.days[k] || { sec: 0, ok: 0, total: 0 }]; });
  const sum = f => week.reduce((s, [, d]) => s + d[f], 0);
  const acc = sum("total") ? Math.round(sum("ok") / sum("total") * 100) + "%" : "—";
  let streak = 0, i = db.days[ymd()]?.total ? 0 : -1;
  while (db.days[addDays(i)]?.total) { streak++; i--; }
  const max = Math.max(600, ...week.map(([, d]) => d.sec));
  const hard = Object.entries(db.errors).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const gains = rows.filter(([, r]) => r.best > r.first).map(([n, r]) => `Tabla del ${n}: de ${r.first}% a ${r.best}%`);
  const known = Object.values(db.t).filter(r => r.lv >= 2).length;
  const p = plan();
  const kpi = (v, l) => `<div class="kpi"><strong>${v}</strong><span>${l}</span></div>`;
  panel.innerHTML = `<h2>Panel de papá y mamá</h2>
  <label>Nombre o apodo <input id="kidName" maxlength="20" value="${esc(db.name)}"></label>
  <div class="kpis">${kpi(course + "%", "Dominio del curso")}${kpi(points + "/1000", "Puntos de dominio")}${kpi(acc, "Aciertos (7 días)")}${kpi(Math.round(sum("sec") / 60) + " min", "Práctica (7 días)")}${kpi(streak + " 🔥", "Días seguidos")}${kpi(known * 10, "Operaciones aprendidas")}</div>
  <div class="box"><h3>Próxima sesión</h3><p>Tabla del ${p.n}: ${p.when}. ${p.why}. Con 10 a 15 minutos es suficiente.</p></div>
  <div class="box"><h3>Nivel por tabla</h3>${rows.map(([n, r]) => `<div class="lvrow"><b>${n}</b><div class="bar"><i class="l${r.lv}" style="width:${LV[r.lv][1] || (r.lv ? 20 : 0)}%"></i></div><span>${LV[r.lv][0]}</span></div>`).join("")}
  <small>Intentado: menos de 70%. Familiar: 70 a 99%. Competente: 100%. Dominado: repite el 100% otro día.</small></div>
  <div class="box"><h3>Minutos por día</h3><div class="week">${week.map(([k, d]) => `<div><i style="height:${d.sec / max * 90}px"></i><span>${Math.round(d.sec / 60)}</span><small>${k.slice(8)}</small></div>`).join("")}</div></div>
  <div class="box"><h3>Beneficios logrados</h3><p>${gains.length ? gains.join("<br>") : "La mejora aparecerá cuando repita una tabla."}</p>
  <h3>Para reforzar juntos</h3><p>${hard.length ? hard.map(([f]) => `<mark>${f.replace("x", " × ")}</mark>`).join(" ") : "Sin errores pendientes 🎉"}</p></div>
  <div class="acts"><button class="btn btn-primary" id="share">📤 Compartir informe</button><button class="btn btn-secondary" id="wipe">🗑️ Borrar datos</button></div>
  <small>🔒 Privacidad: el nombre y el avance se guardan solo en este dispositivo; la app no los envía a ningún servidor propio. El reconocimiento de voz lo procesa el navegador y puede usar servicios de su proveedor. Niveles inspirados en el aprendizaje por dominio de Khan Academy; CapiTablas no está afiliada a ella.</small>`;
  $("#kidName").onchange = e => { db.name = e.target.value.trim(); save(); };
  $("#share").onclick = async () => {
    const text = `CapiTablas: ${course}% de dominio, ${points}/1000 puntos y ${streak} días seguidos practicando 🎉`;
    try {
      if (navigator.share) await navigator.share({ text, url: location.href });
      else location.href = "https://wa.me/?text=" + encodeURIComponent(text + " " + location.href);
    } catch (e) {}
  };
  $("#wipe").onclick = () => {
    if (!confirm("¿Borrar todo el avance de este dispositivo?")) return;
    try { localStorage.removeItem(KEY); localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    location.reload();
  };
}
function headerBtn(txt, label, fn) {
  const b = document.createElement("button");
  b.className = "icon-btn"; b.textContent = txt; b.title = label; b.setAttribute("aria-label", label); b.onclick = fn;
  $(".header-actions").prepend(b);
  return b;
}
headerBtn("👨‍👩‍👧", "Panel para padres", () => {
  const a = 12 + Math.floor(Math.random() * 8), b = 6 + Math.floor(Math.random() * 4);
  if (+prompt(`Solo para adultos: ¿cuánto es ${a} × ${b}?`) !== a * b) return;
  renderMap();
  screenMap.classList.remove("active"); panel.classList.add("active"); btnHome.classList.remove("hidden");
  renderPanel();
});

/* ---------- Música y fiesta ---------- */
const NOTES = [523, 659, 784, 659, 880, 784, 659, 587, 523, 587, 659, 784, 659, 587, 523, 0];
let step = 0;
setInterval(() => {
  const f = NOTES[step++ % NOTES.length];
  if (!db.music || !f || document.hidden || state.isRecording || audioCtx.state !== "running") return;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime;
  o.type = "triangle"; o.frequency.value = step % 4 === 1 ? f / 2 : f;
  g.gain.setValueAtTime(window.speechSynthesis?.speaking ? 0.008 : 0.035, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + 0.26);
}, 280);
document.addEventListener("pointerdown", () => audioCtx.resume());
const music = headerBtn(db.music ? "🎵" : "🔕", "Música", () => { db.music = !db.music; music.textContent = db.music ? "🎵" : "🔕"; save(); });
function party(n) {
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span");
    s.className = "confetti"; s.textContent = ["🎉", "⭐", "🍊", "🎈", "✨"][i % 5];
    s.style.left = Math.random() * 95 + "vw"; s.style.animationDelay = Math.random() * 0.7 + "s";
    document.body.append(s); setTimeout(() => s.remove(), 3200);
  }
}

/* ---------- Conexión con el juego (sin tocar app.js) ---------- */
const playing = () => screenGame.classList.contains("active");
const mark = () => { db.last = { n: state.currentTable, phase: state.phase, q: state.qIndex, score: state.score }; save(); };
const _map = renderMap, _start = startTable, _quiz = startQuizPhase, _q = renderQuestion, _check = checkAnswer, _finish = finishQuizPhase;
renderMap = () => { _map(); panel.classList.remove("active"); renderPlan(); };
startTable = n => { _start(n); mark(); };
startQuizPhase = ph => { if (playing()) { _quiz(ph); mark(); } };
renderQuestion = () => { if (playing()) { _q(); mark(); } };
checkAnswer = v => {
  if (state.lockedAnswer) return;
  const q = state.questions[state.qIndex], ok = v === q.answer, k = `${q.a}x${q.b}`;
  _check(v);
  const d = today(); d.total++;
  if (ok) { d.ok++; if (db.errors[k]) db.errors[k]--; party(6); }
  else db.errors[k] = (db.errors[k] || 0) + 1;
  db.last = { n: state.currentTable, phase: state.phase, q: Math.min(state.qIndex + 1, 9), score: state.score };
  save();
};
finishQuizPhase = () => {
  if (!playing()) return;
  const ph = state.phase;
  _finish();
  if (ph !== 3) return;
  grade(state.currentTable, state.score);
  if (state.score >= 8) party(45);
  const r = db.t[state.currentTable];
  resultDesc.textContent += ` Nivel: ${LV[r.lv][0]}. Vuelve el ${nice(r.due)}.`;
};
let touched = Date.now();
document.addEventListener("click", () => touched = Date.now());
setInterval(() => { if (playing() && !document.hidden && Date.now() - touched < 90000) { today().sec += 5; save(); } }, 5000);
save();
renderPlan();
})();
