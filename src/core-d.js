/* ============================================================
   KERN D – Bedienung (identisch in "Kraftplan" und "lotti-strength")
   ============================================================ */
function setDeep(o, path, v){
  const p = path.split(".");
  for (let i = 0; i < p.length - 1; i++) {
    const k = p[i], nextNum = /^\d+$/.test(p[i + 1]);
    if (o[k] === undefined || o[k] === null || typeof o[k] !== "object") o[k] = nextNum ? [] : {};
    o = o[k];
  }
  const k = p[p.length - 1];
  if (Array.isArray(o)) o[Number(k)] = v === undefined ? null : v;
  else if (v === undefined) delete o[k]; else o[k] = v;
}
function showCard(key){
  const el = document.getElementById("ex-" + key); if (!el) return;
  const r = el.getBoundingClientRect();
  if (r.top < 120 || r.top > window.innerHeight * .55) el.scrollIntoView({block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
}
function doTick(key, i){
  const {w, d} = cur(), it = findItem(key); if (!it) return;
  const l = L(w, key), tk = ticksOf(it, l).slice();
  while (tk.length <= i) tk.push(0);
  const on = !tk[i];
  if (on && it.mode === "max" && !has((l.sr || [])[i])) {
    const inp = document.querySelector(`[data-fid="r:${key}:${i}"]`); if (inp) inp.focus();
    toast("Erst die geschafften Wiederholungen eintragen"); return;
  }
  tk[i] = on ? Date.now() : 0;
  while (tk.length && !tk[tk.length - 1]) tk.pop();
  l.ck = tk; if (!on && Array.isArray(l.st)) l.st[i] = null;
  syncItem(it, l);
  if (on) {
    autoStartSession(w, d); haptic(15);
    if (S.set.autoRest && it.rest > 0 && !dayDone(w, d)) {
      const it2 = (save(), findItem(key)), rows = rowCount(it2, getL(w, key)), t2 = ticksOf(it2, getL(w, key));
      let nx = -1; for (let j = 0; j < rows; j++) if (!t2[j]) { nx = j; break; }
      startRest(it.rest, {name: it.name, key, sub: nx >= 0 ? `danach Satz ${nx + 1}` : "Übung fertig"});
    }
  } else if (T && T.kind === "rest" && T.key === key) stopT();
  save(); rerenderTrain(); renderDock();
}
function warmSuggest(it){
  const st = PLAN.step(), W = Number(it.w), out = [];
  [[.4, 5], [.6, 3], [.8, 2]].forEach(([p, r]) => { const w = mround(W * p, st); if (w > 0 && w < W && !out.some(x => x.w === w)) out.push({w, r}); });
  return out;
}
function undoable(msg, mutate){
  const before = JSON.stringify(S);
  mutate(); save(); render();
  toast(msg, () => { const ui = S.ui; S = JSON.parse(before); S.ui = ui; save(); render(); });
}

/* Nach dem Verlassen eines Feldes wird kurz verzögert neu gezeichnet – so geht der Tipp,
   mit dem das Feld verlassen wurde (z. B. auf einen Haken), nicht verloren. */
let pend = null;
function flushRender(){ if (S.ui.view === "Train") rerenderTrain(); else keepFocus(render); }
function deferRender(){ clearTimeout(pend); pend = setTimeout(() => { pend = null; flushRender(); }, 350); }
document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]");
  if (pend) { clearTimeout(pend); pend = null; flushRender(); }   /* t bleibt gültig: gebraucht werden nur seine data-Attribute */
  if (!t) return;
  const a = t.dataset.act, key = t.dataset.key, {w, d} = cur();
  if (a === "scrim") { if (e.target === t) closeSheet(); return; }
  switch (a) {
    case "view": closeSheet(); if (t.dataset.view === "Train" && S.ui.view !== "Train" && resolved(w, d)) { const n = nextSession(); S.ui.week = n.week; S.ui.day = n.day; openKey = null; } setView(t.dataset.view); break;
    case "close": closeSheet(); break;
    case "picker": pickerSheet(); break;
    case "pickw": pickerSheet(Number(t.dataset.w)); break;
    case "gosess": closeSheet(); goSession(Number(t.dataset.w), Number(t.dataset.d)); break;
    case "gonext": closeSheet(); goNext(); break;
    case "clock": clockSheet(); break;
    case "sessstart": startSession(w, d); save(); closeSheet(); render(); break;
    case "sesspause": { const x = S.sess; if (x.pauseAt) { x.pausedMs = (x.pausedMs || 0) + Date.now() - x.pauseAt; x.pauseAt = null; } else x.pauseAt = Date.now(); save(); closeSheet(); render(); wake(); break; }
    case "sessdrop": closeSheet(); undoable("Trainingszeit verworfen", () => { S.sess = null; }); wake(); break;
    case "toggle": openKey = openKey === key ? "" : key; rerenderTrain(); if (openKey) showCard(key); break;
    case "next":
      openKey = key || ""; rerenderTrain();
      if (key) { showCard(key); const hd = document.querySelector(`[data-fid="x:${key}"]`); if (hd) hd.focus({preventScroll: true}); }
      else { const f = document.querySelector('[data-fid="finish"]'); if (f) { f.scrollIntoView({block: "center"}); f.focus({preventScroll: true}); } }
      break;
    case "tick": doTick(key, Number(t.dataset.i)); break;
    case "hold": startHold(key, Number(t.dataset.i)); break;
    case "wtick": { const l = L(w, key), x = (l.wu || [])[Number(t.dataset.i)]; if (x) { x.ok = !x.ok; if (x.ok) { autoStartSession(w, d); haptic(15); } save(); rerenderTrain(); } break; }
    case "wadd": { const l = L(w, key); if (!Array.isArray(l.wu)) l.wu = []; const last = l.wu[l.wu.length - 1]; l.wu.push(last ? {w: last.w, r: last.r} : {}); save(); rerenderTrain(); const inp = document.querySelector(`[data-fid="ww:${key}:${l.wu.length - 1}"]`); if (inp && !last) inp.focus(); break; }
    case "wsug": { const it = findItem(key), s = it ? warmSuggest(it) : []; if (!s.length) { toast("Dafür ist das Arbeitsgewicht zu niedrig"); break; } L(w, key).wu = s; save(); rerenderTrain(); break; }
    case "wdel": { const l = L(w, key); if (l.wu && l.wu.length) { l.wu.pop(); if (!l.wu.length) delete l.wu; save(); rerenderTrain(); } break; }
    case "addrow": {
      const it = findItem(key), l = L(w, key), n = rowCount(it, l), cap = capAt(w);
      if (cap && n >= cap) { toast(`Zeitlimit: höchstens ${cap} Sätze (im Setup änderbar)`); break; }
      l.rows = n + 1; syncItem(it, l); save(); rerenderTrain(); break;
    }
    case "delrow": {
      const it = findItem(key), l = L(w, key), n = rowCount(it, l);
      if (n > 1) { l.rows = n - 1; ["sw", "sr", "st"].forEach(f => { if (Array.isArray(l[f])) l[f].length = Math.min(l[f].length, n - 1); }); syncItem(findItem(key) || it, l); save(); rerenderTrain(); }
      break;
    }
    case "adj": {
      const it = findItem(key), l = L(w, key), st = PLAN.step(), f = it.adj.field;
      const v = Math.max(0, mround(Number(it.w) + Number(t.dataset.dir) * st, st));
      if (has(it.w0) && v === Number(it.w0) && f === "adj") delete l[f]; else l[f] = v;
      save(); rerenderTrain(); break;
    }
    case "adjreset": { const it = findItem(key); delete L(w, key)[it.adj.field]; save(); rerenderTrain(); break; }
    case "menu": menuSheet(key); break;
    case "skip": { closeSheet(); const l = L(w, key); if (l.skip) { delete l.skip; save(); openKey = key; render(); } else undoable("Übung für heute ausgelassen", () => { L(w, key).skip = true; if (openKey === key) openKey = null; }); break; }
    case "unskip": delete L(w, key).skip; save(); rerenderTrain(); break;
    case "resetitem": closeSheet(); undoable("Einträge gelöscht", () => { if (S.log[w]) delete S.log[w][key]; }); break;
    case "rmitem": {
      closeSheet(); const it = findItem(key); if (!it) break;
      undoable(it.custom ? "Übung gelöscht" : "Übung aus dem Plan genommen", () => {
        if (it.custom) { const c = S.custom.find(x => x.id === it.custom.id); if (c) { if (c.w0 >= w) S.custom = S.custom.filter(x => x !== c); else c.w1 = w - 1; } }
        else S.hidden[d + ":" + key] = w;
        openKey = null;
      });
      break;
    }
    case "setf": {
      const l = L(w, key), f = t.dataset.f, v = t.dataset.num ? Number(t.dataset.v) : t.dataset.v;
      if (l[f] === v) delete l[f]; else l[f] = v;
      if (f === "ok") delete l.okAuto;
      save(); rerenderTrain(); break;
    }
    case "clr": delete L(w, key)[t.dataset.f]; save(); rerenderTrain(); break;
    case "rest": startRest(Number(t.dataset.sec), {name: t.dataset.name || ""}); if (t.dataset.close) closeSheet(); break;
    case "tadd": if (T && T.kind === "rest") { T.end += Number(t.dataset.s) * 1000; T.total = Math.max(T.total + Number(t.dataset.s), 1); saveT(); tickT(); } break;
    case "tstop": stopT(); break;
    case "tdone": if (T && T.kind === "hold") { const p = holdPhase((Date.now() - T.t0) / 1000); if (p.ph === "hold" || p.ph === "hold2") T.dur = Math.max(1, Math.round(T.dur - p.left)); finishHold(); } break;
    case "addex": addSheet(); break;
    case "segpick": {
      t.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === t));
      if (t.dataset.n === "aMode") { const tm = t.dataset.v === "time"; $("aRepsL").textContent = tm ? "Sekunden" : "Wdh."; $("aReps").value = tm ? 30 : 10; $("aWBox").hidden = tm; }
      break;
    }
    case "finish": finishFlow(); break;
    case "finishnow": closeSheet(); finalize(w, d); break;
    case "reopen": undoable("Einheit wieder geöffnet", () => { delete S.done[skey(w, d)]; }); break;
    case "skipday": {
      const sw = Number(t.dataset.w), sd = Number(t.dataset.d), here = sw === w && sd === d && S.ui.view === "Train";
      closeSheet();
      undoable(`${PLAN.days[sd].title} in Woche ${sw} ausgelassen`, () => { S.skipped[skey(sw, sd)] = true; if (S.sess && S.sess.key === skey(sw, sd)) S.sess = null; if (here) { _memo.clear(); const n = nextSession(); S.ui.week = n.week; S.ui.day = n.day; openKey = null; } });
      break;
    }
    case "unskipday": { const sw = Number(t.dataset.w), sd = Number(t.dataset.d), k = skey(sw, sd); closeSheet(); if (dayOff(sw, sd)) S.skipped[k] = false; else delete S.skipped[k]; save(); render(); toast("Einheit wieder im Plan"); break; }
    case "summary": summarySheet(key); break;
    case "calday": daySheet(t.dataset.date); break;
    case "calnav": { const [y, m] = calM.split("-").map(Number), n = new Date(y, m - 1 + Number(t.dataset.dir), 1); calM = iso(n).slice(0, 7); renderCal(); const b = document.querySelector(`[data-act="calnav"][data-dir="${t.dataset.dir}"]`); if (b) b.focus(); break; }
    case "calall": calAll = !calAll; renderCal(); break;
    case "moveto": S.sched[key] = t.dataset.date; save(); closeSheet(); render(); toast("Einheit verschoben"); break;
    case "tog": { const p = t.dataset.path.split("."), last = p.pop(), o = p.reduce((x, k) => x[k], S); o[last] = !o[last]; save(); keepFocus(renderSetup); if (o[last] && last === "sound") beep(880, .15); wake(); break; }
    case "offday": { const dd = Number(t.dataset.d); if (has(S.offDays[dd])) delete S.offDays[dd]; else { const p = pw(); S.offDays[dd] = dayDone(p, dd) ? Math.min(NW, p + 1) : p; } save(); keepFocus(renderSetup); break; }
    case "theme": S.set.theme = t.dataset.v; applyTheme(); save(); keepFocus(renderSetup); break;
    case "accent": S.set.accent = t.dataset.v; applyTheme(); save(); keepFocus(renderSetup); break;
    case "delcustom": undoable("Übung gelöscht", () => { const c = S.custom.find(x => x.id === t.dataset.id); if (c) { const p = pw(); if (c.w0 >= p) S.custom = S.custom.filter(x => x !== c); else c.w1 = p - 1; } }); break;
    case "unhide": delete S.hidden[t.dataset.hk]; save(); render(); toast("Übung wieder im Plan"); break;
    case "import": $("importInp").click(); break;
    case "export": download(JSON.stringify(S, null, 1), `${PLAN.file}-backup-${iso(today0())}.json`); break;
    case "restorev1": try { download(localStorage.getItem(KEY + ".backup-v1"), `${PLAN.file}-vor-update.json`); } catch (err) {} break;
    case "reset": openSheet("Alles zurücksetzen?", `<p class="hint" style="margin-bottom:12px">Alle Einträge, eigenen Übungen und Einstellungen auf diesem Gerät werden gelöscht. Speichere vorher ein Backup, wenn du die Daten behalten willst.</p><div class="stack"><button class="btn big danger" data-act="resetnow">Ja, alles löschen</button><button class="btn big" data-act="close" autofocus>Abbrechen</button></div>`); break;
    case "resetnow": { closeSheet(); const before = JSON.stringify(S); S = PLAN.defaultState(); normalize(true); if (T) stopT(); applyTheme(); save(); setView("Setup"); toast("Zurückgesetzt", () => { S = JSON.parse(before); applyTheme(); save(); render(); }); break; }
    default: if (PLAN.onAct) PLAN.onAct(a, t);
  }
});
function download(text, name){
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], {type: "application/json"})); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

document.addEventListener("input", e => {
  const t = e.target;
  if (t.dataset.k) {
    const key = t.dataset.k, l = L(S.ui.week, key), f = t.dataset.f, f0 = f.split(".")[0];
    setDeep(l, f, t.value === "" ? undefined : (t.type === "number" ? Number(t.value) : t.value));
    if (f0 === "sw" || f0 === "sr") { const it = findItem(key); if (it && it.sync === "ok" && (l.okAuto || !has(l.ok))) syncItem(it, l); }
    save();
    if (f0 === "sw") {            /* Platzhalter der folgenden Sätze nachziehen */
      const box = t.closest(".rows"), idx = Number(f.split(".")[1]); let v = t.value || t.placeholder;
      box.querySelectorAll('input[data-f^="sw."]').forEach(inp => { const j = Number(inp.dataset.f.split(".")[1]); if (j <= idx) return; if (inp.value) { v = inp.value; return; } inp.placeholder = String(v).replace(".", ","); });
    }
    if (t.classList.contains("ri")) refreshMeta(key);
    return;
  }
  if (t.dataset.set) {
    setDeep(S, t.dataset.set, t.value === "" ? "" : (t.type === "number" || t.dataset.num ? Number(t.value) : t.value));
    if (PLAN.onSet) PLAN.onSet(t.dataset.set, t);
    save();
  }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.id === "importInp") {
    const f = t.files && t.files[0]; if (!f) return;
    f.text().then(txt => {
      try { const dta = JSON.parse(txt); if (!dta || typeof dta.log !== "object" || typeof dta.done !== "object") throw 0;
        const before = JSON.stringify(S); S = dta; normalize(false); applyTheme(); save(); render();
        toast("Backup geladen", () => { S = JSON.parse(before); applyTheme(); save(); render(); });
      } catch (err) { toast("Diese Datei ist kein Backup dieser App"); }
    });
    return;
  }
  if (t.dataset.cap) { const from = setCap(Number(t.value)); save(); keepFocus(renderSetup); toast(Number(t.value) ? `Limit gilt ab Woche ${from}` : `Ohne Limit ab Woche ${from}`); return; }
  if (t.dataset.wd !== undefined) { S.cal.wd[Number(t.dataset.wd)] = Number(t.value); save(); return; }
  if (t.dataset.calstart) { S.cal.start = t.value ? iso(monday(fromIso(t.value))) : null; save(); keepFocus(renderSetup); return; }
  if (t.dataset.move) { if (t.value) { S.sched[t.dataset.move] = t.value; save(); closeSheet(); render(); toast("Einheit verschoben"); } return; }
  if (PLAN.onChange && PLAN.onChange(t)) return;
  if (t.dataset.k && !t.classList.contains("ri") && t.tagName !== "TEXTAREA") { deferRender(); return; }
  if (t.dataset.set) deferRender();
});
document.addEventListener("submit", e => {
  if (e.target.id === "askForm") { e.preventDefault(); const v = $("askInp").value.trim(), cb = askCb; askCb = null; closeSheet(); if (v && cb) cb(v); return; }
  if (e.target.id !== "addForm") return;
  e.preventDefault();
  const {w, d} = cur(), name = $("aName").value.trim(); if (!name) { $("aName").focus(); return; }
  const mode = segVal("aMode"), once = segVal("aScope") === "once", n = Math.max(1, Number($("aReps").value) || 1);
  const c = {id: "c" + Date.now().toString(36), d, w0: w, w1: once ? w : null, sec: segVal("aSec"), name, mode,
    sets: Math.min(12, Math.max(1, Number($("aSets").value) || 1)), reps: mode === "reps" ? n : null, time: mode === "time" ? n : null, weight: mode === "reps" && $("aW").value !== "" ? Number($("aW").value) : ""};
  S.custom.push(c); openKey = "x" + c.id; save(); closeSheet(); render(); showCard(openKey); toast("Übung hinzugefügt");
});

/* ---------- Start ---------- */
load(); applyTheme(); render();
if (showNews) { save(); newsSheet(); }
try { const raw = localStorage.getItem(KEY + ".timer"); if (raw) { T = JSON.parse(raw); if (T && T.kind === "rest" && T.end < Date.now() - 60e3) { T = null; saveT(); } else if (T) runT(); } } catch (e) { T = null; }
if (window.matchMedia) { const mq = matchMedia("(prefers-color-scheme: light)"); const fn = () => applyTheme(); mq.addEventListener ? mq.addEventListener("change", fn) : mq.addListener(fn); }
document.addEventListener("visibilitychange", () => { if (!document.hidden) { _memo.clear(); if (!$("sheetRoot").firstChild) keepFocus(render); if (T) tickT(); wake(); } });
document.addEventListener("pointerdown", () => { audio(); }, {once: true});
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
