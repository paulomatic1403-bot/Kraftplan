#!/usr/bin/env python3
"""Baut ../index.html (eine einzige Datei) aus Kern + Plan.  Aufruf:  python3 src/build.py
core-*.js, core.css und shell.html sind in den Repos "Kraftplan" und "lotti-strength" identisch;
nur plan.js und die Angaben in APP unterscheiden sich."""
import re, json, pathlib
SRC = pathlib.Path(__file__).parent; OUT = SRC.parent
APP = {"title": "Kraftplan · SBS 3×", "short": "Kraftplan", "letter": "K"}
rd = lambda n: (SRC / n).read_text(encoding="utf-8")
icons = dict(re.findall(r"^  (\w+): '(<svg.*?</svg>)',?$", rd("core-a.js"), re.M))
SW = """/* Offline-Unterstützung: Netz zuerst, bei Funkloch die zuletzt geladene Version */
const C = "kraftplan-v2";
self.addEventListener("install", e => { self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r, {cache: "no-cache"}).then(res => { if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r, {ignoreSearch: true}).then(m => m || caches.match("./"))));
});
"""
js = "\n".join([rd("core-a.js"), rd("plan.js"), rd("core-b.js"), rd("core-c.js"), rd("core-d.js")])
html = rd("shell.html").replace("{{TITLE}}", APP["title"]).replace("{{SHORT}}", APP["short"]).replace("{{CSS}}", rd("core.css")).replace("{{JS}}", js)
for k, v in {"I_TRAIN": "train", "I_CAL": "cal", "I_CHART": "chart", "I_COG": "cog"}.items():
    html = html.replace("{{%s}}" % k, icons[v])
(OUT / "index.html").write_text(html, encoding="utf-8")
(OUT / "sw.js").write_text(SW, encoding="utf-8")
(OUT / "manifest.webmanifest").write_text(json.dumps({
    "name": APP["title"], "short_name": APP["short"], "start_url": "./", "scope": "./", "display": "standalone", "lang": "de",
    "background_color": "#09090b", "theme_color": "#09090b",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}, {"src": "icon.svg", "sizes": "any", "type": "image/svg+xml"}]
}, ensure_ascii=False, indent=1), encoding="utf-8")
print("gebaut:", OUT / "index.html", len(html), "Bytes")
