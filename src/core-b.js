/* ============================================================
   KERN B – Zustand, Einheiten, Kalender-Logik, Sätze, Timer
   (identisch in "Kraftplan" und "lotti-strength")
   ============================================================ */
const KEY = PLAN.key, ND = PLAN.days.length, NW = PLAN.weeks;
const _memo = new Map();
function memo(k, fn){ if (_memo.has(k)) return _memo.get(k); const v = fn(); _memo.set(k, v); return v; }

function coreDefaults(){
  return {
    done: {}, skipped: {}, doneAt: {}, sched: {}, summaries: {}, sess: null, custom: [], hidden: {}, offDays: {},
    set: {autoRest: true, autoHold: true, sound: true, vibrate: true, wake: true, theme: "auto", accent: PLAN.accent || "lime"},
    cal: {start: PLAN.start || null, wd: PLAN.days.map(d => d.wd)},
    ui: {week: 1, day: 0, view: "Train"}
  };
}
let showNews = false;
function load(){
  let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) {}
  let fresh = !raw;
  try { S = raw ? JSON.parse(raw) : PLAN.defaultState(); } catch (e) { S = PLAN.defaultState(); fresh = true; }
  /* Sicherheitskopie des alten Stands, bevor die neue Version zum ersten Mal speichert */
  if (raw && !S.core) { showNews = true; try { localStorage.setItem(KEY + ".backup-v1", raw); } catch (e) {} }
  normalize(fresh);
}
function normalize(fresh){
  _memo.clear();
  const pd = PLAN.defaultState(); for (const k in pd) if (S[k] === undefined) S[k] = pd[k];
  const cd = coreDefaults();
  for (const k in cd) if (S[k] === undefined || S[k] === null && k !== "sess") S[k] = cd[k];
  for (const k in cd.set) if (S.set[k] === undefined) S.set[k] = cd.set[k];
  if (!Array.isArray(S.cal.wd) || S.cal.wd.length !== ND) S.cal.wd = cd.cal.wd;
  if (S.cal.start === undefined) S.cal.start = cd.cal.start;
  if (!S.log) S.log = {};
  if (!S.ui) S.ui = cd.ui;
  if (PLAN.migrate) PLAN.migrate(S, fresh);
  if (!Array.isArray(S.set.capHist)) {
    /* Zeitlimit gilt nur für kommende Wochen – erledigte Wochen werden nie neu bewertet */
    let lastLog = 0; for (const w in S.log) if (S.log[w] && Object.keys(S.log[w]).some(k => Object.keys(S.log[w][k] || {}).length)) lastLog = Math.max(lastLog, Number(w));
    const c = PLAN.capDefault || 0, p = fresh ? 1 : Math.min(NW, Math.max(capStartWeek(), lastLog + 1));
    S.set.capHist = c && p > 1 ? [{from: 1, cap: 0}, {from: p, cap: c}] : [{from: 1, cap: c}];
  }
  S.core = 2; _memo.clear();
  const n = nextSession(); S.ui.week = n.week; S.ui.day = n.day; S.ui.view = "Train";
}
function save(){ _memo.clear(); PLAN.clearCache && PLAN.clearCache(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- Zeitlimit: maximale Sätze pro Übung ---------- */
function capAt(w){ let c = 0; (S.set.capHist || []).forEach(e => { if (e.from <= w) c = e.cap; }); return c; }
function capStartWeek(){ const p = pw(); let any = false; for (let d = 0; d < ND; d++) if (dayDone(p, d)) any = true; return any ? Math.min(NW, p + 1) : p; }
function setCap(c){ const from = capStartWeek(); S.set.capHist = (S.set.capHist || []).filter(e => e.from < from); if (!S.set.capHist.length && from > 1) S.set.capHist.push({from: 1, cap: 0}); S.set.capHist.push({from, cap: c}); return from; }
/* Zielbereich mit Zeitlimit: Obergrenze rutscht auf (Limit − 1), damit „alle Sätze geschafft" weiter als „über dem Ziel" zählt */
function capRange(lo, hi, w, bonus){
  const cap = capAt(w);
  if (!cap || cap > hi) return {lo, hi, max: cap ? Math.min(cap, hi + bonus) : hi + bonus, cap: 0};
  const hi2 = Math.max(1, cap - 1);
  return {lo: Math.min(lo, hi2), hi: hi2, max: cap, cap};
}

/* ---------- Einheiten ---------- */
const skey = (w, d) => `${w}-${d}`;
const dayDone = (w, d) => !!S.done[skey(w, d)];
const dayOff = (w, d) => has(S.offDays[d]) && w >= S.offDays[d];
const daySkipped = (w, d) => !dayDone(w, d) && (S.skipped[skey(w, d)] === true || (dayOff(w, d) && S.skipped[skey(w, d)] !== false));
const resolved = (w, d) => dayDone(w, d) || daySkipped(w, d);
const weekResolved = w => { for (let d = 0; d < ND; d++) if (!resolved(w, d)) return false; return true; };
const doneCount = () => Object.values(S.done).filter(Boolean).length;
/* laufende Programmwoche: letzte Woche mit Eintrag; ist sie komplett, die nächste */
function pw(){
  return memo("pw", () => {
    let last = 0;
    [S.done, S.skipped].forEach(o => { for (const k in o) if (o[k]) { const w = +k.split("-")[0]; if (w > last && w <= NW) last = w; } });
    if (!last) last = 1;
    let w = last; while (w < NW && weekResolved(w)) w++;
    return w;
  });
}
function actualDate(k){
  if (S.doneAt[k]) return day0(new Date(S.doneAt[k]));
  const sm = S.summaries[k]; if (sm && sm.end) return day0(new Date(sm.end));
  return null;
}
/* Montag, an dem die laufende Programmwoche beginnt */
function weekBase(){
  return memo("wb", () => {
    const p = pw(), thisMon = monday(new Date());
    const dates = [];
    for (let d = 0; d < ND; d++) { const a = actualDate(skey(p, d)); if (a) dates.push(a.getTime()); }
    let base;
    if (dates.length) base = monday(new Date(Math.min(...dates)));
    else {
      base = thisMon;
      /* Vorwoche erst in dieser Kalenderwoche beendet → neue Programmwoche startet nächsten Montag */
      if (p > 1) for (let d = 0; d < ND; d++) { const a = actualDate(skey(p - 1, d)); if (a && a >= thisMon) base = addDays(thisMon, 7); }
    }
    if (S.cal.start) { const nom = addDays(fromIso(S.cal.start), 7 * (p - 1)); if (nom > base) base = nom; }
    return base;
  });
}
function weekStart(w){
  return memo("ws" + w, () => {
    const p = pw(), base = weekBase();
    if (w === p) return base;
    if (w > p) {
      /* Folgewochen beginnen am Montag nach dem letzten Termin der laufenden Woche */
      const t = today0(); let last = base.getTime();
      for (let d = 0; d < ND; d++) {
        const k = skey(p, d); let dt;
        if (dayDone(p, d)) dt = actualDate(k) || addDays(base, S.cal.wd[d]);
        else if (daySkipped(p, d)) continue;
        else { dt = S.sched[k] ? fromIso(S.sched[k]) : addDays(base, S.cal.wd[d]); if (dt < t) dt = t; }
        if (dt.getTime() > last) last = dt.getTime();
      }
      let s = addDays(monday(new Date(last)), 7 * (w - p));
      if (S.cal.start) { const nom = addDays(fromIso(S.cal.start), 7 * (w - 1)); if (nom > s) s = nom; }
      return s;
    }
    if (S.cal.start) return addDays(fromIso(S.cal.start), 7 * (w - 1));
    return addDays(base, -7 * (p - w));
  });
}
function plannedDate(w, d){
  const k = skey(w, d), t = today0();
  let date = S.sched[k] ? fromIso(S.sched[k]) : addDays(weekStart(w), S.cal.wd[d]);
  if (resolved(w, d)) return {date};
  if (w < pw() && !S.sched[k]) return {date, missed: true};
  /* überfällig: in der laufenden Kalenderwoche am geplanten Tag sichtbar, ältere rutschen auf heute */
  if (date < t) return {date: date >= monday(t) ? date : t, overdue: true, since: date};
  return {date};
}
function sessionInfo(w, d){
  const k = skey(w, d);
  if (dayDone(w, d)) { const a = actualDate(k); return {w, d, k, status: "done", date: a || plannedDate(w, d).date, est: !a}; }
  const p = plannedDate(w, d);
  if (daySkipped(w, d)) return {w, d, k, status: "skipped", date: p.date};
  return {w, d, k, status: p.missed ? "missed" : p.overdue ? "overdue" : "planned", date: p.date, since: p.since};
}
function eventsMap(){
  return memo("ev", () => {
    const m = new Map();
    for (let w = 1; w <= NW; w++) for (let d = 0; d < ND; d++) {
      const e = sessionInfo(w, d), key = iso(e.date);
      if (!m.has(key)) m.set(key, []); m.get(key).push(e);
    }
    return m;
  });
}
/* nächste offene Einheit: heute fällige zuerst, sonst die mit dem frühesten Termin */
function nextSession(){
  return memo("next", () => {
    const p = pw(), open = [];
    for (let d = 0; d < ND; d++) if (!resolved(p, d)) open.push({d, t: plannedDate(p, d).date.getTime()});
    if (!open.length) return {week: p, day: ND - 1, finished: true};
    open.sort((a, b) => a.t - b.t || a.d - b.d);
    /* an feste Wochentage gebundene Pläne: was heute ansteht, geht vor Nachholterminen */
    const t = today0().getTime(), td = PLAN.dayBound ? open.find(x => x.t === t && !plannedDate(p, x.d).overdue) : null;
    return {week: p, day: (td || open[0]).d};
  });
}
const cur = () => ({w: S.ui.week, d: S.ui.day});
const isCurrent = () => { const n = nextSession(); return !n.finished && n.week === S.ui.week && n.day === S.ui.day; };

/* ---------- Übungen einer Einheit ---------- */
function lastSetVal(key, f, w){
  for (let k = w - 1; k >= 1; k--) { const a = getL(k, key)[f]; if (Array.isArray(a)) { for (let i = a.length - 1; i >= 0; i--) if (has(a[i])) return a[i]; } }
  return null;
}
function customItem(c, w){
  const key = "x" + c.id, l = getL(w, key), timed = c.mode === "time";
  const lw = timed ? null : (lastSetVal(key, "sw", w) ?? (has(c.weight) ? Number(c.weight) : null));
  return {
    key, sec: c.sec === "warm" ? "Warm-up" : "Zusatz", name: c.name, custom: c,
    mode: timed ? "time" : "reps", w: lw, w0: lw, reps: timed ? null : (has(c.reps) ? Number(c.reps) : null),
    time: timed ? Number(c.time) || 30 : null, noW: timed, rows: Number(c.sets) || 1,
    rest: c.sec === "warm" ? 0 : (has(c.rest) ? Number(c.rest) : 90), sync: "done", warm: false,
    chips: c.w1 === c.w0 ? ['<span class="chip">nur heute</span>'] : []
  };
}
function sessionItems(w, d){
  return memo("it" + w + "-" + d, () => {
    let arr = PLAN.items(w, d);
    const cu = S.custom.filter(c => c.d === d && w >= c.w0 && (c.w1 === null || c.w1 === undefined || w <= c.w1)).map(c => customItem(c, w));
    arr = cu.filter(i => i.custom.sec === "warm").concat(arr, cu.filter(i => i.custom.sec !== "warm"));
    arr = arr.filter(it => { const h = S.hidden[d + ":" + it.key]; return !(has(h) && w >= h); });
    arr.forEach(it => { it.l = getL(w, it.key); if (it.w0 === undefined) it.w0 = it.w; });
    return arr;
  });
}
const findItem = (key, w = S.ui.week, d = S.ui.day) => sessionItems(w, d).find(x => x.key === key);

/* Haken: neue Einträge in l.ck; ältere Einträge (nur Anzahl / erledigt) werden daraus abgeleitet */
function ticksOf(it, l){
  if (Array.isArray(l.ck)) return l.ck;
  let n = 0;
  if (it.sync === "sets") n = Number(l.sets) || 0;
  else if (l.done || has(l.ok) || (it.legacyDone && it.legacyDone(l))) n = it.range ? it.range.lo : (has(l.rows) ? l.rows : it.rows);
  return Array.from({length: n}, () => 1);
}
const tickCount = (it, l) => ticksOf(it, l).filter(Boolean).length;
function lastTick(it, l){ const t = ticksOf(it, l); for (let i = t.length - 1; i >= 0; i--) if (t[i]) return i + 1; return 0; }
function rowCount(it, l){
  const lt = lastTick(it, l);
  if (it.range) return Math.max(lt, Math.min(it.range.max, Math.max(it.range.lo, lt + 1)));
  return Math.max(lt, has(l.rows) ? Number(l.rows) : it.rows, 1);
}
function effW(it, l, i){ let v = it.w; const sw = l.sw || []; for (let j = 0; j <= i; j++) if (has(sw[j])) v = Number(sw[j]); return has(v) ? Number(v) : null; }
function effR(it, l, i){ const v = (l.sr || [])[i]; if (has(v)) return Number(v); return typeof it.reps === "number" ? it.reps : null; }
function allRepsMet(it, l){
  if (typeof it.reps !== "number") return true;
  const n = rowCount(it, l); for (let i = 0; i < n; i++) { const v = (l.sr || [])[i]; if (has(v) && Number(v) < it.reps) return false; }
  return true;
}
function syncItem(it, l){
  const n = tickCount(it, l), rows = rowCount(it, l);
  if (it.sync === "sets") { if (n > 0) l.sets = n; else delete l.sets; }
  else if (it.sync === "done") { if (n >= rows && n > 0) l.done = true; else delete l.done; }
  else if (it.sync === "ok") {
    if (n >= rows && n > 0) { if (!has(l.ok) || l.okAuto) { l.ok = allRepsMet(it, l) ? "ja" : "nein"; l.okAuto = 1; } }
    else if (l.okAuto) { delete l.ok; delete l.okAuto; }
  }
}
/* offen · begonnen · fertig · ausgelassen */
function itemStatus(it, l){
  if (l.skip) return "skip";
  if (it.blocked) return has(l.single) ? "done" : "open";
  const n = tickCount(it, l), warm = (l.wu || []).some(x => x && x.ok);
  const need = it.range ? (it.deload ? 1 : it.range.lo) : rowCount(it, l);
  if (n >= need && n > 0) return "done";
  if (n > 0 || warm || (it.started && it.started(l))) return "part";
  return "open";
}
function itemStats(it, l){
  const st = {sets: 0, reps: 0, vol: 0, warmVol: 0, hold: 0, e1: 0, top: 0, maxR: 0, n: 0, txt: ""};
  if (l.skip) return st;
  (l.wu || []).forEach(x => { if (!x || !x.ok) return; const w = Number(x.w) || 0, r = Number(x.r) || 0; st.sets++; st.reps += r; st.vol += w * r; st.warmVol += w * r; });
  (it.extra || []).forEach(x => { st.sets++; st.reps += x.r; st.vol += x.w * x.r; });
  const tk = ticksOf(it, l), mult = it.side ? 2 : 1, parts = [];
  tk.forEach((t, i) => {
    if (!t) return; st.sets++; st.n++;
    if (it.mode === "time") { const s = Number((l.st || [])[i]) || it.time || 0; st.hold += s * mult; return; }
    const r = effR(it, l, i) || 0, w = it.noW ? (Number(it.extW) || 0) : (effW(it, l, i) || 0);
    st.reps += r * mult; st.vol += w * r * mult;
    if (w > st.top) st.top = w; if (r > st.maxR) st.maxR = r;
    if (w > 0 && r > 0) st.e1 = Math.max(st.e1, w * (1 + r / 30));
    parts.push({w, r});
  });
  if (it.mode === "time") st.txt = st.n ? `${st.n} × ${fmtHold(it.time)}${it.side ? " pro Seite" : ""}` : "";
  else if (parts.length) {
    const grp = []; parts.forEach(p => { const g = grp[grp.length - 1]; if (g && g.w === p.w && g.r === p.r) g.n++; else grp.push({n: 1, w: p.w, r: p.r}); });
    st.txt = grp.map(g => `${g.n} × ${g.r || "?"}${g.w ? " @ " + fmtKg(g.w) + " kg" : ""}`).join(" · ");
  }
  return st;
}

/* ---------- Ton, Vibration, Bildschirm wach halten ---------- */
let actx = null, wl = null;
function audio(){ if (!S.set.sound) return null; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch (e) {} return actx; }
function beep(freq = 880, dur = .18, vol = .25, delay = 0){
  const a = audio(); if (!a) return;
  try { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = freq; o.connect(g); g.connect(a.destination);
    const t = a.currentTime + delay; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.start(t); o.stop(t + dur + .03); } catch (e) {}
}
function haptic(p){ if (S.set.vibrate && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }
function announce(t){ const el = $("live"); if (el) { el.textContent = ""; setTimeout(() => { el.textContent = t; }, 30); } }
async function wake(){
  const want = S.set.wake && (T || (S.sess && !S.sess.pauseAt)) && document.visibilityState === "visible";
  try {
    if (want && !wl && navigator.wakeLock) { wl = await navigator.wakeLock.request("screen"); wl.addEventListener("release", () => { wl = null; }); }
    else if (!want && wl) { const x = wl; wl = null; await x.release(); }
  } catch (e) {}
}

/* ---------- Trainingszeit (Startzeit wird gespeichert → läuft auch bei gesperrtem Handy weiter) ---------- */
function sessElapsed(){ const x = S.sess; if (!x) return 0; return Math.max(0, (x.pauseAt || Date.now()) - x.start - (x.pausedMs || 0)); }
function startSession(w, d){ S.sess = {key: skey(w, d), start: Date.now(), pausedMs: 0, pauseAt: null}; wake(); }
function autoStartSession(w = S.ui.week, d = S.ui.day){
  if (dayDone(w, d)) return;
  const k = skey(w, d);
  if (!S.sess) { startSession(w, d); return; }
  if (S.sess.key !== k) { const [sw, sd] = S.sess.key.split("-").map(Number); if (dayDone(sw, sd) || sessElapsed() > 6 * 3600e3) startSession(w, d); }
}

/* ---------- Timer: Pause und Halteübungen (zeitstempelbasiert) ---------- */
let T = null, tInt = null;
function saveT(){ try { T ? localStorage.setItem(KEY + ".timer", JSON.stringify(T)) : localStorage.removeItem(KEY + ".timer"); } catch (e) {} }
function runT(){ clearInterval(tInt); tInt = setInterval(tickT, 200); tickT(); wake(); }
function stopT(){ clearInterval(tInt); tInt = null; T = null; saveT(); renderDock(); wake(); }
function startRest(sec, ctx = {}){
  audio();
  T = {kind: "rest", end: Date.now() + sec * 1000, total: sec, name: ctx.name || "", sub: ctx.sub || "", key: ctx.key || null, next: ctx.next || null};
  saveT(); runT();
}
function startHold(key, i, w = S.ui.week, d = S.ui.day){
  const it = findItem(key, w, d); if (!it || it.mode !== "time") return;
  audio();
  T = {kind: "hold", t0: Date.now(), prep: 5, dur: it.time, sides: it.side ? 2 : 1, gap: 5, key, i, w, d, name: it.name, mark: ""};
  saveT(); runT(); announce(`${it.name}, Satz ${i + 1}: Start in 5 Sekunden`);
}
function holdPhase(el){
  const {prep, dur, sides, gap} = T;
  if (el < prep) return {ph: "prep", left: prep - el, frac: 0, lbl: "Bereit machen"};
  let x = el - prep;
  if (x < dur) return {ph: "hold", left: dur - x, frac: x / dur, lbl: sides === 2 ? "Halten · Seite 1" : "Halten"};
  if (sides === 2) {
    x -= dur; if (x < gap) return {ph: "gap", left: gap - x, frac: 0, lbl: "Seite wechseln"};
    x -= gap; if (x < dur) return {ph: "hold2", left: dur - x, frac: x / dur, lbl: "Halten · Seite 2"};
  }
  return {ph: "end"};
}
function tickT(){
  if (!T) return;
  const now = Date.now();
  if (T.kind === "rest") {
    const left = (T.end - now) / 1000;
    if (left <= 0 && !T.fired) {
      T.fired = 1; saveT();
      if (left > -5) { beep(880, .2); beep(1175, .35, .25, .22); haptic([250, 120, 250]); announce("Pause vorbei"); }
      const n = T.next;
      if (n && S.set.autoHold && left > -30) {
        const it = findItem(n.key, n.w, n.d);
        if (it && !dayDone(n.w, n.d) && !ticksOf(it, getL(n.w, n.key))[n.i]) { startHold(n.key, n.i, n.w, n.d); return; }
      }
    }
    if (left < -900) { stopT(); return; }
  } else {
    const p = holdPhase((now - T.t0) / 1000);
    if (p.ph === "end") { finishHold(); return; }
    const sec = Math.ceil(p.left);
    if (T.markPh !== p.ph) {
      if (p.ph === "hold" || p.ph === "hold2") { beep(1175, .3); haptic(150); announce(p.lbl); }
      else if (p.ph === "gap") { beep(660, .25); haptic([120, 80, 120]); announce("Seite wechseln"); }
      T.markPh = p.ph; T.mark = p.ph + sec;
    } else if (T.mark !== p.ph + sec) { T.mark = p.ph + sec; if (sec <= 3 && sec > 0) beep(p.ph === "prep" || p.ph === "gap" ? 660 : 520, .09, .18); }
  }
  renderDock();
}
function finishHold(){
  const {key, i, w, d, dur} = T, it = findItem(key, w, d);
  T = null; saveT();
  if (!it) { stopT(); return; }
  const l = L(w, key), tk = ticksOf(it, l).slice();
  while (tk.length <= i) tk.push(0);
  tk[i] = Date.now(); l.ck = tk; if (!Array.isArray(l.st)) l.st = []; l.st[i] = dur;
  syncItem(it, l); autoStartSession(w, d);
  beep(880, .15); beep(1320, .4, .25, .18); haptic([200, 100, 200, 100, 300]); announce(`Satz ${i + 1} geschafft`);
  save();
  const it2 = findItem(key, w, d), l2 = getL(w, key), rows = rowCount(it2, l2), t2 = ticksOf(it2, l2);
  let nx = -1; for (let j = 0; j < rows; j++) if (!t2[j]) { nx = j; break; }
  if (S.set.autoRest && it.rest > 0) startRest(it.rest, {name: it.name, key, sub: nx >= 0 ? `danach Satz ${nx + 1}${S.set.autoHold ? " – startet automatisch" : ""}` : "Übung fertig", next: nx >= 0 ? {key, i: nx, w, d} : null});
  else { clearInterval(tInt); tInt = null; renderDock(); wake(); }
  if (S.ui.view === "Train") rerenderTrain();
}

/* ---------- Zusammenfassung & Bestleistungen ---------- */
function histBest(key, d, w){
  let e1 = 0, top = 0, maxR = 0, hold = 0, single = 0, any = false;
  for (let k = 1; k < w; k++) {
    const l = getL(k, key); if (!Object.keys(l).length) continue;
    const it = sessionItems(k, d).find(x => x.key === key); if (!it) continue;
    const st = itemStats(it, l); if (!st.n && !(it.extra || []).length) continue;
    any = true;
    if (!it.deload) { e1 = Math.max(e1, st.e1); }
    top = Math.max(top, st.top); if (!st.top) maxR = Math.max(maxR, st.maxR);
    (it.extra || []).forEach(x => { single = Math.max(single, x.w); });
    if (it.mode === "time" && st.n) hold = Math.max(hold, st.hold / st.n);
  }
  return {e1, top, maxR, hold, single, any};
}
function computeSummary(w, d){
  const items = [], pbs = [], next = [];
  let vol = 0, warmVol = 0, sets = 0, reps = 0, hold = 0, skippedN = 0;
  sessionItems(w, d).forEach(it => {
    const l = it.l;
    if (l.skip) { skippedN++; return; }
    const st = itemStats(it, l);
    vol += st.vol; warmVol += st.warmVol; sets += st.sets; reps += st.reps; hold += st.hold;
    if (!st.sets) return;
    const ex = (it.extra || []).map(x => `${x.label} ${fmtKg(x.w)} kg`).join(" · ");
    items.push({n: it.name, d: [ex, st.txt].filter(Boolean).join(" · ") || `${st.sets} Sätze`, v: st.vol});
    const h = histBest(it.key, d, w);
    if (h.any) {
      (it.extra || []).forEach(x => { if (h.single && x.w > h.single) pbs.push({n: it.name, t: `${x.label}: ${fmtKg(x.w)} kg (vorher ${fmtKg(h.single)} kg)`}); });
      if (!it.deload && h.e1 && st.e1 > h.e1 + .05) pbs.push({n: it.name, t: `Geschätztes 1RM ${fmtKg(Math.round(st.e1 * 10) / 10)} kg (vorher ${fmtKg(Math.round(h.e1 * 10) / 10)} kg)`});
      else if (!st.top && h.maxR && st.maxR > h.maxR) pbs.push({n: it.name, t: `${st.maxR} Wdh. in einem Satz (vorher ${h.maxR})`});
    }
    if (it.fb) next.push({n: it.name, cls: it.fb.cls, txt: it.fb.txt});
  });
  return {w, d, title: PLAN.days[d].title, vol, warmVol, sets, reps, hold, skippedN, items, pbs, next};
}
