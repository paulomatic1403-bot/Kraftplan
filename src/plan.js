/* ============================================================
   PLAN – Paul · SBS Strength Program 3× pro Woche
   Nur dieser Abschnitt ist plan-spezifisch. Inhalte 1:1 aus dem Sheet
   "SBS Strength Program" (Quick Setup, Setup, 3x).
   ============================================================ */
const MAIN_T = {
  i:[70,75,80,72.5,77.5,82.5,60,75,80,85,77.5,82.5,87.5,60,80,85,90,85,90,95,60],
  r:[5,4,3,5,4,3,7,4,3,2,4,3,2,7,3,2,1,2,1,1,7],
  q:[3,3,2,3,3,2,4,3,2,2,3,2,2,4,2,2,1,2,1,1,4]
};
const VAR_T = {
  i:[60,65,70,62.5,67.5,72.5,50,65,70,75,67.5,72.5,77.5,50,70,75,80,75,80,85,50],
  r:[7,6,5,7,6,5,8,6,5,4,6,5,4,8,5,4,3,4,3,2,8],
  q:[4,4,3,4,4,3,5,4,3,3,4,3,3,5,3,3,2,3,2,2,5]
};
const OPTS = {
  sq:["Front Squat","Paused Squat","High Bar Squat","Beltless Squat","Wider Stance Squat","Narrower Stance Squat","Box Squat","Pin Squat","Half Squat","Good Morning","Squat With Slow Eccentric","Leg Press","Beinbeuger"],
  bn:["Close Grip Bench","Long Pause Bench","Spoto Press","Incline Press","Wider Grip Bench","Board Press","Pin Press","Slingshot Bench","Bench With Feet Up","Bench With Slow Eccentric","DB Bench"],
  dl:["Sumo Deadlift","Conventional Deadlift","Block Pull","Rack Pull","Deficit Deadlift","Romanian Deadlift","Stiff Leg Deadlift","Snatch Grip Deadlift","Trap Bar Deadlift","Cleans"],
  oh:["Push Press","Behind The Neck OHP","Seated OHP","Incline Press","DB OHP"],
  back:["Barbell rows","Machine Rows","Lat Pull down","Pull-ups","Chin-ups","Neutral grip pull-ups","Pull-downs"],
  acc:["Face Pulls","Reverse Flys","Seitheben","Bizeps Curls","Hammer Curls","Trizeps Pushdown","Overhead Trizeps Extension","Dips","Liegestütze","Bulgarian Split Squat","Ausfallschritte","Step-ups","Hip Thrust","Nordic Hamstring Curls","Beinstrecker","Wadenheben","Copenhagen Plank","Adduktoren-Maschine","Abduktoren-Maschine","Plank","Pallof Press","Hanging Leg Raises","Ab Wheel","Außenrotation (Kabel/Band)","Farmer's Walk"]
};
const ACC_GROUPS = [["Zubehör","acc"],["Rücken","back"],["Squat-Varianten","sq"],["Bench-Varianten","bn"],["Deadlift-Varianten","dl"],["OHP-Varianten","oh"]];
const LOWER_OPTS = [1,2,3,4,5,6,7,8], UPPER_OPTS = [2,3,4,5,6,7,8,9,10,11,12];
const INC_OPTS = [0.0025,0.005,0.0075,0.01,0.0125,0.015,0.0175,0.02,0.025,0.03,0.04,0.05];
const DEC_OPTS = [-0.10,-0.075,-0.05,-0.04,-0.03,-0.02,-0.01];
const ROUND_OPTS = [1,2,2.5,5];
/* Slots = Zeilen aus Quick Setup; "group" bestimmt die Auswahlliste der Variation */
const SLOT_META = {
  squat:{label:"Squat",group:null,type:"main"}, bench:{label:"Bench Press",group:null,type:"main"},
  deadlift:{label:"Deadlift",group:null,type:"main"}, ohp:{label:"OHP",group:null,type:"main"},
  sq1:{label:"Squat auxiliary 1",group:"sq",type:"var"}, sq2:{label:"Squat auxiliary 2",group:"sq",type:"var"},
  bn1:{label:"Bench auxiliary 1",group:"bn",type:"var"}, bn2:{label:"Bench auxiliary 2",group:"bn",type:"var"},
  dl1:{label:"Deadlift auxiliary",group:"dl",type:"var"}, oh1:{label:"OHP auxiliary",group:"oh",type:"var"}
};
/* Tag-Aufbau aus Blatt "3x" */
const DAY_LIFTS = [["squat","dl1","bn2"],["bench","ohp","sq1"],["deadlift","bn1","sq2","oh1"]];
/* Deload-Wochen: 5 Wdh., kein RIR-Cutoff, TM danach unverändert */
const DELOAD = new Set([7,14,21]);
const isDeload = w => DELOAD.has(w);

function tmpl(type){ const t = type === "main" ? MAIN_T : VAR_T; return t.i.map((x,k) => ({i:x, r:t.r[k], q:t.q[k]})); }
function slot(name,max,lower,upper,type){ return {name, max, pct:0.9, lower, upper, inc:0.02, dec:-0.05, weeks:tmpl(type)}; }
/* Startzustand = Stand des Sheets vom 08.10.2026 */
function planDefaultState(){
  return {
    v:1, rounding:2.5,
    customOpts:{sq:[],bn:[],dl:[],oh:[],back:[],acc:[]},
    restT:{main:180, var:150, acc:90},
    slots:{
      squat:slot("Squat",145,4,6,"main"), bench:slot("Bench Press",110,5,8,"main"),
      deadlift:slot("Deadlift",190,3,4,"main"), ohp:slot("OHP",60,4,6,"main"),
      sq1:slot("Front Squat",110,3,4,"var"), sq2:slot("Beinbeuger",80,6,8,"var"),
      bn1:slot("Close Grip Bench",100,5,6,"var"), bn2:slot("Incline Press",80,3,5,"var"),
      dl1:slot("Cleans",90,4,6,"var"), oh1:slot("Push Press",80,4,5,"var")
    },
    dayNames:[
      {back:"Machine Rows",acc:[{id:"acc0",name:""},{id:"acc1",name:""},{id:"acc2",name:""}]},
      {back:"Lat Pull down",acc:[{id:"acc0",name:""},{id:"acc1",name:""},{id:"acc2",name:""}]},
      {back:"",acc:[{id:"acc0",name:""},{id:"acc1",name:""},{id:"acc2",name:""}]}
    ],
    log:{1:{squat:{single:130,sets:4}, dl1:{single:80,sets:5}, bn2:{single:75,sets:4}, d0_back:{weight:60,reps:10,rir:1,sets:3}}},
    done:{"1-0":true}
  };
}

/* ---------- Berechnungen (identisch zu den Sheet-Formeln) ---------- */
const _tm = new Map();
function rng(key, w){ const s = S.slots[key]; return capRange(Number(s.lower), Number(s.upper), w, 1); }
/* TM vor dem Single der Woche (Startwert aus Vorwoche bzw. Max) */
function tmBase(key, w){
  const s = S.slots[key];
  if (w === 1) return Number(s.max) || 0;
  let t = tm(key, w - 1);
  const prev = getL(w - 1, key);
  if (!isDeload(w - 1) && has(prev.sets)) {
    const n = Number(prev.sets), r = rng(key, w - 1);
    if (n > r.hi) t = t * (1 + s.inc); else if (n < r.lo) t = t * (1 + s.dec);
  }
  return t;
}
/* TM Woche n: =IF(single="", IF(Sätze(n-1)<>"", IF(Sätze>obere,TM*(1+Erh.),IF(Sätze<untere,TM*(1+Senk.),TM)),TM), single/%) */
function tm(key, w){
  const ck = key + "|" + w; if (_tm.has(ck)) return _tm.get(ck);
  const l = getL(w, key), t = has(l.single) ? Number(l.single) / S.slots[key].pct : tmBase(key, w);
  _tm.set(ck, t); return t;
}
function presc(key, w){
  const s = S.slots[key], wk = s.weeks[w - 1], t = tm(key, w), dl = isDeload(w);
  return {tm:t, weight:mround(t * wk.i / 100, S.rounding), reps:dl ? 5 : wk.r, rir:dl ? null : wk.q, int:wk.i, deload:dl};
}
function singleTarget(key, w){ return mround(tmBase(key, w) * S.slots[key].pct, S.rounding); }
function nextChange(key, w){
  const s = S.slots[key], l = getL(w, key);
  if (!has(l.sets)) return null;
  if (isDeload(w)) return {cls:"keep", txt:"Deload – TM bleibt unverändert"};
  const n = Number(l.sets), r = rng(key, w);
  if (n > r.hi) return {cls:"up", txt:`${n} Sätze, mehr als ${r.hi} → TM nächste Woche +${fmtPct(s.inc)}`};
  if (n < r.lo) return {cls:"down", txt:`${n} Sätze, weniger als ${r.lo} → TM nächste Woche ${fmtPct(s.dec)}`};
  return {cls:"keep", txt:`${n} Sätze im Zielbereich → TM bleibt`};
}
/* Rücken/Zubehör: leere Felder übernehmen den Wert der Vorwoche (=B10 usw. im Sheet) */
function carried(key, field, w){
  for (let k = w; k >= 1; k--) { const l = getL(k, key); if (has(l[field])) return {v:l[field], own:k === w}; }
  return {v:"", own:false};
}
/* wie carried, berücksichtigt aber auch pro Satz eingetragene Werte der Vorwochen */
function freeCarry(key, field, arr, w){
  for (let k = w; k >= 1; k--) {
    const l = getL(k, key);
    if (k < w && Array.isArray(l[arr])) { for (let i = l[arr].length - 1; i >= 0; i--) if (has(l[arr][i])) return Number(l[arr][i]); }
    if (has(l[field])) return Number(l[field]);
  }
  return null;
}

/* ---------- Übungs-Bausteine ---------- */
function optionList(group, current){
  const base = [...OPTS[group], ...(S.customOpts[group] || [])];
  if (has(current) && !base.includes(current)) base.push(current);
  return base.map(o => `<option${o === current ? " selected" : ""}>${esc(o)}</option>`).join("") + `<option value="__new">＋ Eigene Übung …</option>`;
}
function accOptionList(current){
  let h = ""; const seen = new Set(), custom = S.customOpts.acc || [];
  if (custom.length) h += `<optgroup label="Eigene">` + custom.map(o => { seen.add(o); return `<option${o === current ? " selected" : ""}>${esc(o)}</option>`; }).join("") + `</optgroup>`;
  ACC_GROUPS.forEach(([label, g]) => {
    const list = [...OPTS[g], ...(g !== "acc" ? (S.customOpts[g] || []) : [])].filter(o => !seen.has(o));
    list.forEach(o => seen.add(o));
    h += `<optgroup label="${label}">` + list.map(o => `<option${o === current ? " selected" : ""}>${esc(o)}</option>`).join("") + `</optgroup>`;
  });
  if (has(current) && !seen.has(current)) h = `<option selected>${esc(current)}</option>` + h;
  return h + `<option value="__new">＋ Eigene Übung …</option>`;
}
function liftItem(key, w){
  const s = S.slots[key], meta = SLOT_META[key], p = presc(key, w), l = getL(w, key), r = rng(key, w);
  const base = tmBase(key, w), target = singleTarget(key, w);
  let info;
  if (has(l.single)) {
    const diff = (p.tm / base - 1) * 100, cls = diff > .05 ? "up" : diff < -.05 ? "down" : "keep";
    info = `<div class="prog ${cls}">Neuer TM ${fmtTM(p.tm)} kg (${diff >= 0 ? "+" : ""}${diff.toLocaleString("de-DE", {maximumFractionDigits:1})} %) → Arbeitsgewicht ${fmtKg(p.weight)} kg</div>`;
  } else info = `<p class="hint" style="margin-top:8px">Hocharbeiten bis zu einem Single, bei dem noch 2 Wdh. drin wären (RPE 8). Das Gewicht eintragen – TM und Arbeitsgewicht passen sich für heute an.</p>`;
  return {
    key, sec:"Hauptprogramm", name:s.name, mode:"reps",
    w:has(l.adj) ? Number(l.adj) : p.weight, w0:p.weight, reps:p.reps,
    adj:{field:"adj", note:"Nur heute geändert, TM bleibt"},
    range:p.deload ? {lo:r.lo, hi:r.hi, max:r.hi, cap:r.cap} : r, deload:p.deload,
    rest:Number(S.restT[meta.type]) || 0, sync:"sets", warm:true,
    chips:[p.deload ? `<span class="chip"><b>Deload</b> · kein RIR-Cutoff</span>` : `<span class="chip">RIR-Cutoff <b>${p.rir}</b></span>`,
      `<span class="chip"><b>${fmtKg(p.int)} %</b> vom TM</span>`, `<span class="chip">TM <b>${fmtTM(p.tm)}</b></span>`],
    rowsLabel:"Arbeitssätze", rowsHint:p.deload ? `${r.lo}–${r.hi} lockere Sätze` : `Ziel ${r.lo}${r.hi > r.lo ? "–" + r.hi : ""} · Stopp an der RIR-Grenze`,
    before:`<div class="glabel">Single @8<span>erwartet ca. ${fmtKg(target)} kg</span></div>
      <div class="single-row"><div class="f"><input type="number" inputmode="decimal" step="any" data-k="${key}" data-f="single" data-fid="sg:${key}" value="${esc(l.single ?? "")}" placeholder="z. B. ${fmtKg(target)}" aria-label="Single @8 in kg"></div><span class="unit">kg</span>
      ${has(l.single) ? `<button class="icon-btn" data-act="clr" data-key="${key}" data-f="single" aria-label="Single löschen">✕</button>` : ""}</div>${info}`,
    fb:nextChange(key, w),
    nameEdit:meta.group ? `<label class="sr-only" for="sn-${key}">Variation für ${esc(meta.label)}</label><select class="namesel" id="sn-${key}" data-slotname="${key}">${optionList(meta.group, s.name)}</select>` : null,
    extra:has(l.single) ? [{w:Number(l.single), r:1, label:"Single @8"}] : [],
    started:x => has(x.single)
  };
}
function freeItem(key, w, kind, d, acc){
  const l = getL(w, key), name = kind === "back" ? S.dayNames[d].back : acc.name;
  const cq = carried(key, "rir", w), cg = carried(key, "goal", w), cw = carried(key, "weight", w), cr = carried(key, "reps", w);
  let prevSets = 0; for (let k = w - 1; k >= 1 && !prevSets; k--) prevSets = Number(getL(k, key).sets) || 0;
  const fld = (f, label, type, c) => `<div class="f"><label for="fv-${key}-${f}">${label}</label><input id="fv-${key}-${f}" type="${type}"${type === "number" ? ' inputmode="decimal" step="any"' : ""} data-k="${key}" data-f="${f}" value="${c.own ? esc(c.v) : ""}" placeholder="${!c.own && has(c.v) ? esc(c.v) : "–"}"></div>`;
  const sel = kind === "back"
    ? `<label class="sr-only" for="dn-${key}">Rücken-Übung</label><select class="namesel" id="dn-${key}" data-dayname="${d}" data-kind="back"><option value=""${has(name) ? "" : " selected"}>Rücken-Übung wählen …</option>${optionList("back", name)}</select>`
    : `<label class="sr-only" for="dn-${key}">Zubehör-Übung</label><select class="namesel" id="dn-${key}" data-dayname="${d}" data-kind="acc" data-id="${acc.id}"><option value=""${has(name) ? "" : " selected"}>Übung wählen …</option>${accOptionList(name)}</select>`;
  return {
    key, sec:kind === "back" ? "Rücken" : "Zubehör", name:has(name) ? name : (kind === "back" ? "Rücken-Übung wählen" : "Zubehör wählen"),
    mode:"reps", w:freeCarry(key, "weight", "sw", w), reps:freeCarry(key, "reps", "sr", w), bw:true,
    rows:parseInt(cg.v, 10) || prevSets || 3, rest:Number(S.restT.acc) || 0, sync:"sets", warm:false,
    chips:has(cq.v) ? [`<span class="chip">RIR <b>${esc(cq.v)}</b></span>`] : [],
    nameEdit:sel,
    after:`<details class="more" data-did="vg:${key}"${[cw, cr, cq, cg].some(c => c.own) ? " open" : ""}><summary>Vorgabe für diese Übung</summary><div><div class="grid4">${fld("weight", "kg", "number", cw)}${fld("reps", "Wdh.", "number", cr)}${fld("rir", "RIR", "number", cq)}${fld("goal", "Sätze", "text", cg)}</div>
      <p class="hint" style="margin-top:8px">Leere Felder übernehmen den Wert der Vorwoche. Abweichungen einzelner Sätze trägst du oben direkt in der Satz-Zeile ein.</p></div></details>`
  };
}
function planItems(w, d){
  const arr = DAY_LIFTS[d].map(k => liftItem(k, w));
  arr.push(freeItem(`d${d}_back`, w, "back", d));
  S.dayNames[d].acc.forEach(a => {
    const key = `d${d}_${a.id}`; let used = has(a.name);
    for (let k = 1; k <= w && !used; k++) if (Object.keys(getL(k, key)).length) used = true;
    if (used) arr.push(freeItem(key, w, "acc", d, a));
  });
  return arr;
}

/* ---------- Fortschritt & Setup ---------- */
function planProgress(){
  const keys = Object.keys(S.slots), cur = nextSession(), last = cur.finished ? PLAN.weeks : cur.week;
  let h = `<div class="sec"><h2>Trainingsmax der Hauptübungen</h2></div>`;
  ["squat","bench","deadlift","ohp"].forEach(k => {
    const start = Number(S.slots[k].max) || tm(k, 1), now = tm(k, last), diff = (now / start - 1) * 100, cls = diff > .05 ? "up" : diff < -.05 ? "down" : "keep";
    const pts = []; for (let w = 1; w <= last; w++) pts.push({x:w, v:tm(k, w), mark:has(getL(w, k).single), tip:has(getL(w, k).single) ? "Single @8" : ""});
    h += `<div class="card chart-card"><div class="top"><span class="cname">${esc(S.slots[k].name)}</span><span class="delta ${cls}">${diff >= 0 ? "+" : ""}${diff.toLocaleString("de-DE", {maximumFractionDigits:1})} % seit Start</span></div>
      <div class="big">${fmtTM(now)}<small> kg TM</small></div><p class="hint">Start-Max ${fmtTM(start)} kg · Ring = Woche mit Single @8 · Balken = Deload</p>
      ${lineChart(pts, {bands:[7,14,21], label:`Trainingsmax ${S.slots[k].name}: von ${fmtTM(start)} auf ${fmtTM(now)} kg`})}</div>`;
  });
  const tbl = cell => { let t = `<div class="tbl-scroll"><table class="week-table"><thead><tr><th>Übung</th>`; for (let w = 1; w <= PLAN.weeks; w++) t += `<th${w === last ? ' style="color:var(--accent)"' : ""}>W${w}</th>`; t += `</tr></thead><tbody>`; keys.forEach(k => { t += `<tr><td><b>${esc(S.slots[k].name)}</b></td>`; for (let w = 1; w <= PLAN.weeks; w++) t += `<td>${cell(k, w)}</td>`; t += `</tr>`; }); return t + `</tbody></table></div>`; };
  h += `<div class="sec"><h2>Tabellen</h2></div><div class="card"><details class="more" data-did="t1" style="margin:0;border:0"><summary>Arbeitsgewichte aller Wochen</summary><div>${tbl((k, w) => { const p = presc(k, w); return `${fmtKg(p.weight)}<small>×${p.reps}</small>`; })}</div></details>
    <details class="more" data-did="t2"><summary>Trainingsmax aller Wochen</summary><div>${tbl((k, w) => { const l = getL(w, k); return fmtTM(tm(k, w)) + (has(l.sets) ? `<small>${l.sets} S.</small>` : ""); })}</div></details></div>`;
  return h;
}
function numSel(attrs, opts, cur, fmt){ return `<select ${attrs} data-num="1">` + opts.map(o => `<option value="${o}"${Number(o) === Number(cur) ? " selected" : ""}>${fmt ? fmt(o) : o}</option>`).join("") + `</select>`; }
function planSetup(){
  const restOpts = [0,60,90,120,150,180,210,240,300], rf = o => o ? fmtSec(o) + " min" : "kein Timer";
  let h = `<div class="sec"><h2>Allgemein</h2></div><div class="card"><div class="grid2">
      <div class="f"><label for="ps-round">Rundung (kg)</label>${numSel('id="ps-round" data-set="rounding"', ROUND_OPTS, S.rounding, o => String(o).replace(".", ","))}</div>
      <div class="f"><label for="ps-rm">Pause Hauptübungen</label>${numSel('id="ps-rm" data-set="restT.main"', restOpts, S.restT.main, rf)}</div>
      <div class="f"><label for="ps-rv">Pause Variationen</label>${numSel('id="ps-rv" data-set="restT.var"', restOpts, S.restT.var, rf)}</div>
      <div class="f"><label for="ps-ra">Pause Rücken/Zubehör</label>${numSel('id="ps-ra" data-set="restT.acc"', restOpts, S.restT.acc, rf)}</div>
    </div></div><div class="sec"><h2>Übungen, Maxes und Progression</h2></div>`;
  Object.keys(S.slots).forEach(k => {
    const s = S.slots[k], m = SLOT_META[k];
    h += `<details class="card fold" data-did="slot:${k}"><summary><span><b>${esc(s.name)}</b><small>${m.group ? m.label + " · " : ""}Max ${fmtKg(Number(s.max))} kg · TM aktuell ${fmtTM(tm(k, pw()))}</small></span></summary>
      ${m.group ? `<div class="f" style="margin-bottom:8px"><label for="ss-${k}">Variation</label><select class="namesel" id="ss-${k}" data-slotname="${k}">${optionList(m.group, s.name)}</select></div>` : ""}
      <div class="grid2">
        <div class="f"><label for="sm-${k}">Max (kg)</label><input id="sm-${k}" type="number" inputmode="decimal" step="any" data-set="slots.${k}.max" value="${s.max}"></div>
        <div class="f"><label for="sp-${k}">Single @8 in %</label><input id="sp-${k}" type="number" inputmode="decimal" step="any" data-set="slots.${k}.pct" data-pct="1" value="${Math.round(s.pct * 1000) / 10}"></div>
      </div>
      <details class="more" data-did="sz:${k}"><summary>Satzziel und TM-Anpassung</summary><div><div class="grid2">
        <div class="f"><label for="sl-${k}">Sätze, untere Grenze</label>${numSel(`id="sl-${k}" data-set="slots.${k}.lower"`, LOWER_OPTS, s.lower)}</div>
        <div class="f"><label for="su-${k}">Sätze, obere Grenze</label>${numSel(`id="su-${k}" data-set="slots.${k}.upper"`, UPPER_OPTS, s.upper)}</div>
        <div class="f"><label for="si-${k}">Über dem Bereich: TM</label>${numSel(`id="si-${k}" data-set="slots.${k}.inc"`, INC_OPTS, s.inc, o => "+" + fmtPct(o))}</div>
        <div class="f"><label for="sd-${k}">Unter dem Bereich: TM</label>${numSel(`id="sd-${k}" data-set="slots.${k}.dec"`, DEC_OPTS, s.dec, o => fmtPct(o))}</div>
      </div></div></details>
      <details class="more" data-did="wp:${k}"><summary>Wochenplan (Intensität, Wdh., RIR)</summary><div><p class="hint" style="margin-bottom:8px">In Deload-Wochen gelten wie im Sheet fest 5 Wdh. ohne RIR-Cutoff; nur die Intensität zählt.</p>
        <table class="prog-t"><thead><tr><th>W</th><th>% TM</th><th>Wdh.</th><th>RIR</th></tr></thead><tbody>
        ${s.weeks.map((wk, i) => `<tr><td>${i + 1}${isDeload(i + 1) ? " D" : ""}</td>
          <td><input type="number" inputmode="decimal" step="any" data-set="slots.${k}.weeks.${i}.i" value="${wk.i}" aria-label="Woche ${i + 1}: Prozent vom TM"></td>
          <td><input type="number" inputmode="numeric" data-set="slots.${k}.weeks.${i}.r" value="${wk.r}" aria-label="Woche ${i + 1}: Wiederholungen"></td>
          <td><input type="number" inputmode="numeric" data-set="slots.${k}.weeks.${i}.q" value="${wk.q}" aria-label="Woche ${i + 1}: RIR"></td></tr>`).join("")}
        </tbody></table></div></details></details>`;
  });
  return h;
}
function pickName(t, group, apply){
  const v = t.value;
  if (v !== "__new") { apply(v); save(); render(); return; }
  askText("Eigene Übung", "Name der Übung", name => { if (!S.customOpts[group].includes(name)) S.customOpts[group].push(name); apply(name); save(); render(); }, () => render());
}

const PLAN = {
  key:"kraftplan3x.v1", file:"kraftplan", name:"Kraftplan · SBS 3×", weeks:21, accent:"lime", capDefault:0, start:null, deloadNote:true,
  days:[{short:"T1", title:"Tag 1", wd:0}, {short:"T2", title:"Tag 2", wd:2}, {short:"T3", title:"Tag 3", wd:4}],
  deload:isDeload, step:() => Number(S.rounding) || 2.5,
  defaultState:planDefaultState, clearCache:() => _tm.clear(), items:planItems,
  weekTag:w => isDeload(w) ? "Deload" : "Block " + Math.ceil(w / 7),
  trainTop:(w, d) => (isDeload(w) ? `<div class="banner">Deload-Woche: 5 Wdh. ohne RIR-Cutoff, das Trainingsmax bleibt danach unverändert.</div>` : "")
    + (w === 20 ? `<div class="banner">Tipp aus der Anleitung: Sind 95 % in Woche 20 zu schwer, arbeite dich stattdessen zu einem sicheren, schweren Single hoch.</div>` : ""),
  progressHTML:planProgress, setupHTML:planSetup,
  suggest:() => [...new Set([].concat(...Object.values(OPTS), ...Object.values(S.customOpts)))],
  migrate(S){
    if (!S.customOpts) S.customOpts = {sq:[],bn:[],dl:[],oh:[],back:[],acc:[]};
    ["sq","bn","dl","oh","back","acc"].forEach(g => { if (!S.customOpts[g]) S.customOpts[g] = []; });
    if (!S.restT) S.restT = {main:180, var:150, acc:90};
    S.dayNames.forEach(dn => { dn.acc = (dn.acc || []).map((a, i) => typeof a === "string" ? {id:"acc" + i, name:a} : a); });
    /* Woche 1 · Tag 1 stammt aus dem Sheet (08.10.2026) */
    if (S.done["1-0"] && !S.doneAt["1-0"] && !(S.summaries["1-0"] && S.summaries["1-0"].end)) S.doneAt["1-0"] = "2026-10-08";
    /* Zusammenfassungen der Vorversion in das neue Format bringen */
    Object.values(S.summaries || {}).forEach(sm => {
      if (!sm.title) sm.title = "Tag " + (sm.d + 1);
      if (Array.isArray(sm.next)) sm.next = sm.next.map(x => x.c ? {n:x.n, cls:x.c.cls, txt:x.c.txt} : x);
    });
  },
  onSet(path, t){ if (t.dataset.pct) setDeep(S, path, Number(t.value) / 100); },
  onChange(t){
    if (t.dataset.slotname) { const key = t.dataset.slotname; pickName(t, SLOT_META[key].group, v => { S.slots[key].name = v; }); return true; }
    if (t.dataset.dayname !== undefined) {
      const d = Number(t.dataset.dayname);
      if (t.dataset.kind === "back") pickName(t, "back", v => { S.dayNames[d].back = v; });
      else pickName(t, "acc", v => { const a = S.dayNames[d].acc.find(x => x.id === t.dataset.id); if (a) a.name = v; });
      return true;
    }
    return false;
  }
};
