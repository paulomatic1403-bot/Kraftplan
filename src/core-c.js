/* ============================================================
   KERN C – Ansichten (identisch in "Kraftplan" und "lotti-strength")
   ============================================================ */
let openKey = null;            /* aufgeklappte Übung: null = automatisch, "" = keine */
let calM = null, calAll = false;

function applyTheme(){
  const r = document.documentElement, t = S.set.theme;
  const light = t === "light" || (t === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches);
  r.dataset.theme = light ? "light" : "dark";
  r.dataset.accent = S.set.accent || "lime";
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = light ? "#f4f4f5" : "#09090b";
}
function toast(msg, undo){
  const el = $("toast"); clearTimeout(toast._t);
  el.innerHTML = `<span>${esc(msg)}</span>` + (undo ? `<button type="button" id="undoBtn">Rückgängig</button>` : "");
  if (undo) $("undoBtn").onclick = () => { undo(); el.classList.remove("show"); };
  el.classList.add("show"); toast._t = setTimeout(() => el.classList.remove("show"), undo ? 6000 : 2200);
}
function keepFocus(fn){
  const a = document.activeElement, fid = a && a.dataset ? a.dataset.fid : null, y = window.scrollY;
  const od = [...document.querySelectorAll("details[data-did][open]")].map(x => x.dataset.did);
  fn(); window.scrollTo(0, y);
  od.forEach(id => { const x = document.querySelector(`details[data-did="${id}"]`); if (x) x.open = true; });
  if (fid) { const n = document.querySelector(`[data-fid="${fid}"]`); if (n) n.focus({preventScroll: true}); }
}
function rerenderTrain(){ keepFocus(() => { renderBar(); renderTrain(); }); }
function setView(v){ S.ui.view = v; save(); render(); window.scrollTo(0, 0); if (!$("undoBtn")) $("toast").classList.remove("show"); }
function goSession(w, d){ S.ui.week = w; S.ui.day = d; S.ui.view = "Train"; openKey = null; save(); render(); window.scrollTo(0, 0); }
function goNext(){ const n = nextSession(); goSession(n.week, n.day); }

function render(){
  const v = S.ui.view;
  ["Train", "Cal", "Prog", "Setup"].forEach(x => { $("view" + x).hidden = x !== v; });
  document.querySelectorAll(".tab").forEach(b => { if (b.dataset.view === v) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  renderBar();
  if (v === "Train") renderTrain(); else if (v === "Cal") renderCal(); else if (v === "Prog") renderProg(); else renderSetup();
  renderDock();
}

/* ---------- App-Leiste ---------- */
const statusWord = {done: "erledigt", skipped: "ausgelassen", planned: "geplant", overdue: "noch offen", missed: "verpasst"};
function clockHTML(){
  const {w, d} = cur(), x = S.sess;
  if (x) return `<button class="clock ${x.pauseAt ? "paused" : "run"}" data-act="clock" data-fid="clock" aria-haspopup="dialog"><span class="dot"></span><span class="sr-only">Trainingszeit${x.pauseAt ? ", pausiert" : ""}: </span><span id="clockT">${fmtDur(sessElapsed())}</span></button>`;
  if (dayDone(w, d)) { const sm = S.summaries[skey(w, d)]; return sm && sm.dur ? `<button class="clock paused" data-act="summary" data-key="${skey(w, d)}" aria-haspopup="dialog"><span class="sr-only">Dauer: </span>${fmtDur(sm.dur, false)}<span class="sr-only">, Zusammenfassung öffnen</span></button>` : ""; }
  return `<button class="clock paused" data-act="clock" data-fid="clock" aria-haspopup="dialog">${ICON.timer.replace("<svg", '<svg width="18" height="18"')}<span>Start</span><span class="sr-only">: Trainingszeit und Pausen-Timer</span></button>`;
}
function renderBar(){
  const v = S.ui.view, el = $("appbar");
  if (v !== "Train") { el.innerHTML = `<div class="wrap"><div class="bar"><h1>${{Cal: "Kalender", Prog: "Fortschritt", Setup: "Setup"}[v]}</h1><span class="eyebrow">${esc(PLAN.name)}</span></div></div>`; return; }
  const {w, d} = cur(), day = PLAN.days[d], items = sessionItems(w, d);
  const segs = items.map(it => { const s = itemStatus(it, it.l); return `<i class="${s === "open" ? "" : s}"></i>`; }).join("");
  const dn = items.filter(it => ["done", "skip"].includes(itemStatus(it, it.l))).length;
  el.innerHTML = `<div class="wrap"><div class="bar">
    <h1 class="sr-only">Training: Woche ${w}, ${esc(day.title)}</h1><button class="pick" data-act="picker" data-fid="picker" aria-haspopup="dialog">
      <span class="eyebrow">Woche ${w} / ${NW}${PLAN.weekTag ? " · " + esc(PLAN.weekTag(w)) : ""}</span>
      <span class="ttl"><span>${esc(day.title)}</span>${ICON.down}</span><span class="sr-only">Andere Einheit wählen</span>
    </button>${clockHTML()}</div>
    <div class="segs" role="img" aria-label="${dn} von ${items.length} Übungen abgeschlossen">${segs}</div></div>`;
}
setInterval(() => { const c = $("clockT"); if (c && S && S.sess) c.textContent = fmtDur(sessElapsed()); }, 1000);

/* ---------- Training ---------- */
function subLine(it, l){
  if (it.blocked) return "Trainingsmax fehlt noch";
  if (it.sub) return it.sub;
  const rows = rowCount(it, l), rp = it.mode === "max" ? "max." : (it.repsTxt || it.reps || "–");
  if (it.mode === "time") return `${rows} × ${fmtHold(it.time)}${it.side ? " pro Seite" : ""}`;
  if (it.range) return `${has(it.w) ? fmtKg(it.w) + " kg × " : ""}${rp} · ${it.deload ? "Deload" : "Ziel " + it.range.lo + (it.range.hi > it.range.lo ? "–" + it.range.hi : "") + " Sätze"}`;
  if (rp === "–") return `${rows} ${rows === 1 ? "Satz" : "Sätze"}${!it.noW && has(it.w) ? " · " + fmtKg(it.w) + " kg" : ""}`;
  return `${rows} × ${rp}${it.side ? " pro Seite" : ""}${!it.noW && has(it.w) ? " · " + fmtKg(it.w) + " kg" : ""}`;
}
function heroHTML(it, l){
  if (it.hero) return `<div class="hero plain"><div class="hero-n">${it.hero}</div></div>`;
  const rows = rowCount(it, l), rp = it.mode === "max" ? "max." : esc(it.repsTxt || it.reps || "–");
  const side = it.side ? `<span class="u" style="margin-left:0">pro Seite</span>` : "";
  let inner;
  if (it.mode === "time") inner = `<span class="r">${rows}</span><span class="x">×</span><span class="w">${fmtHold(it.time).replace(/ (s|min)$/, "")}</span><span class="u">${it.time >= 60 && it.time % 60 === 0 ? "min" : "s"}</span>${side}`;
  else if (it.noW || !has(it.w)) inner = rp === "–" ? `<span class="w">${rows}</span><span class="u" style="margin-left:0">${rows === 1 ? "Satz" : "Sätze"}</span>` : `<span class="w">${rows}</span><span class="x">×</span><span class="w">${rp}</span>${side}`;
  else inner = `<span class="w">${fmtKg(it.w)}</span><span class="u">kg</span><span class="x">×</span><span class="r">${it.range ? rp : rows + " × " + rp}</span>${side}`;
  const adj = it.adj && has(it.w), step = PLAN.step();
  const changed = adj && has(l[it.adj.field]) && has(it.w0) && Number(it.w0) !== Number(it.w);
  return `<div class="hero">${adj ? `<button class="icon-btn" data-act="adj" data-key="${it.key}" data-dir="-1" data-fid="am:${it.key}" aria-label="Gewicht um ${fmtKg(step)} kg verringern">−</button>` : ""}
    <div class="hero-n">${inner}</div>
    ${adj ? `<button class="icon-btn" data-act="adj" data-key="${it.key}" data-dir="1" data-fid="ap:${it.key}" aria-label="Gewicht um ${fmtKg(step)} kg erhöhen">+</button>` : ""}</div>`
    + (changed ? `<div class="hero-note">${esc(it.adj.note)} · Vorgabe ${fmtKg(it.w0)} kg <button class="linkbtn" data-act="adjreset" data-key="${it.key}">zurücksetzen</button></div>` : "");
}
function rowsHTML(it, l){
  const n = rowCount(it, l), tk = ticksOf(it, l), sw = l.sw || [], sr = l.sr || [];
  let h = "", lastW = it.w;
  for (let i = 0; i < n; i++) {
    const ok = !!tk[i], fid = `${it.key}:${i}`; let cls = "set" + (ok ? " ok" : ""), tag = "";
    if (it.range && !it.deload) {
      if (i + 1 > it.range.hi) { cls += " bonus"; tag = it.bonusTag || "Bonus-Satz – geschafft heißt: Trainingsmax steigt"; }
      else if (i + 1 > it.range.lo) tag = "Optional – nur wenn die RIR-Grenze noch nicht erreicht ist";
    }
    const chk = `<button class="check" data-act="tick" data-key="${it.key}" data-i="${i}" data-fid="t:${fid}" aria-pressed="${ok}" aria-label="Satz ${i + 1} ${ok ? "erledigt, Haken entfernen" : "abhaken"}">${ICON.check}</button>`;
    if (it.mode === "time") {
      h += `<li class="${cls} timed"><span class="n">${i + 1}</span><span class="tt">${fmtHold(it.time)}${it.side ? "<small>pro Seite</small>" : ""}</span>
        ${ok ? `<span class="u">gehalten</span>` : `<button class="play" data-act="hold" data-key="${it.key}" data-i="${i}" data-fid="h:${fid}" aria-label="Timer für Satz ${i + 1} starten, ${fmtHold(it.time)}">${ICON.play}Timer</button>`}${chk}</li>`;
      continue;
    }
    if (has(sw[i])) lastW = Number(sw[i]);
    const ph = has(lastW) ? fmtKg(lastW) : (it.bw ? "KG" : "kg");
    h += `<li class="${cls}${it.noW ? " now-w" : ""}"><span class="n">${i + 1}</span>
      ${it.noW ? "" : `<input class="ri" type="number" inputmode="decimal" step="any" data-k="${it.key}" data-f="sw.${i}" data-fid="w:${fid}" value="${esc(sw[i] ?? "")}" placeholder="${ph}" aria-label="Satz ${i + 1}: Gewicht in kg"><span class="u">kg</span>`}
      <input class="ri" type="number" inputmode="numeric" data-k="${it.key}" data-f="sr.${i}" data-fid="r:${fid}" value="${esc(sr[i] ?? "")}" placeholder="${it.mode === "max" ? "Wdh." : esc(it.reps ?? "")}" aria-label="Satz ${i + 1}: Wiederholungen${it.side ? " pro Seite" : ""}"><span class="u">${it.side ? "/Seite" : "Wdh."}</span>
      ${chk}${tag ? `<span class="tag">${tag}</span>` : ""}</li>`;
  }
  let act = "";
  if (!it.range) {
    const capd = capAt(S.ui.week) && n >= capAt(S.ui.week);
    act = `<div class="rowact"><button class="chip" data-act="addrow" data-key="${it.key}" data-fid="ar:${it.key}" ${capd ? 'aria-disabled="true"' : ""}>＋ Satz</button>${n > 1 && !tk[n - 1] ? `<button class="chip" data-act="delrow" data-key="${it.key}" data-fid="dr:${it.key}">− Satz</button>` : ""}</div>`;
  } else if (!it.deload && tickCount(it, l) >= it.range.max) act = `<div class="hint" style="margin-top:8px">${it.range.cap ? `Zeitlimit erreicht (max. ${it.range.cap} Sätze, änderbar im Setup).` : "Mehr Sätze bringen heute nichts – stark!"}</div>`;
  return `<ol class="rows">${h}</ol>${act}`;
}
function warmHTML(it, l){
  const wu = l.wu || []; let rows = "";
  wu.forEach((x, i) => {
    x = x || {};
    rows += `<li class="set warm${x.ok ? " ok" : ""}"><span class="n">W${i + 1}</span>
      <input class="ri" type="number" inputmode="decimal" step="any" data-k="${it.key}" data-f="wu.${i}.w" data-fid="ww:${it.key}:${i}" value="${esc(x.w ?? "")}" placeholder="kg" aria-label="Aufwärmsatz ${i + 1}: Gewicht in kg"><span class="u">kg</span>
      <input class="ri" type="number" inputmode="numeric" data-k="${it.key}" data-f="wu.${i}.r" data-fid="wr:${it.key}:${i}" value="${esc(x.r ?? "")}" placeholder="Wdh." aria-label="Aufwärmsatz ${i + 1}: Wiederholungen"><span class="u">Wdh.</span>
      <button class="check" data-act="wtick" data-key="${it.key}" data-i="${i}" data-fid="wt:${it.key}:${i}" aria-pressed="${!!x.ok}" aria-label="Aufwärmsatz ${i + 1} ${x.ok ? "erledigt, Haken entfernen" : "abhaken"}">${ICON.check}</button></li>`;
  });
  return `<div class="glabel">Aufwärmen${wu.length ? "<span>zählt bei Volumen und Sätzen mit</span>" : ""}</div>${rows ? `<ol class="rows">${rows}</ol>` : ""}
    <div class="rowact"><button class="chip" data-act="wadd" data-key="${it.key}" data-fid="wa:${it.key}">＋ Aufwärmsatz</button>${!wu.length && has(it.w) && it.w > 0 ? `<button class="chip" data-act="wsug" data-key="${it.key}" data-fid="ws:${it.key}">Vorschlagen</button>` : ""}${wu.length ? `<button class="chip" data-act="wdel" data-key="${it.key}" data-fid="wd:${it.key}">− Aufwärmsatz</button>` : ""}</div>`;
}
function notesHTML(k, l){
  return `<details class="more" data-did="n:${k}"${has(l.notes) ? " open" : ""}><summary>Notiz</summary><div class="f"><textarea data-k="${k}" data-f="notes" rows="2" aria-label="Notiz zur Übung">${esc(l.notes ?? "")}</textarea></div></details>`;
}
function exBody(it, items){
  const l = it.l, idx = items.indexOf(it);
  let nx = null;
  for (let j = 1; j <= items.length && !nx; j++) { const c = items[(idx + j) % items.length]; if (c !== it && ["open", "part"].includes(itemStatus(c, c.l))) nx = c; }
  const foot = `<div class="ex-foot"><button class="btn" data-act="menu" data-key="${it.key}" data-fid="m:${it.key}" aria-haspopup="dialog" aria-label="Mehr Optionen für ${esc(it.name)}">Mehr</button>
    <button class="btn primary" data-act="next" data-key="${nx ? nx.key : ""}" data-fid="n:${it.key}"><span>${nx ? "Weiter: " + esc(nx.name) : "Zum Abschluss"}</span></button></div>`;
  let h = "";
  if (l.skip) return `<div class="hint" style="margin:4px 0 12px">Heute ausgelassen.</div><div class="ex-foot"><button class="btn" data-act="unskip" data-key="${it.key}" data-fid="us:${it.key}">Doch machen</button><button class="btn primary" data-act="next" data-key="${nx ? nx.key : ""}" data-fid="n:${it.key}"><span>${nx ? "Weiter: " + esc(nx.name) : "Zum Abschluss"}</span></button></div>`;
  if (it.nameEdit) h += `<div class="f" style="margin:4px 0 12px">${it.nameEdit}</div>`;
  if (it.blocked) return h + it.blocked + notesHTML(it.key, l) + foot;
  h += heroHTML(it, l);
  const restChip = it.rest > 0 ? `<button class="chip" data-act="rest" data-sec="${it.rest}" data-name="${esc(it.name)}">Pause ${fmtSec(it.rest)}<span class="sr-only"> Minuten, Timer starten</span></button>` : "";
  if ((it.chips && it.chips.length) || restChip) h += `<div class="chips">${(it.chips || []).join("")}${restChip}</div>`;
  if (it.tip) h += `<p class="hint" style="margin-top:10px">${esc(it.tip)}</p>`;
  if (it.warm) h += warmHTML(it, l);
  if (it.before) h += it.before;
  h += `<div class="glabel">${it.rowsLabel || "Sätze"}${it.rowsHint ? `<span>${it.rowsHint}</span>` : ""}</div>` + rowsHTML(it, l);
  h += `<div data-fb="${it.key}">${it.fb ? `<div class="prog ${it.fb.cls}">${it.fb.txt}</div>` : ""}</div>`;
  if (it.after) h += it.after;
  return h + notesHTML(it.key, l) + foot;
}
function exCard(it, items){
  const l = it.l, st = itemStatus(it, l), open = openKey === it.key, n = tickCount(it, l);
  const need = it.range ? it.range.lo : rowCount(it, l);
  const count = st === "skip" ? "ausgelassen" : it.blocked ? "" : it.range ? (it.deload ? `${n}` : `${n} / ${it.range.lo}${it.range.hi > it.range.lo ? "–" + it.range.hi : ""}`) : `${n} / ${need}`;
  const word = {open: "offen", part: "begonnen", done: "erledigt", skip: ""}[st];
  return `<article class="ex st-${st}${open ? " open" : ""}" id="ex-${it.key}" style="--p:${Math.min(100, Math.round(n / Math.max(1, need) * 100))}%;scroll-margin-top:128px">
    <h3><button class="ex-head" data-act="toggle" data-key="${it.key}" data-fid="x:${it.key}" aria-expanded="${open}">
      <span class="ex-state" aria-hidden="true">${st === "done" ? ICON.check.replace("<svg", '<svg width="16" height="16"') : st === "skip" ? "–" : ""}</span>
      <span class="ex-main"><span class="ex-name">${esc(it.name)}</span><span class="ex-sub">${subLine(it, l)}</span></span>
      <span class="ex-count" data-cnt="${it.key}">${count}<span class="sr-only">${st === "skip" ? "" : " Sätze, " + word}</span></span><span class="chev" aria-hidden="true"></span>
    </button></h3>
    ${open ? `<div class="ex-body">${exBody(it, items)}</div>` : ""}
  </article>`;
}
function renderTrain(){
  const {w, d} = cur(), items = sessionItems(w, d), n = nextSession(), day = PLAN.days[d], inf = sessionInfo(w, d);
  if (openKey === null || (openKey && !items.some(i => i.key === openKey))) {
    const f = resolved(w, d) ? null : items.find(it => ["open", "part"].includes(itemStatus(it, it.l)));
    openKey = f ? f.key : "";
  }
  let h = "";
  if (n.finished && n.week === w) h += `<div class="banner">Alle ${NW} Wochen geschafft. Stark!</div>`;
  else if (!(n.week === w && n.day === d)) h += `<div class="banner"><div>Du siehst Woche ${w} · ${esc(day.title)}.<br><button class="linkbtn" data-act="gonext">Zur nächsten offenen Einheit (W${n.week} · ${esc(PLAN.days[n.day].short)})</button></div></div>`;
  const when = S.sess && S.sess.key === skey(w, d) && inf.status !== "done" ? "Läuft gerade" : inf.status === "done" ? `Erledigt${inf.est ? "" : " am " + dLong(inf.date)}` : inf.status === "skipped" ? "Ausgelassen" : inf.status === "missed" ? "Offen aus einer früheren Woche" : inf.status === "overdue" ? `Offen seit ${today0() - inf.since < 7 * 864e5 ? DAYL[wdIdx(inf.since)] : dShort(inf.since)} – heute nachholen?` : iso(inf.date) === iso(today0()) ? "Heute dran" : "Geplant: " + dLong(inf.date);
  h += `<p class="hint" style="margin-top:12px"><b>${when}</b>${day.sub ? " · " + esc(day.sub) : ""}</p>`;
  if (PLAN.trainTop) h += PLAN.trainTop(w, d);
  let sec = null;
  items.forEach(it => { if (it.sec !== sec) { sec = it.sec; h += `<div class="sec"><h2>${esc(sec)}</h2></div>`; } h += exCard(it, items); });
  if (!items.length) h += `<div class="empty">Für diese Einheit sind keine Übungen geplant.</div>`;
  h += `<button class="addbtn" data-act="addex" data-fid="addex">＋ Übung hinzufügen <span style="color:var(--muted);font-weight:500">(z. B. Warm-up)</span></button>`;
  if (dayDone(w, d)) h += `<div class="finish done-state"><span class="ok">Einheit abgeschlossen</span><span class="row"><button class="btn sm" data-act="summary" data-key="${skey(w, d)}">Zusammenfassung</button><button class="btn sm ghost" data-act="reopen">Wieder öffnen</button></span></div>`;
  else if (daySkipped(w, d)) h += `<div class="finish done-state" style="border-color:var(--line2)"><span>Diese Einheit ist ausgelassen</span><button class="btn sm" data-act="unskipday" data-w="${w}" data-d="${d}">Doch machen</button></div>`;
  else h += `<div class="finish" id="finishBox"><button class="btn primary big" data-act="finish" data-fid="finish">Einheit abschließen</button><div style="text-align:center;margin-top:8px"><button class="linkbtn" data-act="skipday" data-w="${w}" data-d="${d}" style="color:var(--muted)">Einheit diese Woche auslassen</button></div></div>`;
  $("viewTrain").innerHTML = h;
}
/* nach Eingaben in Satz-Zeilen: nur Kopfzeile und Rückmeldung auffrischen (Tastatur bleibt offen) */
function refreshMeta(key){
  _memo.clear(); PLAN.clearCache && PLAN.clearCache();
  const {w, d} = cur(), items = sessionItems(w, d), it = items.find(x => x.key === key); if (!it) return;
  const fb = document.querySelector(`[data-fb="${key}"]`); if (fb) fb.innerHTML = it.fb ? `<div class="prog ${it.fb.cls}">${it.fb.txt}</div>` : "";
  const sub = document.querySelector(`#ex-${CSS.escape(key)} .ex-sub`); if (sub) sub.innerHTML = subLine(it, it.l);
}

/* ---------- Timer-Dock ---------- */
let dockSig = "";
function renderDock(){
  const el = $("dock"), root = document.documentElement;
  if (!T) { if (dockSig) { el.innerHTML = ""; dockSig = ""; root.style.setProperty("--dock-h", "0px"); } return; }
  const now = Date.now();
  if (T.kind === "rest") {
    const left = (T.end - now) / 1000, over = left <= 0, sig = "rest" + (over ? "o" : "") + (T.name || "") + (T.sub || "");
    if (sig !== dockSig) {
      dockSig = sig; root.style.setProperty("--dock-h", "84px");
      el.innerHTML = `<div class="wrap"><div class="dock-card${over ? " over" : ""}" role="group" aria-label="Pausen-Timer">
        <div class="dock-in"><div class="dock-t" id="dockT" role="timer"></div>
          <div class="dock-l"><b>${over ? "Pause vorbei" : "Pause"}</b><span>${esc(T.sub || T.name || "")}</span></div>
          <div class="dock-b">${over ? "" : `<button data-act="tadd" data-s="-15" aria-label="15 Sekunden weniger">−15</button><button data-act="tadd" data-s="15" aria-label="15 Sekunden mehr">+15</button>`}<button class="go" data-act="tstop">${over ? "OK" : "Weiter"}<span class="sr-only">${over ? ", Timer schließen" : ", Pause überspringen"}</span></button></div></div>
        <div class="dock-bar"><span id="dockBar"></span></div></div></div>`;
    }
    $("dockT").textContent = over ? "+" + fmtSec(-left) : fmtSec(Math.ceil(left));
    $("dockBar").style.width = over ? "100%" : Math.max(0, Math.min(100, (1 - left / T.total) * 100)) + "%";
  } else {
    const p = holdPhase((now - T.t0) / 1000); if (p.ph === "end") return;
    const sig = "hold" + p.ph + T.key + T.i;
    if (sig !== dockSig) {
      dockSig = sig; root.style.setProperty("--dock-h", "236px");
      el.innerHTML = `<div class="wrap"><div class="dock-card hold${p.ph === "prep" || p.ph === "gap" ? " prep" : ""}" role="group" aria-label="Timer Halteübung">
        <div class="dock-in"><div class="dock-l"><b>${esc(p.lbl)}</b><span>${esc(T.name)} · Satz ${T.i + 1}</span></div>
          <div class="dock-t" id="dockT" role="timer"></div>
          <div class="dock-b"><button data-act="tstop">Abbrechen</button><button class="go" data-act="tdone">Fertig, abhaken</button></div></div>
        <div class="dock-bar"><span id="dockBar"></span></div></div></div>`;
    }
    $("dockT").textContent = Math.ceil(p.left);
    $("dockBar").style.width = (p.frac * 100) + "%";
  }
}

/* ---------- Sheets (Dialoge) ---------- */
let sheetReturn = null, sheetOnClose = null;
/* Hintergrund ist für Tastatur und Screenreader gesperrt, solange ein Dialog offen ist */
function setInert(on){ ["appbar", "main", "dock", "tabbar"].forEach(id => { const el = $(id); if (el) el.inert = on; }); }
function openSheet(title, body, opts = {}){
  const a = document.activeElement;
  if (!$("sheetRoot").firstChild) sheetReturn = a && a.dataset && a.dataset.fid ? a.dataset.fid : null;
  sheetOnClose = opts.onClose || null;
  $("sheetRoot").innerHTML = `<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" tabindex="-1">
    <div class="sheet-h"><div>${opts.eyebrow ? `<div class="eyebrow">${esc(opts.eyebrow)}</div>` : ""}<h2 id="sheetTitle">${esc(title)}</h2></div><button class="x" data-act="close" aria-label="Schließen">✕</button></div>${body}</div></div>`;
  document.body.style.overflow = "hidden"; setInert(true);
  const sh = $("sheetRoot").querySelector(".sheet"); (sh.querySelector("[autofocus]") || sh).focus({preventScroll: true});
}
function closeSheet(){
  if (!$("sheetRoot").firstChild) return;
  $("sheetRoot").innerHTML = ""; document.body.style.overflow = ""; setInert(false);
  const cb = sheetOnClose; sheetOnClose = null; if (cb) cb();
  if (sheetReturn) { const n = document.querySelector(`[data-fid="${sheetReturn}"]`); if (n) n.focus({preventScroll: true}); }
  sheetReturn = null;
}
document.addEventListener("keydown", e => {
  const sh = $("sheetRoot").querySelector(".sheet"); if (!sh) return;
  if (e.key === "Escape") { closeSheet(); return; }
  if (e.key !== "Tab") return;
  const f = [...sh.querySelectorAll('button,input,select,textarea,a[href]')].filter(x => !x.disabled && x.offsetParent !== null);
  if (!f.length) return;
  if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === sh)) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
});

let pickW = 1;
function pickerSheet(w){
  pickW = w || S.ui.week;
  const n = nextSession(), p = pw();
  let wk = "";
  for (let k = 1; k <= NW; k++) {
    const all = weekResolved(k), on = k === pickW;
    wk += `<button class="chip${on ? " on" : ""}" style="min-height:44px;justify-content:center;${PLAN.deload(k) ? "border-style:dashed;" : ""}${k === p && !on ? "border-color:var(--accent);" : ""}" data-act="pickw" data-w="${k}" aria-pressed="${on}" aria-label="Woche ${k}${PLAN.deload(k) ? ", Deload" : ""}${all ? ", abgeschlossen" : k === p ? ", aktuelle Woche" : ""}">${k}${all ? " ✓" : ""}</button>`;
  }
  let dl = "";
  for (let d = 0; d < ND; d++) {
    const i = sessionInfo(pickW, d), cls = i.status === "done" ? "done" : i.status === "skipped" ? "skipped" : i.status === "missed" || i.status === "overdue" ? "missed" : "";
    dl += `<button data-act="gosess" data-w="${pickW}" data-d="${d}"><span class="pill k${d % 5} ${cls}" style="min-width:52px;padding:6px">${esc(PLAN.days[d].short)}</span>
      <span>${esc(PLAN.days[d].title)}<small>${statusWord[i.status]}${i.status === "done" && i.est ? "" : " · " + DAYN[wdIdx(i.date)] + ", " + dShort(i.date)}${n.week === pickW && n.day === d && !n.finished ? " · als Nächstes dran" : ""}</small></span></button>`;
  }
  openSheet("Einheit wählen", `<div class="lbl" style="margin-bottom:8px">Woche${PLAN.deloadNote ? " · gestrichelt = Deload" : ""}</div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-bottom:16px">${wk}</div>
    <div class="lbl" style="margin-bottom:8px">Woche ${pickW}${PLAN.weekTag ? " · " + esc(PLAN.weekTag(pickW)) : ""}</div>
    <div class="menu">${dl}</div>
    ${isCurrent() ? "" : `<button class="btn primary big" style="margin-top:16px" data-act="gonext">Zur nächsten offenen Einheit</button>`}`);
}
function clockSheet(){
  const {w, d} = cur(), x = S.sess, other = x && x.key !== skey(w, d);
  const [sw, sd] = x ? x.key.split("-").map(Number) : [w, d];
  let b = `<div class="stat" style="text-align:center;margin-bottom:12px"><div class="k">${x ? (x.pauseAt ? "Pausiert" : "Läuft") + (other ? ` · Woche ${sw} · ${esc(PLAN.days[sd].short)}` : "") : "Trainingszeit"}</div><div class="v" style="font-family:var(--mono);font-size:44px">${fmtDur(sessElapsed())}</div></div><div class="row">`;
  if (!x) b += `<button class="btn primary" style="flex:1" data-act="sessstart" autofocus>Training starten</button>`;
  else b += `<button class="btn primary" style="flex:1" data-act="sesspause" autofocus>${x.pauseAt ? "Fortsetzen" : "Pausieren"}</button><button class="btn danger" data-act="sessdrop">Zeit verwerfen</button>`;
  b += `</div><p class="hint" style="margin-top:8px">Die Zeit startet automatisch mit dem ersten abgehakten Satz und läuft weiter, auch wenn das Handy gesperrt ist.</p>
    <div class="sec"><h2>Pausen-Timer starten</h2></div><div class="row">${[60, 90, 120, 180, 240].map(s => `<button class="btn" style="flex:1;padding:0 4px" data-act="rest" data-sec="${s}" data-close="1">${fmtSec(s)}<span class="sr-only"> Minuten Pause</span></button>`).join("")}</div>`;
  openSheet("Zeit", b);
}
function menuSheet(key){
  const {w, d} = cur(), it = findItem(key); if (!it) return;
  const l = it.l, any = Object.keys(l).some(k => k !== "skip");
  let b = `<div class="menu">`;
  b += `<button data-act="skip" data-key="${key}" autofocus><span>${l.skip ? "Doch machen" : "Heute auslassen"}<small>${l.skip ? "Übung wieder einblenden" : "Zählt für heute als „nicht gemacht“, bleibt im Plan"}</small></span></button>`;
  if (any) b += `<button data-act="resetitem" data-key="${key}"><span>Einträge von heute löschen<small>Haken, Gewichte und Notiz dieser Übung zurücksetzen</small></span></button>`;
  if (it.custom) b += `<button class="danger" data-act="rmitem" data-key="${key}"><span>Übung löschen<small>${it.custom.w1 === it.custom.w0 ? "War nur für heute hinzugefügt" : "Ab dieser Woche nicht mehr anzeigen"}</small></span></button>`;
  else b += `<button class="danger" data-act="rmitem" data-key="${key}"><span>Aus dem Plan nehmen<small>Ab Woche ${w} an diesem Tag ausblenden – im Setup wiederherstellbar</small></span></button>`;
  openSheet(it.name, b + `</div>`, {eyebrow: "Übung"});
}
function addSheet(){
  const {w, d} = cur();
  const sug = (PLAN.suggest ? PLAN.suggest() : []).map(n => `<option value="${esc(n)}">`).join("");
  openSheet("Übung hinzufügen", `<form id="addForm" class="stack" autocomplete="off">
    <div class="f"><label for="aName">Name</label><input id="aName" list="aSug" required placeholder="z. B. Rudergerät 5 min, Plank, Bizeps Curls" autofocus><datalist id="aSug">${sug}</datalist></div>
    <div><div class="lbl" style="margin-bottom:6px" id="aSecL">Wo?</div><div class="seg" role="group" aria-labelledby="aSecL"><button type="button" data-act="segpick" data-n="aSec" data-v="warm" aria-pressed="true">Warm-up (am Anfang)</button><button type="button" data-act="segpick" data-n="aSec" data-v="extra" aria-pressed="false">Zusatz (am Ende)</button></div></div>
    <div><div class="lbl" style="margin-bottom:6px" id="aModeL">Gezählt wird</div><div class="seg" role="group" aria-labelledby="aModeL"><button type="button" data-act="segpick" data-n="aMode" data-v="reps" aria-pressed="true">Wiederholungen</button><button type="button" data-act="segpick" data-n="aMode" data-v="time" aria-pressed="false">Zeit (Halten)</button></div></div>
    <div class="grid3">
      <div class="f"><label for="aSets">Sätze</label><input id="aSets" type="number" inputmode="numeric" min="1" max="12" value="1"></div>
      <div class="f"><label for="aReps" id="aRepsL">Wdh.</label><input id="aReps" type="number" inputmode="numeric" min="1" value="10"></div>
      <div class="f" id="aWBox"><label for="aW">kg (optional)</label><input id="aW" type="number" inputmode="decimal" step="any"></div>
    </div>
    <div><div class="lbl" style="margin-bottom:6px" id="aScopeL">Gilt für</div><div class="seg" role="group" aria-labelledby="aScopeL"><button type="button" data-act="segpick" data-n="aScope" data-v="once" aria-pressed="true">Nur heute</button><button type="button" data-act="segpick" data-n="aScope" data-v="all" aria-pressed="false">Jede Woche (${esc(PLAN.days[d].short)})</button></div></div>
    <button class="btn primary big" type="submit">Hinzufügen</button></form>`, {eyebrow: `Woche ${w} · ${PLAN.days[d].title}`});
}
function newsSheet(){
  const cap = capAt(NW), from = (S.set.capHist[S.set.capHist.length - 1] || {}).from;
  const li = (t, d) => `<div class="sumrow" style="display:block"><span class="n">${t}</span><p class="hint">${d}</p></div>`;
  openSheet("Neu in dieser Version", `<div class="card" style="padding:4px 16px">
    ${li("Sätze abhaken", "Jeder Satz hat einen Haken, die App zählt mit. Gewicht und Wiederholungen lassen sich pro Satz ändern.")}
    ${li("Timer", "Die Pause startet nach jedem Haken von selbst. Halteübungen haben einen eigenen Timer, der Satz für Satz durchläuft.")}
    ${li("Aufwärmen und eigene Übungen", "Aufwärmsätze zählen beim Volumen mit. Übungen kannst du hinzufügen, für heute auslassen oder aus dem Plan nehmen.")}
    ${li("Kalender", "Zeigt farbig, was geplant und was erledigt ist. Einheiten lassen sich auslassen oder verschieben.")}
    ${cap ? li("Zeitlimit", `Ab Woche ${from} zeigt die App höchstens ${cap} Sätze pro Übung. Das änderst du im Setup unter „Training“.`) : ""}
    </div><p class="hint" style="margin:12px 2px">Deine bisherigen Einträge wurden unverändert übernommen.</p>
    <button class="btn primary big" data-act="close" autofocus>Los geht's</button>`);
}
let askCb = null;
function askText(title, label, cb, onCancel){
  askCb = cb;
  openSheet(title, `<form id="askForm" class="stack" autocomplete="off"><div class="f"><label for="askInp">${esc(label)}</label><input id="askInp" required autofocus></div><button class="btn primary big" type="submit">Speichern</button></form>`, {onClose: () => { if (askCb && onCancel) onCancel(); askCb = null; }});
}
function segVal(n){ const b = document.querySelector(`[data-n="${n}"][aria-pressed="true"]`); return b ? b.dataset.v : null; }
function summarySheet(key, nextTxt){
  const sm = S.summaries[key]; if (!sm) return;
  let h = `<div class="stats">
      <div class="stat"><div class="k">Dauer</div><div class="v">${sm.dur ? fmtDur(sm.dur, false) : "–"}</div></div>
      <div class="stat"><div class="k">Volumen</div><div class="v">${fmtInt(sm.vol)}<small>kg</small></div></div>
      <div class="stat"><div class="k">Sätze</div><div class="v">${sm.sets}</div></div>
      <div class="stat"><div class="k">${sm.hold && !sm.reps ? "Haltezeit" : "Wiederholungen"}</div><div class="v">${sm.hold && !sm.reps ? fmtSec(sm.hold) : sm.reps}</div></div></div>`;
  const extra = [sm.warmVol ? `davon Aufwärmen ${fmtInt(sm.warmVol)} kg` : "", sm.hold && sm.reps ? `Haltezeit ${fmtSec(sm.hold)} min` : "", sm.skippedN ? `${sm.skippedN} Übung${sm.skippedN > 1 ? "en" : ""} ausgelassen` : ""].filter(Boolean);
  if (extra.length) h += `<p class="hint" style="margin:-8px 0 12px">${extra.join(" · ")}</p>`;
  if (sm.pbs && sm.pbs.length) h += `<div class="sec"><h2>Neue Bestleistungen</h2></div>` + sm.pbs.map(p => `<div class="pb"><span aria-hidden="true">🏆</span><div><b>${esc(p.n)}</b><br>${esc(p.t)}</div></div>`).join("");
  if (sm.next && sm.next.length) h += `<div class="sec"><h2>So geht es weiter</h2></div><div class="card" style="padding:4px 16px">` + sm.next.map(x => `<div class="sumrow"><span class="n">${esc(x.n)}</span><span class="d t${x.cls === "keep" ? "" : x.cls}">${esc(String(x.txt).replace(/<[^>]+>/g, "").replace(/^.*?→ /, ""))}</span></div>`).join("") + `</div>`;
  h += `<div class="sec"><h2>Übungen</h2></div><div class="card" style="padding:4px 16px">` + (sm.items.length ? sm.items.map(it => `<div class="sumrow"><span class="n">${esc(it.n)}</span><span class="d">${esc(it.d)}${it.v ? `<br>${fmtInt(it.v)} kg` : ""}</span></div>`).join("") : `<div class="empty">Keine Sätze eingetragen.</div>`) + `</div>`;
  h += `<button class="btn primary big" style="margin-top:16px" data-act="close" autofocus>${nextTxt ? esc(nextTxt) : "Schließen"}</button>`;
  const when = sm.end ? new Date(sm.end).toLocaleDateString("de-DE", {weekday: "short", day: "2-digit", month: "2-digit"}) : "";
  openSheet(nextTxt ? "Einheit geschafft" : (sm.title || "Einheit"), (nextTxt ? `<div class="celebrate"><div class="ring">${ICON.check}</div><p class="hint">Woche ${sm.w} · ${esc(sm.title || "")}${when ? " · " + when : ""}</p></div>` : "") + h, {eyebrow: nextTxt ? "" : `Woche ${sm.w}${when ? " · " + when : ""}`});
}
function finalize(w, d){
  const key = skey(w, d);
  sessionItems(w, d).forEach(it => { if (itemStatus(it, it.l) === "open") L(w, it.key).skip = true; });
  _memo.clear();
  const sm = computeSummary(w, d);
  if (S.sess && S.sess.key === key) { sm.start = S.sess.start; sm.dur = sessElapsed(); S.sess = null; }
  sm.end = Date.now(); S.summaries[key] = sm; S.done[key] = true; S.doneAt[key] = iso(today0()); delete S.skipped[key];
  if (T) stopT();
  save();
  const n = nextSession(); let nextTxt;
  if (n.finished) nextTxt = "Programm abgeschlossen";
  else { const pd = plannedDate(n.week, n.day).date; nextTxt = `Fertig · als Nächstes ${PLAN.days[n.day].short} (${DAYN[wdIdx(pd)]}, ${dShort(pd)})`; S.ui.week = n.week; S.ui.day = n.day; openKey = null; }
  save(); render(); window.scrollTo(0, 0); wake();
  summarySheet(key, nextTxt);
}
function finishFlow(){
  const {w, d} = cur(), open = sessionItems(w, d).filter(it => itemStatus(it, it.l) === "open");
  if (!open.length) { finalize(w, d); return; }
  openSheet("Noch nicht alles eingetragen", `<p class="hint" style="margin-bottom:12px">Ohne Eintrag: <b>${open.map(it => esc(it.name)).join(", ")}</b>. Beim Abschließen werden sie als „ausgelassen“ markiert.</p>
    <div class="stack"><button class="btn primary big" data-act="finishnow">Trotzdem abschließen</button><button class="btn big" data-act="close" autofocus>Zurück zum Training</button></div>`);
}

/* ---------- Kalender ---------- */
function pillHTML(e, big){
  const cls = e.status === "done" ? "done" : e.status === "skipped" ? "skipped" : e.status === "missed" || e.status === "overdue" ? "missed" : "";
  return `<span class="pill k${e.d % 5} ${cls}"${big === 2 ? ' style="min-width:44px;padding:5px 6px;font-size:12px"' : ""}>${esc(PLAN.days[e.d].short)}</span>`;
}
function dayLabel(dt, evs){
  return dLong(dt) + (evs.length ? ": " + evs.map(e => `${PLAN.days[e.d].title} ${statusWord[e.status]}`).join(", ") : ", kein Training geplant");
}
function weekVol(w){ let v = 0, n = 0; for (let d = 0; d < ND; d++) { const sm = S.summaries[skey(w, d)]; if (sm && dayDone(w, d)) { v += sm.vol || 0; n++; } } return {v, n}; }
function renderCal(){
  const t = today0(), ev = eventsMap(), mon = monday(t), tIso = iso(t);
  if (!calM) calM = iso(t).slice(0, 7);
  const count = from => { let dn = 0, all = 0, vol = 0; for (let i = 0; i < 7; i++) (ev.get(iso(addDays(from, i))) || []).forEach(e => { if (e.status === "skipped") return; all++; if (e.status === "done") { dn++; const sm = S.summaries[e.k]; if (sm) vol += sm.vol || 0; } }); return {dn, all, vol}; };
  const cw = count(mon), lw = count(addDays(mon, -7));
  let strip = "";
  for (let i = 0; i < 7; i++) {
    const dt = addDays(mon, i), k = iso(dt), evs = ev.get(k) || [];
    strip += `<button class="wd${k === tIso ? " today" : ""}" data-act="calday" data-date="${k}"><span class="dn">${DAYN[i]}</span><span class="dd">${dt.getDate()}</span>${evs.map(e => pillHTML(e)).join("")}<span class="sr-only">${esc(dayLabel(dt, evs))}</span></button>`;
  }
  let h = `<div class="sec"><h2>Diese Woche</h2><span>${cw.dn} von ${cw.all} Einheiten</span></div>
    <div class="card"><div class="weekstrip">${strip}</div>
    <p class="hint" style="margin-top:12px">Letzte Woche: ${lw.all ? `<b>${lw.dn} von ${lw.all}</b> Einheiten${lw.vol ? " · " + fmtInt(lw.vol) + " kg bewegt" : ""}` : "keine Einheiten geplant"}</p></div>`;
  /* Monat */
  const [y, m] = calM.split("-").map(Number), first = new Date(y, m - 1, 1), start = monday(first), dim = new Date(y, m, 0).getDate();
  const cells = Math.ceil((wdIdx(first) + dim) / 7) * 7;
  let grid = DAYN.map(n => `<div class="hd" aria-hidden="true">${n}</div>`).join("");
  for (let i = 0; i < cells; i++) {
    const dt = addDays(start, i), k = iso(dt), evs = ev.get(k) || [], out = dt.getMonth() !== m - 1;
    if (out) { grid += `<div class="cd out"></div>`; continue; }
    grid += `<button class="cd${k === tIso ? " today" : ""}${dt < t ? " past" : ""}" data-act="calday" data-date="${k}"><span class="dd">${dt.getDate()}</span>${evs.slice(0, 2).map(e => pillHTML(e)).join("")}${evs.length > 2 ? `<span class="pill" style="--cc:var(--muted)">+${evs.length - 2}</span>` : ""}<span class="sr-only">${esc(dayLabel(dt, evs))}</span></button>`;
  }
  const legend = PLAN.days.map((x, d) => `<span>${pillHTML({d, status: "done"})}${esc(x.title)}</span>`).join("");
  h += `<div class="sec"><h2>Monat</h2></div><div class="card">
    <div class="cal-nav"><button class="icon-btn" data-act="calnav" data-dir="-1" aria-label="Vorheriger Monat">‹</button><h3 aria-live="polite">${first.toLocaleDateString("de-DE", {month: "long", year: "numeric"})}</h3><button class="icon-btn" data-act="calnav" data-dir="1" aria-label="Nächster Monat">›</button></div>
    <div class="cal">${grid}</div>
    <div class="legend">${legend}</div>
    <div class="legend" style="margin-top:6px"><span><span class="pill done" style="--cc:var(--muted)">A</span>erledigt</span><span><span class="pill" style="--cc:var(--muted)">A</span>geplant</span><span><span class="pill missed" style="--cc:var(--muted)">A</span>noch offen</span><span><span class="pill skipped" style="--cc:var(--muted)">A</span>ausgelassen</span></div></div>`;
  /* Programmwochen */
  const p = pw(), from = calAll ? 1 : Math.max(1, p - 2), to = calAll ? NW : Math.min(NW, p + 1);
  let rows = "";
  for (let w = from; w <= to; w++) {
    const ws = weekStart(w), wv = weekVol(w); let dn = 0, all = 0, pills = "";
    for (let d = 0; d < ND; d++) { const e = sessionInfo(w, d); if (e.status !== "skipped") all++; if (e.status === "done") dn++; pills += `<button data-act="gosess" data-w="${w}" data-d="${d}">${pillHTML(e, 1)}<span class="sr-only">, Woche ${w}, ${esc(PLAN.days[d].title)}: ${statusWord[e.status]}. Öffnen</span></button>`; }
    rows += `<div class="wkrow${w === p ? " cur" : ""}"><div class="wl"><b>Woche ${w}</b><span>${w >= p || S.cal.start ? "ab " + dShort(ws) : ""}${PLAN.deload(w) ? " · Deload" : ""}</span></div><div class="ws">${pills}</div><div class="wv">${dn}/${all}${wv.v ? `<br>${fmtInt(wv.v)} kg` : ""}</div></div>`;
  }
  h += `<div class="sec"><h2>Programmwochen</h2><button class="linkbtn" data-act="calall" style="padding:0;text-transform:none;letter-spacing:0;font-size:14px">${calAll ? "Weniger zeigen" : "Alle " + NW + " zeigen"}</button></div><div class="card" style="padding:4px 16px">${rows}</div>
    <p class="hint" style="margin:12px 2px 0">Tippe auf einen Tag, um eine Einheit zu öffnen, auszulassen oder zu verschieben. Die Wochentage stellst du im Setup ein.</p>`;
  $("viewCal").innerHTML = h;
}
function daySheet(dateIso){
  const dt = fromIso(dateIso), evs = eventsMap().get(dateIso) || [], t = today0();
  let b = "";
  evs.forEach(e => {
    const sm = S.summaries[e.k], day = PLAN.days[e.d];
    b += `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div style="min-width:0"><div class="eyebrow">Woche ${e.w} · ${statusWord[e.status]}${e.status === "done" && e.est ? " (Datum geschätzt)" : ""}</div><div style="font-weight:700;font-size:18px">${esc(day.title)}</div></div>${pillHTML(e, 1)}</div>`;
    if (e.status === "done") b += `${sm ? `<p class="hint" style="margin-top:6px">${sm.dur ? fmtDur(sm.dur, false) + " · " : ""}${fmtInt(sm.vol)} kg · ${sm.sets} Sätze</p>` : ""}<div class="row" style="margin-top:12px">${sm ? `<button class="btn sm" data-act="summary" data-key="${e.k}">Zusammenfassung</button>` : ""}<button class="btn sm" data-act="gosess" data-w="${e.w}" data-d="${e.d}">Ansehen</button></div>`;
    else if (e.status === "skipped") b += `<div class="row" style="margin-top:12px"><button class="btn sm" data-act="unskipday" data-w="${e.w}" data-d="${e.d}">Doch machen</button></div>`;
    else b += `<div class="row" style="margin-top:12px"><button class="btn sm primary" data-act="gosess" data-w="${e.w}" data-d="${e.d}">Öffnen</button><button class="btn sm" data-act="skipday" data-w="${e.w}" data-d="${e.d}">Diese Woche auslassen</button></div>
      <div class="f" style="margin-top:12px"><label for="mv${e.k}">Auf anderen Tag verschieben</label><input id="mv${e.k}" type="date" data-move="${e.k}" value="${iso(e.date < t ? t : e.date)}" min="${iso(t)}"></div>`;
    b += `</div>`;
  });
  if (!evs.length) b += `<div class="empty">Für diesen Tag ist nichts geplant.</div>`;
  if (dt >= t) {
    const n = nextSession(), opts = [];
    if (!n.finished) for (let d = 0; d < ND; d++) if (!resolved(n.week, d) && !evs.some(e => e.w === n.week && e.d === d)) opts.push(d);
    if (opts.length) b += `<div class="sec"><h2>Einheit auf diesen Tag legen</h2></div><div class="menu">${opts.map(d => `<button data-act="moveto" data-key="${skey(n.week, d)}" data-date="${dateIso}">${pillHTML({d, status: "planned"}, 2)}<span>${esc(PLAN.days[d].title)}<small>Woche ${n.week} · bisher ${DAYN[wdIdx(plannedDate(n.week, d).date)]}, ${dShort(plannedDate(n.week, d).date)}</small></span></button>`).join("")}</div>`;
  }
  openSheet(dt.toLocaleDateString("de-DE", {weekday: "long", day: "numeric", month: "long"}), b, {eyebrow: dateIso === iso(t) ? "Heute" : ""});
}

/* ---------- Fortschritt ---------- */
function lineChart(pts, o = {}){
  /* pts: [{x:Woche, v:Wert, mark:bool, tip:String}] */
  if (!pts.length) return "";
  const W = 340, H = 150, pl = 36, pr = 10, pt = 12, pb = 22, xmax = o.xmax || NW;
  const vals = pts.map(p => p.v); let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = Math.max(2.5, (hi - lo) * .25); lo = Math.floor((lo - pad) / 2.5) * 2.5; hi = Math.ceil((hi + pad) / 2.5) * 2.5;
  const x = w => pl + (w - 1) / Math.max(1, xmax - 1) * (W - pl - pr), y = v => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
  let g = "";
  (o.bands || []).forEach(w => { g += `<rect x="${x(w) - 2}" y="${pt}" width="4" height="${H - pt - pb}" fill="var(--surface3)" opacity=".45" rx="2"/>`; });
  [lo, (lo + hi) / 2, hi].forEach(v => { g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line2)" stroke-width="1"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${fmtKg(Math.round(v))}</text>`; });
  [1, 7, 14, 21].filter(w => w <= xmax).forEach(w => { g += `<text x="${x(w)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--muted)">W${w}</text>`; });
  g += `<path d="${pts.map((p, i) => (i ? "L" : "M") + x(p.x).toFixed(1) + " " + y(p.v).toFixed(1)).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  pts.forEach(p => { if (p.mark) g += `<circle cx="${x(p.x)}" cy="${y(p.v)}" r="4.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>`; });
  const lp = pts[pts.length - 1];
  g += `<circle cx="${x(lp.x)}" cy="${y(lp.v)}" r="5" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/>`;
  g += `<line class="cross" x1="0" x2="0" y1="${pt}" y2="${H - pb}" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/><circle class="crossdot" r="4" fill="var(--accent)" visibility="hidden"/>`;
  const geo = {W, H, pl, pr, pt, pb, lo, hi, xmax, pts: pts.map(p => [p.x, Math.round(p.v * 10) / 10, p.tip || ""])};
  return `<div class="chart" data-geo='${esc(JSON.stringify(geo))}'><div class="tip"></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || "Verlauf")}">${g}</svg></div>`;
}
function chartHover(e){
  const c = e.target.closest && e.target.closest(".chart"); if (!c) return;
  const g = JSON.parse(c.dataset.geo), svg = c.querySelector("svg"), r = svg.getBoundingClientRect();
  const wf = 1 + ((e.clientX - r.left) / r.width * g.W - g.pl) / (g.W - g.pl - g.pr) * (g.xmax - 1);
  let best = g.pts[0]; g.pts.forEach(p => { if (Math.abs(p[0] - wf) < Math.abs(best[0] - wf)) best = p; });
  const X = g.pl + (best[0] - 1) / Math.max(1, g.xmax - 1) * (g.W - g.pl - g.pr), Y = g.pt + (1 - (best[1] - g.lo) / (g.hi - g.lo)) * (g.H - g.pt - g.pb);
  const cr = svg.querySelector(".cross"), cd = svg.querySelector(".crossdot");
  cr.setAttribute("x1", X); cr.setAttribute("x2", X); cr.setAttribute("visibility", "visible");
  cd.setAttribute("cx", X); cd.setAttribute("cy", Y); cd.setAttribute("visibility", "visible");
  const tip = c.querySelector(".tip"); tip.textContent = `W${best[0]}: ${best[1].toLocaleString("de-DE")} kg${best[2] ? " · " + best[2] : ""}`;
  tip.style.left = Math.min(Math.max(X / g.W * r.width, 70), r.width - 70) + "px"; tip.classList.add("show");
}
document.addEventListener("pointermove", chartHover);
document.addEventListener("pointerdown", chartHover);
function renderProg(){
  const p = pw(); let h = "", any = false, mx = 0; const vols = [];
  for (let w = 1; w <= NW; w++) { const v = weekVol(w); vols.push(v); if (v.n) any = true; mx = Math.max(mx, v.v); }
  h += `<div class="sec"><h2>Volumen pro Woche</h2><span>${any ? "bewegte kg" : ""}</span></div><div class="card">`;
  if (any) {
    h += `<div class="bars" role="img" aria-label="Volumen pro Programmwoche: ${vols.map((v, i) => v.n ? `Woche ${i + 1} ${fmtInt(v.v)} kg` : "").filter(Boolean).join(", ")}">${vols.map((v, i) => `<div class="b${i + 1 === p ? " cur" : ""}"><i style="height:${mx ? Math.max(2, v.v / mx * 100) : 0}%"></i><span>${(i + 1) % 2 || i + 1 === NW ? i + 1 : ""}</span></div>`).join("")}</div>
      <p class="hint" style="margin-top:10px">Höchste Woche: <b>${fmtInt(mx)} kg</b>. Gezählt werden abgeschlossene Einheiten, inklusive Aufwärmsätzen.</p>`;
  } else h += `<div class="empty">Noch keine abgeschlossene Einheit. Nach deinem ersten Training siehst du hier dein Wochenvolumen.</div>`;
  h += `</div>`;
  h += PLAN.progressHTML ? PLAN.progressHTML() : "";
  const sums = Object.entries(S.summaries).map(([k, sm]) => ({k, sm})).filter(x => S.done[x.k]).sort((a, b) => (b.sm.end || 0) - (a.sm.end || 0)).slice(0, 12);
  if (sums.length) h += `<div class="sec"><h2>Letzte Einheiten</h2></div><div class="card" style="padding:4px 16px">` + sums.map(({k, sm}) => `<button class="sumrow" data-act="summary" data-key="${k}"><span class="n">W${sm.w} · ${esc(PLAN.days[sm.d].short)}${sm.pbs && sm.pbs.length ? " 🏆" : ""}</span><span class="d">${sm.dur ? fmtDur(sm.dur, false) + " · " : ""}${fmtInt(sm.vol)} kg · ${sm.sets} Sätze</span></button>`).join("") + `</div>`;
  $("viewProg").innerHTML = h;
}

/* ---------- Setup ---------- */
function togHTML(path, title, desc){
  const v = path.split(".").reduce((o, k) => o[k], S);
  return `<div class="switch"><div><div class="t" id="tg-${path}">${title}</div>${desc ? `<div class="d">${desc}</div>` : ""}</div><button class="tog" role="switch" aria-checked="${!!v}" aria-labelledby="tg-${path}" data-act="tog" data-path="${path}" data-fid="tg:${path}"></button></div>`;
}
function renderSetup(){
  let h = "";
  const cap = capAt(NW), capFrom = (S.set.capHist[S.set.capHist.length - 1] || {}).from || 1;
  h += `<div class="sec"><h2>Training</h2></div><div class="card">
    ${togHTML("set.autoRest", "Pause startet automatisch", "Sobald du einen Satz abhakst, läuft der Pausen-Timer.")}
    ${togHTML("set.autoHold", "Halteübungen laufen durch", "Nach der Pause startet der Timer für den nächsten Satz von selbst.")}
    ${togHTML("set.sound", "Töne", "Signal am Ende von Pause und Haltezeit.")}
    ${togHTML("set.vibrate", "Vibration", "Funktioniert auf Android, auf dem iPhone nicht.")}
    ${togHTML("set.wake", "Bildschirm bleibt an", "Solange Training oder Timer laufen.")}
    <div class="f" style="margin-top:12px"><label for="capSel">Zeitlimit: maximale Sätze pro Übung</label>
      <select id="capSel" data-cap="1">${[0, 3, 4, 5, 6, 7, 8].map(c => `<option value="${c}"${c === cap ? " selected" : ""}>${c ? c + " Sätze" : "Kein Limit"}</option>`).join("")}</select></div>
    <p class="hint" style="margin-top:8px">${cap ? `Gilt ab Woche ${capFrom}. Bei Übungen mit Satz-Zielbereich endet der Bereich einen Satz unter dem Limit – schaffst du alle ${cap} Sätze, zählt das als „über dem Ziel“. Bereits erledigte Wochen bleiben unverändert.` : "Mit Limit zeigt die App nie mehr Sätze an, als im Gym zeitlich machbar sind."}</p></div>`;
  h += `<div class="sec"><h2>Kalender</h2></div><div class="card"><div class="stack">`;
  PLAN.days.forEach((x, d) => {
    const off = has(S.offDays[d]);
    h += `<div class="row" style="flex-wrap:nowrap"><span class="pill k${d % 5} done" style="min-width:52px;padding:6px">${esc(x.short)}</span>
      <div class="f" style="flex:1"><label class="sr-only" for="wd${d}">Wochentag für ${esc(x.title)}</label><select id="wd${d}" data-wd="${d}">${DAYL.map((n, i) => `<option value="${i}"${S.cal.wd[d] === i ? " selected" : ""}>${n}</option>`).join("")}</select></div>
      <button class="tog" role="switch" aria-checked="${!off}" aria-label="${esc(x.title)} ist Teil des Plans" data-act="offday" data-d="${d}" data-fid="od:${d}"></button></div>`;
  });
  h += `</div><p class="hint" style="margin-top:12px">Schalter aus = dieser Trainingstag entfällt ab der laufenden Woche. Einzelne Wochen lässt du im Kalender aus.</p>
    <div class="f" style="margin-top:12px"><label for="calStart">Woche 1 begann am Montag, den</label><input id="calStart" type="date" data-calstart="1" value="${esc(S.cal.start || "")}"></div>
    <p class="hint" style="margin-top:8px">Optional. Damit landen ältere Einheiten ohne gespeichertes Datum am richtigen Tag.</p></div>`;
  h += PLAN.setupHTML ? PLAN.setupHTML() : "";
  const sw = {lime: "#a3e635", violet: "#a78bfa", sky: "#38bdf8", rose: "#fb7185", orange: "#fb923c"}, swN = {lime: "Limette", violet: "Violett", sky: "Blau", rose: "Rosé", orange: "Orange"};
  h += `<div class="sec"><h2>Darstellung</h2></div><div class="card"><div class="lbl" id="thL" style="margin-bottom:6px">Design</div>
    <div class="seg" role="group" aria-labelledby="thL">${[["auto", "Automatisch"], ["light", "Hell"], ["dark", "Dunkel"]].map(([v, n]) => `<button data-act="theme" data-v="${v}" data-fid="th:${v}" aria-pressed="${S.set.theme === v}">${n}</button>`).join("")}</div>
    <div class="lbl" id="acL" style="margin:16px 0 8px">Akzentfarbe</div><div class="swatches" role="group" aria-labelledby="acL">${Object.keys(sw).map(k => `<button class="swatch" style="--sw:${sw[k]}" data-act="accent" data-v="${k}" data-fid="ac:${k}" aria-pressed="${S.set.accent === k}" aria-label="${swN[k]}"></button>`).join("")}</div></div>`;
  const hid = Object.entries(S.hidden), cu = S.custom.filter(c => c.w1 === null || c.w1 === undefined);
  if (hid.length || cu.length) {
    h += `<div class="sec"><h2>Eigene und entfernte Übungen</h2></div><div class="card" style="padding:4px 16px">`;
    cu.forEach(c => { h += `<div class="sumrow" style="align-items:center"><span class="n">${esc(c.name)}<br><span class="hint">${esc(PLAN.days[c.d].short)} · ${c.sec === "warm" ? "Warm-up" : "Zusatz"} · ab Woche ${c.w0}</span></span><button class="btn sm danger" data-act="delcustom" data-id="${c.id}">Löschen</button></div>`; });
    hid.forEach(([k, w]) => { const [d, key] = [Number(k.split(":")[0]), k.slice(k.indexOf(":") + 1)]; const it = PLAN.items(Math.min(NW, w), d).find(x => x.key === key); h += `<div class="sumrow" style="align-items:center"><span class="n">${esc(it ? it.name : key)}<br><span class="hint">${esc(PLAN.days[d].short)} · entfernt ab Woche ${w}</span></span><button class="btn sm" data-act="unhide" data-hk="${esc(k)}">Wiederherstellen</button></div>`; });
    h += `</div>`;
  }
  let bak = false; try { bak = !!localStorage.getItem(KEY + ".backup-v1"); } catch (e) {}
  h += `<div class="sec"><h2>Daten</h2></div><div class="card">
    <p class="hint" style="margin-bottom:12px">Alles wird nur auf diesem Gerät gespeichert. Sichere ab und zu ein Backup, vor allem bevor du Browserdaten löschst.</p>
    <div class="row"><button class="btn" data-act="export">Backup speichern</button><button class="btn" data-act="import">Backup laden</button><input type="file" id="importInp" accept="application/json,.json" hidden aria-hidden="true" tabindex="-1"><button class="btn danger" data-act="reset">Alles zurücksetzen</button></div>
    ${bak ? `<p class="hint" style="margin-top:12px">Vom Stand vor dem App-Update liegt eine Sicherheitskopie auf diesem Gerät. <button class="linkbtn" data-act="restorev1">Als Datei speichern</button></p>` : ""}</div>
    <p class="hint" style="margin:16px 2px 0;text-align:center">${esc(PLAN.name)} · Version 2</p>`;
  $("viewSetup").innerHTML = h;
}
