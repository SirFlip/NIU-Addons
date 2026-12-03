// Smoke-Test: lädt das gebaute Userscript in jsdom für mehrere NIU-URLs und prüft,
process.on('unhandledRejection', (r) => { /* Netzwerk-/IndexedDB-Rejections in jsdom */ });
// dass die richtigen Module starten, die Bibliotheken ankommen und nichts wirft.
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const code = fs.readFileSync(__dirname + '/build-test.user.js', 'utf8');
const pages = require('./fixtures/pages.js');

const cases = [
  { url: 'https://niu.wrk.at/Kripo/Header.aspx', html: '<span id="pageTitle">NIU</span><select id="m_ddlEmployee"><option value="1">Huber (8123)</option><option value="2">Maier (7001)</option></select>',
    expectScripts: ['Header.js', 'header-extras.js', 'nur8xxx.js', 'settings.js'], expectGlobals: ['jQuery'],
    check: (w) => [!!w.document.querySelector('#niuHelperSettingsLink'), !!w.document.querySelector('#f8000wrap'), /NIU-Addon \d+\.\d+\.\d+(\.\d+)? ist derzeit aktiv\./.test(w.document.body.innerHTML)] },
  // Entfernte Module: Dienstplan, Ambulanzen, Dienststatistik, Mitarbeiter Neu, Leitstellen-Kopf
  { url: 'http://niu/kripo/Ambulances/AmbulancesEdit.aspx?id=5', html: '<h1>Ambulanz</h1>', expectScripts: ['nur8xxx.js'], expectGlobals: [] },
  { url: 'https://niu.wrk.at/Kripo/DutyRosterNH/DutyRoster.aspx', html: '<table></table>', expectScripts: ['nur8xxx.js'], expectGlobals: [] },
  { url: 'https://niu.wrk.at/Kripo/DutyRoster/EmployeeDutyStatistic.aspx?EmployeeNumberID=1', html: '<table></table>', expectScripts: ['nur8xxx.js'], expectGlobals: [] },
  { url: 'https://niu.wrk.at/Kripo/Employee/newEmployee.aspx', html: '<div id="ctl00_m_Header">h</div>', expectScripts: ['nur8xxx.js'], expectGlobals: [] },
  { url: 'https://niu.wrk.at/Kripo/external/ControlCenterHead.aspx', html: '<select id="m_ddlEmployee"></select>', expectScripts: ['nur8xxx.js'], expectGlobals: [] },
  // Mitarbeiter-Detail: Dekret-Hinweis und Kopierbox, keine Word-Vorlage mehr
  { url: 'https://niu.wrk.at/Kripo/Employee/detailEmployee.aspx?EmployeeNumberID=1',
    html: '<h1>Test (8123)</h1><div id="ctl00_main_m_Employee_m_ccEmployeeMain__employeeMain"></div><input id="ctl00_main_m_Employee_m_ccEmployeeMain__firstName" value="Anna"><input id="ctl00_main_m_Employee_m_ccEmployeeMain__lastName" value="Huber">' +
      '<select id="ctl00_main_m_Employee_m_ccEmployeeMain__professionTitle"><option selected>&lt;Berufstitel&gt;</option></select><select id="ctl00_main_m_Employee_m_ccEmployeeMain__preAcademicTitle"><option selected>&lt;Titel&gt;</option></select><select id="ctl00_main_m_Employee_m_ccEmployeeMain__postAcademicTitle"><option selected>&lt;Titel&gt;</option></select>' +
      '<input id="ctl00_main_m_Employee_m_ccPersonAddress_m_ccAddress0_m_Street" value="Teststraße"><input id="ctl00_main_m_Employee_m_ccPersonAddress_m_ccAddress0_m_StreetNumber" value="1"><input id="ctl00_main_m_Employee_m_ccPersonAddress_m_ccAddress0_m_PostalCode" value="1010"><input id="ctl00_main_m_Employee_m_ccPersonAddress_m_ccAddress0_m_City" value="Wien"><select id="ctl00_main_m_Employee_m_ccPersonAddress_m_ccAddress0_m_Country"><option selected>Österreich</option></select>' +
      '<table id="ctl00_main_m_Employee_m_ccEmployeeExtention_m_Employee"><tr><td>Geburtstag:</td><td><span id="ctl00_main_m_Employee_m_ccEmployeeExtention__birthday"><input id="ctl00_main_m_Employee_m_ccEmployeeExtention__birthday_m_Textbox" type="text" value="' + (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 30); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); })() + '"><img></span></td><td>Ersteintritt:</td><td></td></tr></table>',
    expectScripts: ['detailEmployee.js', 'nur8xxx.js'], expectGlobals: ['PNotify', 'ClipboardJS'],
    check: (w) => [!!w.document.querySelector('#copybox'), /Anna Huber\nTeststraße 1\n1010 Wien\nÖsterreich/.test(w.document.querySelector('#copycontent').value), !w.document.querySelector('#template_box'),
      w.document.querySelector('#ctl00_main_m_Employee_m_ccEmployeeExtention__birthday').nextSibling === w.document.querySelector('#niuAlter')],
    // after laeuft vor check: Alter beim Laden (30), nach Aenderung (39, ein Tag vor dem 40.), ungueltiges Datum (leer)
    after: async (w) => { const inp = w.document.querySelector('#ctl00_main_m_Employee_m_ccEmployeeExtention__birthday_m_Textbox'); const a0 = w.document.querySelector('#niuAlter').textContent;
      const d = new Date(); d.setFullYear(d.getFullYear() - 40); d.setDate(d.getDate() + 1);
      inp.value = d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); inp.dispatchEvent(new w.Event('change')); const a1 = w.document.querySelector('#niuAlter').textContent;
      inp.value = '31.02.1990'; inp.dispatchEvent(new w.Event('change')); const a2 = w.document.querySelector('#niuAlter').textContent;
      return [a0 === '(30 Jahre)', a1 === '(39 Jahre)', a2 === '']; } },
  // Liste/Ausdruck: Menue ohne jQuery UI, ohne Dienststatistik-Eintraege
  { url: 'https://niu.wrk.at/Kripo/Employee/EmployeeDump.aspx', html: '<div id="ctl00_m_Header">h</div><table class="export"><tr><th>DNR</th><th>Name</th><th>Email</th></tr><tr><td>8123</td><td>Huber Anna</td><td>a@example.org</td></tr></table>',
    expectScripts: ['EmployeeDump.js', 'nur8xxx.js'], expectGlobals: ['jQuery', 'PouchDB', 'vex'],
    check: (w) => [!!w.document.querySelector('#menu'), !!w.document.querySelector('#grundkurse'), !w.document.querySelector('#rddienste'), !w.document.querySelector('#pflichtfortbildungen'),
      !!w.document.querySelector('button#memo_alle_selektiert'), !!w.document.querySelector('#datatable tfoot .footer_input')],
    after: async (w) => { w.document.querySelector('#menu .menu-title').click();
      let opened = null; w.open = (u) => { opened = u; return null; };
      w.document.querySelector('#mailto_alle_sichtbaren').click();
      return [w.document.querySelector('#menu > li').classList.contains('open'), opened === 'mailto:?bcc=a%40example.org']; } },
  // Startseite: nur noch Kurs-Export
  { url: 'https://niu.wrk.at/Kripo/Today/Today.aspx',
    html: pages.todayCourses([{ nr: 'K123', titel: 'Testkurs A', von: 'Mo, 05.10.2026 08:00', bis: 'Mo, 05.10.2026 16:00', ort: 'LV' },
                              { nr: 'K124', titel: 'Testkurs B', von: 'Di, 06.10.2026 18:00', bis: 'Di, 06.10.2026 22:00', ort: 'ABZ' }]),
    expectScripts: ['today.js', 'nur8xxx.js'], expectGlobals: ['createCalendar'],
    check: (w) => { const cells = w.document.querySelectorAll('td[id^=exportCal_course_]'); const html = w.document.body.innerHTML;
      return [cells.length === 2, /Nottendorfergasse/.test(html), /location=ABZ/.test(html) || /ABZ/.test(w.document.querySelector('#exportCal_course_K124').innerHTML),
        /Testkurs%20A|Testkurs\+A|Testkurs A/.test(w.document.querySelector('#exportCal_course_K123').innerHTML),
        w.document.querySelectorAll('#ctl00_main_m_CourseList__CourseTable tr:first-child td').length === 2,
        [...w.document.querySelectorAll('#ctl00_main_m_CourseList__CourseTable a.CourseTitel')].every((a) => a.target === 'wrk_todayDetail')]; } },
  { url: 'https://niu.wrk.at/Kripo/Kufer/SearchCourse.aspx',
    html: '<div id="ctl00_main_m_Options"><input id="ctl00_main_m_Options_0" type="checkbox" checked><label for="ctl00_main_m_Options_0">Nur abgeschlossene Kurse</label><input id="ctl00_main_m_Options_3" type="checkbox"><label for="ctl00_main_m_Options_3">Qualifikationen</label></div><input id="ctl00_main_m_Search" type="button">',
    expectScripts: ['SearchCourse.js', 'nur8xxx.js'], expectGlobals: ['moment'], // Fixture hat keine Kurstabelle, darf nicht werfen
    check: (w) => [w.document.getElementById('ctl00_main_m_Options_0').checked === false, w.document.getElementById('ctl00_main_m_Options_3').checked === true] },
  { url: 'https://niu.wrk.at/Kripo/Kufer/CourseDetail.aspx?CourseID=26999001',
    html: pages.courseDetail([{ tag: '22.09.2026', zeit: '18:00 - 22:00', ort: 'ABZ', stock: '2', raum: '210', bez: 'Lehrsaal 210' },
                              { tag: '29.09.2026', zeit: '18:00 - 22:00', ort: 'ABZ', stock: '2', raum: '210', bez: 'Lehrsaal 210' }]),
    expectScripts: ['CourseDetail.js', 'nur8xxx.js'], expectGlobals: ['createCalendar'],
    check: (w) => { const exports = w.document.querySelectorAll('td[id^=ttt_26999001_]'); const first = exports[0] ? exports[0].innerHTML : '';
      return [exports.length === 2, !w.document.querySelector('[id^=exportCal_]'), /calendar\/render/.test(first),
        /20260922T1[68]00|2026-09-22|22\.09\.2026/.test(decodeURIComponent(first.replace(/\+/g, ' '))), /ABZ, 2, 210 \(Lehrsaal 210\)/.test(decodeURIComponent(first.replace(/\+/g, ' '))),
        !w.document.querySelector('#person_autocomplete')]; } },
  { url: 'https://niu.wrk.at/Kripo/Kufer/CourseDetail.aspx?CourseID=26999001',
    html: pages.courseDetail([{ tag: '22.09.2026', zeit: '18:00 - 22:00', ort: 'ABZ', stock: '2', raum: '210', bez: 'Lehrsaal 210' }]),
    expectScripts: ['CourseDetail.js', 'nur8xxx.js'], expectGlobals: ['createCalendar'],
    check: (w) => [w.document.querySelectorAll('td[id^=ttt_26999001_]').length === 1, !!w.document.querySelector('#exportCal_26999001_0_head'),
      /Inhalte des Testkurses/.test(decodeURIComponent(w.document.querySelector('#exportCal_26999001_0_head').innerHTML.replace(/\+/g, ' ')))] },
  // Dokumentenliste im Kommando: Sortierung per Klick auf den Spaltenkopf, Zeilen samt Postback-Links bleiben erhalten
  { url: 'https://niu.wrk.at/Kripo/Employee/Conan/ListDocuments.aspx?EmployeeId=1', html: pages.listDocuments(pages.listDocumentsSample),
    expectScripts: ['ListDocuments.js', 'nur8xxx.js'], expectGlobals: [],
    check: (w) => [w.document.querySelectorAll('th.niuSortable').length === 4, !w.document.querySelector('th:last-child.niuSortable'), !!w.document.querySelector('#actions')],
    after: async (w) => { const names = () => [...w.document.querySelectorAll('table.standard tr')].slice(1).map((r) => r.cells[1].textContent.trim()).join('|');
      const th = (t) => [...w.document.querySelectorAll('th')].find((x) => x.textContent.trim().startsWith(t)); const arrow = (t) => th(t).querySelector('.niuSortArrow').textContent;
      const orig = names(); const out = [orig === 'Antrag 10|Lebenslauf|Zeugnis RS|Antrag 9'];
      th('Datum').click(); out.push(names() === 'Zeugnis RS|Antrag 10|Antrag 9|Lebenslauf' && arrow('Datum') === '\u25BC');
      th('Datum').click(); out.push(names() === 'Lebenslauf|Antrag 9|Antrag 10|Zeugnis RS' && arrow('Datum') === '\u25B2');
      th('Datum').click(); out.push(names() === orig && arrow('Datum') === '');
      th('Name').click(); out.push(names() === 'Antrag 9|Antrag 10|Lebenslauf|Zeugnis RS' && arrow('Name') === '\u25B2');
      th('Bearbeiter').click(); out.push(names() === 'Zeugnis RS|Antrag 10|Lebenslauf|Antrag 9' && arrow('Name') === '' && arrow('Bearbeiter') === '\u25B2');
      th('Typ').click(); th('Typ').click(); out.push(names() === 'Antrag 9|Zeugnis RS|Antrag 10|Lebenslauf');
      const row = [...w.document.querySelectorAll('table.standard tr')].find((r) => r.cells[1].textContent.trim() === 'Antrag 9');
      out.push(/ctl04\$ctl04/.test(row.querySelector('img[alt="Ändern"]').parentNode.getAttribute('href')) && w.document.querySelectorAll('table.standard tr').length === 5);
      return out; } },
  { url: 'https://niu.wrk.at/df/memo/Memo_last.asp?x=1',
    html: '<form></form><table id="m1"><tbody><tr><th>Memo über Test Anna (8123)</th></tr><tr><th>Autor Eins</th></tr><tr><td>Text erwähnt Autor Zwei</td></tr></tbody></table><br>' +
      '<table id="m2"><tbody><tr><th>Memo über Test Bernd (8124)</th></tr><tr><th>Autor Zwei</th></tr><tr><td>Text</td></tr></tbody></table><br>',
    expectScripts: ['memo_last.js'], expectGlobals: ['PouchDB'],
    check: (w) => [w.document.querySelectorAll('#authorfilter option').length === 3, !!w.document.querySelector('#m1 a[id^=mailButton]'), !!w.document.querySelector('#m2 a[id^=gearButton]')],
    after: async (w) => { const sel = w.document.querySelector('#authorfilter'); sel.value = 'Autor Zwei'; sel.dispatchEvent(new w.Event('change'));
      return [w.document.getElementById('m1').style.display === 'none', w.document.getElementById('m2').style.display !== 'none']; } },
  { url: 'https://niu.wrk.at/df/memo/memo_erinnerung.asp', html: pages.memoErinnerung,
    expectScripts: ['memo_erinnerung.js'], expectGlobals: ['PouchDB'],
    check: (w) => [!!w.document.querySelector('#e1 a[id^=mailButton]'), !!w.document.querySelector('#e1 a[id^=gearButton]'), !w.document.querySelector('#e2 a[id^=mailButton]')] },
  { url: 'https://niu.wrk.at/df/spezialdiensterfassung/unterschreiben.asp', html: '<table><tr><th class="th">OK</th></tr></table>',
    expectScripts: ['spezialdienstUnterschreiben.js'], expectGlobals: ['jQuery'], check: (w) => [!!w.document.querySelector('button.everyone')] },
  { url: 'https://niu.wrk.at/TNG/SpezialdienstErfassung/Spezialdiensteingabe.asp', html: '<form><input name="Datum"><input name="Stundenbis"><input name="Minutenbis"><input type="checkbox" name="ListeEingabe"></form>',
    expectScripts: ['Spezialdiensteingabe.js'], expectGlobals: ['jQuery'], check: (w) => [/\d{2}\.\d{2}\.\d{4}/.test(w.document.querySelector('input[name=Datum]').value)] },
  { url: 'https://intranet.wrk.at/confluence/pages/viewpage.action?spaceKey=VFM&title=Bescheiderstellung', html: '<div id="main-content"></div>', expectScripts: [], expectGlobals: [] },
  { url: 'https://niu.wrk.at/Kripo/Header.aspx#niu-helper-settings', html: '<span id="pageTitle">NIU</span>',
    expectScripts: ['Header.js', 'header-extras.js', 'nur8xxx.js', 'settings.js'], expectGlobals: [],
    check: (w) => [w.document.title.includes('Einstellungen'), w.document.querySelectorAll('input').length === 3, w.document.querySelectorAll('select').length === 1] },
  { url: 'https://niu.wrk.at/Kripo/menu.aspx',
    html: '<div id="_Tree"><ul class="dynatree-container"><li><span class="dynatree-node"><a href="#" class="dynatree-title">Ausbildung</a></span><ul>' +
      '<li><span class="dynatree-node"><span class="dynatree-connector"></span><a href="https://portal.wrk.at/mpo/training/courses" class="dynatree-title">Kurssuche im MPO</a></span></li>' +
      '<li><span class="dynatree-node"><span class="dynatree-connector"></span><a href="/Kripo/Kufer/lecturer.aspx" class="dynatree-title">Dozenten</a></span></li></ul></li></ul></div>',
    expectScripts: ['menu.js', 'nur8xxx.js'], expectGlobals: [], waitMs: 5600,
    check: (w) => { const as = [...w.document.querySelectorAll('#_Tree a.dynatree-title')].map((a) => a.textContent.trim());
      const a = w.document.querySelector('#_Tree a[href="/Kripo/Kufer/SearchCourse.aspx"]');
      return [JSON.stringify(as) === JSON.stringify(['Ausbildung', 'Kurssuche im MPO', 'Kurssuche (NIU)', 'Dozenten']), !!a && a.target === 'main']; } },
  { url: 'https://niu.wrk.at/irgendwas/anderes.aspx', html: '', expectScripts: [], expectGlobals: [] },
];

(async () => {
  let failed = 0;
  for (const c of cases) {
    const logs = [], errors = [];
    const vc = new VirtualConsole();
    vc.on('log', (...a) => logs.push(a.join(' ')));
    vc.on('error', (...a) => errors.push(a.map(String).join(' ')));
    vc.on('jsdomError', (e) => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push('jsdomError: ' + e.message); });
    const dom = new JSDOM('<!doctype html><html><head></head><body>' + c.html + '</body></html>', { url: c.url, runScripts: 'outside-only', virtualConsole: vc, pretendToBeVisual: true });
    const w = dom.window;
    const store = {};
    w.GM = { getValue: async (k) => store[k], setValue: async (k, v) => { store[k] = v; } };
    let probe = null;
    w.__NIU_HELPER_TEST__ = (p) => { probe = p; };
    const fidb = require('fake-indexeddb'); w.indexedDB = new fidb.IDBFactory(); w.IDBKeyRange = fidb.IDBKeyRange;
    try { w.eval(code); } catch (e) { errors.push('THROW: ' + e.stack); }
    await new Promise((r) => setTimeout(r, c.waitMs || 400));

    const active = (logs.find((l) => l.includes('aktiv:')) || '').split('aktiv: ')[1] || '';
    const got = active ? active.split(', ').sort() : [];
    const problems = [];
    if (JSON.stringify(got) !== JSON.stringify([...c.expectScripts].sort())) problems.push('Module: ' + JSON.stringify(got));
    for (const g of c.expectGlobals) { const t = probe ? typeof probe(g) : 'no-probe'; if (t === 'undefined' || t === 'no-probe') problems.push('Global fehlt: ' + g); }
    if (c.after) (await c.after(w, probe)).forEach((ok, i) => { if (!ok) problems.push('After-Check ' + i + ' fehlgeschlagen'); });
    if (c.check) c.check(w).forEach((ok, i) => { if (!ok) problems.push('DOM-Check ' + i + ' fehlgeschlagen'); });
    // Netzwerkfehler sind in jsdom erwartbar (kein NIU erreichbar) - echte Skriptfehler nicht
    const real = errors.filter((e) => !(c.tolerate && c.tolerate.test(e))).filter((e) => !/ECONNREFUSED|ENOTFOUND|getaddrinfo|XMLHttpRequest|Cross origin|NetworkError|socket hang up|EAI_AGAIN/i.test(e));
    real.forEach((e) => problems.push('Fehler: ' + e.split('\n').slice(0, 3).join(' | ')));
    console.log((problems.length ? 'FAIL ' : 'ok   ') + c.url);
    problems.forEach((p) => console.log('       ' + p));
    if (problems.length) failed++;
    w.close();
  }
  console.log(failed ? `\n${failed} Fall/Fälle fehlgeschlagen` : '\nAlle Fälle ok');
  process.exit(failed ? 1 : 0);
})();
