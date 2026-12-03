// Dokumentenliste eines Mitarbeiters (Kommando -> Dokumente): Tabelle per Klick auf die Spaltenköpfe sortieren.
// Klickfolge je Spalte: erste Richtung -> umgekehrt -> NIU-Reihenfolge. Die Wahl wird gemerkt und gilt für alle
// Mitarbeiter, weil NIU die Liste nach Ändern, Löschen und Upload neu lädt.
// Die Zeilen werden nur verschoben, nie neu aufgebaut: an ihnen hängen die Postback-Links für Löschen und Ändern.
(function () {
  // Kopftext -> Art der Sortierung und Richtung beim ersten Klick (Datum: neueste zuerst)
  var COLUMNS = {
    'typ': { type: 'text', first: 1 },
    'name': { type: 'text', first: 1 },
    'datum': { type: 'date', first: -1 },
    'bearbeiter': { type: 'text', first: 1 }
  };

  function cellText(cell) {
    return (cell ? cell.textContent : '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  }

  // "6.08.2019 10:36" -> 201908061036; ohne erkennbares Datum null (landet immer am Ende)
  function parseDate(text) {
    var m = /(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(text);
    if (!m) { return null; }
    return ((((+m[3]) * 100 + (+m[2])) * 100 + (+m[1])) * 100 + (+(m[4] || 0))) * 100 + (+(m[5] || 0));
  }

  var table = null, headRow = null;
  var candidates = document.querySelectorAll('table.standard');
  for (var i = 0; i < candidates.length && !table; i++) {
    var first = candidates[i].rows[0];
    if (!first) { continue; }
    var heads = Array.prototype.map.call(first.cells, function (c) { return cellText(c).toLowerCase(); });
    if (heads.indexOf('name') >= 0 && heads.indexOf('datum') >= 0) { table = candidates[i]; headRow = first; }
  }
  if (!table) { return; }

  var body = headRow.parentNode;
  // Datenzeilen in NIU-Reihenfolge; Zeilen mit anderer Zellenzahl bleiben, wo sie sind
  var original = Array.prototype.filter.call(table.rows, function (r) {
    return r !== headRow && r.parentNode === body && r.cells.length === headRow.cells.length;
  });

  var collator = (typeof Intl !== 'undefined' && Intl.Collator)
    ? new Intl.Collator('de', { numeric: true, sensitivity: 'base' })
    : { compare: function (a, b) { return a.localeCompare(b); } };

  var sortable = {}; // Spaltenschlüssel -> { index, th, arrow, def }
  Array.prototype.forEach.call(headRow.cells, function (th, index) {
    var key = cellText(th).toLowerCase();
    if (!COLUMNS[key] || sortable[key]) { return; }
    var arrow = document.createElement('span');
    arrow.className = 'niuSortArrow';
    arrow.style.cssText = 'display:inline-block;width:1em;text-align:left;margin-left:3px;';
    th.appendChild(arrow);
    th.className += ' niuSortable';
    th.style.cursor = 'pointer';
    th.style.userSelect = 'none';
    th.title = 'Klicken zum Sortieren';
    sortable[key] = { index: index, th: th, arrow: arrow, def: COLUMNS[key] };
    th.addEventListener('click', function () { onClick(key); });
  });

  var current = null; // { col, dir } oder null = NIU-Reihenfolge

  function apply(state) {
    var rows = original;
    if (state) {
      var col = sortable[state.col];
      var isDate = col.def.type === 'date';
      var keyed = original.map(function (row, pos) {
        var text = cellText(row.cells[col.index]);
        return { row: row, pos: pos, key: isDate ? parseDate(text) : text };
      });
      keyed.sort(function (a, b) {
        var c;
        if (isDate) {
          if (a.key === null || b.key === null) {
            if (a.key === b.key) { return a.pos - b.pos; }
            return a.key === null ? 1 : -1;
          }
          c = a.key - b.key;
        } else {
          c = collator.compare(a.key, b.key);
        }
        return c ? c * state.dir : a.pos - b.pos; // Gleichstand: NIU-Reihenfolge
      });
      rows = keyed.map(function (k) { return k.row; });
    }
    var frag = document.createDocumentFragment();
    rows.forEach(function (r) { frag.appendChild(r); });
    body.insertBefore(frag, headRow.nextSibling);

    Object.keys(sortable).forEach(function (key) {
      var active = state && state.col === key;
      sortable[key].arrow.textContent = active ? (state.dir > 0 ? '▲' : '▼') : '';
      if (active) { sortable[key].th.setAttribute('aria-sort', state.dir > 0 ? 'ascending' : 'descending'); }
      else { sortable[key].th.removeAttribute('aria-sort'); }
    });
    current = state;
  }

  function onClick(key) {
    var first = sortable[key].def.first;
    var next;
    if (!current || current.col !== key) { next = { col: key, dir: first }; }
    else if (current.dir === first) { next = { col: key, dir: -first }; }
    else { next = null; }
    apply(next);
    var set = {};
    set[STORAGE_KEY_DOCUMENTS_SORT] = next;
    chrome.storage.sync.set(set);
  }

  chrome.storage.sync.get(STORAGE_KEY_DOCUMENTS_SORT, function (items) {
    var saved = items[STORAGE_KEY_DOCUMENTS_SORT];
    if (current || !saved || !sortable[saved.col] || (saved.dir !== 1 && saved.dir !== -1)) { return; }
    apply({ col: saved.col, dir: saved.dir });
  });
})();
