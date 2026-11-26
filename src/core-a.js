"use strict";
/* ============================================================
   KERN A – Helfer (identisch in "Kraftplan" und "lotti-strength")
   ============================================================ */
const $ = id => document.getElementById(id);
const has = v => v !== undefined && v !== null && v !== "";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = v => { if (!has(v)) return null; const n = Number(String(v).replace(",", ".")); return isNaN(n) ? null : n; };
/* MROUND wie in Sheets/Excel (.5 wird von 0 weg gerundet) */
function mround(x, m){ if (!m) return x; const q = x / m; return Math.sign(q) * Math.round(Math.abs(q) + 1e-9) * m; }
const fmtKg = x => x === null || x === undefined || isNaN(x) ? "–" : (Math.round(x * 100) / 100).toLocaleString("de-DE", {maximumFractionDigits: 2});
const fmtTM = x => x === null || x === undefined || isNaN(x) ? "–" : x.toLocaleString("de-DE", {minimumFractionDigits: 1, maximumFractionDigits: 1});
const fmtPct = x => (Math.round(x * 10000) / 100).toLocaleString("de-DE") + " %";
const fmtInt = x => Math.round(x).toLocaleString("de-DE");
const fmtSec = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const fmtHold = s => s >= 60 && s % 60 === 0 ? (s / 60) + " min" : s + " s";
function fmtDur(ms, withSec = true){
  const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), sec = t % 60;
  if (!withSec) return h ? `${h} h ${m} min` : `${m} min`;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(sec).padStart(2, "0");
}
/* Datum (immer lokale Zeit, Woche beginnt montags) */
const DAYN = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const DAYL = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const day0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const fromIso = s => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
const monday = d => { const x = day0(d); return addDays(x, -((x.getDay() + 6) % 7)); };
const wdIdx = d => (d.getDay() + 6) % 7;
const dShort = d => d.toLocaleDateString("de-DE", {day: "2-digit", month: "2-digit"});
const dLong = d => d.toLocaleDateString("de-DE", {weekday: "long", day: "numeric", month: "long"});
const today0 = () => day0(new Date());

/* Zustand + Log-Zugriff (log[Woche][Schlüssel] = Einträge einer Übung) */
let S;
function L(w, k){ if (!S.log[w]) S.log[w] = {}; if (!S.log[w][k]) S.log[w][k] = {}; return S.log[w][k]; }
function getL(w, k){ return (S.log[w] && S.log[w][k]) || {}; }

const ICON = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  down: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  play: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>',
  timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5"/></svg>',
  train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5h16M6.5 15l4-4.5 3.5 3 4.5-6.5"/></svg>',
  cog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 12h3M11 12h9M4 17h12M20 17h0"/><circle cx="16" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="18" cy="17" r="2"/></svg>'
};
