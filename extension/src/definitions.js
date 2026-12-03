//Storage keys

var STORAGE_KEY_SEARCH_COURSE_ALWAYS_SEARCH = "niu_search_course_always_search";
var STORAGE_KEY_SEARCH_COURSE_HIDE_SEARCH = "niu_search_course_hide_search";
var STORAGE_KEY_SEARCH_COURSE_HIDE_CHOOSE = "niu_search_course_hide_choose";
var DEFAULT_SEARCH_COURSE_ALWAYS_SEARCH = true;

var STORAGE_KEY_CACHE_ACTIVE = "addon_cache_active";
var DEFAULT_CACHE_ACTIVE = true;
var POUCHDB_DB_NAME = "niuhelperdb1";

var STORAGE_KEY_DEKRET_ALERT = "niu_dekret_alert";
var DEFAULT_DEKRET_ALERT = true;

// Tausenderziffer fuer das Haekchen "nur <Z>xxx" am Mitarbeiter-Dropdown (nur vierstellige Nummern)
var STORAGE_KEY_DNR_PREFIX = "niu_dnr_prefix";
var DEFAULT_DNR_PREFIX = "8";

// Gemerkte Sortierung der Dokumentenliste (Kommando -> Dokumente): { col: "typ"|"name"|"datum"|"bearbeiter", dir: 1|-1 } oder null
var STORAGE_KEY_DOCUMENTS_SORT = "niu_documents_sort";
