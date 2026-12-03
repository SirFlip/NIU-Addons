# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Was das Repo ist

Userscript-Portierung der Chrome-Extension „NIU's little helper“ (Wiener Rotes Kreuz, internes System NIU).
Upstream: https://github.com/geraldbaeck/NIUsLittleHelper (Unlicense). Verweise auf das Original und die Lizenz
in README, `build.py`-Header und Release-Notizen müssen erhalten bleiben.

NIU wird schrittweise abgelöst. Der große Rückbau (Dienstplan, Ambulanzen, Dienststatistik, Kursanmeldung,
Word-Vorlagen, Mitarbeiter Neu, Confluence) ist mit 0.59.0 umgesetzt. `FUNKTIONEN.md` beschreibt den aktuellen
Stand: alle Funktionen mit IDs (H1, K2, P8 …), Zustand, Datenquellen; Abschnitt 8 listet, was seit 0.58 entfernt
wurde, Abschnitt 9 die offenen Punkte. Nach Änderungen an Funktionen die Datei mitpflegen. Das alte Inventar mit
Entscheidungsspalte: `git show v0.58.3.3:FUNKTIONEN.md`.

## Befehle

```bash
python3 build.py                 # -> dist/niu-little-helper.user.js + niu-little-helper.meta.js
python3 build.py --test          # -> test/build-test.user.js (mit Test-Hook, nicht ausliefern)
```

Tests (Node ist unter `C:\Program Files\nodejs` installiert, in Git Bash ggf. `export PATH="$PATH:/c/Program Files/nodejs"`;
einmalig `cd test && npm i jsdom@24 fake-indexeddb@5`):

```bash
python3 build.py --test && cd test && node smoke.js && node behaviour.js && node lvstatistic.js
```

- `smoke.js`: lädt den Test-Build in jsdom für ~20 NIU-URLs, prüft welche Module starten, welche Bibliotheks-Globals
  ankommen und je Seite konkrete DOM-Ergebnisse (Fixtures in `test/fixtures/pages.js`, ohne Personendaten).
  Einzelnen Fall prüfen: das `cases`-Array in der Datei kürzen, es gibt keinen Filter-Parameter.
- `behaviour.js`: Filter „nur Zxxx“ (auch mit 3000 Einträgen), Einstellungsseite, Storage-Shim, `NIU_BASE`, gemerkte Sortierung der Dokumentenliste,
  Helfer aus staff-lib (`runWithLimit`, `kommandoLinks`, `parseEmployeeDataSheet`, `encodeLatin1`).
- `lvstatistic.js`: Gruppierung der LV-Statistik gegen `test/fixtures/lvstatistic.js` (echte, namenlose Tabelle).
- `exports-scan.js`: zeigt, welche Globals jede Bibliothek anlegt; Grundlage für `EXPORTS` in `build.py`, wenn eine Bibliothek dazukommt oder wegfällt.

Release: `US_REVISION` in `build.py` hochzählen (sonst erkennen Tampermonkey/Userscripts kein Update), bauen, testen,
committen, Tag `v<extension-version>.<revision>`; für eine neue Extension-Version die `version` in `extension/manifest.json`
anheben und `US_REVISION = 0` setzen (Version ist dann z. B. `0.60.0`, Tag `v0.60.0`). Dann

```bash
gh release create vX.Y.Z.N dist/niu-little-helper.user.js dist/niu-little-helper.meta.js --title "..." --notes "..."
```

`@updateURL`/`@downloadURL` zeigen fest auf `releases/latest/download/…` von SirFlip/NIU-Addons.

CI: `.github/workflows/ci.yml` baut bei jedem Push, prüft, dass `dist/` zum Quellstand passt, und lässt die drei Tests laufen.

## Architektur

**Quelle der Wahrheit ist `extension/`** (Original-Extension, Manifest V2). `build.py` liest `extension/manifest.json`
und erzeugt daraus eine einzige Datei; die Extension selbst wird nicht mehr ausgeliefert (in Chrome nicht mehr installierbar).
Änderungen an Features gehören nach `extension/src/content_scripts/`, nie nach `dist/`.

Aufbau der gebauten Datei (alles in einer IIFE, gemeinsamer Scope wie bei Content-Scripts):

1. `userscript/shim.js`: ersetzt `chrome.storage.sync` (→ `GM.getValue/setValue`, Fallback localStorage),
   `chrome.extension.getURL` (→ eingebettete `data:`-URIs bzw. eigenes Schema `niuhelper-res:` mit jQuery-Transport),
   definiert `NIU_BASE` (aktueller Host, weil Userscripts nicht cross-origin dürfen) und `NIU_SETTINGS_URL`.
2. `SHARED` (definitions.js, lib/var.js, lib/lib.js, lib/staff-lib.js): immer im Scope, egal welche Seite.
3. `__LIBS`: jede Fremdbibliothek aus `extension/js/` in eine Funktion gewickelt, wird erst ausgeführt, wenn die
   Seite sie laut Manifest braucht; die Globals aus `EXPORTS` werden danach in den gemeinsamen Scope übernommen (`__adopt`).
4. `__SCRIPTS`: jedes Content-Script als Funktion.
5. `__ENTRIES` + Dispatcher: Manifest-`matches` werden zu Regexen (`*`-Host wird bewusst auf `niu`/`niu.wrk.at`
   eingeschränkt, Pfade case-insensitiv wegen IIS). `EXTRA_ENTRIES` hängt die nur im Userscript existierenden Module aus
   `userscript/` an (Einstellungsseite `Header.aspx#niu-helper-settings`, Settings-Link, „nur 8xxx“).

`patch_source()` in `build.py` schreibt in `staff-lib.js` alle `"https://niu.wrk.at/` auf `NIU_BASE + "/` um und
**bricht ab, wenn es nicht exakt 7 Vorkommen sind**. Wer Funktionen aus staff-lib entfernt, muss den Zähler anpassen.
`lib.js` hat eine weitere feste `niu.wrk.at`-URL (shortemployee), die nicht gepatcht wird.

NIU ist ein Frameset (`/Kripo/`): Frames `header` (Header.aspx), `menu` (menu.aspx, Dynatree-Sidebar) und `main`.
`menu.js` greift über `unsafeWindow.jQuery` auf die Dynatree-API der Seite zu (Header `@grant unsafeWindow`); das
gebündelte jQuery kennt das Plugin nicht.

Die Content-Scripts sind jQuery-Code, der NIU-Seiten (ASP.NET WebForms) per DOM-Scraping erweitert. `staff-lib.js`
kapselt die NIU-Abfragen (GET + simulierte Postbacks mit gescrapten `__EVENTVALIDATION`-Tokens) hinter einem
PouchDB-Cache (`getFromCache`, DB `niuhelperdb1`, 24 h). Cache-Nutzer sind `EmployeeDump.js` (Liste/Ausdruck,
größtes Modul) und die beiden Memo-Scripts. Gemeinsame Helfer dort: `kommandoLinks` (Deep-Links je Mitarbeiter,
nutzt `niuBase()`), `runWithLimit` (gedrosselte parallele Abfragen). Einzige schreibende Funktion ist `writeMemo` (Sammel-Memo in EmployeeDump).
Das Menü „Funktionen“ in EmployeeDump ist reines CSS (`src/css/style.css`, `webcontent/employee_dump_menu.html`);
jQuery UI gibt es nicht mehr. `NIU_BASE` existiert nur im Userscript-Shim, Code, der es nutzt, braucht einen Fallback.

`userscript/nur8xxx.js` baut das Mitarbeiter-Dropdown (Kommando-Seite: ~3000 Optionen) **abgehängt** per innerHTML um.
Im sichtbaren Select berechnet Firefox je eingefügter Option Zustand und Stil neu, das fror die Seite ein (Profil:
98 % in `set Element.innerHTML`). Nicht auf Option-für-Option-Umbau zurückfallen.

## Repo-spezifische Regeln

- Keine NIU-Seitendumps mit Kollegennamen, Dienstnummern oder Kontaktdaten einchecken; neue Test-Fixtures vorher
  anonymisieren oder nachfragen. Die vorhandene Fixture und die Commit-Identität wurden geprüft und sind freigegeben.
- `dist/` ist eingecheckt und muss zum Stand von `extension/` + `userscript/` passen: nach Quelländerungen immer neu bauen.
