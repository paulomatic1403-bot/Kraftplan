# Kraftplan

Pauls Trainings-App: SBS Strength Program, 3× pro Woche, 21 Wochen.
Läuft als eine einzige Seite über GitHub Pages; alle Einträge liegen nur im Browser des Geräts.

## Aufbau

- `index.html` – die fertige App (wird gebaut, nicht von Hand bearbeiten)
- `src/plan.js` – der Plan: Übungen, Wochen, Berechnungen aus dem SBS-Sheet
- `src/core-*.js`, `src/core.css`, `src/shell.html` – der App-Kern (Sätze, Timer, Kalender, Setup).
  Der Kern ist identisch mit dem im Repo `lotti-strength`; Änderungen dort bitte auch hier übernehmen.
- `sw.js`, `manifest.webmanifest`, `icon*` – Offline-Betrieb und Start vom Home-Bildschirm

Bauen: `python3 src/build.py`
