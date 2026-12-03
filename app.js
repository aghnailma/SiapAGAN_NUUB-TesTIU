// =========================================================================
// 1. DATA (dimuat via fetch dengan path relatif agar aman di subpath GitHub Pages)
//    ./data/questions.json  -> QUESTION_BANK
//    ./data/modules.json    -> YOUTUBE_VIDEOS, LEARNING_STAGES, MATERIALS_DATA,
//                              OFFLINE_EBOOK_CHAPTERS, GLOSSARY_TERMS
//    ./data/flashcards.json -> FLASHCARDS_DATA
// =========================================================================
let QUESTION_BANK = [];
let YOUTUBE_VIDEOS = [];
let LEARNING_STAGES = [];
let MATERIALS_DATA = [];
let FLASHCARDS_DATA = [];
let OFFLINE_EBOOK_CHAPTERS = [];
let GLOSSARY_TERMS = [];

const ASSET_VERSION = '20261201-30';
let appDataLoaded = false;
let appDataLoadError = null;
let appDataReloading = false;

async function fetchJson(url, { retries = 2, retryDelayMs = 350 } = {}) {
  const sep = url.includes('?') ? '&' : '?';
  const targetUrl = `${url}${sep}v=${ASSET_VERSION}`;
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(targetUrl, { cache: 'no-cache' });
      if (!res.ok) {
        const httpErr = new Error(`Gagal memuat ${url} (HTTP ${res.status})`);
        httpErr.status = res.status;
        if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
          throw httpErr;
        }
        throw httpErr;
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      const nonRetryableClientErr = err && typeof err.status === 'number' && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429;
      if (attempt >= retries || nonRetryableClientErr) break;
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs * (attempt + 1)));
    }
  }
  throw lastErr || new Error(`Gagal memuat ${url}`);
}

async function loadAppData() {
  if (window.location && window.location.protocol === 'file:') {
    const err = new Error('Aplikasi dibuka langsung melalui protokol file:// sehingga browser memblokir pemuatan berkas JSON lokal.');
    err.isFileProtocol = true;
    appDataLoaded = false;
    appDataLoadError = err;
    throw err;
  }
  try {
    const [questions, modules, flashcards] = await Promise.all([
      fetchJson('./data/questions.json'),
      fetchJson('./data/modules.json'),
      fetchJson('./data/flashcards.json')
    ]);
    const arr = (v, name) => {
      if (!Array.isArray(v)) throw new Error(`Format data tidak valid: ${name} harus berupa array`);
      return v;
    };
    QUESTION_BANK = arr(questions, 'questions.json');
    FLASHCARDS_DATA = arr(flashcards, 'flashcards.json');
    YOUTUBE_VIDEOS = arr(modules.youtubeVideos, 'modules.youtubeVideos');
    LEARNING_STAGES = arr(modules.learningStages, 'modules.learningStages');
    MATERIALS_DATA = arr(modules.materials, 'modules.materials');
    OFFLINE_EBOOK_CHAPTERS = arr(modules.ebookChapters, 'modules.ebookChapters');
    GLOSSARY_TERMS = arr(modules.glossaryTerms, 'modules.glossaryTerms');
    appState.flashDeck = [...FLASHCARDS_DATA];
    appDataLoaded = true;
    appDataLoadError = null;
    const oldBanner = document.getElementById('dataLoadErrorBanner');
    if (oldBanner) oldBanner.remove();
  } catch (err) {
    appDataLoaded = false;
    appDataLoadError = err;
    throw err;
  }
}

function renderDataLoadRetryFallback(container, label) {
  if (!container) return;
  container.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'rounded-xl border border-dashed border-rose-200 bg-rose-50/70 p-4 text-center text-xs text-rose-900 space-y-2.5';
  const msg = document.createElement('p');
  msg.className = 'font-medium';
  msg.textContent = `Data ${label} belum berhasil dimuat. Periksa koneksi lalu coba muat ulang.`;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition';
  btn.textContent = 'Muat Ulang Data';
  btn.addEventListener('click', () => reloadAppDataAndRender());
  wrap.append(msg, btn);
  container.appendChild(wrap);
}

async function reloadAppDataAndRender() {
  if (appDataReloading) return;
  appDataReloading = true;
  try {
    await loadAppData();
    safeRunInitStep('updateDynamicCounts', () => updateDynamicCounts());
    safeRunInitStep('populateTopicDropdown', () => populateTopicDropdown());
    safeRunInitStep('syncAllCustomSelects', () => syncAllCustomSelects());
    safeRunInitStep('renderCatPackageProgress', () => renderCatPackageProgress());
    safeRunInitStep('renderKisiKisiBlock', () => renderKisiKisiBlock());
    safeRunInitStep('doSwitchView(dashboard)', () => doSwitchView('dashboard'));
    safeRunInitStep('lucide.createIcons', () => {
      if (window.lucide) lucide.createIcons();
    });
  } catch (err) {
    showDataLoadError(err);
  } finally {
    appDataReloading = false;
  }
}

function showDataLoadError(err) {
  const isFile = Boolean((err && err.isFileProtocol) || (window.location && window.location.protocol === 'file:'));
  const existingBanner = document.getElementById('dataLoadErrorBanner');
  if (existingBanner) existingBanner.remove();

  const box = document.createElement('div');
  box.id = 'dataLoadErrorBanner';
  box.setAttribute('role', 'alert');
  box.className = 'max-w-3xl mx-auto my-6 p-5 rounded-2xl border-2 border-rose-300 bg-rose-50 text-rose-950 text-sm shadow-sm space-y-2.5';

  const heading = document.createElement('div');
  heading.className = 'font-extrabold text-base text-rose-900';
  heading.textContent = isFile
    ? 'Tidak Dapat Memuat Data Melalui Protokol file://'
    : 'Data Aplikasi Gagal Dimuat';

  const detail = document.createElement('p');
  detail.className = 'leading-relaxed';
  detail.textContent = isFile
    ? 'Browser modern memblokir permintaan fetch() ke ./data/questions.json jika index.html dibuka langsung dari file manager (file://).'
    : `Terjadi kendala saat mengambil data JSON: ${err && err.message ? err.message : String(err)}.`;

  const hint = document.createElement('p');
  hint.className = 'text-xs sm:text-sm text-rose-900 bg-white/80 rounded-xl p-3 border border-rose-200 leading-relaxed';
  hint.textContent = 'Cara menjalankan: buka terminal di folder proyek lalu jalankan "npx serve ." atau "python -m http.server 8080", kemudian akses http://localhost:8080 — atau buka versi live di GitHub Pages.';

  box.append(heading, detail, hint);
  if (!isFile) {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition';
    retryBtn.textContent = 'Muat Ulang Data';
    retryBtn.addEventListener('click', () => reloadAppDataAndRender());
    box.appendChild(retryBtn);
  }
  const mainEl = document.querySelector('main');
  if (mainEl) mainEl.prepend(box);
  else document.body.prepend(box);

  // Pastikan kontainer accordion Beranda menampilkan status + tombol muat ulang alih-alih kosong
  renderDataLoadRetryFallback(document.getElementById('weaknessAnalysisBox'), 'Peta Kelemahan');
  renderDataLoadRetryFallback(document.getElementById('historyList'), 'Riwayat Sesi');
}

// =========================================================================
// 4. STATE & PERSISTENCE (try/catch localStorage)
// =========================================================================
const STORAGE_KEY = 'siapasn_cpns_2026_v4';
const QUESTION_MASTERY_KEY = 'siapasn_question_mastery_v1';
const ACTIVE_SESSION_KEY = 'siapasn_cpns_2026_active_session_v1';
const MAX_BACKUP_BYTES = 10 * 1024 * 1024; // 10 MiB
const MAX_HISTORY_ITEMS = 500;
let lastStorageWarnAt = 0;
let autosaveWarnedOnce = false;
let storageLoadIssue = null;

function recordStorageLoadIssue(key, error) {
  const type = error instanceof SyntaxError || error instanceof TypeError ? 'data korup' : 'akses penyimpanan diblokir';
  storageLoadIssue = { key, type };
}

function safeStorageRemove(key) {
  try { localStorage.removeItem(key); return true; } catch (e) { return false; }
}

function updateStorageIssueNotice() {
  const notice = document.getElementById('storageIssueNotice');
  if (notice) {
    notice.classList.toggle('hidden', !storageLoadIssue);
    if (storageLoadIssue) notice.textContent = `Penyimpanan bermasalah (${storageLoadIssue.type}). Progres lama dilindungi dari penimpaan otomatis. Buka Setelan untuk Impor Backup atau Reset Semua Data.`;
  }
}

function safeStorageSet(key, value, { silent = false } = {}) {
  if (storageLoadIssue && (key === STORAGE_KEY || key === QUESTION_MASTERY_KEY)) return false;
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    if (!silent && Date.now() - lastStorageWarnAt > 4000) {
      lastStorageWarnAt = Date.now();
      showToast('Peringatan: gagal menyimpan progres (ruang penyimpanan penuh atau mode privat).');
    }
    return false;
  }
}

function loadQuestionMastery(legacyUnderstood = []) {
  let map = {};
  let migrated = false;
  try {
    const raw = localStorage.getItem(QUESTION_MASTERY_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new TypeError('Mastery tidak valid');
      map = sanitizeQuestionMasteryMap(parsed);
    }
  } catch (e) {
    recordStorageLoadIssue(QUESTION_MASTERY_KEY, e);
    map = {};
  }
  if (Array.isArray(legacyUnderstood) && legacyUnderstood.length) {
    const nowTs = Date.now();
    legacyUnderstood.forEach((qid) => {
      if (typeof qid === 'string' && qid.trim() && !map[qid]) {
        map[qid] = { status: 'understood', lastScore: 5, reason: 'manual', updatedAt: nowTs };
        migrated = true;
      }
    });
  }
  if (migrated) {
    safeStorageSet(QUESTION_MASTERY_KEY, JSON.stringify(map), { silent: true });
  }
  return map;
}

function saveQuestionMastery() {
  return safeStorageSet(QUESTION_MASTERY_KEY, JSON.stringify(appState.questionMastery || {}));
}

function syncUnderstoodArrayFromMastery() {
  const map = appState.questionMastery || {};
  appState.understoodQuestions = Object.keys(map).filter((qid) => map[qid] && map[qid].status === 'understood');
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('siapasn_cpns_2026_v3') ?? localStorage.getItem('siapasn_cpns_2026_v2');
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new TypeError('State tidak valid');
      const arrayFields = ['history', 'studiedMaterials', 'masteredFlashcards', 'errorBank', 'bookmarks', 'understoodQuestions'];
      const objectFields = ['materialNotes', 'questionNotes', 'aspectStats', 'dailyLog', 'moduleQuizAnswers', 'moduleQuizOrders', 'prefs'];
      if (arrayFields.some((key) => key in parsed && !Array.isArray(parsed[key])) ||
          objectFields.some((key) => key in parsed && (!parsed[key] || typeof parsed[key] !== 'object' || Array.isArray(parsed[key])))) {
        throw new TypeError('Struktur state tidak valid');
      }
      const rawPrefs = parsed.prefs && typeof parsed.prefs === 'object' && !Array.isArray(parsed.prefs)
        ? { ...parsed.prefs }
        : { darkMode: false, fontScale: 0, targetScore: 400 };
      const mappedGuideSeen = typeof rawPrefs.guideSeenOnce === 'boolean'
        ? rawPrefs.guideSeenOnce
        : rawPrefs.quickStartDismissed === true;
      const mappedAlwaysShow = typeof rawPrefs.alwaysShowGuide === 'boolean'
        ? rawPrefs.alwaysShowGuide
        : !mappedGuideSeen;
      delete rawPrefs.quickStartDismissed;
      const parsedPrefs = {
        ...rawPrefs,
        guideSeenOnce: mappedGuideSeen,
        alwaysShowGuide: mappedAlwaysShow
      };
      return {
        history: Array.isArray(parsed.history) ? parsed.history : [],
        studiedMaterials: Array.isArray(parsed.studiedMaterials) ? parsed.studiedMaterials : [],
        masteredFlashcards: Array.isArray(parsed.masteredFlashcards) ? parsed.masteredFlashcards : [],
        materialNotes: sanitizeNotesMap(parsed.materialNotes, 2500, Infinity),
        questionNotes: sanitizeNotesMap(parsed.questionNotes, 2500, Infinity),
        errorBank: Array.isArray(parsed.errorBank) ? parsed.errorBank : [],
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
        understoodQuestions: Array.isArray(parsed.understoodQuestions) ? parsed.understoodQuestions : [],
        aspectStats: parsed.aspectStats && typeof parsed.aspectStats === 'object' ? parsed.aspectStats : {},
        dailyLog: parsed.dailyLog && typeof parsed.dailyLog === 'object' && !Array.isArray(parsed.dailyLog) ? parsed.dailyLog : {},
        moduleQuizAnswers: parsed.moduleQuizAnswers && typeof parsed.moduleQuizAnswers === 'object' && !Array.isArray(parsed.moduleQuizAnswers) ? parsed.moduleQuizAnswers : {},
        moduleQuizOrders: parsed.moduleQuizOrders && typeof parsed.moduleQuizOrders === 'object' && !Array.isArray(parsed.moduleQuizOrders) ? parsed.moduleQuizOrders : {},
        prefs: parsedPrefs
      };
    }
  } catch (e) {
    recordStorageLoadIssue(STORAGE_KEY, e);
  }
  return {
    history: [], studiedMaterials: [], masteredFlashcards: [],
    materialNotes: {}, questionNotes: {},
    errorBank: [], bookmarks: [], understoodQuestions: [], aspectStats: {}, dailyLog: {},
    moduleQuizAnswers: {}, moduleQuizOrders: {},
    prefs: { darkMode: false, fontScale: 0, targetScore: 400, highlightKeywords: true, ttsRate: 1, dailyGoal: 15, hideTimer: false, shuffleOptions: true, guideSeenOnce: false, alwaysShowGuide: true }
  };
}

function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function recordDailyProgress(answeredCount = 0) {
  if (!appState.dailyLog || typeof appState.dailyLog !== 'object') appState.dailyLog = {};
  const key = getLocalDateKey();
  appState.dailyLog = applyDailyProgressLog(appState.dailyLog, key, answeredCount);
}

function getTodayCompletedCount() {
  const key = getLocalDateKey();
  const logged = Number(appState.dailyLog && appState.dailyLog[key]) || 0;
  // Fallback hanya menghitung soal yang benar-benar dijawab (answeredCount);
  // jika sesi lama tidak punya answeredCount, pakai totalQuestions agar kompatibel mundur.
  const fromHist = appState.history
    .filter((h) => h.isoDate && getLocalDateKey(new Date(h.isoDate)) === key)
    .reduce((sum, h) => {
      const n = Number.isFinite(Number(h.answeredCount))
        ? Math.max(0, Number(h.answeredCount))
        : (Number(h.totalQuestions) || 0);
      return sum + n;
    }, 0);
  return Math.max(logged, fromHist);
}

function savePersistedState() {
  appState.history = pruneHistorySnapshots(trimHistoryToLatest(appState.history, MAX_HISTORY_ITEMS), 50);
  syncUnderstoodArrayFromMastery();
  const masteryOk = saveQuestionMastery();
  const mainOk = safeStorageSet(STORAGE_KEY, JSON.stringify({
    history: appState.history,
    studiedMaterials: appState.studiedMaterials,
    masteredFlashcards: appState.masteredFlashcards,
    materialNotes: appState.materialNotes,
    questionNotes: appState.questionNotes,
    errorBank: appState.errorBank,
    bookmarks: appState.bookmarks,
    understoodQuestions: appState.understoodQuestions,
    aspectStats: appState.aspectStats,
    dailyLog: appState.dailyLog,
    moduleQuizAnswers: appState.moduleQuizAnswers,
    moduleQuizOrders: appState.moduleQuizOrders,
    prefs: appState.prefs
  }));
  return mainOk && masteryOk;
}

function getValidSavedActiveSession() {
  let saved = null;
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    saved = JSON.parse(raw);
  } catch (e) {
    return null;
  }
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.questionSpecs) || !saved.questionSpecs.length) {
    return null;
  }
  const mode = saved.mode === 'cat' ? 'cat' : 'practice';
  const hasEndTime = mode === 'cat' && Number.isFinite(Number(saved.endTime)) && Number(saved.endTime) > 0;
  if (hasEndTime && Number(saved.endTime) <= Date.now()) {
    return null;
  }
  return saved;
}

function updateResumeCatHeaderBtn() {
  const btn = document.getElementById('resumeCatHeaderBtn');
  if (!btn) return;
  const saved = getValidSavedActiveSession();
  const runnerEl = document.getElementById('practice-runner');
  const isOnActiveRunner = appState.currentView === 'practice' &&
    Boolean(runnerEl && !runnerEl.classList.contains('hidden')) &&
    Boolean(appState.session && !appState.session.finished);
  const shouldShow = Boolean(saved) && !isOnActiveRunner;
  btn.classList.toggle('hidden', !shouldShow);
  btn.classList.toggle('inline-flex', shouldShow);
}

function resumeActiveSessionDirectly() {
  // 1. Jika sesi aktif masih ada di memori
  if (appState.session && !appState.session.finished) {
    const s = appState.session;
    if (enforceCatDeadlineIfExpired(s, {
      onTimeout: (opts) => {
        finishSession({ ...opts, forceShowResults: true });
      }
    })) {
      return;
    }
    doSwitchView('practice');
    beginQuestionTiming();
    const badge = document.getElementById('runnerModeBadge');
    if (badge) badge.textContent = s.label;
    startCatTimer();
    showPracticeSubView('runner');
    renderCurrentQuestion();
    renderQuestionGrid();
    saveActiveSession({ silent: true });
    updateResumeCatHeaderBtn();
    return;
  }

  // 2. Jika sesi aktif hanya tersimpan di localStorage
  const saved = getValidSavedActiveSession();
  if (!saved) {
    clearActiveSession();
    updateResumeCatHeaderBtn();
    showToast('Tidak ada sesi CAT aktif yang dapat dilanjutkan.');
    return;
  }
  const questions = reconstructSavedQuestions(saved);
  if (!questions) return;
  if (recoverAlreadySavedResult(saved)) return;
  const validIds = new Set(questions.map((q) => q.id));
  const cleanAnswers = {};
  if (saved.answers && typeof saved.answers === 'object') {
    Object.entries(saved.answers).forEach(([k, v]) => {
      if (validIds.has(k) && Number.isInteger(v) && v >= 0 && v < 5) cleanAnswers[k] = v;
    });
  }
  const cleanFlagged = {};
  if (saved.flagged && typeof saved.flagged === 'object') {
    Object.entries(saved.flagged).forEach(([k, v]) => {
      if (validIds.has(k) && Boolean(v)) cleanFlagged[k] = true;
    });
  }
  const cleanTimes = {};
  if (saved.questionTimes && typeof saved.questionTimes === 'object') {
    Object.entries(saved.questionTimes).forEach(([k, v]) => {
      if (validIds.has(k) && Number.isFinite(v) && v >= 0) cleanTimes[k] = v;
    });
  }
  const mode = saved.mode === 'cat' ? 'cat' : 'practice';
  const durationSec = mode === 'cat' ? Math.max(0, Number(saved.durationSec) || 0) : 0;
  const resumeNow = Date.now();
  const hasEndTime = mode === 'cat' && Number.isFinite(Number(saved.endTime)) && Number(saved.endTime) > 0;
  const remainingSaved = Math.max(0, Number(saved.remainingSeconds) || 0);
  const restoredEndTime = mode === 'cat'
    ? (hasEndTime ? Number(saved.endTime) : resumeNow + remainingSaved * 1000)
    : null;
  const liveRemaining = mode === 'cat'
    ? Math.max(0, Math.ceil((restoredEndTime - resumeNow) / 1000))
    : 0;
  const restoredElapsed = Math.max(0, Number(saved.elapsedSeconds) || 0);
  const safeLabel = String(saved.label || 'Sesi Latihan').slice(0, 120);
  const currentIndex = Math.min(questions.length - 1, Math.max(0, Number(saved.currentIndex) || 0));

  appState.session = {
    sessionId: savedSessionId(saved),
    mode,
    subtest: typeof saved.subtest === 'string' ? saved.subtest : 'ALL',
    customOptions: saved.customOptions && typeof saved.customOptions === 'object' ? saved.customOptions : {},
    label: safeLabel,
    questions,
    currentIndex,
    answers: cleanAnswers,
    flagged: cleanFlagged,
    questionTimes: mode === 'cat' ? clampQuestionTimes(cleanTimes, durationSec) : cleanTimes,
    questionEnteredAt: resumeNow,
    durationSec,
    startedAt: resumeNow - restoredElapsed * 1000,
    endTime: restoredEndTime,
    remainingSeconds: liveRemaining,
    elapsedSeconds: restoredElapsed,
    finished: false
  };
  restoreScratchpad(saved);
  doSwitchView('practice');
  beginQuestionTiming();
  if (mode === 'cat' && liveRemaining <= 0) {
    finishSession();
    return;
  }
  const badge = document.getElementById('runnerModeBadge');
  if (badge) badge.textContent = safeLabel;
  startCatTimer();
  showPracticeSubView('runner');
  renderCurrentQuestion();
  renderQuestionGrid();
  saveActiveSession({ silent: true });
  updateResumeCatHeaderBtn();
}

function clearActiveSession() {
  const removed = safeStorageRemove(ACTIVE_SESSION_KEY);
  updateResumeCatHeaderBtn();
  return removed;
}

function saveActiveSession({ silent = false } = {}) {
  const s = appState.session;
  if (!s || s.finished) {
    clearActiveSession();
    return;
  }
  const now = Date.now();
  const remainingSeconds = s.mode === 'cat' && s.endTime
    ? Math.max(0, Math.ceil((s.endTime - now) / 1000))
    : (s.remainingSeconds || 0);
  const elapsedSeconds = s.startedAt
    ? Math.max(0, Math.floor((now - s.startedAt) / 1000))
    : (s.elapsedSeconds || 0);
  const payload = {
    version: 1,
    sessionId: s.sessionId,
    scratchpad: (document.getElementById('scratchpadInput')?.value || '').slice(0, 5000),
    savedAt: now,
    mode: s.mode,
    subtest: s.subtest,
    customOptions: s.customOptions || {},
    label: s.label,
    questionSpecs: s.questions.map((q) => ({ id: q.id, order: q._order })),
    currentIndex: s.currentIndex,
    answers: s.answers,
    flagged: s.flagged,
    questionTimes: s.questionTimes,
    durationSec: s.durationSec || 0,
    remainingSeconds,
    elapsedSeconds,
    startedAt: s.startedAt || now,
    endTime: s.endTime || null
  };
  const savedOk = safeStorageSet(ACTIVE_SESSION_KEY, JSON.stringify(payload), { silent });
  if (savedOk) {
    autosaveWarnedOnce = false;
  } else if (silent && !autosaveWarnedOnce) {
    autosaveWarnedOnce = true;
    showToast('Peringatan: autosave sesi gagal disimpan (ruang penyimpanan penuh atau mode privat). Hindari muat ulang halaman agar jawaban tidak hilang.');
  }
  updateResumeCatHeaderBtn();
  return savedOk;
}

function reconstructQuestionFromSpec(spec) {
  if (!spec || typeof spec.id !== 'string') return null;
  const base = QUESTION_BANK.find((q) => q.id === spec.id);
  if (!base) return null;
  const n = base.options.length;
  const validOrder = Array.isArray(spec.order) &&
    spec.order.length === n &&
    [...spec.order].sort((a, b) => a - b).every((v, idx) => v === idx);
  if (!validOrder) return null;
  const order = spec.order;
  const copy = { ...base, options: order.map((i) => base.options[i]), _order: order };
  if (Array.isArray(base.weights)) copy.weights = order.map((i) => base.weights[i]);
  if (typeof base.correctIndex === 'number') copy.correctIndex = order.indexOf(base.correctIndex);
  return copy;
}

function savedSessionId(saved) {
  if (typeof saved.sessionId === 'string' && saved.sessionId) return saved.sessionId;
  const text = saved.questionSpecs.map((q) => q.id).join('|');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return `legacy-${saved.startedAt || saved.savedAt || 0}-${hash >>> 0}`;
}

function reconstructSavedQuestions(saved) {
  const questions = saved.questionSpecs.map(reconstructQuestionFromSpec);
  if (questions.some((q, i) => !q || q.id !== saved.questionSpecs[i].id) || new Set(questions.map((q) => q.id)).size !== questions.length) {
    openModal({ title: 'Autosave Sesi Rusak', body: 'Urutan pilihan atau ID soal tidak valid. Sesi tidak dapat dinilai dengan aman. Hapus autosave yang rusak?', confirmText: 'Hapus Autosave', cancelText: 'Simpan untuk Pemeriksaan', danger: true, onConfirm: () => { clearActiveSession(); showToast('Autosave rusak dihapus.'); } });
    return null;
  }
  return questions;
}

function recoverAlreadySavedResult(saved) {
  const id = savedSessionId(saved);
  const index = appState.history.findIndex((entry) => entry.sessionId === id);
  if (index < 0) return false;
  appState.suppressAutoGuideOnInit = true;
  if (!clearActiveSession()) showToast('Hasil sudah tersimpan, tetapi autosave lama gagal dihapus.');
  else showToast('Hasil sesi sudah tersimpan dan dipulihkan dari riwayat.');
  restoreScratchpad();
  openHistoryResultView(index);
  return true;
}

function restoreScratchpad(saved = {}) {
  const input = document.getElementById('scratchpadInput');
  if (input) input.value = typeof saved.scratchpad === 'string' ? saved.scratchpad.slice(0, 5000) : '';
}

function tryResumeSavedSession() {
  let saved = null;
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return;
    saved = JSON.parse(raw);
  } catch (e) {
    clearActiveSession();
    return;
  }
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.questionSpecs) || !saved.questionSpecs.length) {
    clearActiveSession();
    return;
  }

  const questions = reconstructSavedQuestions(saved);
  if (!questions) return;
  if (recoverAlreadySavedResult(saved)) return;

  const validIds = new Set(questions.map((q) => q.id));
  const cleanAnswers = {};
  if (saved.answers && typeof saved.answers === 'object') {
    Object.entries(saved.answers).forEach(([k, v]) => {
      if (validIds.has(k) && Number.isInteger(v) && v >= 0 && v < 5) cleanAnswers[k] = v;
    });
  }
  const cleanFlagged = {};
  if (saved.flagged && typeof saved.flagged === 'object') {
    Object.entries(saved.flagged).forEach(([k, v]) => {
      if (validIds.has(k) && Boolean(v)) cleanFlagged[k] = true;
    });
  }
  const cleanTimes = {};
  if (saved.questionTimes && typeof saved.questionTimes === 'object') {
    Object.entries(saved.questionTimes).forEach(([k, v]) => {
      if (validIds.has(k) && Number.isFinite(v) && v >= 0) cleanTimes[k] = v;
    });
  }

  const mode = saved.mode === 'cat' ? 'cat' : 'practice';
  const durationSec = mode === 'cat' ? Math.max(0, Number(saved.durationSec) || 0) : 0;
  const now = Date.now();
  const hasEndTime = mode === 'cat' && Number.isFinite(Number(saved.endTime)) && Number(saved.endTime) > 0;
  const remainingFromEnd = hasEndTime ? Math.max(0, Math.ceil((Number(saved.endTime) - now) / 1000)) : 0;
  const remainingSaved = Math.max(0, Number(saved.remainingSeconds) || 0);
  const expiredWhileAway = hasEndTime && remainingFromEnd <= 0;
  const remainingSec = mode === 'cat'
    ? (hasEndTime ? remainingFromEnd : remainingSaved)
    : 0;
  const answeredCount = Object.keys(cleanAnswers).length;
  const safeLabel = String(saved.label || 'Sesi Latihan').slice(0, 120);
  const currentIndex = Math.min(questions.length - 1, Math.max(0, Number(saved.currentIndex) || 0));

  if (expiredWhileAway) {
    appState.suppressAutoGuideOnInit = true;
    const expiredElapsed = durationSec > 0 ? durationSec : Math.max(0, Number(saved.elapsedSeconds) || 0);
    appState.session = {
      sessionId: savedSessionId(saved),
      mode,
      subtest: typeof saved.subtest === 'string' ? saved.subtest : 'ALL',
      customOptions: saved.customOptions && typeof saved.customOptions === 'object' ? saved.customOptions : {},
      label: safeLabel,
      questions,
      currentIndex,
      answers: cleanAnswers,
      flagged: cleanFlagged,
      questionTimes: mode === 'cat' ? clampQuestionTimes(cleanTimes, durationSec) : cleanTimes,
      questionEnteredAt: now,
      durationSec,
      startedAt: now - expiredElapsed * 1000,
      endTime: Number(saved.endTime),
      remainingSeconds: 0,
      elapsedSeconds: expiredElapsed,
      finished: false
    };
    doSwitchView('practice');
    finishSession();
    return;
  }

  const timeNote = mode === 'cat' ? ` Sisa waktu: ${formatTime(remainingSec)}.` : '';

  openModal({
    title: 'Lanjutkan Sesi Sebelumnya?',
    body: `Ditemukan sesi belum selesai: "${safeLabel}" (${answeredCount}/${questions.length} soal terjawab, terakhir di No. ${currentIndex + 1}).${timeNote}`,
    confirmText: 'Lanjutkan Sesi',
    cancelText: 'Hapus Sesi',
    onConfirm: () => {
      const resumeNow = Date.now();
      const restoredEndTime = mode === 'cat'
        ? (hasEndTime ? Number(saved.endTime) : resumeNow + remainingSec * 1000)
        : null;
      const liveRemaining = mode === 'cat'
        ? Math.max(0, Math.ceil((restoredEndTime - resumeNow) / 1000))
        : 0;
      const restoredElapsed = Math.max(0, Number(saved.elapsedSeconds) || 0);
      appState.session = {
        sessionId: savedSessionId(saved),
        mode,
        subtest: typeof saved.subtest === 'string' ? saved.subtest : 'ALL',
        customOptions: saved.customOptions && typeof saved.customOptions === 'object' ? saved.customOptions : {},
        label: safeLabel,
        questions,
        currentIndex,
        answers: cleanAnswers,
        flagged: cleanFlagged,
        questionTimes: mode === 'cat' ? clampQuestionTimes(cleanTimes, durationSec) : cleanTimes,
        questionEnteredAt: resumeNow,
        durationSec,
        startedAt: resumeNow - restoredElapsed * 1000,
        endTime: restoredEndTime,
        remainingSeconds: liveRemaining,
        elapsedSeconds: restoredElapsed,
        finished: false
      };
      restoreScratchpad(saved);
      doSwitchView('practice');
      beginQuestionTiming();
      if (mode === 'cat' && liveRemaining <= 0) {
        finishSession();
        return;
      }
      document.getElementById('runnerModeBadge').textContent = safeLabel;
      startCatTimer();
      showPracticeSubView('runner');
      renderCurrentQuestion();
      renderQuestionGrid();
      saveActiveSession({ silent: true });
      showToast('Sesi sebelumnya berhasil dilanjutkan.');
    },
    onCancel: () => {
      clearActiveSession();
      showToast('Sesi tersimpan dihapus.');
    }
  });
}

const persisted = loadPersistedState();
const initialQuestionMastery = loadQuestionMastery(persisted.understoodQuestions);

const appState = {
  currentView: 'dashboard',
  history: persisted.history,
  studiedMaterials: persisted.studiedMaterials,
  masteredFlashcards: persisted.masteredFlashcards,
  materialNotes: persisted.materialNotes,
  questionNotes: persisted.questionNotes,
  errorBank: persisted.errorBank,
  bookmarks: persisted.bookmarks,
  questionMastery: initialQuestionMastery,
  understoodQuestions: Object.keys(initialQuestionMastery).filter((qid) => initialQuestionMastery[qid].status === 'understood'),
  aspectStats: persisted.aspectStats,
  dailyLog: persisted.dailyLog || {},
  prefs: persisted.prefs,
  chartMode: 'compare',
  historyFilter: 'ALL',
  historyLimit: 5,
  activeWeaknessSubtest: 'TWK',
  activeKisiTab: 'TWK',
  selectedCatPackage: 'marathon',
  selectedCatPkgGroup: 'ALL',
  selectedMarathonMinutes: 100,
  selectedPracticeSubtest: 'TWK',
  selectedLevel: 'ALL',
  session: null,
  timerInterval: null,
  qNavFilter: 'ALL',
  reviewFilter: 'all',
  // Explorer state
  expSub: 'ALL',
  expMastery: 'ALL',
  expStatus: 'ALL',
  expTiuGroup: 'ALL',
  expTopic: 'ALL',
  expQuery: '',
  expPageSize: 15,
  expLimit: 15,
  expLoadingMore: false,
  expBatchTimer: null,
  expRenderGen: 0,
  expFilteredCache: [],
  expObserver: null,
  expActiveRecall: false,
  expRevealedIds: {},
  // Materials & flashcards
  materialMode: 'path',
  materialTab: 'modul',
  modulSubMode: 'path',
  tricksSubMode: 'cheat',
  activeModuleId: null,
  moduleQuizAnswers: persisted.moduleQuizAnswers || {},
  moduleQuizOrders: persisted.moduleQuizOrders || {},
  materialCat: 'ALL',
  materialQuery: '',
  flashCat: 'ALL',
  flashDeck: [],
  flashIndex: 0,
  flashFlipped: false,
  dashboardChart: null,
  modalConfirmAction: null,
  modalAltAction: null,
  modalCancelAction: null,
  lastModalTrigger: null
};

// =========================================================================
// 5. UTILITY HELPERS (Preferences, TTS, Copy, Toast, Modal, Navigation)
// =========================================================================
// Angka jumlah soal/flashcard/modul di UI dihitung dari data aktual (elemen [data-count]).
function updateDynamicCounts() {
  const pkgCounts = {};
  QUESTION_BANK.forEach((q) => {
    if (/^paket\d+$/.test(q.pkg || '')) pkgCounts[q.pkg] = (pkgCounts[q.pkg] || 0) + 1;
  });
  const figuralTotal = QUESTION_BANK.filter((q) => isFiguralQuestion(q)).length;
  const figuralSvg = QUESTION_BANK.filter((q) => typeof q.visualSvg === 'string' && q.visualSvg.trim().length > 0).length;
  const figuralText = Math.max(0, figuralTotal - figuralSvg);
  const counts = {
    questions: QUESTION_BANK.length,
    twk: QUESTION_BANK.filter((q) => q.subtest === 'TWK').length,
    tiu: QUESTION_BANK.filter((q) => q.subtest === 'TIU').length,
    tkp: QUESTION_BANK.filter((q) => q.subtest === 'TKP').length,
    figural: figuralTotal,
    figuralSvg,
    figuralText,
    flashcards: FLASHCARDS_DATA.length,
    modules: MATERIALS_DATA.length,
    matAll: MATERIALS_DATA.length,
    matDasar: MATERIALS_DATA.filter((m) => m.cat === 'DASAR').length,
    matTwk: MATERIALS_DATA.filter((m) => m.cat === 'TWK').length,
    matTiu: MATERIALS_DATA.filter((m) => m.cat === 'TIU').length,
    matTkp: MATERIALS_DATA.filter((m) => m.cat === 'TKP').length,
    ebook: OFFLINE_EBOOK_CHAPTERS.length,
    glossary: GLOSSARY_TERMS.length,
    packages: Object.values(pkgCounts).filter((n) => n >= 30).length
  };
  document.querySelectorAll('[data-count]').forEach((el) => {
    const key = el.getAttribute('data-count');
    if (Object.prototype.hasOwnProperty.call(counts, key)) el.textContent = String(counts[key]);
  });
}

function applyPreferences() {
  const isDark = Boolean(appState.prefs.darkMode);
  document.documentElement.classList.toggle('dark-mode', isDark);
  document.body.classList.toggle('dark-mode', isDark);
  const scale = Number(appState.prefs.fontScale) || 0;
  document.body.classList.toggle('font-lg', scale === 1);
  document.body.classList.toggle('font-xl', scale === 2);

  // Sync segmented Tema control (Terang | Gelap)
  document.querySelectorAll('#themeSegmentedGroup [data-theme-opt]').forEach((btn) => {
    const active = (btn.getAttribute('data-theme-opt') === 'dark') === isDark;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  // Sync segmented Ukuran Teks control (A | A+ | A++)
  document.querySelectorAll('#fontScaleGroup [data-font-scale]').forEach((btn) => {
    const active = Number(btn.getAttribute('data-font-scale')) === scale;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  const targetInput = document.getElementById('calcPersonalTarget');
  if (targetInput && appState.prefs.targetScore) {
    targetInput.value = String(appState.prefs.targetScore);
  }
  updateKeywordToggleUI();
  const ttsSel = document.getElementById('ttsRateSelect');
  if (ttsSel) {
    ttsSel.value = String(appState.prefs.ttsRate || 1);
    if (typeof syncCustomSelect === 'function') syncCustomSelect(ttsSel);
  }
  const dgSel = document.getElementById('dailyGoalSelect');
  if (dgSel) {
    dgSel.value = String(appState.prefs.dailyGoal || 15);
    if (typeof syncCustomSelect === 'function') syncCustomSelect(dgSel);
  }
  const hideTimerBtn = document.getElementById('hideTimerToggleBtn');
  if (hideTimerBtn) {
    hideTimerBtn.setAttribute('aria-checked', String(Boolean(appState.prefs.hideTimer)));
  }
  const shuffleOptBtn = document.getElementById('shuffleOptionsToggleBtn');
  if (shuffleOptBtn) {
    shuffleOptBtn.setAttribute('aria-checked', String(appState.prefs.shuffleOptions !== false));
  }
  const kbShortcutBtn = document.getElementById('keyboardShortcutsToggleBtn');
  if (kbShortcutBtn) {
    kbShortcutBtn.setAttribute('aria-checked', String(appState.prefs.keyboardShortcuts !== false));
  }
  const zenBtn = document.getElementById('zenToggleBtn');
  if (zenBtn) {
    zenBtn.setAttribute('aria-checked', String(document.body.classList.contains('zen-mode')));
  }
  if (appState.session && !appState.session.finished && appState.session.mode === 'cat') {
    syncSessionTimer();
  }
  if (window.lucide) lucide.createIcons();
}

// =========================================================================
// 5B. SAFE & PROPORTIONAL KEYWORD HIGHLIGHTING ENGINE (XSS-SAFE SINGLE PASS)
// =========================================================================
const KW_RULES = [
  {
    cls: 'kw-mark',
    re: /\b(Pasal \d+[A-Z]?(?: ayat \(\d+\))?|UUD(?: NRI)?(?: Tahun)? 1945|UU(?:\s+No\.\s*\d+(?:\s+Tahun\s+\d+)?)?|Sila ke-[1-5]|Pancasila|Bhinneka Tunggal Ika|Wawasan Nusantara|Sishankamrata|Mahkamah Konstitusi|Mahkamah Agung|Deklarasi Djuanda|Sumpah Pemuda|Staatsfundamentalnorm|Grundnorm|EYD(?:\s+Edisi)?\s+V|kalimat efektif|pasif persona|Modus Tollens|Modus Ponens|silogisme|diagram Venn|deret bertingkat|perbandingan berbalik nilai|perbandingan senilai|diskon bertingkat|bunga tunggal|30 hari kerja|110 soal|100 menit|54 detik|FPB|KPK|TKDN|WBK|rotasi \d+°|cermin (?:vertikal|horizontal)|sumbu simetri|jaring-jaring kubus|tampak atas|a²\s*[−-]\s*b²)(?![A-Za-z0-9_])/gi
  },
  {
    cls: 'kw-warn',
    re: /\b(TIDAK BOLEH|TIDAK SAH|BUKAN|KECUALI|jangan terkecoh|jebakan|pelanggaran|benturan kepentingan|konflik kepentingan|gratifikasi|sesat pikir|pleonasme|subjek hilang|melanggar|dilarang|mengabaikan|membiarkan|keliru|tanpa)\b/gi
  },
  {
    cls: 'kw-good',
    re: /\b(Skor 5|akuntabilitas|akuntabel|transparansi|transparan|empatik|empati|kolaboratif|kolaborasi|objektivitas|objektif|inklusif|prioritas|proaktif|integritas|netralitas(?:\s+ASN)?|moderasi|solutif|santun|ramah|profesionalisme|profesional|musyawarah mufakat|keadilan distributif|non-diskriminasi)\b/gi
  }
];

function hl(text, { maxMarks = 5 } = {}) {
  if (!text) return '';
  const escaped = escapeHtml(String(text));
  const candidates = [];

  KW_RULES.forEach((rule, priority) => {
    const re = new RegExp(rule.re.source, rule.re.flags);
    let m;
    while ((m = re.exec(escaped)) !== null) {
      if (!m[0]) break;
      candidates.push({
        start: m.index,
        end: m.index + m[0].length,
        cls: rule.cls,
        priority
      });
    }
  });

  if (!candidates.length) return escaped;

  // Sort by earliest position, then longest match, then rule priority
  candidates.sort((a, b) => (a.start - b.start) || ((b.end - b.start) - (a.end - a.start)) || (a.priority - b.priority));

  const picked = [];
  let cursor = 0;
  for (const c of candidates) {
    if (picked.length >= maxMarks) break;
    if (c.start < cursor) continue;
    picked.push(c);
    cursor = c.end;
  }

  let out = '';
  let pos = 0;
  for (const p of picked) {
    out += escaped.slice(pos, p.start);
    out += `<span class="${p.cls}">${escaped.slice(p.start, p.end)}</span>`;
    pos = p.end;
  }
  out += escaped.slice(pos);
  return out;
}

function updateKeywordToggleUI() {
  const on = appState.prefs.highlightKeywords !== false;
  document.body.classList.toggle('kw-off', !on);
  const btn = document.getElementById('kwToggleBtn');
  if (!btn) return;
  btn.setAttribute('aria-checked', String(on));
}

let activeSpeechSourceId = null;
let currentSpeechRunId = 0;

function stopSpeechIfSpeaking() {
  currentSpeechRunId += 1;
  activeSpeechSourceId = null;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch (e) {
    // Ignore
  }
}

function speakText(text, sourceId = null) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis) {
    showToast('Fitur baca suara tidak didukung oleh browser ini.');
    return;
  }
  try {
    const synth = window.speechSynthesis;
    const isBusy = Boolean(synth.speaking || synth.pending || synth.paused);
    const resolvedSource = sourceId != null ? String(sourceId) : `text:${String(text || '').slice(0, 64)}`;
    if (isBusy && activeSpeechSourceId !== null && activeSpeechSourceId === resolvedSource) {
      stopSpeechIfSpeaking();
      showToast('Pembacaan suara dihentikan.');
      return;
    }
    currentSpeechRunId += 1;
    const runId = currentSpeechRunId;
    activeSpeechSourceId = resolvedSource;
    synth.cancel();

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    const savedRate = Number(appState.prefs && appState.prefs.ttsRate) || 1.0;
    utter.rate = Math.max(0.5, Math.min(2.0, savedRate));
    const handleDone = () => {
      if (runId !== currentSpeechRunId) return;
      activeSpeechSourceId = null;
    };
    utter.onend = handleDone;
    utter.onerror = handleDone;
    synth.speak(utter);
    showToast(`Membacakan teks (${utter.rate}×)... (klik lagi untuk berhenti)`);
  } catch (e) {
    activeSpeechSourceId = null;
    showToast('Gagal memutar suara pada perangkat ini.');
  }
}

function copyTextToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('Teks soal & pembahasan berhasil disalin!');
    }).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast('Teks soal & pembahasan berhasil disalin!');
  } catch (e) {
    showToast('Tidak dapat menyalin teks secara otomatis.');
  }
  ta.remove();
}

function formatQuestionForCopy(q) {
  const letters = ['A', 'B', 'C', 'D', 'E'];
  const opts = q.options.map((o, i) => {
    const w = q.subtest === 'TKP' ? ` [Skor ${q.weights[i]}]` : (i === q.correctIndex ? ' [KUNCI]' : '');
    return `${letters[i]}. ${o}${w}`;
  }).join('\n');
  return `[${q.subtest} · ${q.aspect} · ${q.level}]\n${q.text}\n\n${opts}\n\nPembahasan:\n${q.explanation}`;
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function animateOverlayOpen(el) {
  if (!el) return;
  if (el._closeTimer) {
    clearTimeout(el._closeTimer);
    el._closeTimer = null;
  }
  el.classList.remove('hidden');
  void el.offsetWidth;
  el.classList.add('overlay-open');
}

function animateOverlayClose(el, durationMs = 170) {
  if (!el) return;
  if (el._closeTimer) {
    clearTimeout(el._closeTimer);
    el._closeTimer = null;
  }
  el.classList.remove('overlay-open');
  if (prefersReducedMotion()) {
    el.classList.add('hidden');
    return;
  }
  el._closeTimer = setTimeout(() => {
    el._closeTimer = null;
    if (!el.classList.contains('overlay-open')) {
      el.classList.add('hidden');
    }
  }, durationMs);
}

function isOverlayVisible(el) {
  return Boolean(el && !el.classList.contains('hidden') && el.classList.contains('overlay-open'));
}

const activeAnimHandlers = new WeakMap();

function triggerEnterAnim(el, animClass = 'anim-view-enter') {
  if (!el || prefersReducedMotion()) return;
  const prev = activeAnimHandlers.get(el);
  if (prev) {
    el.removeEventListener('animationend', prev.handler);
    el.removeEventListener('animationcancel', prev.handler);
    if (prev.animClass) el.classList.remove(prev.animClass);
    activeAnimHandlers.delete(el);
  }
  el.classList.remove(animClass);
  void el.offsetWidth;
  el.classList.add(animClass);
  const cleanup = () => {
    el.classList.remove(animClass);
    el.removeEventListener('animationend', cleanup);
    el.removeEventListener('animationcancel', cleanup);
    if (activeAnimHandlers.get(el)?.handler === cleanup) {
      activeAnimHandlers.delete(el);
    }
  };
  activeAnimHandlers.set(el, { handler: cleanup, animClass });
  el.addEventListener('animationend', cleanup);
  el.addEventListener('animationcancel', cleanup);
}

function pulseButtonIcon(btn) {
  if (!btn || prefersReducedMotion()) return;
  const target = btn.querySelector('svg, i') || btn;
  triggerEnterAnim(target, 'anim-icon-pop');
}

let toastTimeout = null;
function showToast(message) {
  const toast = document.getElementById('toast');
  const toastText = document.getElementById('toastText');
  if (!toast || !toastText) return;
  toastText.textContent = message;
  animateOverlayOpen(toast);
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    animateOverlayClose(toast, 180);
  }, 2800);
}

function getModalFocusableElements(modal) {
  return Array.from(
    modal.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
  ).filter((el) => el.offsetParent !== null);
}

function handleModalKeydown(e) {
  const modal = document.getElementById('appModal');
  if (!isOverlayVisible(modal)) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    const fn = appState.modalCancelAction;
    closeModal();
    if (typeof fn === 'function') fn();
    return;
  }
  if (e.key === 'Tab') {
    const focusables = getModalFocusableElements(modal);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const inFocusables = focusables.includes(document.activeElement);
    if (e.shiftKey) {
      if (!inFocusables || document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else if (!inFocusables || document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

function openModal({ title, body, confirmText = 'Ya, Lanjutkan', altText = '', cancelText = 'Batal', danger = false, onConfirm, onAlt = null, onCancel = null, sessionId = null }) {
  if (isFeatureGuideOpen()) {
    closeFeatureGuideModal({ restoreFocus: false });
  }
  const modal = document.getElementById('appModal');
  if (!isOverlayVisible(modal)) {
    appState.lastModalTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').textContent = body;
  const confirmBtn = document.getElementById('modalConfirmBtn');
  const altBtn = document.getElementById('modalAltBtn');
  const cancelBtn = document.getElementById('modalCancelBtn');
  confirmBtn.textContent = confirmText;
  if (cancelBtn) cancelBtn.textContent = cancelText;
  if (altBtn) {
    if (altText) {
      altBtn.textContent = altText;
      altBtn.classList.remove('hidden');
    } else {
      altBtn.textContent = '';
      altBtn.classList.add('hidden');
    }
  }
  confirmBtn.className = danger
    ? 'px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold'
    : 'px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold';
  const guarded = (fn) => !sessionId || typeof fn !== 'function' ? fn : () => {
    if (!appState.session || appState.session.finished || appState.session.sessionId !== sessionId) return;
    if (checkActiveCatDeadline()) return;
    fn();
  };
  appState.modalSessionId = sessionId;
  appState.modalConfirmAction = guarded(onConfirm);
  appState.modalAltAction = guarded(onAlt);
  appState.modalCancelAction = guarded(onCancel);
  animateOverlayOpen(modal);
  document.addEventListener('keydown', handleModalKeydown);
  const focusTarget = confirmBtn || document.getElementById('modalDialogPanel');
  if (focusTarget) {
    requestAnimationFrame(() => focusTarget.focus());
  }
}

function closeModal() {
  const modal = document.getElementById('appModal');
  animateOverlayClose(modal, 180);
  document.removeEventListener('keydown', handleModalKeydown);
  appState.modalConfirmAction = null;
  appState.modalAltAction = null;
  appState.modalCancelAction = null;
  appState.modalSessionId = null;
  const trigger = appState.lastModalTrigger;
  appState.lastModalTrigger = null;
  if (trigger && trigger.isConnected && typeof trigger.focus === 'function') {
    trigger.focus();
  }
}

// =========================================================================
// 5C. POPUP TUNGGAL "ALUR BELAJAR SIAPASN 2026" & SETELAN 2 SUB-TAB
// =========================================================================
let toggleSettingsPopoverGlobal = null;
let featureGuideOpen = false;
let featureGuideLastFocus = null;
let activeSettingsTab = 'prefs';
const SETTINGS_TABS = ['prefs', 'backup'];

function isFeatureGuideOpen() {
  return Boolean(featureGuideOpen);
}

function syncBodyScrollLock() {
  const lb = document.getElementById('svgLightbox');
  const lbOpen = Boolean(lb && !lb.classList.contains('hidden'));
  const shouldLock = lbOpen || featureGuideOpen;
  document.body.style.overflow = shouldLock ? 'hidden' : '';
  document.body.style.paddingRight = '';
}

function setSettingsTab(tabName, { focusTab = false } = {}) {
  const target = SETTINGS_TABS.includes(tabName) ? tabName : 'prefs';
  activeSettingsTab = target;
  document.querySelectorAll('#settingsTablist [data-settings-tab]').forEach((btn) => {
    const isActive = btn.getAttribute('data-settings-tab') === target;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
    btn.setAttribute('tabindex', isActive ? '0' : '-1');
    if (isActive && focusTab) btn.focus();
  });
  document.querySelectorAll('#settingsPopover [data-settings-panel]').forEach((panel) => {
    panel.classList.toggle('hidden', panel.getAttribute('data-settings-panel') !== target);
  });
  const pop = document.getElementById('settingsPopover');
  if (pop) pop.scrollTop = 0;
}

function openSettingsModal({ tab = 'prefs' } = {}) {
  if (isFeatureGuideOpen()) {
    closeFeatureGuideModal({ restoreFocus: false, markSeen: true });
  }
  setSettingsTab(tab);
  if (typeof toggleSettingsPopoverGlobal === 'function') {
    toggleSettingsPopoverGlobal(true, { tab });
  }
}

function markGuideSeenOnce() {
  try {
    if (!appState.prefs || typeof appState.prefs !== 'object') appState.prefs = {};
    if (!appState.prefs.guideSeenOnce) {
      appState.prefs.guideSeenOnce = true;
      savePersistedState();
    }
  } catch (e) {
    // Aman di Incognito & iframe Google Sites
  }
}

function setAlwaysShowGuidePref(val) {
  try {
    if (!appState.prefs || typeof appState.prefs !== 'object') appState.prefs = {};
    appState.prefs.alwaysShowGuide = Boolean(val);
    if (!val) appState.prefs.guideSeenOnce = true;
    savePersistedState();
  } catch (e) {
    // Aman di Incognito & iframe Google Sites
  }
}

function handleFeatureGuideKeydown(e) {
  if (!featureGuideOpen) return;
  const modal = document.getElementById('featureGuideModal');
  if (!modal) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closeFeatureGuideModal({ restoreFocus: true, markSeen: true });
    return;
  }
  if (e.key === 'Tab') {
    const focusables = getModalFocusableElements(modal);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const inFocusables = focusables.includes(document.activeElement);
    if (e.shiftKey) {
      if (!inFocusables || document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else if (!inFocusables || document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

function openFeatureGuideModal({ triggerEl = null } = {}) {
  const modal = document.getElementById('featureGuideModal');
  if (!modal) return;
  // Kebijakan Single Active Modal: tutup Setelan lebih dulu jika sedang terbuka
  if (typeof toggleSettingsPopoverGlobal === 'function') {
    toggleSettingsPopoverGlobal(false);
  }
  if (!featureGuideOpen) {
    featureGuideLastFocus = triggerEl instanceof HTMLElement
      ? triggerEl
      : (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  }
  const alwaysCheck = document.getElementById('fgAlwaysShowCheck');
  if (alwaysCheck) {
    let checked = true;
    try {
      checked = appState.prefs && typeof appState.prefs.alwaysShowGuide === 'boolean'
        ? appState.prefs.alwaysShowGuide
        : true;
    } catch (e) {
      checked = true;
    }
    alwaysCheck.checked = checked;
  }
  const bodyEl = modal.querySelector('.fg-modal-body');
  if (bodyEl) bodyEl.scrollTop = 0;

  featureGuideOpen = true;
  animateOverlayOpen(modal);
  syncBodyScrollLock();
  document.addEventListener('keydown', handleFeatureGuideKeydown);
  if (window.lucide) lucide.createIcons();
  requestAnimationFrame(() => {
    const panel = document.getElementById('featureGuidePanel');
    const closeBtn = document.getElementById('closeFeatureGuideBtn');
    (panel || closeBtn)?.focus();
  });
}

function closeFeatureGuideModal({ restoreFocus = true, markSeen = true } = {}) {
  const modal = document.getElementById('featureGuideModal');
  const wasOpen = featureGuideOpen;
  featureGuideOpen = false;
  if (modal) animateOverlayClose(modal, 180);
  document.removeEventListener('keydown', handleFeatureGuideKeydown);
  syncBodyScrollLock();
  if (wasOpen && markSeen) {
    markGuideSeenOnce();
  }
  const trigger = featureGuideLastFocus;
  featureGuideLastFocus = null;
  if (wasOpen && restoreFocus && trigger && trigger.isConnected && trigger.offsetParent !== null && typeof trigger.focus === 'function') {
    trigger.focus();
  }
}

function maybeAutoShowFeatureGuide() {
  if (appState.suppressAutoGuideOnInit) return;
  let seenOnce = false;
  let alwaysShow = true;
  try {
    seenOnce = Boolean(appState.prefs && appState.prefs.guideSeenOnce);
    alwaysShow = appState.prefs && typeof appState.prefs.alwaysShowGuide === 'boolean'
      ? appState.prefs.alwaysShowGuide
      : !seenOnce;
  } catch (e) {
    seenOnce = false;
    alwaysShow = true;
  }
  if (seenOnce && !alwaysShow) return;
  // Jangan tampilkan bila ada sesi CAT aktif / dipulihkan atau modal lain terbuka
  if (appState.session && !appState.session.finished) return;
  if (getValidSavedActiveSession()) return;
  const appModal = document.getElementById('appModal');
  const settingsPop = document.getElementById('settingsPopover');
  const lightbox = document.getElementById('svgLightbox');
  if (isOverlayVisible(appModal) || (appModal && !appModal.classList.contains('hidden'))) return;
  if (isOverlayVisible(settingsPop)) return;
  if (lightbox && !lightbox.classList.contains('hidden')) return;
  openFeatureGuideModal({ triggerEl: null });
}

function switchView(viewName) {
  if (appState.session && !appState.session.finished && appState.currentView === 'practice' && viewName !== 'practice') {
    openModal({
      sessionId: appState.session.sessionId,
      title: 'Tinggalkan Layar Sesi?',
      body: 'Sesi latihan atau simulasi CAT Anda masih berlangsung. Anda dapat meninggalkannya sementara (lanjutkan kapan saja lewat tombol "Lanjutkan CAT" di header) atau membatalkan sesi sepenuhnya.',
      altText: 'Tinggalkan Sementara',
      onAlt: () => {
        recordCurrentQuestionTime();
        pauseQuestionTiming();
        stopTimer();
        saveActiveSession({ silent: true });
        doSwitchView(viewName);
        scheduleCatDeadlineWatch();
        updateResumeCatHeaderBtn();
      },
      confirmText: 'Batalkan Sesi',
      danger: true,
      onConfirm: () => {
        stopTimer();
        clearActiveSession();
        appState.session = null;
        restoreScratchpad();
        doSwitchView(viewName);
        updateResumeCatHeaderBtn();
      }
    });
    return;
  }
  doSwitchView(viewName);
}

function doSwitchView(viewName) {
  stopSpeechIfSpeaking();
  if (viewName !== 'explorer') cancelExplorerBatchLoading();
  appState.currentView = viewName;
  let activeEl = null;
  ['dashboard', 'practice', 'explorer', 'materials', 'calculator'].forEach((v) => {
    const el = document.getElementById(`view-${v}`);
    if (el) {
      const isTarget = v === viewName;
      el.classList.toggle('hidden', !isTarget);
      if (isTarget) activeEl = el;
    }
  });
  if (activeEl) triggerEnterAnim(activeEl, 'anim-view-enter');

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const isActive = btn.getAttribute('data-nav') === viewName;
    btn.classList.toggle('tab-active', isActive);
  });

  const mobileNav = document.getElementById('mobileNav');
  if (mobileNav && isOverlayVisible(mobileNav)) {
    animateOverlayClose(mobileNav, 160);
    document.getElementById('mobileMenuBtn')?.setAttribute('aria-expanded', 'false');
  }

  if (viewName === 'dashboard') {
    renderDashboard();
  } else if (viewName === 'practice') {
    updateSmartBankBadges();
    populateTopicDropdown();
    renderCatPackageProgress();
    if (!appState.session) {
      showPracticeSubView('setup');
    } else if (!appState.session.finished) {
      if (checkActiveCatDeadline()) {
        updateResumeCatHeaderBtn();
        return;
      }
      if (appState.session.mode === 'cat') {
        startCatTimer();
      }
      if (!appState.session.finished && !appState.session.questionEnteredAt) beginQuestionTiming();
    }
  } else if (viewName === 'explorer') {
    appState.expLimit = appState.expPageSize;
    renderExplorer();
  } else if (viewName === 'materials') {
    setMaterialTab(appState.materialTab || 'modul');
  } else if (viewName === 'calculator') {
    updateCalculator();
  }
  updateResumeCatHeaderBtn();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// <SHARED-CORE> (dipakai juga oleh scripts/validate.js — hanya fungsi murni, tanpa DOM)
function shuffleArray(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Mengacak (atau menjaga urutan baku jika shuffle=false) urutan options per sesi dan memetakan ulang correctIndex & weights.
// `_order[posisiBaru] = indeksAsli` dipakai untuk menerjemahkan jawaban tersimpan.
function prepareQuestion(q, rng = Math.random, opts = {}) {
  const shouldShuffle = !(opts && opts.shuffle === false);
  const baseOrder = q.options.map((_, i) => i);
  const order = shouldShuffle ? shuffleArray(baseOrder, rng) : baseOrder;
  const copy = { ...q, options: order.map((i) => q.options[i]), _order: order };
  if (Array.isArray(q.weights)) copy.weights = order.map((i) => q.weights[i]);
  if (typeof q.correctIndex === 'number') copy.correctIndex = order.indexOf(q.correctIndex);
  return copy;
}

// Skor satu soal: TWK/TIU = 5 jika correctIndex, TKP = weights[ans]; tanpa jawaban = 0.
function scoreQuestion(q, ans) {
  if (ans === undefined || ans === null) return 0;
  if (q.subtest === 'TKP') return (q.weights && q.weights[ans]) || 0;
  return ans === q.correctIndex ? 5 : 0;
}

// Indeks opsi terbaik (kunci / bobot 5) pada soal.
function bestOptionIndex(q) {
  return q.subtest === 'TKP' ? q.weights.indexOf(5) : q.correctIndex;
}

// Identifikasi soal TIU Figural (berdasarkan aspek Figural atau keberadaan visualSvg).
function isFiguralQuestion(q) {
  return q.subtest === 'TIU' && (/^Figural\b/i.test((q.aspect || '').trim()) || Boolean(q.visualSvg));
}

// Seleksi soal Full Marathon CAT BKN (110 soal):
// 30 TWK + 35 TIU (target desain internal: 9–10 Figural + 25–26 Verbal/Numerik; KepmenPANRB 674/2026 menetapkan 35 TIU tanpa subkuota figural) + 45 TKP.
function selectFullMarathonQuestions(bank, rng = Math.random) {
  const twk = shuffleArray(bank.filter((q) => q.subtest === 'TWK'), rng).slice(0, 30);
  const tiuFiguralPool = bank.filter((q) => isFiguralQuestion(q));
  const tiuOtherPool = bank.filter((q) => q.subtest === 'TIU' && !isFiguralQuestion(q));
  const figuralQuota = Math.min(tiuFiguralPool.length, rng() < 0.5 ? 9 : 10);
  const tiu = shuffleArray([
    ...shuffleArray(tiuFiguralPool, rng).slice(0, figuralQuota),
    ...shuffleArray(tiuOtherPool, rng).slice(0, 35 - figuralQuota)
  ], rng);
  const tkp = shuffleArray(bank.filter((q) => q.subtest === 'TKP'), rng).slice(0, 45);
  return [...twk, ...tiu, ...tkp];
}

// Mempertahankan maks N riwayat sesi TERBARU secara konsisten (impor maupun penyimpanan lokal).
function trimHistoryToLatest(arr, maxItems = 500) {
  if (!Array.isArray(arr)) return [];
  const limit = Math.max(1, Math.floor(Number(maxItems) || 500));
  return arr.length > limit ? arr.slice(-limit) : arr.slice();
}

// Pencatatan log target harian berbasis jumlah soal yang BENAR-BENAR DIJAWAB (0 jawaban -> +0).
function applyDailyProgressLog(dailyLog, dateKey, answeredCount) {
  const next = dailyLog && typeof dailyLog === 'object' && !Array.isArray(dailyLog) ? { ...dailyLog } : {};
  const delta = Math.floor(Number(answeredCount) || 0);
  if (!dateKey || delta <= 0) return next;
  next[dateKey] = (Number(next[dateKey]) || 0) + delta;
  const keys = Object.keys(next).sort();
  while (keys.length > 90) {
    delete next[keys.shift()];
  }
  return next;
}

// Sanitizer Allowlist SVG untuk visualSvg (DOMParser di browser + fallback parser murni di Node).
const ALLOWED_SVG_TAGS = new Set([
  'svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline',
  'polygon', 'text', 'tspan', 'defs', 'marker', 'clippath', 'title', 'desc'
]);
const ALLOWED_SVG_ATTRS = new Set([
  'viewbox', 'width', 'height', 'd', 'x', 'y', 'cx', 'cy', 'r', 'rx', 'ry',
  'x1', 'y1', 'x2', 'y2', 'points', 'transform', 'fill', 'stroke',
  'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin',
  'opacity', 'font-size', 'font-weight', 'font-family', 'text-anchor',
  'dominant-baseline', 'role', 'aria-label', 'aria-hidden', 'class', 'id',
  'marker-end', 'xmlns'
]);
const SVG_ATTR_CANONICAL = { viewbox: 'viewBox' };
const SVG_TAG_CANONICAL = { clippath: 'clipPath' };

function isSafeSvgAttrValue(nameLower, val) {
  const s = String(val || '').trim();
  if (/^(javascript|vbscript|data):/i.test(s)) return false;
  if (/javascript\s*:|expression\s*\(|url\s*\(\s*['"]?\s*(javascript|data):/i.test(s)) return false;
  if (nameLower.startsWith('on')) return false;
  return true;
}

function sanitizeSvg(rawMarkup) {
  if (typeof rawMarkup !== 'string') return '';
  const trimmed = rawMarkup.trim();
  if (!trimmed) return '';

  // Browser path: DOMParser strict allowlist reconstruction
  if (typeof DOMParser !== 'undefined' && typeof document !== 'undefined') {
    try {
      const parser = new DOMParser();
      let doc = parser.parseFromString(trimmed, 'image/svg+xml');
      const parseErr = doc && doc.querySelector && doc.querySelector('parsererror');
      let root = (!parseErr && doc && doc.documentElement) ? doc.documentElement : null;
      if (!root || root.tagName.toLowerCase() !== 'svg') {
        const htmlDoc = parser.parseFromString(trimmed, 'text/html');
        root = htmlDoc && htmlDoc.body ? htmlDoc.body.querySelector('svg') : null;
      }
      if (!root || root.tagName.toLowerCase() !== 'svg') return '';

      const SVG_NS = 'http://www.w3.org/2000/svg';
      const cloneSafeNode = (node) => {
        if (node.nodeType === 3) return document.createTextNode(node.nodeValue || '');
        if (node.nodeType !== 1) return null;
        const tagLower = node.tagName.toLowerCase();
        if (!ALLOWED_SVG_TAGS.has(tagLower)) return null;
        const cleanTag = SVG_TAG_CANONICAL[tagLower] || tagLower;
        const el = document.createElementNS(SVG_NS, cleanTag);
        if (node.attributes) {
          for (let i = 0; i < node.attributes.length; i++) {
            const attr = node.attributes[i];
            const attrLower = attr.name.toLowerCase();
            if (!ALLOWED_SVG_ATTRS.has(attrLower)) continue;
            if (!isSafeSvgAttrValue(attrLower, attr.value)) continue;
            const outName = SVG_ATTR_CANONICAL[attrLower] || attrLower;
            el.setAttribute(outName, attr.value);
          }
        }
        for (let i = 0; i < node.childNodes.length; i++) {
          const childClean = cloneSafeNode(node.childNodes[i]);
          if (childClean) el.appendChild(childClean);
        }
        return el;
      };

      const safeRoot = cloneSafeNode(root);
      if (!safeRoot) return '';
      if (typeof XMLSerializer !== 'undefined') {
        return new XMLSerializer().serializeToString(safeRoot);
      }
      return safeRoot.outerHTML || '';
    } catch (e) {
      return '';
    }
  }

  // Fallback pure sanitizer (mis. saat dijalankan di Node untuk uji unit tanpa DOM)
  let s = trimmed
    .replace(/<(script|foreignObject|iframe|object|embed|style|image|link)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|foreignObject|iframe|object|embed|style|image|link)\b[^>]*\/?>/gi, '');
  if (!/^<svg\b/i.test(s)) return '';
  s = s.replace(/<(\/?)([a-zA-Z0-9:-]+)([^>]*)>/g, (full, slash, tag, attrs) => {
    const tagLower = tag.toLowerCase();
    if (!ALLOWED_SVG_TAGS.has(tagLower)) return '';
    const canonTag = SVG_TAG_CANONICAL[tagLower] || tagLower;
    if (slash) return `</${canonTag}>`;
    const selfClose = /\/\s*$/.test(attrs);
    const cleanAttrs = [];
    const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m;
    while ((m = attrRe.exec(attrs)) !== null) {
      const aLower = m[1].toLowerCase();
      const val = m[2] !== undefined ? m[2] : (m[3] || '');
      if (!ALLOWED_SVG_ATTRS.has(aLower)) continue;
      if (!isSafeSvgAttrValue(aLower, val)) continue;
      const outName = SVG_ATTR_CANONICAL[aLower] || aLower;
      cleanAttrs.push(`${outName}="${val.replace(/"/g, '&quot;')}"`);
    }
    return `<${canonTag}${cleanAttrs.length ? ' ' + cleanAttrs.join(' ') : ''}${selfClose ? '/' : ''}>`;
  });
  return s;
}

// Status Penguasaan Soal per ID (Sinkron otomatis CAT/Latihan -> Bank Pembahasan)
function isValidMasteryReason(reason) {
  return reason === 'correct' ||
    reason === 'wrong' ||
    reason === 'skipped' ||
    reason === 'tkp_suboptimal' ||
    reason === 'manual';
}

function sanitizeQuestionMasteryMap(raw, maxEntries = 5000) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= maxEntries) break;
    if (typeof k !== 'string' || !k.trim() || !v || typeof v !== 'object' || Array.isArray(v)) continue;
    const status = v.status === 'understood' || v.status === 'review' ? v.status : null;
    if (!status) continue;
    const lastScore = Math.max(0, Math.min(5, Math.floor(Number(v.lastScore) || 0)));
    const reason = isValidMasteryReason(v.reason)
      ? v.reason
      : (status === 'understood' ? 'manual' : 'wrong');
    const updatedAt = Number.isFinite(Number(v.updatedAt)) && Number(v.updatedAt) >= 0
      ? Math.floor(Number(v.updatedAt))
      : 0;
    out[k.trim().slice(0, 80)] = { status, lastScore, reason, updatedAt };
    count += 1;
  }
  return out;
}

function computeQuestionMasteryEntry(question, selectedIndex, nowTs = Date.now()) {
  const ts = Number.isFinite(Number(nowTs)) ? Math.floor(Number(nowTs)) : Date.now();
  if (selectedIndex === undefined || selectedIndex === null) {
    return { status: 'review', lastScore: 0, reason: 'skipped', updatedAt: ts };
  }
  const score = Math.max(0, Math.min(5, Math.floor(Number(scoreQuestion(question, selectedIndex)) || 0)));
  if (score === 5) {
    return { status: 'understood', lastScore: 5, reason: 'correct', updatedAt: ts };
  }
  if (question && question.subtest === 'TKP') {
    return { status: 'review', lastScore: Math.max(0, Math.min(4, score)), reason: 'tkp_suboptimal', updatedAt: ts };
  }
  return { status: 'review', lastScore: 0, reason: 'wrong', updatedAt: ts };
}

function applySessionMasteryUpdate(masteryMap, questions, answers, nowTs = Date.now()) {
  const next = masteryMap && typeof masteryMap === 'object' && !Array.isArray(masteryMap) ? { ...masteryMap } : {};
  if (!Array.isArray(questions)) return next;
  const ansMap = answers && typeof answers === 'object' ? answers : {};
  questions.forEach((q) => {
    if (!q || !q.id) return;
    next[q.id] = computeQuestionMasteryEntry(q, ansMap[q.id], nowTs);
  });
  return next;
}

function applyManualMasteryOverride(masteryMap, questionId, targetStatus, nowTs = Date.now()) {
  const next = masteryMap && typeof masteryMap === 'object' && !Array.isArray(masteryMap) ? { ...masteryMap } : {};
  if (typeof questionId !== 'string' || !questionId.trim()) return next;
  const ts = Number.isFinite(Number(nowTs)) ? Math.floor(Number(nowTs)) : Date.now();
  const qid = questionId.trim();
  if (targetStatus === 'understood') {
    next[qid] = { status: 'understood', lastScore: 5, reason: 'manual', updatedAt: ts };
  } else {
    next[qid] = { status: 'review', lastScore: 0, reason: 'manual', updatedAt: ts };
  }
  return next;
}

function getMasteryBadgeMeta(entry) {
  if (!entry || typeof entry !== 'object') return null;
  if (entry.status === 'understood') {
    return { text: '✓ Sudah Dipahami', cls: 'mastery-badge mastery-badge--understood' };
  }
  if (entry.status === 'review') {
    if (entry.reason === 'wrong') {
      return { text: 'Perlu Diulang · Salah', cls: 'mastery-badge mastery-badge--wrong' };
    }
    if (entry.reason === 'skipped') {
      return { text: 'Perlu Diulang · Terlewat', cls: 'mastery-badge mastery-badge--skipped' };
    }
    if (entry.reason === 'tkp_suboptimal') {
      const sc = Math.max(0, Math.min(4, Math.floor(Number(entry.lastScore) || 0)));
      return { text: `Perlu Diulang · TKP ${sc}/5`, cls: 'mastery-badge mastery-badge--tkp' };
    }
    return { text: 'Perlu Diulang', cls: 'mastery-badge mastery-badge--manual' };
  }
  return null;
}

// Retensi Snapshot Riwayat: hanya N sesi TERBARU yang mempertahankan field `snapshot` detail.
function pruneHistorySnapshots(history, maxSnapshots = 50) {
  if (!Array.isArray(history)) return [];
  const keep = Math.max(0, Math.floor(Number(maxSnapshots) || 50));
  const cutoff = Math.max(0, history.length - keep);
  return history.map((item, idx) => {
    if (!item || typeof item !== 'object') return item;
    if (idx < cutoff && Object.prototype.hasOwnProperty.call(item, 'snapshot')) {
      const clone = { ...item };
      delete clone.snapshot;
      return clone;
    }
    return item;
  });
}

// Rekonstruksi sesi lengkap + skor dari snapshot ringkas (akurat baik Acak Opsi ON maupun OFF).
function reconstructSessionFromSnapshot(snapshot, questionBank, opts = {}) {
  if (!snapshot || typeof snapshot !== 'object' || !Array.isArray(snapshot.items) || !Array.isArray(questionBank)) {
    return null;
  }
  const shuffleOptions = Boolean(opts && opts.shuffleOptions);
  const rng = (opts && typeof opts.rng === 'function') ? opts.rng : Math.random;
  const byId = new Map();
  questionBank.forEach((q) => {
    if (q && q.id) byId.set(q.id, q);
  });

  const questions = [];
  const answers = {};
  const questionTimes = {};
  const flagged = {};
  const stats = {
    TWK: { count: 0, raw: 0, maxRaw: 0, correct: 0, totalSec: 0 },
    TIU: { count: 0, raw: 0, maxRaw: 0, correct: 0, totalSec: 0 },
    TKP: { count: 0, raw: 0, maxRaw: 0, maxScoreHits: 0, totalSec: 0 }
  };
  let slowestQ = null;
  let slowestSec = -1;

  snapshot.items.forEach((tuple) => {
    if (!Array.isArray(tuple) || tuple.length < 2) return;
    const qid = String(tuple[0] || '');
    const origIdx = tuple[1];
    const sec = Math.max(0, Math.round(Number(tuple[2]) || 0));
    const isFlag = Boolean(tuple[3]);
    const baseQ = byId.get(qid);
    if (!baseQ) return;

    const prepared = prepareQuestion(baseQ, rng, { shuffle: shuffleOptions });
    const idx = questions.length;
    questions.push(prepared);
    questionTimes[prepared.id] = sec;
    if (isFlag) flagged[prepared.id] = true;

    let displayedAns;
    if (Number.isInteger(origIdx) && origIdx >= 0 && origIdx < prepared.options.length) {
      displayedAns = Array.isArray(prepared._order) ? prepared._order.indexOf(origIdx) : origIdx;
      if (displayedAns >= 0) answers[prepared.id] = displayedAns;
    }

    const sub = stats[prepared.subtest];
    if (sub) {
      sub.count += 1;
      sub.maxRaw += 5;
      sub.totalSec += sec;
      if (sec > slowestSec) {
        slowestSec = sec;
        slowestQ = { idx: idx + 1, subtest: prepared.subtest, aspect: prepared.aspect, sec };
      }
      if (displayedAns !== undefined && displayedAns >= 0) {
        const earned = scoreQuestion(prepared, displayedAns);
        if (prepared.subtest === 'TKP') {
          sub.raw += earned;
          if (earned === 5) sub.maxScoreHits += 1;
        } else if (earned === 5) {
          sub.raw += 5;
          sub.correct += 1;
        }
      }
    }
  });

  if (!questions.length) return null;

  const projTwk = stats.TWK.maxRaw > 0 ? Math.round((stats.TWK.raw / stats.TWK.maxRaw) * 150) : null;
  const projTiu = stats.TIU.maxRaw > 0 ? Math.round((stats.TIU.raw / stats.TIU.maxRaw) * 175) : null;
  const projTkp = stats.TKP.maxRaw > 0 ? Math.round((stats.TKP.raw / stats.TKP.maxRaw) * 225) : null;
  const passTwk = projTwk !== null ? projTwk >= 65 : true;
  const passTiu = projTiu !== null ? projTiu >= 80 : true;
  const passTkp = projTkp !== null ? projTkp >= 166 : true;
  const passedAll = passTwk && passTiu && passTkp;
  const projectedTotal = (projTwk || 0) + (projTiu || 0) + (projTkp || 0);
  const rawTotal = stats.TWK.raw + stats.TIU.raw + stats.TKP.raw;
  const rawMax = stats.TWK.maxRaw + stats.TIU.maxRaw + stats.TKP.maxRaw;
  const mode = snapshot.mode === 'cat' ? 'cat' : 'practice';
  const kind = mode === 'cat' ? (questions.length === 110 ? 'full' : 'mini') : 'practice';
  const pct = rawMax > 0 ? Math.round((rawTotal / rawMax) * 100) : 0;

  return {
    session: {
      mode,
      pkg: snapshot.pkg || '',
      label: snapshot.title || 'Riwayat Sesi',
      questions,
      answers,
      flagged,
      questionTimes,
      elapsedSeconds: Math.max(0, Math.round(Number(snapshot.elapsedSec) || 0)),
      durationSec: Math.max(0, Math.round(Number(snapshot.limitSec) || 0)),
      targetScoreAtSubmit: Number(snapshot.targetScoreAtSubmit) || 400,
      finished: true
    },
    res: {
      stats,
      projTwk,
      projTiu,
      projTkp,
      passTwk,
      passTiu,
      passTkp,
      passedAll,
      projectedTotal,
      rawTotal,
      rawMax,
      slowestQ,
      kind,
      pct
    }
  };
}

// Fungsi Murni Diagnosis Personal & Rekomendasi Langkah Berikutnya (4 Kondisi)
function formatMmSsCore(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function cleanAspectNameCore(raw) {
  const s = String(raw || '').split('·')[0].trim();
  return s.replace(/\s*\(Pengayaan\)\s*$/i, '').trim() || 'Umum';
}

function buildSessionDiagnosis(input) {
  const questions = Array.isArray(input && input.questions) ? input.questions : [];
  const answers = (input && input.answers && typeof input.answers === 'object') ? input.answers : {};
  const questionTimes = (input && input.questionTimes && typeof input.questionTimes === 'object') ? input.questionTimes : {};
  const kind = (input && input.kind) || 'mini';
  const pkg = String((input && input.pkg) || '');
  const elapsedSeconds = Math.max(0, Math.round(Number(input && input.elapsedSeconds) || 0));
  const targetScore = Math.max(286, Math.min(550, Math.round(Number(input && input.targetScore) || 400)));

  const totalQuestions = questions.length;
  let answeredCount = 0;
  let skippedCount = 0;
  let improvableCount = 0;
  let tkpScore4Count = 0;
  let tkpLowCount = 0;
  let rawTotal = 0;
  let rawMax = 0;
  let sumQSec = 0;

  const subMap = {
    TWK: { subtest: 'TWK', count: 0, answered: 0, raw: 0, maxRaw: 0, correct: 0, totalSec: 0 },
    TIU: { subtest: 'TIU', count: 0, answered: 0, raw: 0, maxRaw: 0, correct: 0, totalSec: 0 },
    TKP: { subtest: 'TKP', count: 0, answered: 0, raw: 0, maxRaw: 0, max5: 0, totalSec: 0 }
  };
  const aspMap = {};

  questions.forEach((q) => {
    if (!q || !q.id) return;
    const ans = answers[q.id];
    const hasAns = ans !== undefined && ans !== null;
    const sec = Math.max(0, Number(questionTimes[q.id]) || 0);
    sumQSec += sec;
    rawMax += 5;

    const sub = subMap[q.subtest];
    if (sub) {
      sub.count += 1;
      sub.maxRaw += 5;
      sub.totalSec += sec;
    }

    const aspKey = cleanAspectNameCore(q.aspect);
    if (!aspMap[aspKey]) {
      aspMap[aspKey] = { aspect: aspKey, subtest: q.subtest, count: 0, raw: 0, maxRaw: 0, correct: 0, wrongOrSub: 0, totalSec: 0 };
    }
    aspMap[aspKey].count += 1;
    aspMap[aspKey].maxRaw += 5;
    aspMap[aspKey].totalSec += sec;

    if (hasAns) {
      answeredCount += 1;
      if (sub) sub.answered += 1;
      const earned = scoreQuestion(q, ans);
      rawTotal += earned;
      if (sub) sub.raw += earned;
      aspMap[aspKey].raw += earned;
      if (q.subtest === 'TKP') {
        if (earned === 5) {
          if (sub) sub.max5 += 1;
          aspMap[aspKey].correct += 1;
        } else {
          improvableCount += 1;
          aspMap[aspKey].wrongOrSub += 1;
          if (earned === 4) tkpScore4Count += 1;
          else tkpLowCount += 1;
        }
      } else if (earned === 5) {
        if (sub) sub.correct += 1;
        aspMap[aspKey].correct += 1;
      } else {
        improvableCount += 1;
        aspMap[aspKey].wrongOrSub += 1;
      }
    } else {
      skippedCount += 1;
      improvableCount += 1;
      aspMap[aspKey].wrongOrSub += 1;
    }
  });

  const pct = rawMax > 0 ? Math.round((rawTotal / rawMax) * 100) : 0;
  const answeredRatio = totalQuestions > 0 ? answeredCount / totalQuestions : 0;
  const activeTime = Math.max(sumQSec, elapsedSeconds);
  const overallAvgSec = answeredCount > 0 ? Math.round(activeTime / answeredCount) : 0;

  // Kondisi 1: Data Belum Cukup (< 50% terjawab, termasuk 0 jawaban)
  if (totalQuestions === 0 || answeredCount === 0 || answeredRatio < 0.5) {
    return {
      tier: 'insufficient_data',
      badge: 'Data Belum Cukup',
      title: 'Sesi Belum Cukup untuk Diagnosis Utuh',
      summary: `Baru ${answeredCount} dari ${totalQuestions} soal yang terisi (durasi ${formatMmSsCore(elapsedSeconds)}), jadi peta kekuatan dan kelemahan Anda belum terbaca utuh. Selesaikan minimal separuh soal untuk mendapatkan rekomendasi belajar yang akurat.`,
      rows: [],
      weakestAspect: null,
      strongestLabel: null,
      improvableCount,
      overallAvgSec,
      actions: [
        { type: 'retry', label: 'Ulangi Sesi Sekarang', primary: true },
        { type: 'review_all', label: 'Intip Pembahasan', primary: false }
      ]
    };
  }

  const activeSubs = Object.values(subMap)
    .filter((s) => s.count > 0)
    .map((s) => ({
      ...s,
      pct: Math.round((s.raw / s.maxRaw) * 100),
      avgSec: Math.round(s.totalSec / s.count),
      tkpAvg: s.subtest === 'TKP' ? Number((s.raw / s.count).toFixed(1)) : null
    }));

  const aspects = Object.values(aspMap).map((a) => ({
    ...a,
    pct: Math.round((a.raw / a.maxRaw) * 100),
    tkpAvg: a.subtest === 'TKP' ? Number((a.raw / a.count).toFixed(1)) : null
  }));

  const aspectsByBest = [...aspects].sort((a, b) => (b.pct - a.pct) || (b.count - a.count));
  const aspectsByWorst = [...aspects].sort((a, b) => (a.pct - b.pct) || (b.wrongOrSub - a.wrongOrSub) || (b.count - a.count));
  const subsByBest = [...activeSubs].sort((a, b) => b.pct - a.pct);
  const weakestAspect = aspectsByWorst[0] || null;
  const strongestAspect = aspectsByBest[0] || null;
  const strongestSub = subsByBest[0] || null;

  const slowSubtests = activeSubs.filter((s) => s.avgSec > 54).sort((a, b) => b.avgSec - a.avgSec);
  const slowestSub = slowSubtests[0] || null;

  const projTwk = subMap.TWK.maxRaw > 0 ? Math.round((subMap.TWK.raw / subMap.TWK.maxRaw) * 150) : null;
  const projTiu = subMap.TIU.maxRaw > 0 ? Math.round((subMap.TIU.raw / subMap.TIU.maxRaw) * 175) : null;
  const projTkp = subMap.TKP.maxRaw > 0 ? Math.round((subMap.TKP.raw / subMap.TKP.maxRaw) * 225) : null;
  const passedAll = (projTwk === null || projTwk >= 65) && (projTiu === null || projTiu >= 80) && (projTkp === null || projTkp >= 166);
  const projectedTotal = (projTwk || 0) + (projTiu || 0) + (projTkp || 0);

  const hasSubBelow65 = activeSubs.some((s) => s.pct < 65);
  const hasAspectBelow65 = aspects.some((a) => a.pct < 65);
  const tkpObj = activeSubs.find((s) => s.subtest === 'TKP');
  const hasTkpLowAvg = Boolean(tkpObj && tkpObj.tkpAvg < 3.7);
  const marathonFailedPg = kind === 'full' && !passedAll;

  const formatAspectStat = (a) => {
    if (!a) return '';
    if (a.subtest === 'TKP') return `${a.subtest} · ${a.aspect} (rata-rata ${a.tkpAvg}/5)`;
    return `${a.subtest} · ${a.aspect} (${a.correct}/${a.count} benar)`;
  };

  const strongLine = (() => {
    if (strongestAspect && strongestAspect.pct >= 70) {
      return `${formatAspectStat(strongestAspect)} — akurasi ${strongestAspect.pct}%, layak dipertahankan sebagai lumbung poin.`;
    }
    if (strongestSub) {
      return `${strongestSub.subtest} (${strongestSub.pct}%) menjadi pijakan terbaik di sesi ini untuk mulai menaikkan skor bertahap.`;
    }
    return 'Sebagian soal dasar sudah berhasil dijawab tepat sebagai pijakan awal.';
  })();

  const paceLine = (() => {
    if (slowestSub) {
      return `Rata-rata ${slowestSub.subtest} Anda ${slowestSub.avgSec} dtk/soal (di atas tempo ideal ≤ 54 dtk/soal) — lewati dulu soal panjang di atas 60 detik lalu tandai Ragu.`;
    }
    if (overallAvgSec > 54) {
      return `Rata-rata tempo Anda ${overallAvgSec} dtk/soal (ideal BKN ≤ 54 dtk/soal) — biasakan menandai Ragu dan pindah lebih cepat saat buntu di satu nomor.`;
    }
    return `Tempo Anda sudah terjaga (${overallAvgSec} dtk/soal, di bawah batas ideal ≤ 54 dtk/soal), sehingga energi bisa difokuskan penuh pada ketelitian.`;
  })();

  // Kondisi 4: Performa Sangat Kuat
  const isStrong = (kind === 'full' && passedAll && projectedTotal >= targetScore && overallAvgSec <= 54) ||
    (kind !== 'full' && pct >= 85 && overallAvgSec <= 54 && !hasSubBelow65 && !hasTkpLowAvg);
  if (isStrong) {
    const pkgMatch = pkg.match(/^paket(\d{1,2})$/);
    const pkgNum = pkgMatch ? Number(pkgMatch[1]) : 0;
    const nextPkgActions = [];
    if (pkgNum >= 1 && pkgNum < 50) {
      nextPkgActions.push({ type: 'next_pkg', pkg: `paket${pkgNum + 1}`, label: `Lanjut ke Paket ${pkgNum + 1}`, primary: true });
      nextPkgActions.push({ type: 'marathon', label: 'Tantang Full Marathon (110 Soal)', primary: false });
    } else {
      nextPkgActions.push({ type: 'marathon', label: 'Tantang Full Marathon (110 Soal)', primary: true });
      if (improvableCount > 0) {
        nextPkgActions.push({ type: 'review_wrong', label: `Bedah Soal Belum Sempurna (${improvableCount})`, primary: false });
      }
    }
    return {
      tier: 'strong',
      badge: 'Performa Sangat Kuat',
      title: 'Akurasi & Tempo Sesi Ini Sangat Solid',
      summary: `Capaian ${pct}% dengan tempo rata-rata ${overallAvgSec} dtk/soal menunjukkan penguasaan materi dan manajemen waktu Anda berada di jalur kompetitif.`,
      rows: [
        { kind: 'good', label: 'Sudah Kuat', text: strongLine },
        { kind: 'pace', label: 'Catatan Tempo', text: paceLine }
      ],
      weakestAspect,
      strongestLabel: strongestAspect ? strongestAspect.aspect : null,
      improvableCount,
      overallAvgSec,
      actions: nextPkgActions
    };
  }

  // Kondisi 2: Ada Aspek Rawan / Di Bawah Standar
  if (hasSubBelow65 || hasAspectBelow65 || hasTkpLowAvg || marathonFailedPg) {
    const skipNote = skippedCount > 0 ? ` Selain itu, ada ${skippedCount} soal yang masih kosong/terlewat.` : '';
    const tkpNote = tkpLowCount > 0 ? ` Perhatikan juga ${tkpLowCount} soal TKP yang masih bernilai ≤ 3/5.` : '';
    const priorityLine = weakestAspect
      ? `Fokus utama pada ${formatAspectStat(weakestAspect)}.${skipNote}${tkpNote}`
      : `Masih ada subtes di bawah standar minimal.${skipNote}`;

    const actions = [];
    if (weakestAspect) {
      actions.push({
        type: 'drill_weakest',
        subtest: weakestAspect.subtest,
        aspect: weakestAspect.aspect,
        label: `Latih ${weakestAspect.aspect} (10 Soal)`,
        primary: true
      });
      actions.push({
        type: 'open_module',
        subtest: weakestAspect.subtest,
        aspect: weakestAspect.aspect,
        label: `Buka Modul ${weakestAspect.subtest}`,
        primary: false
      });
    }
    if (improvableCount > 0) {
      actions.push({
        type: 'review_wrong',
        label: `Bedah Soal Perlu Diulang (${improvableCount})`,
        primary: false
      });
    }

    return {
      tier: 'needs_work',
      badge: 'Prioritas Perbaikan',
      title: 'Ada Aspek Spesifik yang Perlu Dikejar Lebih Dulu',
      summary: `Dari ${answeredCount}/${totalQuestions} soal terjawab (${pct}%), fokus memperbaiki 1 aspek terlemah berikut akan memberi lonjakan skor paling cepat.`,
      rows: [
        { kind: 'good', label: 'Sudah Kuat', text: strongLine },
        { kind: 'warn', label: 'Prioritas Perbaikan', text: priorityLine },
        { kind: 'pace', label: 'Catatan Tempo', text: paceLine }
      ],
      weakestAspect,
      strongestLabel: strongestAspect ? strongestAspect.aspect : null,
      improvableCount,
      overallAvgSec,
      actions
    };
  }

  // Kondisi 3: Cukup Baik — Tahap Optimasi
  const tkpPushNote = tkpScore4Count > 0
    ? `Terdapat ${tkpScore4Count} soal TKP bernilai 4/5 yang tinggal didorong ke poin 5 (+${tkpScore4Count} poin cepat). `
    : '';
  const optPriority = weakestAspect
    ? `${tkpPushNote}Aspek dengan ruang naik terbesar: ${formatAspectStat(weakestAspect)}.`
    : `${tkpPushNote}Perhalus ketelitian pada opsi pengecoh untuk menembus ≥ 85%.`;

  const optActions = [];
  if (weakestAspect) {
    optActions.push({
      type: 'drill_weakest',
      subtest: weakestAspect.subtest,
      aspect: weakestAspect.aspect,
      label: `Latih ${weakestAspect.aspect} (10 Soal)`,
      primary: true
    });
  }
  if (improvableCount > 0) {
    optActions.push({
      type: 'review_wrong',
      label: `Bedah Soal Belum Sempurna (${improvableCount})`,
      primary: optActions.length === 0
    });
  }

  return {
    tier: 'good_optimize',
    badge: 'Tahap Optimasi',
    title: 'Fondasi Sudah Baik — Tinggal Dorong ke Skor Kompetitif',
    summary: `Capaian ${pct}% sudah berada di jalur aman. Memoles detail kecil dan soal TKP bernilai 4/5 adalah cara tercepat menembus peringkat 3× formasi.`,
    rows: [
      { kind: 'good', label: 'Sudah Kuat', text: strongLine },
      { kind: 'warn', label: 'Jalur Cepat Naik Skor', text: optPriority },
      { kind: 'pace', label: 'Catatan Tempo', text: paceLine }
    ],
    weakestAspect,
    strongestLabel: strongestAspect ? strongestAspect.aspect : null,
    improvableCount,
    overallAvgSec,
    actions: optActions
  };
}

// --- T-01: Penegakan Deadline CAT Terpusat ---
function isCatDeadlineExpired(session, nowTs = Date.now()) {
  if (!session || session.finished || session.mode !== 'cat') return false;
  const endTime = Number(session.endTime);
  return Number.isFinite(endTime) && endTime > 0 && nowTs >= endTime;
}

function enforceCatDeadlineIfExpired(session, { nowTs = Date.now(), onTimeout = null } = {}) {
  if (!isCatDeadlineExpired(session, nowTs)) return false;
  if (typeof onTimeout === 'function') onTimeout({ reason: 'timeout' });
  return true;
}

// --- T-04: Urutan Penyimpanan Aman saat finishSession ---
function finalizeSessionSave({ saveState, clearActive } = {}) {
  let savedOk = false;
  let activeCleared = false;
  try {
    savedOk = Boolean(typeof saveState === 'function' ? saveState() : false);
  } catch (e) {
    savedOk = false;
  }
  if (savedOk && typeof clearActive === 'function') {
    try { activeCleared = Boolean(clearActive()); } catch (e) { activeCleared = false; }
  }
  return { savedOk, activeCleared };
}

// --- T-09: Sanitasi Map Catatan Pribadi ---
function sanitizeNotesMap(obj, maxEntries = 2500, maxLen = 5000) {
  const out = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  let count = 0;
  for (const [k, v] of Object.entries(obj)) {
    if (count >= maxEntries) break;
    if (typeof k === 'string' && k.trim() && typeof v === 'string') {
      out[k.trim().slice(0, 80)] = v.slice(0, maxLen);
      count += 1;
    }
  }
  return out;
}

// --- T-02 & T-03: Validasi Payload Backup Terpusat (sesi hingga 1500 soal / skor 7500) ---
function validateBackupPayloadCore(raw, { defaultPrefs = {}, maxHistoryItems = 500 } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Struktur JSON harus berupa objek backup.');
  }
  if (raw.app && raw.app !== 'SiapASN') {
    throw new Error('File bukan backup resmi dari aplikasi SiapASN.');
  }
  const knownKeys = [
    'history', 'studiedMaterials', 'masteredFlashcards',
    'materialNotes', 'questionNotes', 'errorBank',
    'bookmarks', 'understoodQuestions', 'questionMastery',
    'aspectStats', 'dailyLog', 'moduleQuizAnswers', 'moduleQuizOrders', 'prefs'
  ];
  const hasKnownKey = knownKeys.some((k) => Object.prototype.hasOwnProperty.call(raw, k));
  if (!hasKnownKey) {
    throw new Error('Objek JSON tidak memuat data progres SiapASN.');
  }

  const MAX_SESSION_Q = 1500;
  const MAX_SESSION_RAW = 7500;
  const adjustments = [];
  const boundStr = (v, maxLen = 200) => (typeof v === 'string' ? v.slice(0, maxLen) : '');
  const cleanStringArray = (arr, maxItems = 2500, maxLen = 80) => {
    if (!Array.isArray(arr)) return [];
    const out = [];
    const seen = new Set();
    for (const item of arr) {
      if (out.length >= maxItems) break;
      if (typeof item === 'string' && item.trim()) {
        const s = item.trim().slice(0, maxLen);
        if (!seen.has(s)) {
          seen.add(s);
          out.push(s);
        }
      }
    }
    return out;
  };

  let notesSkipped = 0;
  let notesTrimmed = 0;
  let noteCharsTrimmed = 0;
  const cleanNotesChecked = (obj) => {
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [, v] of Object.entries(obj)) {
        if (typeof v !== 'string') notesSkipped += 1;
        else if (v.length > 5000) { notesTrimmed += 1; noteCharsTrimmed += v.length - 5000; }
      }
    }
    return sanitizeNotesMap(obj);
  };

  const cleanHistory = [];
  let historyTrimmedCount = 0;
  let corruptHistorySkipped = 0;
  let snapshotItemsTrimmed = 0;
  if (Array.isArray(raw.history)) {
    if (raw.history.length > maxHistoryItems) {
      historyTrimmedCount = raw.history.length - maxHistoryItems;
      adjustments.push(`${historyTrimmedCount} riwayat terlama dipangkas (maks. ${maxHistoryItems})`);
    }
    for (const h of trimHistoryToLatest(raw.history, maxHistoryItems)) {
      if (!h || typeof h !== 'object' || Array.isArray(h)) {
        corruptHistorySkipped += 1;
        continue;
      }
      const mode = h.mode === 'cat' ? 'cat' : 'practice';
      const totalQuestions = Math.max(0, Math.min(MAX_SESSION_Q, Math.floor(Number(h.totalQuestions) || 0)));
      const answeredCount = Number.isFinite(Number(h.answeredCount))
        ? Math.max(0, Math.min(totalQuestions || MAX_SESSION_Q, Math.floor(Number(h.answeredCount))))
        : undefined;
      const kind = (h.kind === 'full' || h.kind === 'mini' || h.kind === 'practice')
        ? h.kind
        : (mode === 'cat' ? (totalQuestions === 110 ? 'full' : 'mini') : 'practice');
      const histEntry = {
        sessionId: boundStr(h.sessionId, 100) || '',
        isoDate: boundStr(h.isoDate, 40) || new Date().toISOString(),
        dateLabel: boundStr(h.dateLabel, 40) || '-',
        mode,
        pkg: boundStr(h.pkg, 30) || '',
        kind,
        pct: Number.isFinite(Number(h.pct)) ? Math.max(0, Math.min(100, Math.round(Number(h.pct)))) : undefined,
        rawTotal: Number.isFinite(Number(h.rawTotal)) ? Math.max(0, Math.min(MAX_SESSION_RAW, Math.round(Number(h.rawTotal)))) : undefined,
        rawMax: Number.isFinite(Number(h.rawMax)) ? Math.max(0, Math.min(MAX_SESSION_RAW, Math.round(Number(h.rawMax)))) : undefined,
        label: boundStr(h.label, 120) || 'Sesi Latihan',
        totalQuestions,
        answeredCount,
        projTwk: Math.max(0, Math.min(150, Math.round(Number(h.projTwk) || 0))),
        projTiu: Math.max(0, Math.min(175, Math.round(Number(h.projTiu) || 0))),
        projTkp: Math.max(0, Math.min(225, Math.round(Number(h.projTkp) || 0))),
        projectedTotal: Math.max(0, Math.min(550, Math.round(Number(h.projectedTotal) || 0))),
        passed: Boolean(h.passed),
        twkDisplay: boundStr(h.twkDisplay, 30) || '-',
        tiuDisplay: boundStr(h.tiuDisplay, 30) || '-',
        tkpDisplay: boundStr(h.tkpDisplay, 30) || '-',
        totalDisplay: boundStr(h.totalDisplay, 40) || '-'
      };
      if (h.snapshot && typeof h.snapshot === 'object' && Array.isArray(h.snapshot.items)) {
        if (h.snapshot.items.length > MAX_SESSION_Q) {
          snapshotItemsTrimmed += (h.snapshot.items.length - MAX_SESSION_Q);
        }
        const cleanItems = h.snapshot.items
          .slice(0, MAX_SESSION_Q)
          .filter((t) => Array.isArray(t) && typeof t[0] === 'string' && t[0].trim())
          .map((t) => [
            t[0].trim().slice(0, 60),
            (Number.isInteger(t[1]) && t[1] >= 0 && t[1] <= 4) ? t[1] : null,
            Math.max(0, Math.min(7200, Math.round(Number(t[2]) || 0))),
            t[3] ? 1 : 0
          ]);
        const invalidSnapItems = Math.min(h.snapshot.items.length, MAX_SESSION_Q) - cleanItems.length;
        if (invalidSnapItems > 0) corruptHistorySkipped += invalidSnapItems;
        if (cleanItems.length) {
          histEntry.snapshot = {
            items: cleanItems,
            mode: h.snapshot.mode === 'cat' ? 'cat' : 'practice',
            pkg: boundStr(h.snapshot.pkg, 30) || histEntry.pkg,
            title: boundStr(h.snapshot.title, 120) || histEntry.label,
            elapsedSec: Math.max(0, Math.min(14400, Math.round(Number(h.snapshot.elapsedSec) || 0))),
            limitSec: Math.max(0, Math.min(14400, Math.round(Number(h.snapshot.limitSec) || 0))),
            totalMax: Math.max(0, Math.min(MAX_SESSION_RAW, Math.round(Number(h.snapshot.totalMax) || (cleanItems.length * 5)))),
            targetScoreAtSubmit: Math.max(286, Math.min(550, Math.round(Number(h.snapshot.targetScoreAtSubmit) || 400))),
            formationCategory: boundStr(h.snapshot.formationCategory, 20) || 'umum'
          };
        }
      }
      cleanHistory.push(histEntry);
    }
  }
  const prunedHistory = pruneHistorySnapshots(cleanHistory, 50);

  if (snapshotItemsTrimmed > 0) adjustments.push(`${snapshotItemsTrimmed} butir snapshot melewati batas ${MAX_SESSION_Q} soal dipangkas`);
  if (corruptHistorySkipped > 0) adjustments.push(`${corruptHistorySkipped} entri riwayat/snapshot tidak valid dilewati`);

  const cleanAspectStats = {};
  if (raw.aspectStats && typeof raw.aspectStats === 'object' && !Array.isArray(raw.aspectStats)) {
    let count = 0;
    for (const [k, st] of Object.entries(raw.aspectStats)) {
      if (count >= 200) break;
      if (!st || typeof st !== 'object' || Array.isArray(st)) continue;
      const sub = (st.subtest === 'TWK' || st.subtest === 'TIU' || st.subtest === 'TKP') ? st.subtest : 'TWK';
      const safeKey = String(k || '').trim().slice(0, 80);
      if (!safeKey) continue;
      cleanAspectStats[safeKey] = {
        earned: Math.max(0, Number(st.earned) || 0),
        max: Math.max(0, Number(st.max) || 0),
        count: Math.max(0, Math.floor(Number(st.count) || 0)),
        totalSec: Math.max(0, Number(st.totalSec) || 0),
        subtest: sub
      };
      count += 1;
    }
  }

  const cleanPrefs = { ...defaultPrefs };
  delete cleanPrefs.quickStartDismissed;
  cleanPrefs.guideSeenOnce = false;
  cleanPrefs.alwaysShowGuide = defaultPrefs && typeof defaultPrefs.alwaysShowGuide === 'boolean'
    ? defaultPrefs.alwaysShowGuide
    : true;
  if (raw.prefs && typeof raw.prefs === 'object' && !Array.isArray(raw.prefs)) {
    if (typeof raw.prefs.darkMode === 'boolean') cleanPrefs.darkMode = raw.prefs.darkMode;
    if (Number.isInteger(Number(raw.prefs.fontScale))) {
      cleanPrefs.fontScale = Math.max(0, Math.min(2, Number(raw.prefs.fontScale)));
    }
    if (Number.isFinite(Number(raw.prefs.targetScore))) {
      cleanPrefs.targetScore = Math.max(286, Math.min(550, Math.round(Number(raw.prefs.targetScore))));
    }
    if (typeof raw.prefs.highlightKeywords === 'boolean') cleanPrefs.highlightKeywords = raw.prefs.highlightKeywords;
    if (Number.isFinite(Number(raw.prefs.ttsRate))) {
      cleanPrefs.ttsRate = Math.max(0.5, Math.min(2, Number(raw.prefs.ttsRate)));
    }
    if (Number.isFinite(Number(raw.prefs.dailyGoal))) {
      cleanPrefs.dailyGoal = Math.max(5, Math.min(200, Math.round(Number(raw.prefs.dailyGoal))));
    }
    if (typeof raw.prefs.hideTimer === 'boolean') cleanPrefs.hideTimer = raw.prefs.hideTimer;
    if (typeof raw.prefs.shuffleOptions === 'boolean') cleanPrefs.shuffleOptions = raw.prefs.shuffleOptions;
    if (typeof raw.prefs.keyboardShortcuts === 'boolean') cleanPrefs.keyboardShortcuts = raw.prefs.keyboardShortcuts;
    if (typeof raw.prefs.guideSeenOnce === 'boolean') {
      cleanPrefs.guideSeenOnce = raw.prefs.guideSeenOnce;
    } else if (raw.prefs.quickStartDismissed === true) {
      cleanPrefs.guideSeenOnce = true;
    }
    if (typeof raw.prefs.alwaysShowGuide === 'boolean') {
      cleanPrefs.alwaysShowGuide = raw.prefs.alwaysShowGuide;
    } else if (cleanPrefs.guideSeenOnce) {
      cleanPrefs.alwaysShowGuide = false;
    }
  }

  const cleanDailyLog = {};
  if (raw.dailyLog && typeof raw.dailyLog === 'object' && !Array.isArray(raw.dailyLog)) {
    let dCount = 0;
    for (const [k, v] of Object.entries(raw.dailyLog)) {
      if (dCount >= 120) break;
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(Number(v))) {
        cleanDailyLog[k] = Math.max(0, Math.min(5000, Math.floor(Number(v))));
        dCount += 1;
      }
    }
  }

  const cleanModuleQuizAnswers = {};
  if (raw.moduleQuizAnswers && typeof raw.moduleQuizAnswers === 'object' && !Array.isArray(raw.moduleQuizAnswers)) {
    let mCount = 0;
    for (const [modId, ansMap] of Object.entries(raw.moduleQuizAnswers)) {
      if (mCount >= 100) break;
      const safeModId = boundStr(modId, 60).trim();
      if (!safeModId || !ansMap || typeof ansMap !== 'object' || Array.isArray(ansMap)) continue;
      const cleanedMap = {};
      let qCount = 0;
      for (const [qid, idxVal] of Object.entries(ansMap)) {
        if (qCount >= 40) break;
        const safeQid = boundStr(qid, 60).trim();
        const numIdx = Number(idxVal);
        if (safeQid && Number.isInteger(numIdx) && numIdx >= 0 && numIdx <= 4) {
          cleanedMap[safeQid] = numIdx;
          qCount += 1;
        }
      }
      if (qCount > 0) {
        cleanModuleQuizAnswers[safeModId] = cleanedMap;
        mCount += 1;
      }
    }
  }

  const cleanModuleQuizOrders = {};
  if (raw.moduleQuizOrders && typeof raw.moduleQuizOrders === 'object' && !Array.isArray(raw.moduleQuizOrders)) {
    let oCount = 0;
    for (const [k, ord] of Object.entries(raw.moduleQuizOrders)) {
      if (oCount >= 500) break;
      const safeKey = boundStr(k, 100).trim();
      if (safeKey && isValidOptionOrder(ord, 5)) {
        cleanModuleQuizOrders[safeKey] = ord.map((n) => Number(n));
        oCount += 1;
      }
    }
  }

  const cleanMaterialNotes = cleanNotesChecked(raw.materialNotes);
  const cleanQuestionNotes = cleanNotesChecked(raw.questionNotes);
  if (notesSkipped > 0) adjustments.push(`${notesSkipped} catatan bukan teks dilewati`);
  if (notesTrimmed > 0) adjustments.push(`${notesTrimmed} catatan dipotong sebanyak ${noteCharsTrimmed} karakter (maks. 5000 per catatan)`);

  const cleanUnderstood = cleanStringArray(raw.understoodQuestions);
  const cleanQuestionMastery = sanitizeQuestionMasteryMap(raw.questionMastery);
  if (cleanUnderstood.length) {
    const nowTs = Date.now();
    cleanUnderstood.forEach((qid) => {
      if (!cleanQuestionMastery[qid]) {
        cleanQuestionMastery[qid] = { status: 'understood', lastScore: 5, reason: 'manual', updatedAt: nowTs };
      }
    });
  }
  const mergedUnderstood = Object.keys(cleanQuestionMastery).filter((qid) => cleanQuestionMastery[qid].status === 'understood');

  return {
    exportedAt: boundStr(raw.exportedAt, 40),
    history: prunedHistory,
    historyTrimmedCount,
    adjustments,
    studiedMaterials: cleanStringArray(raw.studiedMaterials),
    masteredFlashcards: cleanStringArray(raw.masteredFlashcards),
    materialNotes: cleanMaterialNotes,
    questionNotes: cleanQuestionNotes,
    errorBank: cleanStringArray(raw.errorBank),
    bookmarks: cleanStringArray(raw.bookmarks),
    understoodQuestions: mergedUnderstood,
    questionMastery: cleanQuestionMastery,
    aspectStats: cleanAspectStats,
    dailyLog: cleanDailyLog,
    moduleQuizAnswers: cleanModuleQuizAnswers,
    moduleQuizOrders: cleanModuleQuizOrders,
    prefs: cleanPrefs
  };
}
// </SHARED-CORE>

// Soal yang sedang tampil (hasil acak sesi) lebih diutamakan daripada data bank asli.
function findDisplayedQuestion(id) {
  const s = appState.session;
  const inSession = s && s.questions ? s.questions.find((item) => item.id === id) : null;
  return inSession || QUESTION_BANK.find((item) => item.id === id);
}

// Kuis modul: urutan opsi dipersistensikan di appState.moduleQuizOrders agar tetap konsisten
// saat halaman di-refresh, dan jawaban tersimpan memakai indeks ASLI (sebelum diacak).
const moduleQuizShuffleCache = {};
function isValidOptionOrder(order, n) {
  return Array.isArray(order) &&
    order.length === n &&
    [...order].sort((a, b) => a - b).every((v, idx) => v === idx);
}
function getShuffledModuleQuestion(modId, q) {
  const key = `${modId}:${q.id}`;
  if (!moduleQuizShuffleCache[key]) {
    const savedOrder = appState.moduleQuizOrders && appState.moduleQuizOrders[key];
    if (isValidOptionOrder(savedOrder, q.options.length)) {
      const order = savedOrder.slice();
      const copy = { ...q, options: order.map((i) => q.options[i]), _order: order };
      if (Array.isArray(q.weights)) copy.weights = order.map((i) => q.weights[i]);
      if (typeof q.correctIndex === 'number') copy.correctIndex = order.indexOf(q.correctIndex);
      moduleQuizShuffleCache[key] = copy;
    } else {
      const prepared = prepareQuestion(q);
      moduleQuizShuffleCache[key] = prepared;
      if (!appState.moduleQuizOrders || typeof appState.moduleQuizOrders !== 'object') {
        appState.moduleQuizOrders = {};
      }
      appState.moduleQuizOrders[key] = prepared._order.slice();
    }
  }
  return moduleQuizShuffleCache[key];
}
function resetModuleQuizShuffle(modId) {
  Object.keys(moduleQuizShuffleCache).forEach((k) => {
    if (k.startsWith(`${modId}:`)) delete moduleQuizShuffleCache[k];
  });
  if (appState.moduleQuizOrders && typeof appState.moduleQuizOrders === 'object') {
    Object.keys(appState.moduleQuizOrders).forEach((k) => {
      if (k.startsWith(`${modId}:`)) delete appState.moduleQuizOrders[k];
    });
  }
}

function updateSmartBankBadges() {
  const errLabel = document.getElementById('errorBankBtnLabel');
  const bmLabel = document.getElementById('bookmarkBankBtnLabel');
  if (errLabel) errLabel.textContent = `Ulangi Soal Salah (${appState.errorBank.length})`;
  if (bmLabel) bmLabel.textContent = `Soal Bookmark (${appState.bookmarks.length})`;
}

// =========================================================================
// 5B. KISI-KISI RESMI KEPMENPANRB NO. 674 TAHUN 2026 & PENCOCOKAN TOPIK
// =========================================================================
const LEGACY_ASPECT_ALIAS = {
  'Pilar Negara': 'Empat Konsensus Kebangsaan',
  'Bahasa Negara': 'Bahasa Indonesia',
  'Teknologi Informasi (TIK)': 'Adaptasi terhadap Perkembangan TIK',
  'Teknologi Informasi dan Komunikasi': 'Adaptasi terhadap Perkembangan TIK',
  'TIK': 'Adaptasi terhadap Perkembangan TIK',
  'Anti-Radikalisme': 'Anti Radikalisme'
};

function normalizeAspectKey(rawKey) {
  const clean = String(rawKey || '').split('·')[0].trim();
  return LEGACY_ASPECT_ALIAS[clean] || clean;
}

const OFFICIAL_ASPECTS_BY_SUBTEST = {
  TWK: [
    'Nasionalisme',
    'Integritas',
    'Bela Negara',
    'Empat Konsensus Kebangsaan',
    'Bahasa Indonesia'
  ],
  TIU: [
    'Verbal - Silogisme',
    'Verbal - Penalaran Induktif',
    'Verbal - Analitis',
    'Numerik - Berhitung',
    'Numerik - Deret Angka',
    'Numerik - Perbandingan Kuantitatif',
    'Numerik - Soal Cerita',
    'Figural - Serial',
    'Figural - Analogi',
    'Figural - Penalaran Matriks'
  ],
  TKP: [
    'Pelayanan Publik',
    'Jejaring Kerja',
    'Sosial Budaya',
    'Adaptasi terhadap Perkembangan TIK',
    'Profesionalisme',
    'Anti Radikalisme'
  ]
};

const KISI_674_DATA = {
  TWK: [
    {
      name: 'Nasionalisme',
      drillTopic: 'Nasionalisme',
      updated2026: false,
      desc: 'Mewujudkan kepentingan nasional melalui cita-cita dan tujuan yang sama dengan tetap mempertahankan identitas nasional.'
    },
    {
      name: 'Integritas',
      drillTopic: 'Integritas',
      updated2026: false,
      desc: 'Menjunjung tinggi kejujuran, ketangguhan, komitmen, dan konsistensi sebagai satu kesatuan sikap untuk mencapai tujuan nasional.'
    },
    {
      name: 'Bela Negara',
      drillTopic: 'Bela Negara',
      updated2026: false,
      desc: 'Berperan aktif dalam mempertahankan eksistensi bangsa dan negara dari ancaman militer maupun nirmiliter.'
    },
    {
      name: 'Empat Konsensus Kebangsaan',
      drillTopic: 'Empat Konsensus Kebangsaan',
      updated2026: true,
      prevLabel: 'Sebelumnya: Pilar Negara',
      desc: 'Membentuk karakter positif melalui pemahaman dan pengamalan nilai-nilai Pancasila, UUD NRI Tahun 1945, NKRI, dan Bhinneka Tunggal Ika.'
    },
    {
      name: 'Bahasa Indonesia',
      drillTopic: 'Bahasa Indonesia',
      updated2026: true,
      prevLabel: 'Sebelumnya: Bahasa Negara',
      desc: 'Menggunakan bahasa Indonesia sebagai bahasa persatuan yang sangat penting kedudukannya dalam kehidupan bermasyarakat, berbangsa, dan bernegara.'
    }
  ],
  TIU: [
    {
      group: 'Kemampuan Verbal',
      items: [
        {
          name: 'Silogisme',
          drillTopic: 'Verbal - Silogisme',
          updated2026: false,
          desc: 'Menarik kesimpulan logis yang sah dari dua atau lebih pernyataan premis yang diberikan.'
        },
        {
          name: 'Penalaran Induktif',
          drillTopic: 'Verbal - Penalaran Induktif',
          updated2026: true,
          prevLabel: 'Menggantikan Analogi pada kisi-kisi resmi 2026',
          desc: 'Menyimpulkan pola, kecenderungan, atau generalisasi logis berdasarkan serangkaian fakta dan pengamatan khusus.'
        },
        {
          name: 'Analitis',
          drillTopic: 'Verbal - Analitis',
          updated2026: false,
          desc: 'Menganalisis informasi berupa urutan, syarat, jadwal, atau pengelompokan untuk menarik kesimpulan tepat.'
        }
      ]
    },
    {
      group: 'Kemampuan Numerik',
      items: [
        {
          name: 'Berhitung',
          drillTopic: 'Numerik - Berhitung',
          updated2026: false,
          desc: 'Mengukur kemampuan hitung sederhana, pecahan, desimal, persentase, dan aljabar cepat.'
        },
        {
          name: 'Deret Angka',
          drillTopic: 'Numerik - Deret Angka',
          updated2026: false,
          desc: 'Melihat pola hubungan angka atau huruf berurutan untuk menentukan suku berikutnya secara tepat.'
        },
        {
          name: 'Perbandingan Kuantitatif',
          drillTopic: 'Numerik - Perbandingan Kuantitatif',
          updated2026: false,
          desc: 'Menarik kesimpulan berdasarkan perbandingan dua data kuantitatif (X vs Y) secara cepat.'
        },
        {
          name: 'Soal Cerita',
          drillTopic: 'Numerik - Soal Cerita',
          updated2026: false,
          desc: 'Melakukan analisis informasi kuantitatif dalam konteks sehari-hari (kecepatan, rasio, aritmetika sosial, peluang).'
        }
      ]
    },
    {
      group: 'Kemampuan Figural',
      items: [
        {
          name: 'Serial',
          drillTopic: 'Figural - Serial',
          updated2026: false,
          desc: 'Melihat pola hubungan perubahan bentuk, rotasi, atau penambahan elemen pada deret gambar berurutan.'
        },
        {
          name: 'Analogi',
          drillTopic: 'Figural - Analogi',
          updated2026: false,
          desc: 'Membandingkan dua gambar yang memiliki hubungan transformasi tertentu lalu menerapkan pola yang sama pada gambar berikutnya.'
        },
        {
          name: 'Penalaran Matriks',
          drillTopic: 'Figural - Penalaran Matriks',
          updated2026: true,
          prevLabel: 'Menggantikan Ketidaksamaan pada kisi-kisi resmi 2026',
          desc: 'Menentukan gambar yang melengkapi pola konsisten berdasarkan baris, kolom, atau kisi matriks gambar.'
        }
      ]
    }
  ],
  TKP: [
    {
      name: 'Pelayanan Publik',
      drillTopic: 'Pelayanan Publik',
      updated2026: false,
      desc: 'Menampilkan perilaku keramahtamahan dalam bekerja yang efektif agar memenuhi kebutuhan dan kepuasan masyarakat sesuai tugas dan wewenang.'
    },
    {
      name: 'Jejaring Kerja',
      drillTopic: 'Jejaring Kerja',
      updated2026: false,
      desc: 'Membangun dan membina hubungan, bekerja sama, berbagi informasi, dan berkolaborasi dengan orang lain secara efektif.'
    },
    {
      name: 'Sosial Budaya',
      drillTopic: 'Sosial Budaya',
      updated2026: false,
      desc: 'Beradaptasi dan bekerja efektif dalam masyarakat majemuk yang terdiri atas beragam agama, suku, budaya, dan latar belakang.'
    },
    {
      name: 'Adaptasi terhadap Perkembangan TIK',
      drillTopic: 'Adaptasi terhadap Perkembangan TIK',
      updated2026: true,
      prevLabel: 'Sebelumnya: Teknologi Informasi dan Komunikasi',
      desc: 'Memanfaatkan dan beradaptasi secara efektif dengan perkembangan teknologi informasi untuk meningkatkan kualitas dan keamanan kinerja.'
    },
    {
      name: 'Profesionalisme',
      drillTopic: 'Profesionalisme',
      updated2026: false,
      desc: 'Melaksanakan tugas dan fungsi sesuai tuntutan jabatan secara akuntabel, objektif, disiplin, dan berorientasi mutu.'
    },
    {
      name: 'Anti Radikalisme',
      drillTopic: 'Anti Radikalisme',
      updated2026: false,
      desc: 'Menjaring pengetahuan dan sikap terhadap anti radikalisme, moderasi, serta tanggapan tegas namun santun terhadap paham ekstrem.'
    }
  ]
};

function matchesTopicFilter(q, topic) {
  if (!topic || topic === 'ALL') return true;
  const target = normalizeAspectKey(topic);
  const qMain = normalizeAspectKey(q.aspect);
  if (qMain === target) return true;
  // Support TIU group shortcuts: Verbal, Numerik, Figural
  if (target === 'Figural') return isFiguralQuestion(q);
  if (target === 'Verbal' || target === 'Numerik') {
    return q.subtest === 'TIU' && qMain.startsWith(`${target} -`);
  }
  return false;
}

function getCustomPracticeMatches() {
  const sub = appState.selectedPracticeSubtest || 'TWK';
  const topicEl = document.getElementById('practiceTopicSelect');
  const topic = topicEl ? topicEl.value : 'ALL';
  const lvl = appState.selectedLevel || 'ALL';
  return QUESTION_BANK.filter((q) => {
    if (sub !== 'ALL' && q.subtest !== sub) return false;
    if (!matchesTopicFilter(q, topic)) return false;
    if (lvl !== 'ALL' && q.level !== lvl) return false;
    return true;
  });
}

function updateCustomPracticeMatchCount() {
  const matches = getCustomPracticeMatches();
  const count = matches.length;
  const textEl = document.getElementById('customPracticeMatchText');
  const badgeEl = document.getElementById('customPracticeMatchBadge');
  const barEl = document.getElementById('customPracticeMatchBar');
  const startBtn = document.getElementById('startPracticeBtn');

  if (textEl) {
    textEl.textContent = count > 0
      ? `Tersedia ${count} soal sesuai filter`
      : 'Tidak ada soal yang cocok dengan kombinasi filter ini';
  }
  if (badgeEl) {
    if (count > 0) {
      badgeEl.textContent = 'Siap Dimulai';
      badgeEl.className = 'px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] shrink-0';
    } else {
      badgeEl.textContent = '0 Soal';
      badgeEl.className = 'px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[11px] shrink-0';
    }
  }
  if (barEl) {
    barEl.className = count > 0
      ? 'flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs'
      : 'flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs';
  }
  if (startBtn) {
    startBtn.disabled = count === 0;
  }
}

function syncCustomPracticeChips() {
  const sub = appState.selectedPracticeSubtest || 'TWK';
  const lvl = appState.selectedLevel || 'ALL';
  document.querySelectorAll('#practiceSubtestGroup .practice-subtest-btn').forEach((btn) => {
    const active = btn.getAttribute('data-subtest') === sub;
    btn.classList.toggle('filter-chip-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('#levelFilterGroup .level-filter-btn').forEach((btn) => {
    const active = btn.getAttribute('data-level') === lvl;
    btn.classList.toggle('filter-chip-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function populateTopicDropdown() {
  const select = document.getElementById('practiceTopicSelect');
  if (!select) return;
  const sub = appState.selectedPracticeSubtest || 'TWK';
  const filtered = sub === 'ALL' ? QUESTION_BANK : QUESTION_BANK.filter((q) => q.subtest === sub);
  const ordered = sub === 'ALL'
    ? [...OFFICIAL_ASPECTS_BY_SUBTEST.TWK, ...OFFICIAL_ASPECTS_BY_SUBTEST.TIU, ...OFFICIAL_ASPECTS_BY_SUBTEST.TKP]
    : (OFFICIAL_ASPECTS_BY_SUBTEST[sub] || []);
  const presentSet = new Set(filtered.map((q) => normalizeAspectKey(q.aspect)));
  const topics = ordered.filter((t) => presentSet.has(t));
  presentSet.forEach((t) => {
    if (!topics.includes(t)) topics.push(t);
  });

  const extraGroups = sub === 'TIU' ? ['Verbal', 'Numerik', 'Figural'] : [];
  const currentVal = select.value;
  const groupOpts = extraGroups.map((g) => {
    const cnt = filtered.filter((q) => matchesTopicFilter(q, g)).length;
    return `<option value="${g}">Semua ${g} (${cnt} soal)</option>`;
  }).join('');
  const topicOpts = topics.map((t) => {
    const cnt = filtered.filter((q) => matchesTopicFilter(q, t)).length;
    return `<option value="${t}">${t} (${cnt} soal)</option>`;
  }).join('');

  select.innerHTML = `<option value="ALL">Semua Topik (${filtered.length} soal)</option>` + groupOpts + topicOpts;
  const allValidVals = [...extraGroups, ...topics];
  select.value = allValidVals.includes(currentVal) ? currentVal : 'ALL';
  syncCustomPracticeChips();
  updateCustomPracticeMatchCount();
}

function formatDurationShort(sec) {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} dtk`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m ${r}d`;
}

// =========================================================================
// 6. DASHBOARD, DIAGNOSTICS & CHART RENDERING
// =========================================================================
// Jenis sesi: 'full' = Full Marathon 110 soal (boleh diproyeksikan ke skala 550),
// 'mini' = Mini Tryout / Tes Kesiapan / Paket (< 110 soal, hanya persentase capaian),
// 'practice' = latihan biasa.
function getSessionKind(h) {
  if (h && (h.kind === 'full' || h.kind === 'mini' || h.kind === 'practice')) return h.kind;
  if (h && h.mode === 'cat') return Number(h.totalQuestions) === 110 ? 'full' : 'mini';
  return 'practice';
}

function historyPct(h) {
  if (Number.isFinite(h.pct)) return h.pct;
  const m = String(h.totalDisplay || '').match(/(\d+)\s*\/\s*(\d+)/);
  if (m && Number(m[2]) > 0) return Math.round((Number(m[1]) / Number(m[2])) * 100);
  return 0;
}

function formatCompactHistoryDate(dateLabel) {
  const raw = String(dateLabel || '').trim();
  if (!raw) return '—';
  // Ubah "01 Des 14.05" / "01 Des 14:05" menjadi "01 Des · 14.05"
  return raw.replace(/^(\d{1,2}\s+\S+)\s+(\d{1,2}[:.]\d{2})$/, '$1 · $2');
}

function renderHistorySection() {
  const historyList = document.getElementById('historyList');
  const historyBadge = document.getElementById('historyCountBadge');
  const totalSessions = appState.history.length;
  if (historyBadge) historyBadge.textContent = `${totalSessions} riwayat`;

  const indexedNewest = appState.history
    .map((h, origIdx) => ({ h, origIdx, kind: getSessionKind(h) }))
    .reverse();
  const fullItems = indexedNewest.filter((item) => item.kind === 'full');
  const otherItems = indexedNewest.filter((item) => item.kind !== 'full');

  const cAll = document.getElementById('histCountAll');
  const cFull = document.getElementById('histCountFull');
  const cOther = document.getElementById('histCountOther');
  if (cAll) cAll.textContent = String(indexedNewest.length);
  if (cFull) cFull.textContent = String(fullItems.length);
  if (cOther) cOther.textContent = String(otherItems.length);

  document.querySelectorAll('#historyFilterTabs .hist-filter-btn').forEach((btn) => {
    const active = (btn.getAttribute('data-hist-filter') || 'ALL') === (appState.historyFilter || 'ALL');
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  if (!historyList) return;

  if (totalSessions === 0) {
    historyList.innerHTML = `
      <div class="rounded-xl border border-dashed border-slate-200 p-6 text-center text-slate-500">
        <p class="font-medium text-slate-700">Belum ada riwayat latihan atau simulasi.</p>
        <p class="text-xs mt-1">Mulai Paket Tryout CAT atau Latihan per Topik untuk merekam perkembangan skor.</p>
      </div>
    `;
    return;
  }

  const filtered = appState.historyFilter === 'FULL'
    ? fullItems
    : appState.historyFilter === 'OTHER'
      ? otherItems
      : indexedNewest;

  if (!filtered.length) {
    const emptyMsg = appState.historyFilter === 'FULL'
      ? 'Belum ada sesi Full Marathon 110 soal. Selesaikan Full Marathon untuk melihat proyeksi kelulusan skala 550.'
      : 'Belum ada sesi Tryout Paket atau Latihan pada filter ini.';
    historyList.innerHTML = `<div class="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">${emptyMsg}</div>`;
    return;
  }

  const limit = Math.max(5, Number(appState.historyLimit) || 5);
  const visible = filtered.slice(0, limit);
  const remaining = filtered.length - visible.length;

  const getBadgeAndScore = (h, kind) => {
    if (kind === 'full') {
      const badgeCls = h.passed ? 'hist-status-pill hist-status-pill--pass' : 'hist-status-pill hist-status-pill--fail';
      const badgeTxt = h.passed ? 'MEMENUHI PG' : 'BELUM PG';
      const score = Number.isFinite(Number(h.projectedTotal)) && Number(h.projectedTotal) > 0
        ? `${h.projectedTotal}/550`
        : String(h.totalDisplay || '—');
      return { badgeCls, badgeTxt, score };
    }
    return {
      badgeCls: 'hist-status-pill hist-status-pill--est',
      badgeTxt: 'ESTIMASI LATIHAN',
      score: `${historyPct(h)}% (${h.totalDisplay || '—'})`
    };
  };

  const desktopRows = visible.map(({ h, origIdx, kind }) => {
    const { badgeCls, badgeTxt, score } = getBadgeAndScore(h, kind);
    const timeStr = escapeHtml(formatCompactHistoryDate(h.dateLabel));
    const labelStr = escapeHtml(h.label || 'Sesi Latihan');
    const hasSnap = Boolean(h.snapshot && Array.isArray(h.snapshot.items) && h.snapshot.items.length > 0);
    const viewAction = hasSnap
      ? `<button type="button" data-view-hist-idx="${origIdx}" class="hist-view-btn">Lihat Hasil</button>`
      : '<span class="text-[11px] text-slate-400 whitespace-nowrap">Ringkasan saja</span>';
    return `
      <div class="hist-grid-row hist-grid-item" data-hist-idx="${origIdx}">
        <div class="hist-col-time">${timeStr}</div>
        <div class="hist-col-label" title="${labelStr}">${labelStr}</div>
        <div class="hist-col-num">${escapeHtml(h.twkDisplay || '-')}</div>
        <div class="hist-col-num">${escapeHtml(h.tiuDisplay || '-')}</div>
        <div class="hist-col-num">${escapeHtml(h.tkpDisplay || '-')}</div>
        <div class="hist-col-status">
          <span class="${badgeCls}">${badgeTxt}</span>
          <span class="hist-score-val">${escapeHtml(score)}</span>
        </div>
        <div class="flex items-center justify-end gap-1">
          ${viewAction}
          <button type="button" data-del-hist-idx="${origIdx}" class="hist-del-btn" title="Hapus sesi ini" aria-label="Hapus sesi ${labelStr}">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  const mobileCards = visible.map(({ h, origIdx, kind }) => {
    const { badgeCls, badgeTxt, score } = getBadgeAndScore(h, kind);
    const timeStr = escapeHtml(formatCompactHistoryDate(h.dateLabel));
    const labelStr = escapeHtml(h.label || 'Sesi Latihan');
    const hasSnap = Boolean(h.snapshot && Array.isArray(h.snapshot.items) && h.snapshot.items.length > 0);
    const viewAction = hasSnap
      ? `<button type="button" data-view-hist-idx="${origIdx}" class="hist-view-btn">Lihat Hasil</button>`
      : '<span class="text-[11px] text-slate-400">Ringkasan saja</span>';
    return `
      <article class="hist-mobile-card" data-hist-idx="${origIdx}">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0 flex-1 space-y-1">
            <div class="font-bold text-xs text-slate-900 leading-snug break-words">${labelStr}</div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="${badgeCls}">${badgeTxt}</span>
              <span class="hist-score-val">${escapeHtml(score)}</span>
            </div>
          </div>
          <button type="button" data-del-hist-idx="${origIdx}" class="hist-del-btn" title="Hapus sesi ini" aria-label="Hapus sesi ${labelStr}">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark-border-subtle">
          <span class="hist-col-time">${timeStr}</span>
          <div class="flex flex-wrap items-center gap-1">
            <span class="hist-sub-pill">TWK ${escapeHtml(h.twkDisplay || '-')}</span>
            <span class="hist-sub-pill">TIU ${escapeHtml(h.tiuDisplay || '-')}</span>
            <span class="hist-sub-pill">TKP ${escapeHtml(h.tkpDisplay || '-')}</span>
          </div>
        </div>
        <div class="flex items-center justify-end pt-1">
          ${viewAction}
        </div>
      </article>
    `;
  }).join('');

  const footerHtml = remaining > 0 ? `
    <div class="pt-3 mt-1 flex flex-wrap items-center justify-center gap-2">
      <button id="histShowMoreBtn" type="button" class="hist-more-btn">Tampilkan Lebih Banyak (+${Math.min(5, remaining)})</button>
      ${remaining > 5 ? `<button id="histShowAllBtn" type="button" class="hist-more-btn">Tampilkan Semua (${filtered.length})</button>` : ''}
    </div>
  ` : '';

  historyList.innerHTML = `
    <div id="histDesktopTable" class="hist-desktop-table">
      <div class="hist-grid-row hist-grid-head">
        <div>Waktu</div>
        <div>Mode &amp; Paket</div>
        <div class="text-center">TWK</div>
        <div class="text-center">TIU</div>
        <div class="text-center">TKP</div>
        <div class="text-right">Status / Estimasi</div>
        <div class="text-right">Aksi</div>
      </div>
      <div>${desktopRows}</div>
    </div>
    <div id="histMobileList" class="hist-mobile-list">${mobileCards}</div>
    ${footerHtml}
  `;
}

function getMergedAspectStats() {
  const merged = {};
  Object.entries(appState.aspectStats || {}).forEach(([rawKey, st]) => {
    if (!st || typeof st !== 'object') return;
    const key = normalizeAspectKey(rawKey);
    if (!merged[key]) {
      merged[key] = { earned: 0, max: 0, count: 0, totalSec: 0, subtest: st.subtest || '' };
    }
    merged[key].earned += Number(st.earned) || 0;
    merged[key].max += Number(st.max) || 0;
    merged[key].count += Number(st.count) || 0;
    merged[key].totalSec += Number(st.totalSec) || 0;
    if (!merged[key].subtest && st.subtest) merged[key].subtest = st.subtest;
  });
  return merged;
}

function renderHomeSubtestBars(catSessions) {
  const targetScore = Number(appState.prefs.targetScore) || 400;
  const targetPill = document.getElementById('homeTargetPill');
  if (targetPill) {
    targetPill.innerHTML = `<i data-lucide="target" class="w-3.5 h-3.5"></i><span>Target Pribadi: ${targetScore} / 550</span>`;
  }

  // Ambil skor dari Full Marathon terakhir; jika belum ada, hitung estimasi dari aspectStats bila ada
  const latestFull = catSessions.length > 0 ? catSessions[catSessions.length - 1] : null;
  const mergedStats = getMergedAspectStats();
  const estFromSub = (sub, maxScale) => {
    let earned = 0;
    let max = 0;
    Object.values(mergedStats).forEach((st) => {
      if (st.subtest === sub) {
        earned += st.earned;
        max += st.max;
      }
    });
    return max > 0 ? Math.round((earned / max) * maxScale) : null;
  };

  const basisNote = document.getElementById('homeSubtestBasisNote');
  if (basisNote) {
    basisNote.textContent = latestFull
      ? 'Menampilkan proyeksi Full Marathon terakhir terhadap ambang batas Formasi Umum (garis penanda vertikal).'
      : 'Estimasi otomatis dari latihan yang sudah dikerjakan; selesaikan Full Marathon 110 soal untuk proyeksi penuh.';
  }

  const subConfigs = [
    { key: 'TWK', max: 150, pg: 65, score: latestFull ? latestFull.projTwk : estFromSub('TWK', 150), scoreEl: 'homeTwkScore', statusEl: 'homeTwkStatus', barEl: 'homeTwkBar', trackEl: 'homeTwkTrack' },
    { key: 'TIU', max: 175, pg: 80, score: latestFull ? latestFull.projTiu : estFromSub('TIU', 175), scoreEl: 'homeTiuScore', statusEl: 'homeTiuStatus', barEl: 'homeTiuBar', trackEl: 'homeTiuTrack' },
    { key: 'TKP', max: 225, pg: 166, score: latestFull ? latestFull.projTkp : estFromSub('TKP', 225), scoreEl: 'homeTkpScore', statusEl: 'homeTkpStatus', barEl: 'homeTkpBar', trackEl: 'homeTkpTrack' }
  ];

  subConfigs.forEach((cfg) => {
    const scoreEl = document.getElementById(cfg.scoreEl);
    const statusEl = document.getElementById(cfg.statusEl);
    const barEl = document.getElementById(cfg.barEl);
    const trackEl = document.getElementById(cfg.trackEl);
    const hasVal = cfg.score !== null && Number.isFinite(Number(cfg.score));
    const val = hasVal ? Math.min(cfg.max, Math.max(0, Math.round(Number(cfg.score)))) : 0;
    const pct = Math.min(100, Math.max(0, (val / cfg.max) * 100));

    if (scoreEl) {
      scoreEl.innerHTML = hasVal
        ? `${val} <span class="text-xs font-semibold text-slate-500">/ ${cfg.max}</span>`
        : `— <span class="text-xs font-semibold text-slate-500">/ ${cfg.max}</span>`;
    }
    if (barEl) barEl.style.width = `${pct.toFixed(1)}%`;
    if (trackEl) trackEl.setAttribute('aria-valuenow', String(val));
    if (statusEl) {
      if (!hasVal) {
        statusEl.textContent = 'Belum ada skor';
        statusEl.className = 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700';
      } else if (val >= cfg.pg) {
        statusEl.textContent = latestFull ? 'Lulus PG ✓' : 'Est. ≥ PG ✓';
        statusEl.className = 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800';
      } else {
        statusEl.textContent = `Kurang ${cfg.pg - val} poin`;
        statusEl.className = 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800';
      }
    }
  });

  // Target Harian & Progres 50 Paket
  const todayDone = getTodayCompletedCount();
  const dailyGoal = Number(appState.prefs.dailyGoal) || 15;
  const dailyPct = Math.min(100, Math.round((todayDone / dailyGoal) * 100));
  const dailyTxt = document.getElementById('homeDailyCountText');
  const dailyBar = document.getElementById('homeDailyProgressBar');
  if (dailyTxt) {
    dailyTxt.textContent = todayDone >= dailyGoal
      ? `${todayDone} / ${dailyGoal} Soal Dijawab Hari Ini · Tercapai ✓`
      : `${todayDone} / ${dailyGoal} Soal Dijawab Hari Ini`;
  }
  if (dailyBar) dailyBar.style.width = `${dailyPct}%`;

  const totalPkgs = document.querySelectorAll('#catRegularPackagesGrid .cat-pkg-card').length || 50;
  const donePkgsSet = new Set();
  appState.history.forEach((h) => {
    if (h.pkg && /^paket\d+$/.test(h.pkg)) donePkgsSet.add(h.pkg);
    else if (typeof h.label === 'string') {
      const m = h.label.match(/Paket\s+(\d{1,2})\b/i);
      if (m) donePkgsSet.add(`paket${Number(m[1])}`);
    }
  });
  const donePkgs = Math.min(totalPkgs, donePkgsSet.size);
  const pkgPct = Math.round((donePkgs / totalPkgs) * 100);
  const pkgTxt = document.getElementById('homePkgCountText');
  const pkgBar = document.getElementById('homePkgProgressBar');
  if (pkgTxt) pkgTxt.textContent = `${donePkgs} / ${totalPkgs} Paket Selesai (${pkgPct}%)`;
  if (pkgBar) pkgBar.style.width = `${pkgPct}%`;
}

function renderDashboard() {
  const totalSessions = appState.history.length;
  const catSessions = appState.history.filter((h) => getSessionKind(h) === 'full');
  const bestCat = catSessions.length > 0
    ? Math.max(...catSessions.map((h) => h.projectedTotal || 0))
    : null;

  const kpiSessionsEl = document.getElementById('kpiSessions');
  if (kpiSessionsEl) kpiSessionsEl.textContent = String(totalSessions);
  const kpiBestEl = document.getElementById('kpiBestScore');
  if (kpiBestEl) kpiBestEl.textContent = bestCat !== null ? `${bestCat} / 550` : '—';
  const kpiMatEl = document.getElementById('kpiMaterials');
  if (kpiMatEl) kpiMatEl.textContent = `${appState.studiedMaterials.length}/${MATERIALS_DATA.length} · ${appState.masteredFlashcards.length}/${FLASHCARDS_DATA.length}`;
  const kpiQEl = document.getElementById('kpiQuestions');
  if (kpiQEl) kpiQEl.textContent = `${appState.errorBank.length} / ${appState.bookmarks.length}`;

  try {
    renderHomeSubtestBars(catSessions);
  } catch (err) {
    console.error('[SiapASN dashboard] Gagal merender progres subtes:', err);
  }
  try {
    renderWeaknessDiagnostics();
  } catch (err) {
    console.error('[SiapASN dashboard] Gagal merender Peta Kelemahan:', err);
  }
  try {
    renderHistorySection();
  } catch (err) {
    console.error('[SiapASN dashboard] Gagal merender Riwayat Sesi:', err);
  }
  try {
    renderDashboardChart(catSessions);
  } catch (err) {
    console.error('[SiapASN dashboard] Gagal merender grafik skor:', err);
  }
  try {
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    console.error('[SiapASN dashboard] Gagal merender ikon Lucide:', err);
  }
}

function renderWeaknessDiagnostics() {
  const box = document.getElementById('weaknessAnalysisBox');
  const drillBtn = document.getElementById('drillErrorsQuickBtn');
  const drillTxt = document.getElementById('drillErrorsQuickText');

  if (drillBtn && drillTxt) {
    if (appState.errorBank.length > 0) {
      drillBtn.classList.remove('hidden');
      drillTxt.textContent = `Ulangi Soal Salah (${appState.errorBank.length})`;
    } else {
      drillBtn.classList.add('hidden');
    }
  }
  if (!box) return;

  const activeSub = appState.activeWeaknessSubtest || 'TWK';
  document.querySelectorAll('#weaknessSubtestTabs .weak-tab-btn').forEach((btn) => {
    const active = btn.getAttribute('data-weak-sub') === activeSub;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  const mergedStats = getMergedAspectStats();

  // Perbarui ringkasan header accordion (informative saat dilipat)
  const summaryBadge = document.getElementById('weaknessSummaryBadge');
  if (summaryBadge) {
    const allOfficial = [
      ...(OFFICIAL_ASPECTS_BY_SUBTEST.TWK || []),
      ...(OFFICIAL_ASPECTS_BY_SUBTEST.TIU || []),
      ...(OFFICIAL_ASPECTS_BY_SUBTEST.TKP || [])
    ].filter((name) => !/\(Pengayaan\)/i.test(name));
    let practicedTotal = 0;
    let weakestAll = null;
    allOfficial.forEach((name) => {
      const st = mergedStats[name];
      if (st && st.count > 0 && st.max > 0) {
        practicedTotal += 1;
        const p = Math.round((st.earned / st.max) * 100);
        if (!weakestAll || p < weakestAll.pct) {
          weakestAll = { name, pct: p };
        }
      }
    });
    summaryBadge.textContent = weakestAll
      ? `Terlemah: ${weakestAll.name} (${weakestAll.pct}%)`
      : `${practicedTotal}/${allOfficial.length} aspek dilatih`;
  }

  const officialList = OFFICIAL_ASPECTS_BY_SUBTEST[activeSub] || [];
  const rows = officialList.map((aspectName) => {
    const st = mergedStats[aspectName];
    const bankCount = QUESTION_BANK.filter((q) => q.subtest === activeSub && normalizeAspectKey(q.aspect) === aspectName).length;
    const practiced = st && st.count > 0;
    const pct = practiced && st.max > 0 ? Math.round((st.earned / st.max) * 100) : null;
    const avgSec = practiced && st.totalSec ? Math.round(st.totalSec / st.count) : null;
    return {
      key: aspectName,
      subtest: activeSub,
      bankCount,
      practiced,
      count: practiced ? st.count : 0,
      pct,
      avgSec,
      isPengayaan: /\(Pengayaan\)/i.test(aspectName)
    };
  }).sort((a, b) => {
    // Urutkan yang sudah dilatih dari akurasi TERENDAH dulu, lalu yang belum dilatih
    if (a.practiced && b.practiced) return a.pct - b.pct;
    if (a.practiced) return -1;
    if (b.practiced) return 1;
    return Number(a.isPengayaan) - Number(b.isPengayaan);
  });

  box.innerHTML = rows.map((item) => {
    const safeSub = escapeHtml(item.subtest);
    const safeKey = escapeHtml(item.key);
    const displayName = item.key.replace(/\s*\(Pengayaan\)/i, '');
    const safeDisplay = escapeHtml(displayName);
    const pengayaanTag = item.isPengayaan
      ? '<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold shrink-0">Pengayaan</span>'
      : '';

    const barPct = item.practiced ? Math.min(100, Math.max(0, item.pct)) : 0;
    const barCol = !item.practiced
      ? 'bg-slate-300'
      : barPct < 60
        ? 'bg-rose-500'
        : barPct < 80
          ? 'bg-amber-500'
          : 'bg-emerald-500';
    const pctPill = !item.practiced
      ? '<span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-slate-100 text-slate-600 tabular-nums shrink-0">Belum dilatih</span>'
      : `<span class="px-2 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums shrink-0 ${barPct < 60 ? 'bg-rose-100 text-rose-800' : barPct < 80 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">${barPct}%</span>`;

    const metaText = item.practiced
      ? `${item.count} dijawab · ${item.bankCount} soal${item.avgSec !== null ? ` · ~${item.avgSec} dtk` : ''}`
      : `${item.bankCount} soal tersedia`;

    return `
      <div class="home-weak-row rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 flex flex-col justify-between gap-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-xs sm:text-sm font-bold text-slate-900 truncate" title="${safeDisplay}">${safeDisplay}</span>
            ${pengayaanTag}
            ${pctPill}
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" data-drill-subtest="${safeSub}" data-drill-topic="${safeKey}" class="drill-subtest-btn min-h-[36px] px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] sm:text-xs font-bold transition whitespace-nowrap">
              Latih →
            </button>
            <button type="button" data-exp-subtest="${safeSub}" data-exp-topic="${safeKey}" class="weak-explore-btn min-h-[36px] px-2 sm:px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] sm:text-xs font-semibold transition whitespace-nowrap" title="Buka di Bank Pembahasan">
              <span class="hidden sm:inline">Pembahasan</span>
              <span class="sm:hidden">Bahas</span>
            </button>
          </div>
        </div>
        <div class="flex items-center gap-2.5">
          <div class="flex-1 bg-slate-200 rounded-full h-1.5 overflow-hidden">
            <div class="${barCol} h-1.5 rounded-full transition-all duration-300" style="width: ${barPct}%"></div>
          </div>
          <span class="text-[11px] text-slate-500 tabular-nums whitespace-nowrap shrink-0">${metaText}</span>
        </div>
      </div>
    `;
  }).join('');
}

function renderKisiKisiBlock({ focusTab = false } = {}) {
  const container = document.getElementById('kisiKisiContent');
  if (!container) return;
  const activeTab = appState.activeKisiTab || 'TWK';

  document.querySelectorAll('#kisiSubtestTabs .kisi-tab-btn').forEach((btn) => {
    const active = btn.getAttribute('data-kisi-tab') === activeTab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
    btn.setAttribute('tabindex', active ? '0' : '-1');
    if (active && focusTab) btn.focus();
  });

  const renderCard = (item, subtest) => {
    const cnt = QUESTION_BANK.filter((q) => q.subtest === subtest && matchesTopicFilter(q, item.drillTopic)).length;
    const updBadge = item.updated2026
      ? '<span class="kisi-update-badge px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0">Pembaruan 2026</span>'
      : '';
    const prevNote = item.prevLabel
      ? `<div class="text-[11px] font-semibold text-indigo-700">${escapeHtml(item.prevLabel)}</div>`
      : '';
    return `
      <div class="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 flex flex-col justify-between gap-3">
        <div class="space-y-1.5">
          <div class="flex items-start justify-between gap-2">
            <h3 class="font-extrabold text-xs sm:text-sm text-slate-900 leading-snug">${escapeHtml(item.name)}</h3>
            ${updBadge}
          </div>
          ${prevNote}
          <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(item.desc)}</p>
        </div>
        <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
          <span class="text-[11px] font-semibold text-slate-500 tabular-nums">${cnt} soal di bank</span>
          <button type="button" data-kisi-sub="${subtest}" data-kisi-topic="${escapeHtml(item.drillTopic)}" class="kisi-drill-btn text-xs font-bold text-blue-700 hover:underline inline-flex items-center gap-1">
            <span>Latih Topik →</span>
          </button>
        </div>
      </div>
    `;
  };

  if (activeTab === 'TIU') {
    container.innerHTML = KISI_674_DATA.TIU.map((grp) => {
      const enrichCnt = grp.enrichment
        ? QUESTION_BANK.filter((q) => q.subtest === 'TIU' && matchesTopicFilter(q, grp.enrichment.drillTopic)).length
        : 0;
      const enrichRow = grp.enrichment
        ? `<div class="kisi-enrich-bar mt-2.5 px-3 py-2 rounded-lg bg-slate-100/80 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span><strong>Pengayaan Tersedia:</strong> ${escapeHtml(grp.enrichment.name)} (${enrichCnt}+ soal pendukung di bank)</span>
            <button type="button" data-kisi-sub="TIU" data-kisi-topic="${escapeHtml(grp.enrichment.drillTopic)}" class="kisi-drill-btn font-bold text-indigo-700 hover:underline">Buka Latihan →</button>
          </div>`
        : '';
      return `
        <div class="space-y-2.5">
          <div class="text-xs font-extrabold uppercase tracking-wide text-indigo-700">${escapeHtml(grp.group)}</div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-${grp.items.length === 4 ? '4' : '3'} gap-3">
            ${grp.items.map((it) => renderCard(it, 'TIU')).join('')}
          </div>
          ${enrichRow}
        </div>
      `;
    }).join('');
  } else {
    const list = KISI_674_DATA[activeTab] || [];
    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        ${list.map((it) => renderCard(it, activeTab)).join('')}
      </div>
    `;
  }
}

function renderDashboardChart(catSessions) {
  const ctx = document.getElementById('dashboardChart');
  const wrap = document.getElementById('dashboardChartWrap');
  if (!ctx) return;

  const existingFallback = document.getElementById('dashboardChartFallback');
  if (typeof Chart === 'undefined') {
    ctx.classList.add('hidden');
    if (wrap && !existingFallback) {
      const fb = document.createElement('div');
      fb.id = 'dashboardChartFallback';
      fb.className = 'h-full w-full rounded-xl border border-dashed border-slate-200 bg-slate-50/70 flex flex-col items-center justify-center text-center px-4 py-6 text-xs text-slate-600 gap-1.5';
      fb.innerHTML = '<div class="font-bold text-slate-800">Grafik sedang tidak tersedia</div><p class="max-w-md leading-relaxed">Pustaka visualisasi Chart.js belum termuat (koneksi terbatas/offline). Data progres, peta kelemahan, dan riwayat sesi tetap berfungsi normal.</p>';
      wrap.appendChild(fb);
    }
    return;
  }

  ctx.classList.remove('hidden');
  if (existingFallback) existingFallback.remove();

  const isDark = document.body.classList.contains('dark-mode');
  const gridCol = isDark ? '#242038' : '#c5cfdd';
  const tickCol = isDark ? '#d4d1e2' : '#4b5b73';
  const tooltipCfg = isDark
    ? {
        backgroundColor: 'rgba(20, 17, 32, 0.96)',
        borderColor: '#4c4173',
        borderWidth: 1.5,
        titleColor: '#f8fafc',
        bodyColor: '#e2e8f0',
        padding: 10,
        cornerRadius: 10,
        displayColors: true
      }
    : {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: '#334155',
        borderWidth: 1,
        titleColor: '#f8fafc',
        bodyColor: '#e2e8f0',
        padding: 10,
        cornerRadius: 10,
        displayColors: true
      };

  const titleEl = document.getElementById('chartTitle');
  const subtitle = document.getElementById('chartSubtitle');

  if (appState.dashboardChart) {
    appState.dashboardChart.destroy();
  }

  if (appState.chartMode === 'trend') {
    titleEl.textContent = 'Tren Perkembangan Skor Tryout Saya';
    const labels = catSessions.length > 0
      ? catSessions.map((_, i) => `Marathon #${i + 1}`)
      : ['Belum Ada Marathon'];
    const scores = catSessions.length > 0
      ? catSessions.map((s) => s.projectedTotal)
      : [0];
    const targetVal = Number(appState.prefs.targetScore) || 400;

    subtitle.textContent = catSessions.length > 0
      ? `Menampilkan perkembangan ${catSessions.length} sesi Full Marathon 110 Soal vs Ambang Kumulatif (311) & Target Pribadi (${targetVal}).`
      : 'Selesaikan minimal 1 Full Marathon 110 Soal untuk mulai mencatat kurva tren skor.';

    appState.dashboardChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Skor Proyeksi SKD',
            data: scores,
            borderColor: isDark ? '#a78bfa' : '#2563eb',
            backgroundColor: isDark ? 'rgba(167, 139, 250, 0.18)' : 'rgba(37, 99, 235, 0.16)',
            fill: true,
            tension: 0.3,
            pointRadius: 5,
            pointBackgroundColor: isDark ? '#c4b5fd' : '#2563eb'
          },
          {
            label: `Target Pribadi (${targetVal})`,
            data: labels.map(() => targetVal),
            borderColor: '#34d399',
            borderDash: [6, 4],
            pointRadius: 0,
            fill: false
          },
          {
            label: 'Kumulatif Minimal (311)',
            data: labels.map(() => 311),
            borderColor: '#fbbf24',
            borderDash: [4, 4],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: tickCol, usePointStyle: true, padding: 12, font: { family: 'Inter', size: 11 } } },
          tooltip: tooltipCfg
        },
        scales: {
          y: { beginAtZero: true, max: 550, grid: { color: gridCol }, ticks: { color: tickCol, font: { family: 'Inter', size: 11 } } },
          x: { grid: { display: false }, ticks: { color: tickCol, font: { family: 'Inter', size: 11, weight: '600' } } }
        }
      }
    });
    return;
  }

  titleEl.textContent = 'Perbandingan Skor Proyeksi vs Ambang Batas';
  const latestCat = catSessions.length > 0 ? catSessions[catSessions.length - 1] : null;
  if (latestCat) {
    subtitle.textContent = `Menampilkan skor proyeksi ${latestCat.label} terakhir (${latestCat.dateLabel}) vs Ambang Batas Formasi Umum.`;
  } else {
    subtitle.textContent = 'Grafik menampilkan Ambang Batas Formasi Umum & Skor Maksimal. Selesaikan Full Marathon 110 Soal untuk menampilkan skor aktual.';
  }

  const datasets = [
    {
      label: 'Passing Grade Umum',
      data: [65, 80, 166],
      backgroundColor: isDark ? 'rgba(251, 191, 36, 0.78)' : 'rgba(217, 119, 6, 0.82)',
      borderColor: isDark ? '#fbbf24' : '#b45309',
      borderWidth: 1,
      borderRadius: 6
    },
    {
      label: 'Skor Maksimal SKD',
      data: [150, 175, 225],
      backgroundColor: isDark ? 'rgba(67, 58, 102, 0.58)' : 'rgba(188, 199, 215, 0.9)',
      borderColor: isDark ? '#433a66' : '#94a3b8',
      borderWidth: 1,
      borderRadius: 6
    }
  ];

  if (latestCat) {
    datasets.unshift({
      label: 'Skor Proyeksi Terakhir Saya',
      data: [latestCat.projTwk, latestCat.projTiu, latestCat.projTkp],
      backgroundColor: isDark ? 'rgba(167, 139, 250, 0.88)' : 'rgba(37, 99, 235, 0.9)',
      borderColor: isDark ? '#c4b5fd' : '#1d4ed8',
      borderWidth: 1,
      borderRadius: 6
    });
  }

  appState.dashboardChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['TWK (Maks. 150)', 'TIU (Maks. 175)', 'TKP (Maks. 225)'],
      datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: tickCol, usePointStyle: true, padding: 12, font: { family: 'Inter', size: 11 } } },
        tooltip: tooltipCfg
      },
      scales: {
        y: { beginAtZero: true, max: 240, grid: { color: gridCol }, ticks: { color: tickCol, font: { family: 'Inter', size: 11 } } },
        x: { grid: { display: false }, ticks: { color: tickCol, font: { family: 'Inter', size: 11, weight: '600' } } }
      }
    }
  });
}

// =========================================================================
// 7. SIMULASI CAT & MODE LATIHAN ENGINE
// =========================================================================
function showPracticeSubView(sub) {
  document.getElementById('practice-setup')?.classList.toggle('hidden', sub !== 'setup');
  document.getElementById('practice-runner')?.classList.toggle('hidden', sub !== 'runner');
  document.getElementById('practice-results')?.classList.toggle('hidden', sub !== 'results');
  updateResumeCatHeaderBtn();
}

let catDeadlineTimeout = null;
function stopTimer() {
  if (appState.timerInterval) {
    clearInterval(appState.timerInterval);
    appState.timerInterval = null;
  }
  if (catDeadlineTimeout !== null) clearTimeout(catDeadlineTimeout);
  catDeadlineTimeout = null;
}

function scheduleCatDeadlineWatch() {
  const s = appState.session;
  if (!s || s.finished || s.mode !== 'cat' || !s.endTime) return;
  const id = s.sessionId;
  const delay = Math.max(0, Math.min(2147483647, s.endTime - Date.now()));
  catDeadlineTimeout = setTimeout(() => {
    if (!appState.session || appState.session.sessionId !== id || appState.session.finished) return;
    if (!checkActiveCatDeadline()) scheduleCatDeadlineWatch();
  }, delay);
}

function beginQuestionTiming() {
  const s = appState.session;
  if (!s || s.finished) return;
  s.questionEnteredAt = Date.now();
  s.questionEnteredMono = typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : null;
}

function pauseQuestionTiming() {
  if (appState.session) { appState.session.questionEnteredAt = null; appState.session.questionEnteredMono = null; }
}

function clampQuestionTimes(times, durationSec) {
  let remaining = Number.isFinite(durationSec) ? Math.max(0, durationSec) : 0;
  const result = {};
  for (const [id, time] of Object.entries(times || {})) {
    const value = Math.min(remaining, Number.isFinite(time) ? Math.max(0, time) : 0);
    result[id] = value;
    remaining -= value;
  }
  return result;
}

function recordCurrentQuestionTime() {
  const s = appState.session;
  if (!s || s.finished || !s.questionEnteredAt) return;
  const q = s.questions[s.currentIndex];
  if (!q) return;
  if (s.mode === 'cat') s.questionTimes = clampQuestionTimes(s.questionTimes, s.durationSec);
  const now = Date.now();
  const mono = typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : null;
  let deltaSec = mono !== null && Number.isFinite(s.questionEnteredMono) ? (mono - s.questionEnteredMono) / 1000 : (now - s.questionEnteredAt) / 1000;
  deltaSec = Number.isFinite(deltaSec) ? Math.max(0, deltaSec) : 0;
  const current = Number.isFinite(s.questionTimes[q.id]) ? Math.max(0, s.questionTimes[q.id]) : 0;
  if (s.mode === 'cat' && s.endTime) {
    deltaSec = Math.min(deltaSec, Math.max(0, (s.endTime - s.questionEnteredAt) / 1000));
    const other = Object.entries(s.questionTimes).reduce((sum, [id, t]) => sum + (id !== q.id && Number.isFinite(t) ? Math.max(0, t) : 0), 0);
    deltaSec = Math.min(deltaSec, Math.max(0, s.durationSec - other - current));
  }
  s.questionTimes[q.id] = current + deltaSec;
  beginQuestionTiming();
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function startSession(mode, subtest = 'ALL', customOptions = {}) {
  const active = appState.session;
  if (active && !active.finished) {
    if (active.mode === 'cat' && active.endTime && Date.now() >= active.endTime) {
      finishSession({ reason: 'timeout', forceShowResults: true });
      return;
    }
    openModal({ sessionId: active.sessionId, title: 'Sesi Masih Berlangsung', body: 'Lanjutkan sesi sebelumnya atau batalkan sesi tersebut untuk memulai sesi baru?', confirmText: 'Batalkan dan Mulai Baru', altText: 'Lanjutkan Sesi', danger: true,
      onAlt: () => resumeActiveSessionDirectly(),
      onConfirm: () => { stopTimer(); if (!clearActiveSession()) { showToast('Autosave lama gagal dihapus. Sesi baru tidak dimulai.'); return; } appState.session = null; restoreScratchpad(); startSession(mode, subtest, customOptions); }
    });
    return;
  }
  stopTimer();
  stopSpeechIfSpeaking();
  let questions = [];
  let sessionLabel = '';

  let catDurationSec = 28 * 60;
  if (mode === 'cat') {
    const pkg = customOptions.pkg || appState.selectedCatPackage || 'marathon';
    if (pkg === 'marathon') {
      const mins = Number(customOptions.marathonMinutes || appState.selectedMarathonMinutes) === 130 ? 130 : 100;
      questions = selectFullMarathonQuestions(QUESTION_BANK);
      catDurationSec = mins * 60;
      sessionLabel = mins === 130
        ? 'Full Marathon CAT (110 Soal · 130 Mnt Disabilitas Netra)'
        : 'Full Marathon CAT (110 Soal · 100 Mnt)';
    } else if (pkg === 'readiness') {
      questions = [
        ...shuffleArray(QUESTION_BANK.filter((q) => q.subtest === 'TWK')).slice(0, 5),
        ...shuffleArray(QUESTION_BANK.filter((q) => q.subtest === 'TIU')).slice(0, 5),
        ...shuffleArray(QUESTION_BANK.filter((q) => q.subtest === 'TKP')).slice(0, 5)
      ];
      catDurationSec = 10 * 60;
      sessionLabel = 'Tes Kesiapan Awal (15 Soal · 10 Mnt)';
    } else if (pkg === 'sprint') {
      questions = [
        ...shuffleArray(QUESTION_BANK.filter((q) => q.subtest === 'TWK')).slice(0, 3),
        ...shuffleArray(QUESTION_BANK.filter((q) => q.subtest === 'TIU')).slice(0, 3),
        ...shuffleArray(QUESTION_BANK.filter((q) => q.subtest === 'TKP')).slice(0, 4)
      ];
      catDurationSec = 9 * 60;
      sessionLabel = 'Sprint Kecepatan 54 Detik (10 Soal · 9 Mnt)';
    } else if (pkg === 'random') {
      questions = [
        ...shuffleArray(QUESTION_BANK.filter((q) => q.subtest === 'TWK')).slice(0, 10),
        ...shuffleArray(QUESTION_BANK.filter((q) => q.subtest === 'TIU')).slice(0, 10),
        ...shuffleArray(QUESTION_BANK.filter((q) => q.subtest === 'TKP')).slice(0, 10)
      ];
      sessionLabel = 'Tryout CAT Acak (30 Soal)';
    } else {
      questions = [
        ...QUESTION_BANK.filter((q) => q.pkg === pkg && q.subtest === 'TWK'),
        ...QUESTION_BANK.filter((q) => q.pkg === pkg && q.subtest === 'TIU'),
        ...QUESTION_BANK.filter((q) => q.pkg === pkg && q.subtest === 'TKP')
      ];
      const pkgNames = {
        paket50: 'Tryout CAT Paket 50 (Evaluasi Akhir 1.500 Soal SKD)',
        paket49: 'Tryout CAT Paket 49 (Perppu 22, Bank Sentral & BCP)',
        paket48: 'Tryout CAT Paket 48 (Ekonomi Hijau & MK vs MA)',
        paket47: 'Tryout CAT Paket 47 (Industri Maritim & Pasal 17)',
        paket46: 'Tryout CAT Paket 46 (Warisan Budaya & Pemilu 22E)',
        paket45: 'Tryout CAT Paket 45 (Hilirisasi, PLBN & Tap MPR)',
        paket44: 'Tryout CAT Paket 44 (Agraria, Masyarakat Adat & DPR)',
        paket43: 'Tryout CAT Paket 43 (Kemandirian Farmasi & Pasal 34)',
        paket42: 'Tryout CAT Paket 42 (Diplomasi Pendidikan & HAM 28I)',
        paket41: 'Tryout CAT Paket 41 (Ekonomi Kreatif & Pasal 22D)',
        paket40: 'Tryout CAT Paket 40 (Kedaulatan ZEE & Transformasi SPBE)',
        paket39: 'Tryout CAT Paket 39 (Indikasi Geografis & Interoperabilitas)',
        paket38: 'Tryout CAT Paket 38 (Diplomasi KMB & Ruang Digital)',
        paket37: 'Tryout CAT Paket 37 (Industri Strategis & LHKPN)',
        paket36: 'Tryout CAT Paket 36 (UNCLOS 1982 & Diaspora Riset)',
        paket35: 'Tryout CAT Paket 35 (Bahasa Daerah & Ketahanan Siber)',
        paket34: 'Tryout CAT Paket 34 (Sumpah Pemuda & Akuntabilitas)',
        paket33: 'Tryout CAT Paket 33 (Ekonomi Maritim & Energi)',
        paket32: 'Tryout CAT Paket 32 (Diplomasi Budaya & Netralitas)',
        paket31: 'Tryout CAT Paket 31 (Kedaulatan Ekonomi & SPBE)',
        paket30: 'Tryout CAT Paket 30 (Evaluasi Komprehensif SKD)',
        paket29: 'Tryout CAT Paket 29 (Ideologi Terbuka & Proyeksi)',
        paket28: 'Tryout CAT Paket 28 (Ketahanan Pangan & Netralitas)',
        paket27: 'Tryout CAT Paket 27 (Paradigma Pancasila & Etika)',
        paket26: 'Tryout CAT Paket 26 (Otonomi, Anti-Korupsi & TIK)',
        paket25: 'Tryout CAT Paket 25 (BerAKHLAK, HAM & Grid 3×3)',
        paket24: 'Tryout CAT Paket 24 (Bhinneka, Hukum & Ruang 3D)',
        paket23: 'Tryout CAT Paket 23 (Nasionalisme & Tenggat Kerja)',
        paket22: 'Tryout CAT Paket 22 (Integritas, UUD & Sinergi)',
        paket21: 'Tryout CAT Paket 21 (Pancasila & Layanan Digital)',
        paket20: 'Tryout CAT Paket 20 (Penalaran HOTS & Figural V)',
        paket19: 'Tryout CAT Paket 19 (Penalaran HOTS & Figural IV)',
        paket18: 'Tryout CAT Paket 18 (Penalaran HOTS & Figural III)',
        paket17: 'Tryout CAT Paket 17 (Penalaran HOTS & Figural II)',
        paket16: 'Tryout CAT Paket 16 (Penalaran HOTS & Figural I)',
        paket15: 'Tryout CAT Paket 15 (Penalaran HOTS Terpadu)',
        paket14: 'Tryout CAT Paket 14 (Ekstra HOTS IV)',
        paket13: 'Tryout CAT Paket 13 (Ekstra HOTS III)',
        paket12: 'Tryout CAT Paket 12 (Ekstra HOTS II)',
        paket11: 'Tryout CAT Paket 11 (Ekstra HOTS I)',
        paket10: 'Tryout CAT Paket 10 (Arsip Bab 27)',
        paket9: 'Tryout CAT Paket 9 (Arsip Bab 26)',
        paket8: 'Tryout CAT Paket 8 (Arsip Bab 24)',
        paket7: 'Tryout CAT Paket 7 (Pendalaman Dua Arsip)',
        paket6: 'Tryout CAT Paket 6 (Latihan Prediksi HOTS)',
        paket5: 'Tryout CAT Paket 5 (Lanjutan 2026)',
        paket4: 'Tryout CAT Paket 4 (Variasi & Trik 2026)',
        paket3: 'Tryout CAT Paket 3 (Arsip 2026)',
        paket2: 'Tryout CAT Paket 2 (HOTS)',
        paket1: 'Tryout CAT Paket 1 (Standar)'
      };
      sessionLabel = pkgNames[pkg] || 'Tryout CAT SKD';
    }
  } else if (customOptions.special === 'errors') {
    questions = QUESTION_BANK.filter((q) => appState.errorBank.includes(q.id));
    if (!questions.length) {
      showToast('Belum ada soal di Bank Kesalahan Anda.');
      return;
    }
    sessionLabel = 'Latihan Ulang Soal Salah';
  } else if (customOptions.special === 'bookmarks') {
    questions = QUESTION_BANK.filter((q) => appState.bookmarks.includes(q.id));
    if (!questions.length) {
      showToast('Belum ada soal yang Anda bookmark.');
      return;
    }
    sessionLabel = 'Latihan Soal Bookmark';
  } else {
    questions = subtest === 'ALL'
      ? [...QUESTION_BANK]
      : QUESTION_BANK.filter((q) => q.subtest === subtest);

    const topic = customOptions.topic !== undefined
      ? customOptions.topic
      : (document.getElementById('practiceTopicSelect') ? document.getElementById('practiceTopicSelect').value : 'ALL');
    if (topic && topic !== 'ALL') {
      questions = questions.filter((q) => matchesTopicFilter(q, topic));
    }

    const lvl = customOptions.level || appState.selectedLevel || 'ALL';
    if (lvl !== 'ALL') {
      questions = questions.filter((q) => q.level === lvl);
    }

    const shouldShuffle = customOptions.prioritizeUnmastered
      ? true
      : (document.getElementById('shuffleQuestionsToggle') ? document.getElementById('shuffleQuestionsToggle').checked : false);
    if (customOptions.prioritizeUnmastered) {
      const mMap = appState.questionMastery || {};
      const needReview = shuffleArray(questions.filter((q) => mMap[q.id] && mMap[q.id].status === 'review'));
      const untouched = shuffleArray(questions.filter((q) => !mMap[q.id]));
      const understood = shuffleArray(questions.filter((q) => mMap[q.id] && mMap[q.id].status === 'understood'));
      questions = [...needReview, ...untouched, ...understood];
    } else if (shouldShuffle) {
      questions = shuffleArray(questions);
    }

    const countOpt = customOptions.count || (document.getElementById('practiceCountSelect') ? document.getElementById('practiceCountSelect').value : 'ALL');
    if (countOpt !== 'ALL') {
      const n = Number(countOpt);
      if (n > 0) questions = questions.slice(0, n);
    }

    sessionLabel = `Latihan ${subtest === 'ALL' ? 'Semua' : subtest}${topic && topic !== 'ALL' ? ' · ' + topic : ''}${lvl !== 'ALL' ? ' (' + lvl + ')' : ''}`;
  }

  if (!questions.length) {
    showToast('Tidak ada soal yang sesuai dengan kombinasi filter pilihan Anda.');
    return;
  }

  // Acak urutan opsi (atau urutan baku bila setelan Acak Urutan Opsi dimatikan)
  const shuffleOpts = appState.prefs.shuffleOptions !== false;
  questions = questions.map((q) => prepareQuestion(q, Math.random, { shuffle: shuffleOpts }));

  const durationSec = mode === 'cat' ? catDurationSec : 0;
  const now = Date.now();
  appState.qNavFilter = 'ALL';
  toggleMobileQuestionDrawer(false);

  appState.session = {
    sessionId: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    mode,
    pkg: mode === 'cat' ? (customOptions.pkg || appState.selectedCatPackage || 'marathon') : '',
    subtest,
    customOptions,
    label: sessionLabel,
    questions,
    currentIndex: 0,
    answers: {},
    flagged: {},
    questionTimes: {},
    questionEnteredAt: now,
    durationSec,
    startedAt: now,
    endTime: mode === 'cat' ? now + durationSec * 1000 : null,
    remainingSeconds: durationSec,
    elapsedSeconds: 0,
    fiveMinWarned: false,
    fromHistory: false,
    finished: false
  };

  restoreScratchpad();
  if (appState.currentView !== 'practice') doSwitchView('practice');
  beginQuestionTiming();

  document.getElementById('runnerModeBadge').textContent = sessionLabel;
  startCatTimer();

  showPracticeSubView('runner');
  renderCurrentQuestion();
  renderQuestionGrid();
  saveActiveSession({ silent: true });
}

let lastTimerAutosaveAt = 0;
function syncSessionTimer() {
  const s = appState.session;
  if (!s || s.finished || s.mode !== 'cat') {
    stopTimer();
    return;
  }
  const now = Date.now();
  const remaining = s.endTime ? Math.max(0, Math.ceil((s.endTime - now) / 1000)) : 0;
  const elapsed = s.startedAt ? Math.max(0, Math.floor((now - s.startedAt) / 1000)) : (s.elapsedSeconds || 0);
  s.remainingSeconds = remaining;
  s.elapsedSeconds = s.durationSec > 0 ? Math.min(s.durationSec, elapsed) : elapsed;

  const timerDisplay = document.getElementById('timerDisplay');
  const timerBox = document.getElementById('timerBox');
  const hideTimer = Boolean(appState.prefs && appState.prefs.hideTimer);
  const inFinalFiveMin = remaining > 0 && remaining <= 300;
  if (hideTimer && inFinalFiveMin && !s.fiveMinWarned) {
    s.fiveMinWarned = true;
    showToast('Peringatan: sisa waktu ujian tinggal ≤ 5 menit!');
  }
  if (timerDisplay) {
    timerDisplay.textContent = (hideTimer && !inFinalFiveMin) ? 'Timer Aktif' : formatTime(remaining);
  }
  if (timerBox) {
    const warnUrgent = remaining <= 180 || (hideTimer && inFinalFiveMin);
    timerBox.classList.toggle('bg-rose-600', warnUrgent);
    timerBox.classList.toggle('bg-slate-900', !warnUrgent);
  }

  if (now - lastTimerAutosaveAt >= 5000) {
    lastTimerAutosaveAt = now;
    saveActiveSession({ silent: true });
  }

  if (remaining <= 0) {
    stopTimer();
    showToast('Waktu tryout telah habis. Jawaban dinilai otomatis.');
    finishSession({ reason: 'timeout' });
  }
}

function checkActiveCatDeadline() {
  const s = appState.session;
  if (!s || s.finished) return false;
  return enforceCatDeadlineIfExpired(s, {
    onTimeout: (opts) => {
      stopTimer();
      showToast('Waktu tryout telah habis. Jawaban dinilai otomatis.');
      finishSession(opts);
    }
  });
}

function startCatTimer() {
  stopTimer();
  const s = appState.session;
  const timerBox = document.getElementById('timerBox');
  if (!s || !timerBox) return;

  if (s.mode === 'cat') {
    timerBox.classList.remove('hidden', 'bg-rose-600');
    timerBox.classList.add('bg-slate-900');
    lastTimerAutosaveAt = Date.now();
    syncSessionTimer();
    if (!s.finished) {
      appState.timerInterval = setInterval(syncSessionTimer, 500);
    }
  } else {
    timerBox.classList.add('hidden');
  }
}

function navigateToQuestion(newIdx) {
  const s = appState.session;
  if (!s || newIdx < 0 || newIdx >= s.questions.length) return;
  stopSpeechIfSpeaking();
  recordCurrentQuestionTime();
  s.currentIndex = newIdx;
  beginQuestionTiming();
  renderCurrentQuestion();
  renderQuestionGrid();
  saveActiveSession({ silent: true });
}

function renderTkpRankStrip(q) {
  if (q.subtest !== 'TKP' || !Array.isArray(q.weights)) return '';
  const letters = ['A', 'B', 'C', 'D', 'E'];
  const sorted = q.weights.map((w, i) => ({ letter: letters[i], w })).sort((a, b) => b.w - a.w);
  return `
    <div class="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
      <span class="font-bold text-slate-600">Urutan Bobot TKP:</span>
      ${sorted.map((item) => `
        <span class="px-2 py-0.5 rounded-md font-bold ${item.w === 5 ? 'bg-emerald-100 text-emerald-800' : item.w === 4 ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-600'}">
          ${item.letter} (${item.w})
        </span>
      `).join('')}
    </div>
  `;
}

function renderZoomableVisualSvg(rawSvg) {
  if (!rawSvg) return '';
  const clean = sanitizeSvg(rawSvg);
  if (!clean) return '';
  return `
    <div class="figural-zoom-wrap">
      ${clean}
      <button type="button" class="figural-zoom-btn no-print" aria-label="Perbesar gambar" title="Perbesar gambar">
        <i data-lucide="maximize-2" class="w-4 h-4 shrink-0" aria-hidden="true"></i>
      </button>
    </div>
  `;
}

let svgLightboxLastFocus = null;
function handleSvgLightboxKeydown(e) {
  const lb = document.getElementById('svgLightbox');
  if (!lb || lb.classList.contains('hidden')) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closeSvgLightbox();
    return;
  }
  if (e.key === 'Tab') {
    const focusables = getModalFocusableElements(lb);
    const closeBtn = document.getElementById('closeSvgLightboxBtn');
    const targets = focusables.length ? focusables : (closeBtn ? [closeBtn] : []);
    if (!targets.length) {
      e.preventDefault();
      return;
    }
    const first = targets[0];
    const last = targets[targets.length - 1];
    const inTargets = targets.includes(document.activeElement);
    if (targets.length === 1) {
      e.preventDefault();
      first.focus();
      return;
    }
    if (e.shiftKey) {
      if (!inTargets || document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else if (!inTargets || document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

function openSvgLightbox(svgHtml, triggerEl = null) {
  const lb = document.getElementById('svgLightbox');
  const stage = document.getElementById('svgLightboxStage');
  if (!lb || !stage || !svgHtml) return;
  svgLightboxLastFocus = triggerEl || document.activeElement;
  stage.innerHTML = sanitizeSvg(svgHtml);
  lb.classList.remove('hidden');
  syncBodyScrollLock();
  document.addEventListener('keydown', handleSvgLightboxKeydown);
  if (window.lucide) lucide.createIcons();
  document.getElementById('closeSvgLightboxBtn')?.focus();
}

function closeSvgLightbox() {
  const lb = document.getElementById('svgLightbox');
  const stage = document.getElementById('svgLightboxStage');
  if (!lb || lb.classList.contains('hidden')) return;
  lb.classList.add('hidden');
  if (stage) stage.innerHTML = '';
  document.removeEventListener('keydown', handleSvgLightboxKeydown);
  syncBodyScrollLock();
  const trigger = svgLightboxLastFocus;
  svgLightboxLastFocus = null;
  if (trigger && trigger.isConnected !== false && typeof trigger.focus === 'function') {
    trigger.focus();
  }
}

function renderCurrentQuestion() {
  const s = appState.session;
  if (!s) return;
  const q = s.questions[s.currentIndex];
  const selectedIdx = s.answers[q.id];
  const isFlagged = Boolean(s.flagged[q.id]);
  const isBookmarked = appState.bookmarks.includes(q.id);

  document.getElementById('qNumberCurrent').textContent = String(s.currentIndex + 1);
  document.getElementById('qNumberTotal').textContent = String(s.questions.length);
  document.getElementById('runnerSubtestBadge').textContent = `${q.subtest} · ${q.aspect}`;

  const lvlBadge = document.getElementById('runnerLevelBadge');
  lvlBadge.textContent = q.level || 'Standar';
  lvlBadge.className = q.level === 'HOTS'
    ? 'px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[11px] font-bold'
    : 'px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold';

  const srcTag = document.getElementById('qSourceTag');
  srcTag.textContent = q.source ? `· ${q.source}` : '';

  document.getElementById('questionText').textContent = q.text;

  const visualEl = document.getElementById('questionVisual');
  if (q.visualSvg) {
    visualEl.innerHTML = renderZoomableVisualSvg(q.visualSvg);
    visualEl.classList.remove('hidden');
  } else {
    visualEl.innerHTML = '';
    visualEl.classList.add('hidden');
  }

  const bmBtn = document.getElementById('bookmarkQuestionBtn');
  const bmText = document.getElementById('bookmarkBtnText');
  if (isBookmarked) {
    bmBtn.className = 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-400 bg-blue-50 text-xs font-bold text-blue-800 transition';
    bmText.textContent = 'Tersimpan';
  } else {
    bmBtn.className = 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition';
    bmText.textContent = 'Simpan';
  }

  const flagBtn = document.getElementById('flagQuestionBtn');
  const flagText = document.getElementById('flagBtnText');
  if (flagBtn) {
    flagBtn.classList.toggle('is-flagged', isFlagged);
    flagBtn.setAttribute('aria-pressed', String(isFlagged));
  }
  if (flagText) {
    flagText.textContent = isFlagged ? 'Ragu ✓' : 'Ragu';
  }

  const letters = ['A', 'B', 'C', 'D', 'E'];
  const optionsContainer = document.getElementById('optionsContainer');
  const showImmediate = s.mode === 'practice' && selectedIdx !== undefined;
  const isLocked = showImmediate;

  const focusableOptIdx = selectedIdx !== undefined ? selectedIdx : 0;
  optionsContainer.innerHTML = q.options.map((optText, idx) => {
    const isSelected = selectedIdx === idx;
    const tabIdx = idx === focusableOptIdx ? '0' : '-1';
    let cardClass = isLocked
      ? 'border-slate-200 bg-white text-slate-800'
      : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/40 text-slate-800';
    let badgeClass = 'bg-slate-100 text-slate-700';
    let extraBadge = '';

    if (showImmediate) {
      if (q.subtest === 'TKP') {
        const w = q.weights[idx];
        extraBadge = `<span class="ml-auto shrink-0 whitespace-nowrap px-2 py-0.5 rounded-md text-[11px] font-bold ${w === 5 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}">Poin ${w}</span>`;
        if (isSelected) {
          cardClass = w === 5 ? 'border-emerald-500 bg-emerald-50 text-emerald-950' : 'border-blue-500 bg-blue-50 text-blue-950';
          badgeClass = w === 5 ? 'bg-emerald-700 text-white' : 'bg-blue-600 text-white';
        } else if (w === 5) {
          cardClass = 'border-emerald-300 bg-emerald-50/50 text-emerald-900';
          badgeClass = 'bg-emerald-700 text-white';
        }
      } else {
        const isCorrect = idx === q.correctIndex;
        if (isCorrect) {
          cardClass = 'border-emerald-500 bg-emerald-50 text-emerald-950';
          badgeClass = 'bg-emerald-700 text-white';
          extraBadge = '<span class="ml-auto shrink-0 whitespace-nowrap px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800">Benar (+5)</span>';
        } else if (isSelected && !isCorrect) {
          cardClass = 'border-rose-400 bg-rose-50 text-rose-950';
          badgeClass = 'bg-rose-600 text-white';
          extraBadge = '<span class="ml-auto shrink-0 whitespace-nowrap px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-800">Pilihan Anda (0)</span>';
        }
      }
    } else if (isSelected) {
      cardClass = 'border-blue-600 bg-blue-50 text-blue-950 ring-1 ring-blue-600';
      badgeClass = 'bg-blue-600 text-white';
    }

    return `
      <button type="button" role="radio" aria-checked="${isSelected ? 'true' : 'false'}" tabindex="${tabIdx}" data-option-idx="${idx}" ${isLocked ? 'disabled aria-disabled="true"' : ''} class="option-btn ${isLocked ? 'option-locked ' : ''}w-full text-left p-3.5 rounded-xl border transition flex items-start justify-between gap-3 ${cardClass}">
        <span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${badgeClass}">${letters[idx]}</span>
        <span class="text-sm leading-relaxed flex-1 min-w-0">${escapeHtml(optText)}</span>
        ${extraBadge}
      </button>
    `;
  }).join('');

  const expBox = document.getElementById('instantExplanation');
  if (showImmediate) {
    const wasHidden = expBox.classList.contains('hidden');
    let headerText = '';
    let boxStyle = 'border-blue-200 bg-blue-50/70 text-slate-800';
    if (q.subtest === 'TKP') {
      const pts = q.weights[selectedIdx];
      headerText = `Pilihan Anda bernilai ${pts} poin (Maksimal 5 poin)`;
      boxStyle = pts >= 4 ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'border-amber-200 bg-amber-50 text-amber-950';
    } else {
      const ok = selectedIdx === q.correctIndex;
      headerText = ok ? 'Jawaban Anda Benar! (+5 poin)' : `Kurang Tepat — Kunci Jawaban: ${letters[q.correctIndex]}`;
      boxStyle = ok ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'border-rose-200 bg-rose-50 text-rose-950';
    }
    expBox.className = `rounded-xl border p-4 text-sm space-y-2 ${boxStyle}`;
    expBox.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="font-bold text-xs uppercase tracking-wide">${headerText}</div>
        <div class="flex items-center gap-1.5 no-print">
          <button type="button" data-speak-exp="${escapeHtml(q.id)}" class="inline-speak-exp-btn inline-exp-btn">
            <i data-lucide="volume-2" class="w-3.5 h-3.5"></i> Baca
          </button>
          <button type="button" data-copy-q="${escapeHtml(q.id)}" class="inline-copy-q-btn inline-exp-btn">
            <i data-lucide="copy" class="w-3.5 h-3.5"></i> Salin
          </button>
        </div>
      </div>
      <p class="leading-relaxed text-xs sm:text-sm">${hl(q.explanation)}</p>
      ${q.trick ? `<div class="trick-box rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950"><strong>⚡ Trik Cepat:</strong> ${hl(q.trick, { maxMarks: 4 })}</div>` : ''}
      ${renderTkpRankStrip(q)}
    `;
    expBox.classList.remove('hidden');
    if (wasHidden) triggerEnterAnim(expBox, 'anim-feedback-reveal');
  } else {
    expBox.classList.add('hidden');
  }

  document.getElementById('prevQuestionBtn').disabled = s.currentIndex === 0;
  const isLast = s.currentIndex === s.questions.length - 1;
  document.getElementById('nextBtnLabel').textContent = isLast ? 'Selesai & Lihat Hasil' : 'Simpan & Lanjutkan';
  const nextMob = document.getElementById('nextBtnLabelMobile');
  if (nextMob) nextMob.textContent = isLast ? 'Selesai' : 'Lanjut';

  const answeredCount = Object.keys(s.answers).length;
  const flaggedCount = Object.values(s.flagged || {}).filter(Boolean).length;
  document.getElementById('answeredCounter').textContent = `${answeredCount} / ${s.questions.length} Dijawab`;
  const mobLabel = document.getElementById('mobileQDrawerLabel');
  if (mobLabel) mobLabel.textContent = `Daftar Soal (${answeredCount}/${s.questions.length})`;
  const mobCounter = document.getElementById('mobileQDrawerCounter');
  if (mobCounter) mobCounter.textContent = `${answeredCount} / ${s.questions.length} Dijawab`;
  const mobFlagDot = document.getElementById('mobileQDrawerFlagDot');
  if (mobFlagDot) mobFlagDot.classList.toggle('hidden', flaggedCount === 0);

  if (window.lucide) lucide.createIcons();
}

function toggleMobileQuestionDrawer(forceState, { restoreFocus = false } = {}) {
  const drawer = document.getElementById('mobileQuestionDrawer');
  const trigger = document.getElementById('mobileQuestionDrawerBtn');
  if (!drawer || !trigger) return;
  const wasOpen = !drawer.classList.contains('hidden');
  const shouldOpen = forceState !== undefined ? Boolean(forceState) : drawer.classList.contains('hidden');
  drawer.classList.toggle('hidden', !shouldOpen);
  trigger.setAttribute('aria-expanded', String(shouldOpen));
  if (wasOpen && !shouldOpen && restoreFocus && typeof trigger.focus === 'function') {
    trigger.focus();
  }
}

function renderQuestionGrid() {
  const s = appState.session;
  if (!s) return;
  const answeredCount = Object.keys(s.answers).length;
  const unansweredCount = Math.max(0, s.questions.length - answeredCount);
  const flaggedCount = Object.values(s.flagged || {}).filter(Boolean).length;

  document.querySelectorAll('.q-nav-unanswered-count').forEach((el) => { el.textContent = String(unansweredCount); });
  document.querySelectorAll('.q-nav-flagged-count').forEach((el) => { el.textContent = String(flaggedCount); });
  document.querySelectorAll('.q-nav-filter-btn').forEach((btn) => {
    const active = (btn.getAttribute('data-q-nav-filter') || 'ALL') === (appState.qNavFilter || 'ALL');
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  const mobLabel = document.getElementById('mobileQDrawerLabel');
  if (mobLabel) mobLabel.textContent = `Daftar Soal (${answeredCount}/${s.questions.length})`;
  const mobCounter = document.getElementById('mobileQDrawerCounter');
  if (mobCounter) mobCounter.textContent = `${answeredCount} / ${s.questions.length} Dijawab`;
  const mobFlagDot = document.getElementById('mobileQDrawerFlagDot');
  if (mobFlagDot) mobFlagDot.classList.toggle('hidden', flaggedCount === 0);

  const items = s.questions.map((q, idx) => ({
    q,
    idx,
    isCurrent: idx === s.currentIndex,
    isAnswered: s.answers[q.id] !== undefined,
    isFlagged: Boolean(s.flagged[q.id])
  })).filter((it) => {
    if (appState.qNavFilter === 'UNANSWERED') return !it.isAnswered;
    if (appState.qNavFilter === 'FLAGGED') return it.isFlagged;
    return true;
  });

  const html = items.length
    ? items.map(({ idx, isCurrent, isAnswered, isFlagged }) => {
      let cls = 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200';
      if (isFlagged) {
        cls = 'bg-amber-400 text-amber-950 border-amber-500';
      } else if (isAnswered) {
        cls = 'bg-emerald-700 text-white border-emerald-800';
      }
      if (isCurrent) {
        cls += ' ring-2 ring-blue-600 ring-offset-1 font-extrabold';
      }
      const statusParts = [`Soal ${idx + 1}`];
      if (isCurrent) statusParts.push('aktif');
      statusParts.push(isAnswered ? 'dijawab' : 'belum dijawab');
      if (isFlagged) statusParts.push('ditandai ragu');
      const ariaCurrentAttr = isCurrent ? ' aria-current="step"' : '';
      return `
        <button type="button" data-q-jump="${idx}"${ariaCurrentAttr} aria-label="${statusParts.join(', ')}" class="q-jump-btn h-9 rounded-lg border text-xs font-bold transition ${cls}">
          ${idx + 1}
        </button>
      `;
    }).join('')
    : '<div class="col-span-full py-3 text-center text-xs text-slate-500">Tidak ada soal pada filter ini.</div>';

  const desktopGrid = document.getElementById('questionGrid');
  if (desktopGrid) {
    desktopGrid.classList.toggle('is-marathon-grid', s.questions.length > 40);
    desktopGrid.innerHTML = html;
  }
  const mobileGrid = document.getElementById('mobileQuestionGrid');
  if (mobileGrid) {
    mobileGrid.innerHTML = html;
  }
}

function evaluateSession() {
  const s = appState.session;
  const stats = {
    TWK: { count: 0, raw: 0, maxRaw: 0, correct: 0, totalSec: 0 },
    TIU: { count: 0, raw: 0, maxRaw: 0, correct: 0, totalSec: 0 },
    TKP: { count: 0, raw: 0, maxRaw: 0, maxScoreHits: 0, totalSec: 0 }
  };

  let slowestQ = null;
  let slowestSec = -1;

  s.questions.forEach((q, idx) => {
    const ans = s.answers[q.id];
    const qSec = s.questionTimes[q.id] || 0;
    stats[q.subtest].count += 1;
    stats[q.subtest].maxRaw += 5;
    stats[q.subtest].totalSec += qSec;

    if (qSec > slowestSec) {
      slowestSec = qSec;
      slowestQ = { idx: idx + 1, subtest: q.subtest, aspect: q.aspect, sec: qSec };
    }

    let earned = 0;
    let isError = false;

    if (ans !== undefined) {
      if (q.subtest === 'TKP') {
        earned = scoreQuestion(q, ans);
        stats.TKP.raw += earned;
        if (earned === 5) stats.TKP.maxScoreHits += 1;
        isError = earned < 4;
      } else {
        if (scoreQuestion(q, ans) === 5) {
          earned = 5;
          stats[q.subtest].raw += 5;
          stats[q.subtest].correct += 1;
        } else {
          isError = true;
        }
      }
    } else {
      isError = true;
    }

    const errIdx = appState.errorBank.indexOf(q.id);
    if (isError) {
      if (errIdx === -1) appState.errorBank.push(q.id);
    } else if (errIdx !== -1) {
      appState.errorBank.splice(errIdx, 1);
    }

    const aspKey = normalizeAspectKey(q.aspect);
    if (!appState.aspectStats[aspKey]) {
      appState.aspectStats[aspKey] = { earned: 0, max: 0, count: 0, totalSec: 0, subtest: q.subtest };
    }
    appState.aspectStats[aspKey].earned += earned;
    appState.aspectStats[aspKey].max += 5;
    appState.aspectStats[aspKey].count += 1;
    appState.aspectStats[aspKey].totalSec = (appState.aspectStats[aspKey].totalSec || 0) + qSec;
  });

  // Sinkron otomatis status penguasaan soal (skor ketat 5 = Sudah Dipahami, <5 atau kosong = Perlu Diulang)
  appState.questionMastery = applySessionMasteryUpdate(
    appState.questionMastery,
    s.questions,
    s.answers,
    Date.now()
  );
  syncUnderstoodArrayFromMastery();

  const projTwk = stats.TWK.maxRaw > 0 ? Math.round((stats.TWK.raw / stats.TWK.maxRaw) * 150) : null;
  const projTiu = stats.TIU.maxRaw > 0 ? Math.round((stats.TIU.raw / stats.TIU.maxRaw) * 175) : null;
  const projTkp = stats.TKP.maxRaw > 0 ? Math.round((stats.TKP.raw / stats.TKP.maxRaw) * 225) : null;

  const passTwk = projTwk !== null ? projTwk >= 65 : true;
  const passTiu = projTiu !== null ? projTiu >= 80 : true;
  const passTkp = projTkp !== null ? projTkp >= 166 : true;
  const passedAll = passTwk && passTiu && passTkp;
  const projectedTotal = (projTwk || 0) + (projTiu || 0) + (projTkp || 0);
  const rawTotal = stats.TWK.raw + stats.TIU.raw + stats.TKP.raw;
  const rawMax = stats.TWK.maxRaw + stats.TIU.maxRaw + stats.TKP.maxRaw;

  const kind = s.mode === 'cat' ? (s.questions.length === 110 ? 'full' : 'mini') : 'practice';
  const pct = rawMax > 0 ? Math.round((rawTotal / rawMax) * 100) : 0;
  return { stats, projTwk, projTiu, projTkp, passTwk, passTiu, passTkp, passedAll, projectedTotal, rawTotal, rawMax, slowestQ, kind, pct };
}

function renderSaveFailureBanner(show) {
  const banner = document.getElementById('resultSaveErrorBanner');
  if (!banner) return;
  banner.classList.toggle('hidden', !show);
  if (show && window.lucide) lucide.createIcons();
}

function finishSession({ reason = 'manual', forceShowResults = false } = {}) {
  const s = appState.session;
  if (!s || s.finished) return;
  const showResults = forceShowResults || appState.currentView === 'practice';
  if (appState.modalSessionId === s.sessionId) closeModal();
  stopSpeechIfSpeaking();
  closeSvgLightbox();
  syncBodyScrollLock();
  recordCurrentQuestionTime();
  stopTimer();
  if (s.startedAt) {
    const elapsed = Math.max(0, Math.floor((Date.now() - s.startedAt) / 1000));
    s.elapsedSeconds = s.durationSec > 0 ? Math.min(s.durationSec, elapsed) : elapsed;
  }
  s.finished = true;
  s.finishReason = reason;
  restoreScratchpad();
  const existingIndex = s.sessionId ? appState.history.findIndex((entry) => entry.sessionId === s.sessionId) : -1;
  if (existingIndex >= 0) {
    if (!clearActiveSession()) showToast('Hasil sudah tersimpan, tetapi autosave lama gagal dihapus.');
    if (showResults) openHistoryResultView(existingIndex);
    else { renderDashboard(); showToast('Waktu CAT habis. Hasil sesi sudah tersimpan di riwayat.'); }
    return;
  }

  const res = evaluateSession();
  const now = new Date();
  const dateLabel = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }) + ' ' +
    now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  const answeredCount = s.questions.reduce(
    (n, q) => n + (s.answers[q.id] !== undefined && s.answers[q.id] !== null ? 1 : 0),
    0
  );

  // Simpan snapshot ultra-ringkas (HANYA referensi ID + indeks opsi asli + detik + flag)
  const snapshotItems = s.questions.map((q) => {
    const chosenDisp = s.answers[q.id];
    const hasAns = chosenDisp !== undefined && chosenDisp !== null;
    const origIdx = hasAns
      ? (Array.isArray(q._order) ? q._order[chosenDisp] : chosenDisp)
      : null;
    return [
      q.id,
      Number.isInteger(origIdx) ? origIdx : null,
      Math.max(0, Math.round(s.questionTimes[q.id] || 0)),
      s.flagged[q.id] ? 1 : 0
    ];
  });

  const pkgKey = s.pkg || (s.customOptions && s.customOptions.pkg) || '';
  const snapshot = {
    items: snapshotItems,
    mode: s.mode,
    pkg: pkgKey,
    title: s.label,
    elapsedSec: Math.max(0, Math.round(s.elapsedSeconds || 0)),
    limitSec: Math.max(0, Math.round(s.durationSec || 0)),
    totalMax: res.rawMax,
    subtestStats: res.stats,
    targetScoreAtSubmit: Number(appState.prefs.targetScore) || 400,
    formationCategory: document.getElementById('calcFormasi')?.value || 'umum'
  };

  appState.history.push({
    sessionId: s.sessionId,
    isoDate: new Date().toISOString(),
    dateLabel,
    mode: s.mode,
    pkg: pkgKey,
    kind: res.kind,
    pct: res.pct,
    rawTotal: res.rawTotal,
    rawMax: res.rawMax,
    label: s.label,
    totalQuestions: s.questions.length,
    answeredCount,
    projTwk: res.projTwk || 0,
    projTiu: res.projTiu || 0,
    projTkp: res.projTkp || 0,
    projectedTotal: res.projectedTotal,
    passed: res.passedAll,
    twkDisplay: res.stats.TWK.count > 0 ? `${res.stats.TWK.raw}/${res.stats.TWK.maxRaw}` : '-',
    tiuDisplay: res.stats.TIU.count > 0 ? `${res.stats.TIU.raw}/${res.stats.TIU.maxRaw}` : '-',
    tkpDisplay: res.stats.TKP.count > 0 ? `${res.stats.TKP.raw}/${res.stats.TKP.maxRaw}` : '-',
    totalDisplay: res.kind === 'full' ? `${res.projectedTotal} (Proyeksi)` : `${res.rawTotal}/${res.rawMax}`,
    snapshot
  });
  appState.history = pruneHistorySnapshots(trimHistoryToLatest(appState.history, MAX_HISTORY_ITEMS), 50);
  recordDailyProgress(answeredCount);

  // T-04: Simpan & verifikasi hasil terlebih dahulu; hanya hapus autosave aktif jika berhasil
  const { savedOk, activeCleared } = finalizeSessionSave({
    saveState: () => savePersistedState(),
    clearActive: () => clearActiveSession()
  });
  appState.lastSaveFailed = !savedOk;
  if (savedOk && !activeCleared) showToast('Hasil tersimpan, tetapi autosave lama gagal dihapus.');

  updateSmartBankBadges();
  renderCatPackageProgress();

  if (showResults) {
    if (appState.currentView !== 'practice') doSwitchView('practice');
    renderResultsView(res);
    renderSaveFailureBanner(!savedOk);
    showPracticeSubView('results');
    requestAnimationFrame(() => document.getElementById('resultTitle')?.focus({ preventScroll: true }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    renderResultsView(res);
    renderSaveFailureBanner(!savedOk);
    showPracticeSubView('results');
    renderDashboard();
    showToast(!savedOk ? 'Waktu CAT habis, tetapi hasil gagal disimpan. Buka sesi untuk mencoba lagi.' : !activeCleared ? 'Waktu CAT habis. Hasil tersimpan, tetapi autosave lama gagal dihapus.' : 'Waktu CAT habis. Hasil tersimpan di riwayat.');
  }
}

function findBestModuleForAspect(subtest, aspect) {
  const aspLower = String(aspect || '').toLowerCase();
  const sub = String(subtest || '').toUpperCase();
  const exactMap = [
    { test: () => aspLower.includes('induktif'), id: 'mat-tiu-1' },
    { test: () => aspLower.includes('silogisme') || aspLower.includes('analitis'), id: 'mat-tiu-1b' },
    { test: () => aspLower.includes('deret'), id: 'mat-tiu-2' },
    { test: () => aspLower.includes('berhitung') || aspLower.includes('perbandingan') || aspLower.includes('soal cerita'), id: 'mat-tiu-2b' },
    { test: () => aspLower.includes('figural') || aspLower.includes('matriks'), id: 'mat-tiu-3' },
    { test: () => aspLower.includes('nasionalisme'), id: 'mat-twk-1' },
    { test: () => aspLower.includes('integritas'), id: 'mat-twk-2' },
    { test: () => aspLower.includes('bela negara'), id: 'mat-twk-3' },
    { test: () => aspLower.includes('konsensus'), id: 'mat-twk-4' },
    { test: () => aspLower.includes('bahasa indonesia'), id: 'mat-twk-5' },
    { test: () => aspLower.includes('pelayanan publik'), id: 'mat-tkp-1' },
    { test: () => aspLower.includes('jejaring kerja'), id: 'mat-tkp-2' },
    { test: () => aspLower.includes('sosial budaya'), id: 'mat-tkp-3' },
    { test: () => aspLower.includes('tik'), id: 'mat-tkp-4' },
    { test: () => aspLower.includes('profesionalisme'), id: 'mat-tkp-5' },
    { test: () => aspLower.includes('radikalisme'), id: 'mat-tkp-6' }
  ];
  for (const rule of exactMap) {
    if (rule.test()) {
      const found = MATERIALS_DATA.find((m) => m.id === rule.id);
      if (found) return found;
    }
  }
  return MATERIALS_DATA.find((m) => m.cat === sub) || MATERIALS_DATA[0] || null;
}

function renderDiagnosisCard(res) {
  const card = document.getElementById('resultDiagnosisCard');
  const s = appState.session;
  if (!card || !s) return;

  const diag = buildSessionDiagnosis({
    questions: s.questions,
    answers: s.answers,
    questionTimes: s.questionTimes,
    kind: res.kind,
    pkg: s.pkg || (s.customOptions && s.customOptions.pkg) || '',
    elapsedSeconds: s.elapsedSeconds || 0,
    targetScore: Number(s.targetScoreAtSubmit) || Number(appState.prefs.targetScore) || 400
  });

  const tierCls = diag.tier === 'insufficient_data'
    ? 'diag-card--insufficient'
    : diag.tier === 'needs_work'
      ? 'diag-card--needs_work'
      : diag.tier === 'strong'
        ? 'diag-card--strong'
        : 'diag-card--good_optimize';

  const badgeCls = diag.tier === 'insufficient_data'
    ? 'bg-slate-200 text-slate-800'
    : diag.tier === 'needs_work'
      ? 'bg-amber-100 text-amber-900'
      : diag.tier === 'strong'
        ? 'bg-emerald-100 text-emerald-900'
        : 'bg-blue-100 text-blue-900';

  const rowsHtml = diag.rows.length
    ? `<div class="space-y-2 pt-1">${diag.rows.map((r) => {
      const tagCls = r.kind === 'good'
        ? 'diag-row-tag--good'
        : r.kind === 'warn'
          ? 'diag-row-tag--warn'
          : 'diag-row-tag--pace';
      return `
        <div class="diag-row">
          <span class="diag-row-tag ${tagCls}">${escapeHtml(r.label)}</span>
          <span class="flex-1 min-w-0">${escapeHtml(r.text)}</span>
        </div>
      `;
    }).join('')}</div>`
    : '';

  const actionsHtml = diag.actions.map((act) => {
    const btnCls = act.primary ? 'diag-action-btn diag-action-btn--primary' : 'diag-action-btn diag-action-btn--secondary';
    let label = act.label;
    let extraAttrs = '';
    if (act.type === 'drill_weakest') {
      extraAttrs = `data-diag-sub="${escapeHtml(act.subtest)}" data-diag-aspect="${escapeHtml(act.aspect)}"`;
    } else if (act.type === 'open_module') {
      const mod = findBestModuleForAspect(act.subtest, act.aspect);
      const shortAsp = String(act.aspect || act.subtest).split(' - ').pop();
      label = `Buka Modul ${shortAsp}`;
      extraAttrs = `data-diag-mod="${escapeHtml(mod ? mod.id : '')}"`;
    } else if (act.type === 'next_pkg') {
      extraAttrs = `data-diag-pkg="${escapeHtml(act.pkg || '')}"`;
    }
    const iconName = act.type === 'drill_weakest' ? 'zap'
      : act.type === 'open_module' ? 'book-open'
      : act.type === 'review_wrong' || act.type === 'review_all' ? 'file-search'
      : act.type === 'retry' ? 'refresh-cw'
      : 'arrow-right';
    return `
      <button type="button" data-diag-action="${escapeHtml(act.type)}" ${extraAttrs} class="${btnCls}">
        <i data-lucide="${iconName}" class="w-3.5 h-3.5 shrink-0"></i>
        <span>${escapeHtml(label)}</span>
      </button>
    `;
  }).join('');

  card.className = `diag-card ${tierCls} rounded-2xl border p-4 sm:p-5 space-y-3`;
  card.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <i data-lucide="sparkles" class="w-4 h-4 text-blue-600 shrink-0"></i>
        <h3 class="font-extrabold text-sm sm:text-base text-slate-900">Evaluasi &amp; Langkah Berikutnya</h3>
      </div>
      <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}">${escapeHtml(diag.badge)}</span>
    </div>
    <p class="text-xs sm:text-sm text-slate-700 leading-relaxed">${escapeHtml(diag.summary)}</p>
    ${rowsHtml}
    ${actionsHtml ? `<div class="flex flex-wrap items-center gap-2 pt-1.5 no-print">${actionsHtml}</div>` : ''}
  `;
}

function openHistoryResultView(origIdx) {
  const entry = appState.history[origIdx];
  if (!entry || !entry.snapshot || !Array.isArray(entry.snapshot.items)) {
    showToast('Sesi lama ini hanya menyimpan ringkasan skor tanpa detail pembahasan.');
    return;
  }
  const reconstructed = reconstructSessionFromSnapshot(entry.snapshot, QUESTION_BANK, { shuffleOptions: false });
  if (!reconstructed) {
    showToast('Gagal memuat detail sesi dari riwayat.');
    return;
  }
  const s = reconstructed.session;
  s.fromHistory = true;
  s.historyDateLabel = formatCompactHistoryDate(entry.dateLabel);
  s.subtest = 'ALL';
  s.customOptions = s.mode === 'cat'
    ? { pkg: s.pkg || 'marathon' }
    : { topic: 'ALL', level: 'ALL', count: String(s.questions.length) };
  appState.session = s;

  switchView('practice');
  renderResultsView(reconstructed.res);
  showPracticeSubView('results');
  requestAnimationFrame(() => document.getElementById('resultTitle')?.focus({ preventScroll: true }));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderResultsView(res) {
  const s = appState.session;
  const pill = document.getElementById('resultStatusPill');
  const title = document.getElementById('resultTitle');
  const subtitle = document.getElementById('resultSubtitle');

  const histBar = document.getElementById('resultHistoryBar');
  const backLabelEl = document.getElementById('resultBackBtnLabel');
  const histStamp = document.getElementById('resultHistoryStamp');
  const fromHist = Boolean(s.fromHistory);
  if (histBar) histBar.classList.remove('hidden');
  if (backLabelEl) {
    backLabelEl.textContent = fromHist ? 'Kembali ke Beranda' : 'Kembali ke Simulasi CAT';
  }
  if (histStamp) {
    if (fromHist) {
      histStamp.innerHTML = `<i data-lucide="history" class="w-3.5 h-3.5 shrink-0"></i><span>Dikerjakan: ${escapeHtml(s.historyDateLabel || 'Riwayat tersimpan')}</span>`;
    } else {
      const modeName = s.mode === 'cat' ? 'Simulasi CAT' : 'Mode Latihan';
      const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      histStamp.innerHTML = `<i data-lucide="check-circle-2" class="w-3.5 h-3.5 text-emerald-600 shrink-0"></i><span>Selesai ${escapeHtml(nowTime)} · ${modeName}</span>`;
    }
  }

  const timeUsedStr = formatTime(s.elapsedSeconds || 0);
  if (res.kind === 'mini') {
    pill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-2 bg-blue-100 text-blue-800';
    pill.textContent = 'ESTIMASI LATIHAN';
    title.textContent = `Capaian Mini Tryout: ${res.pct}% (${res.rawTotal} / ${res.rawMax} poin)`;
    subtitle.textContent = `${s.label} · ${s.questions.length} Soal · Waktu terpakai ${timeUsedStr} · Mode latihan (bukan proyeksi PG 110 soal)`;
  } else if (res.kind === 'full') {
    const targetScore = Number(s.targetScoreAtSubmit) || Number(appState.prefs.targetScore) || 400;
    const targetGap = res.projectedTotal - targetScore;
    const targetNote = targetGap >= 0
      ? `Melampaui Target (${targetScore}) +${targetGap} poin`
      : `Kurang ${Math.abs(targetGap)} poin dari Target (${targetScore})`;
    if (res.passedAll) {
      pill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-2 bg-emerald-100 text-emerald-800';
      pill.textContent = 'MEMENUHI AMBANG BATAS FORMASI UMUM (PROYEKSI)';
      title.textContent = `Proyeksi Skor SKD Anda: ${res.projectedTotal} / 550`;
    } else {
      pill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-2 bg-rose-100 text-rose-800';
      pill.textContent = 'BELUM MEMENUHI SEMUA AMBANG BATAS';
      title.textContent = `Proyeksi Skor SKD Anda: ${res.projectedTotal} / 550`;
    }
    subtitle.textContent = `${s.label} · 110 Soal · Waktu terpakai ${timeUsedStr} · Skala proyeksi 550 (${res.passedAll ? 'Memenuhi PG' : 'Belum Memenuhi PG'}) · ${targetNote}`;
  } else {
    const pct = res.rawMax > 0 ? Math.round((res.rawTotal / res.rawMax) * 100) : 0;
    pill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-2 bg-blue-100 text-blue-800';
    pill.textContent = `LATIHAN SELESAI · CAPAIAN ${pct}%`;
    title.textContent = `Skor Latihan: ${res.rawTotal} / ${res.rawMax} Poin`;
    subtitle.textContent = `${s.label} · ${s.questions.length} Soal · Waktu terpakai ${timeUsedStr} · Mode belajar`;
  }

  const liveRegion = document.getElementById('resultLiveRegion');
  if (liveRegion) {
    const subParts = [];
    if (res.stats.TWK.count > 0) subParts.push(`TWK ${res.kind === 'full' ? res.projTwk : res.stats.TWK.raw}`);
    if (res.stats.TIU.count > 0) subParts.push(`TIU ${res.kind === 'full' ? res.projTiu : res.stats.TIU.raw}`);
    if (res.stats.TKP.count > 0) subParts.push(`TKP ${res.kind === 'full' ? res.projTkp : res.stats.TKP.raw}`);
    liveRegion.textContent = `${pill.textContent}. ${title.textContent}.${subParts.length ? ` Rincian: ${subParts.join(', ')}.` : ''}`;
  }

  const cards = [];
  if (res.stats.TWK.count > 0) {
    cards.push({ name: 'TWK', raw: `${res.stats.TWK.raw} / ${res.stats.TWK.maxRaw}`, pctSub: Math.round((res.stats.TWK.raw / res.stats.TWK.maxRaw) * 100), proj: res.projTwk, pg: 65, pass: res.passTwk, detail: `${res.stats.TWK.correct} benar dari ${res.stats.TWK.count} soal` });
  }
  if (res.stats.TIU.count > 0) {
    cards.push({ name: 'TIU', raw: `${res.stats.TIU.raw} / ${res.stats.TIU.maxRaw}`, pctSub: Math.round((res.stats.TIU.raw / res.stats.TIU.maxRaw) * 100), proj: res.projTiu, pg: 80, pass: res.passTiu, detail: `${res.stats.TIU.correct} benar dari ${res.stats.TIU.count} soal` });
  }
  if (res.stats.TKP.count > 0) {
    const avgTkp = (res.stats.TKP.raw / res.stats.TKP.count).toFixed(1);
    cards.push({ name: 'TKP', raw: `${res.stats.TKP.raw} / ${res.stats.TKP.maxRaw}`, pctSub: Math.round((res.stats.TKP.raw / res.stats.TKP.maxRaw) * 100), proj: res.projTkp, pg: 166, pass: res.passTkp, detail: `Rata-rata ${avgTkp}/5 · ${res.stats.TKP.maxScoreHits} kali poin 5` });
  }

  const isMini = res.kind !== 'full';
  document.getElementById('resultScoreCards').innerHTML = cards.map((c) => {
    const subMod = `result-score-card--${c.name.toLowerCase()}`;
    const subBadgeMod = `result-score-badge--${c.name.toLowerCase()}`;
    return isMini ? `
    <div class="result-score-card ${subMod}">
      <div class="flex items-center justify-between gap-2">
        <span class="result-score-title">${c.name}</span>
        <span class="result-score-badge ${subBadgeMod}">Latihan</span>
      </div>
      <div class="result-score-main">${c.pctSub}% <span class="result-score-unit">capaian</span></div>
      <div class="result-score-meta">Mentah: ${c.raw}</div>
      <div class="result-score-sub">${c.detail}</div>
    </div>
  ` : `
    <div class="result-score-card ${subMod} ${c.pass ? 'result-score-card--pass' : 'result-score-card--fail'}">
      <div class="flex items-center justify-between gap-2">
        <span class="result-score-title">${c.name}</span>
        <span class="result-score-badge ${c.pass ? 'result-score-badge--pass' : 'result-score-badge--fail'}">
          ${c.pass ? 'Lulus PG' : 'Di Bawah PG'}
        </span>
      </div>
      <div class="result-score-main">${c.proj} <span class="result-score-unit">(Proyeksi)</span></div>
      <div class="result-score-meta">Ambang batas: <strong>${c.pg}</strong> · Mentah: ${c.raw}</div>
      <div class="result-score-sub">${c.detail}</div>
    </div>
  `;
  }).join('');

  renderDiagnosisCard(res);

  const timeParts = ['TWK', 'TIU', 'TKP'].filter((k) => res.stats[k].count > 0).map((k) => {
    const avg = Math.round(res.stats[k].totalSec / res.stats[k].count);
    const fastTag = avg <= 54 ? 'text-emerald-700' : 'text-amber-700';
    return `<div class="bg-white rounded-lg border border-slate-200 px-3 py-2 flex items-center justify-between text-xs"><span class="font-bold text-slate-700">${k}</span><span class="font-semibold ${fastTag}">${avg} dtk/soal</span></div>`;
  }).join('');

  const slowestInfo = res.slowestQ
    ? `<div class="text-xs text-slate-600"><strong>Soal Terlama:</strong> No. ${res.slowestQ.idx} (${res.slowestQ.subtest} · ${res.slowestQ.aspect}) — <span class="font-bold text-amber-700">${formatDurationShort(res.slowestQ.sec)}</span></div>`
    : '';

  document.getElementById('resultTimeAnalysis').innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div class="text-xs font-bold text-slate-800 flex items-center gap-1.5">
        <i data-lucide="gauge" class="w-4 h-4 text-blue-600"></i>
        <span>Analisis Manajemen Waktu (Tempo Ideal BKN: ≤ 54 dtk/soal)</span>
      </div>
      ${slowestInfo}
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">${timeParts}</div>
  `;

  appState.reviewFilter = 'all';
  updateReviewFilterButtons();
  renderReviewList();
  if (window.lucide) lucide.createIcons();
}

function updateReviewFilterButtons() {
  document.querySelectorAll('.review-filter-btn').forEach((btn) => {
    const active = btn.getAttribute('data-review-filter') === appState.reviewFilter;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
}

function renderReviewList() {
  const s = appState.session;
  if (!s) return;
  const letters = ['A', 'B', 'C', 'D', 'E'];

  const getEarned = (q) => {
    const ans = s.answers[q.id];
    if (ans === undefined || ans === null) return 0;
    return scoreQuestion(q, ans);
  };

  let masteredCount = 0;
  let wrongCount = 0;
  let flaggedCount = 0;
  s.questions.forEach((q) => {
    if (getEarned(q) === 5) masteredCount += 1;
    else wrongCount += 1;
    if (s.flagged[q.id]) flaggedCount += 1;
  });
  const cAll = document.getElementById('revCountAll');
  const cMas = document.getElementById('revCountMastered');
  const cWrg = document.getElementById('revCountWrong');
  const cFlg = document.getElementById('revCountFlagged');
  if (cAll) cAll.textContent = String(s.questions.length);
  if (cMas) cMas.textContent = String(masteredCount);
  if (cWrg) cWrg.textContent = String(wrongCount);
  if (cFlg) cFlg.textContent = String(flaggedCount);

  const filtered = s.questions.map((q, idx) => ({ q, idx })).filter(({ q }) => {
    if (appState.reviewFilter === 'flagged') return Boolean(s.flagged[q.id]);
    if (appState.reviewFilter === 'mastered') return getEarned(q) === 5;
    if (appState.reviewFilter === 'wrong') return getEarned(q) < 5;
    return true;
  });

  const container = document.getElementById('reviewList');
  if (filtered.length === 0) {
    container.innerHTML = `<div class="p-6 text-center text-sm text-slate-500 rounded-xl border border-dashed border-slate-200">Tidak ada soal pada filter ini.</div>`;
    return;
  }

  container.innerHTML = filtered.map(({ q, idx }) => {
    const ans = s.answers[q.id];
    const qSec = s.questionTimes[q.id] || 0;
    const isBm = appState.bookmarks.includes(q.id);
    const noteVal = typeof appState.questionNotes?.[q.id] === 'string' ? appState.questionNotes[q.id] : '';
    let badge = '';
    if (q.subtest === 'TKP') {
      const pts = ans !== undefined ? q.weights[ans] : 0;
      badge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${pts === 5 ? 'bg-emerald-100 text-emerald-800' : pts >= 3 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}">Skor Anda: ${pts} / 5</span>`;
    } else {
      const ok = ans === q.correctIndex;
      badge = ok
        ? '<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">Benar (+5)</span>'
        : '<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">' + (ans === undefined ? 'Tidak Dijawab (0)' : 'Salah (0)') + '</span>';
    }

    const optRows = q.options.map((o, oIdx) => {
      const isUser = ans === oIdx;
      const isBest = q.subtest === 'TKP' ? q.weights[oIdx] === 5 : oIdx === q.correctIndex;
      let rowCls = 'bg-slate-50 border-slate-200 text-slate-700';
      if (isBest) rowCls = 'bg-emerald-50 border-emerald-300 text-emerald-950 font-medium';
      else if (isUser) rowCls = 'bg-rose-50 border-rose-300 text-rose-950';

      const rightTag = q.subtest === 'TKP'
        ? `<span class="ml-auto text-[11px] font-bold px-2 py-0.5 rounded ${q.weights[oIdx] === 5 ? 'bg-emerald-200 text-emerald-900' : 'bg-white text-slate-600'}">Poin ${q.weights[oIdx]}${isUser ? ' · Pilihan Anda' : ''}</span>`
        : `<span class="ml-auto shrink-0 whitespace-nowrap text-[11px] font-bold">${isBest ? 'Kunci ✓' : ''}${isUser && !isBest ? 'Pilihan Anda' : ''}${isUser && isBest ? ' · Pilihan Anda' : ''}</span>`;

      return `
        <div class="px-3 py-2 rounded-lg border text-xs sm:text-sm flex items-start justify-between gap-3 ${rowCls}">
          <span class="font-bold shrink-0">${letters[oIdx]}.</span>
          <span class="review-opt-text flex-1 min-w-0">${escapeHtml(o)}</span>
          ${rightTag}
        </div>
      `;
    }).join('');

    const hasNote = Boolean(noteVal.trim());
    return `
      <div class="rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3 print-avoid-break">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-extrabold text-sm text-slate-900">No. ${idx + 1}</span>
            <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">${escapeHtml(q.subtest)} · ${escapeHtml(q.aspect)}</span>
            ${q.level === 'HOTS' ? '<span class="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[11px] font-bold">HOTS</span>' : ''}
            <span class="text-[11px] text-slate-500">⏱ ${formatDurationShort(qSec)}</span>
          </div>
          <div class="flex items-center gap-1.5">
            ${badge}
            <button type="button" data-q-bm="${escapeHtml(q.id)}" class="q-bm-btn no-print inline-exp-btn ${isBm ? 'exp-bm-btn is-bookmarked' : ''}" title="Simpan Bookmark"><i data-lucide="bookmark" class="w-3.5 h-3.5"></i></button>
            <button type="button" data-q-speak="${escapeHtml(q.id)}" class="q-speak-btn no-print inline-exp-btn" title="Baca Pembahasan"><i data-lucide="volume-2" class="w-3.5 h-3.5"></i> Baca</button>
            <button type="button" data-q-copy="${escapeHtml(q.id)}" class="q-copy-btn no-print inline-exp-btn" title="Salin Soal & Pembahasan"><i data-lucide="copy" class="w-3.5 h-3.5"></i> Salin</button>
          </div>
        </div>
        <p class="text-sm font-medium text-slate-800 leading-relaxed whitespace-pre-line">${escapeHtml(q.text)}</p>
        ${q.visualSvg ? renderZoomableVisualSvg(q.visualSvg) : ''}
        <div class="space-y-1.5">${optRows}</div>
        <div class="exp-box rounded-lg bg-blue-50/70 border border-blue-100 p-3 text-xs sm:text-sm text-slate-700 leading-relaxed space-y-1.5">
          <div><strong class="text-blue-900">Pembahasan:</strong> ${hl(q.explanation)}</div>
          ${q.trick ? `<div class="trick-box rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950"><strong>⚡ Trik Cepat:</strong> ${hl(q.trick, { maxMarks: 4 })}</div>` : ''}
          ${renderTkpRankStrip(q)}
        </div>
        <div class="q-note-wrap ${hasNote ? 'has-note' : ''}">
          <label class="no-print block text-[11px] font-semibold text-slate-500 mb-1">Catatan Pribadi Anda untuk Soal Ini:</label>
          <input type="text" maxlength="5000" data-q-note="${escapeHtml(q.id)}" value="${escapeHtml(noteVal)}" placeholder="Tulis pengingat, rumus, atau trik pribadi..." class="q-note-input no-print w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <div class="q-note-print text-xs text-slate-700"><strong>Catatan Pribadi:</strong> <span class="q-note-print-text">${escapeHtml(noteVal)}</span></div>
        </div>
      </div>
    `;
  }).join('');
  if (window.lucide) lucide.createIcons();
}

// =========================================================================
// 8. BANK PEMBAHASAN INTERAKTIF (EXPLORER + DYNAMIC SUB-CHIPS + DIPAHAMI)
// =========================================================================
const EXPLORER_TOPIC_CONFIG = {
  TWK: [
    { id: 'ALL', label: 'Semua' },
    { id: 'Nasionalisme', label: 'Nasionalisme' },
    { id: 'Integritas', label: 'Integritas' },
    { id: 'Bela Negara', label: 'Bela Negara' },
    { id: 'Empat Konsensus Kebangsaan', label: 'Empat Konsensus' },
    { id: 'Bahasa Indonesia', label: 'Bahasa Indonesia' }
  ],
  TIU_GROUPS: [
    { id: 'ALL', label: 'Semua' },
    { id: 'Verbal', label: 'Verbal' },
    { id: 'Numerik', label: 'Numerik' },
    { id: 'Figural', label: 'Figural' }
  ],
  TIU_SUBS: {
    Verbal: [
      { id: 'ALL', label: 'Semua' },
      { id: 'Verbal - Silogisme', label: 'Silogisme' },
      { id: 'Verbal - Penalaran Induktif', label: 'Penalaran Induktif' },
      { id: 'Verbal - Analitis', label: 'Analitis' }
    ],
    Numerik: [
      { id: 'ALL', label: 'Semua' },
      { id: 'Numerik - Berhitung', label: 'Berhitung' },
      { id: 'Numerik - Deret Angka', label: 'Deret Angka' },
      { id: 'Numerik - Perbandingan Kuantitatif', label: 'Perbandingan Kuantitatif' },
      { id: 'Numerik - Soal Cerita', label: 'Soal Cerita' }
    ],
    Figural: [
      { id: 'ALL', label: 'Semua' },
      { id: 'Figural - Serial', label: 'Serial' },
      { id: 'Figural - Analogi', label: 'Analogi' },
      { id: 'Figural - Penalaran Matriks', label: 'Penalaran Matriks' }
    ]
  },
  TKP: [
    { id: 'ALL', label: 'Semua' },
    { id: 'Pelayanan Publik', label: 'Pelayanan Publik' },
    { id: 'Jejaring Kerja', label: 'Jejaring Kerja' },
    { id: 'Sosial Budaya', label: 'Sosial Budaya' },
    { id: 'Adaptasi terhadap Perkembangan TIK', label: 'Adaptasi TIK' },
    { id: 'Profesionalisme', label: 'Profesionalisme' },
    { id: 'Anti Radikalisme', label: 'Anti Radikalisme' }
  ]
};

function getExplorerBaseAspect(q) {
  return String(q.aspect || '').split('·')[0].trim();
}

function matchesExplorerBaseFilters(q) {
  const qTerm = appState.expQuery.trim().toLowerCase();
  const masteryMap = appState.questionMastery || {};
  if (appState.expSub !== 'ALL' && q.subtest !== appState.expSub) return false;
  const entry = masteryMap[q.id] || null;
  if (appState.expMastery === 'REVIEW' && !(entry && entry.status === 'review')) return false;
  if (appState.expMastery === 'UNDERSTOOD' && !(entry && entry.status === 'understood')) return false;
  if (appState.expMastery === 'UNTOUCHED' && entry) return false;
  if (appState.expStatus === 'HOTS' && q.level !== 'HOTS') return false;
  if (appState.expStatus === 'BOOKMARK' && !appState.bookmarks.includes(q.id)) return false;
  if (appState.expStatus === 'ERROR' && !appState.errorBank.includes(q.id)) return false;
  if (appState.expStatus === 'NOTED' && !(typeof appState.questionNotes?.[q.id] === 'string' ? appState.questionNotes[q.id] : '').trim()) return false;
  if (qTerm) {
    const qNoteStr = typeof appState.questionNotes?.[q.id] === 'string' ? appState.questionNotes[q.id] : '';
    const blob = `${q.text} ${q.aspect} ${q.source || ''} ${q.explanation} ${q.options.join(' ')} ${qNoteStr}`.toLowerCase();
    if (!blob.includes(qTerm)) return false;
  }
  return true;
}

function matchesExplorerTopicFilter(q, sub, tiuGroup, topic) {
  if (sub === 'ALL') return true;
  const baseAsp = getExplorerBaseAspect(q);
  if (sub === 'TIU') {
    if (tiuGroup && tiuGroup !== 'ALL' && !baseAsp.startsWith(`${tiuGroup} -`)) return false;
    if (topic && topic !== 'ALL' && baseAsp !== topic) return false;
    return true;
  }
  if (topic && topic !== 'ALL' && baseAsp !== topic) return false;
  return true;
}

function getExplorerFilteredQuestions() {
  return QUESTION_BANK.filter((q) => (
    matchesExplorerBaseFilters(q) &&
    matchesExplorerTopicFilter(q, appState.expSub, appState.expTiuGroup, appState.expTopic)
  ));
}

function renderExplorerTopicBar(precomputedBasePool = null) {
  const bar = document.getElementById('explorerTopicBar');
  if (!bar) return;
  const sub = appState.expSub || 'ALL';
  if (sub === 'ALL') {
    bar.classList.add('hidden');
    bar.innerHTML = '';
    return;
  }
  const basePool = Array.isArray(precomputedBasePool)
    ? precomputedBasePool
    : QUESTION_BANK.filter(matchesExplorerBaseFilters);
  const chipHtml = (attrName, id, label, count, active) => `
    <button type="button" ${attrName}="${escapeHtml(id)}" aria-pressed="${String(active)}" class="exp-topic-chip ${active ? 'is-active' : ''}">
      <span>${escapeHtml(label)}</span>
      <span class="exp-topic-chip-count">${count}</span>
    </button>
  `;

  if (sub === 'TIU') {
    const grp = appState.expTiuGroup || 'ALL';
    const top = appState.expTopic || 'ALL';
    const row1 = EXPLORER_TOPIC_CONFIG.TIU_GROUPS.map((g) => {
      const cnt = g.id === 'ALL'
        ? basePool.length
        : basePool.filter((q) => getExplorerBaseAspect(q).startsWith(`${g.id} -`)).length;
      return chipHtml('data-exp-tiu-group', g.id, g.label, cnt, grp === g.id);
    }).join('');

    let row2Html = '';
    if (grp !== 'ALL' && EXPLORER_TOPIC_CONFIG.TIU_SUBS[grp]) {
      const groupPool = basePool.filter((q) => getExplorerBaseAspect(q).startsWith(`${grp} -`));
      const row2 = EXPLORER_TOPIC_CONFIG.TIU_SUBS[grp].map((t) => {
        const cnt = t.id === 'ALL'
          ? groupPool.length
          : groupPool.filter((q) => getExplorerBaseAspect(q) === t.id).length;
        return chipHtml('data-exp-topic', t.id, t.label, cnt, top === t.id);
      }).join('');
      row2Html = `<div class="exp-topic-row exp-topic-row--sub" role="group" aria-label="Sub-indikator TIU ${escapeHtml(grp)}">${row2}</div>`;
    }
    bar.innerHTML = `<div class="exp-topic-row" role="group" aria-label="Kelompok TIU">${row1}</div>${row2Html}`;
    bar.classList.remove('hidden');
    return;
  }

  const list = EXPLORER_TOPIC_CONFIG[sub] || [];
  const top = appState.expTopic || 'ALL';
  const row = list.map((t) => {
    const cnt = t.id === 'ALL'
      ? basePool.length
      : basePool.filter((q) => getExplorerBaseAspect(q) === t.id).length;
    return chipHtml('data-exp-topic', t.id, t.label, cnt, top === t.id);
  }).join('');
  bar.innerHTML = `<div class="exp-topic-row" role="group" aria-label="Indikator ${escapeHtml(sub)}">${row}</div>`;
  bar.classList.remove('hidden');
}

function updateExplorerProgressAndCounts() {
  const masteryMap = appState.questionMastery || {};
  const subScope = appState.expSub === 'ALL'
    ? QUESTION_BANK
    : QUESTION_BANK.filter((q) => q.subtest === appState.expSub);
  const totalScope = subScope.length;
  let reviewScope = 0;
  let understoodScope = 0;
  let untouchedScope = 0;
  subScope.forEach((q) => {
    const entry = masteryMap[q.id];
    if (!entry) untouchedScope += 1;
    else if (entry.status === 'understood') understoodScope += 1;
    else if (entry.status === 'review') reviewScope += 1;
    else untouchedScope += 1;
  });
  const pct = totalScope > 0 ? Math.round((understoodScope / totalScope) * 100) : 0;

  const revCountEl = document.getElementById('expMasteryReviewCount');
  const undCountEl = document.getElementById('expMasteryUnderstoodCount');
  const untCountEl = document.getElementById('expMasteryUntouchedCount');
  if (revCountEl) revCountEl.textContent = String(reviewScope);
  if (undCountEl) undCountEl.textContent = String(understoodScope);
  if (untCountEl) untCountEl.textContent = String(untouchedScope);

  const masteryTabs = document.getElementById('explorerMasteryTabs');
  if (masteryTabs) {
    masteryTabs.querySelectorAll('.exp-mastery-btn').forEach((b) => {
      const active = (b.getAttribute('data-exp-mastery') || 'ALL') === (appState.expMastery || 'ALL');
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  const titleEl = document.getElementById('explorerUnderstoodTitle');
  const labelEl = document.getElementById('explorerUnderstoodLabel');
  const pctEl = document.getElementById('explorerUnderstoodPct');
  const labelMob = document.getElementById('explorerUnderstoodLabelMobile');
  const pctMob = document.getElementById('explorerUnderstoodPctMobile');
  const barEl = document.getElementById('explorerUnderstoodBar');
  const trackEl = document.getElementById('explorerProgressTrack');
  const scopePrefix = appState.expSub === 'ALL' ? '' : ` (${appState.expSub})`;
  if (titleEl) titleEl.textContent = `Dipahami${scopePrefix}`;
  const countText = `${understoodScope} / ${totalScope} soal`;
  const pctText = `(${pct}%)`;
  if (labelEl) labelEl.textContent = countText;
  if (pctEl) pctEl.textContent = pctText;
  if (labelMob) labelMob.textContent = countText;
  if (pctMob) pctMob.textContent = pctText;
  if (barEl) barEl.style.width = `${pct}%`;
  if (trackEl) trackEl.setAttribute('aria-valuenow', String(pct));
}

function renderExplorerContextBanner(precomputedBasePool = null) {
  renderExplorerTopicBar(precomputedBasePool);
  const banner = document.getElementById('explorerContextBanner');
  if (!banner) return;

  if (appState.expStatus === 'ERROR') {
    const errCount = appState.errorBank.length;
    banner.className = 'no-print rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs';
    banner.innerHTML = `
      <div class="flex items-center gap-2 text-rose-900">
        <i data-lucide="alert-circle" class="w-4 h-4 text-rose-600 shrink-0"></i>
        <span><strong>Pernah Salah (${errCount} soal):</strong> Fokus pada kesalahan utama (TWK/TIU salah atau TKP skor 1–3). Catatan: tab <em>Perlu Diulang</em> lebih luas karena mencakup juga soal terlewat, TKP skor 4, dan tanda ulang manual.</span>
      </div>
      <button id="expBannerDrillErrorsBtn" type="button" class="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition ${errCount === 0 ? 'opacity-50 pointer-events-none' : ''}">
        <i data-lucide="zap" class="w-3.5 h-3.5"></i>
        <span>Latih Ulang Soal Salah</span>
      </button>
    `;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
    banner.innerHTML = '';
  }
}

function buildExplorerCardHtml(q, idx, animate = false) {
  const letters = ['A', 'B', 'C', 'D', 'E'];
  const isBm = appState.bookmarks.includes(q.id);
  const mastery = (appState.questionMastery && appState.questionMastery[q.id]) || null;
  const isUnderstood = Boolean(mastery && mastery.status === 'understood');
  const isReview = Boolean(mastery && mastery.status === 'review');
  const badgeMeta = getMasteryBadgeMeta(mastery);
  const noteVal = typeof appState.questionNotes?.[q.id] === 'string' ? appState.questionNotes[q.id] : '';
  const isRevealed = !appState.expActiveRecall || Boolean(appState.expRevealedIds[q.id]);

  const optHtml = q.options.map((o, oIdx) => {
    const isBest = q.subtest === 'TKP' ? q.weights[oIdx] === 5 : oIdx === q.correctIndex;
    const rowCls = (isRevealed && isBest)
      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-medium'
      : 'bg-slate-50 border-slate-200 text-slate-700';
    const tag = isRevealed
      ? (q.subtest === 'TKP'
        ? `<span class="ml-auto shrink-0 whitespace-nowrap text-[11px] font-bold px-2 py-0.5 rounded ${q.weights[oIdx] === 5 ? 'bg-emerald-200 text-emerald-900' : 'bg-white text-slate-600'}">Poin ${q.weights[oIdx]}</span>`
        : (isBest ? '<span class="ml-auto shrink-0 whitespace-nowrap text-[11px] font-bold text-emerald-700">Kunci ✓</span>' : ''))
      : '';
    return `
      <div class="px-3 py-2 rounded-lg border text-xs sm:text-sm flex items-start justify-between gap-3 ${rowCls}">
        <span class="font-bold shrink-0">${letters[oIdx]}.</span>
        <span class="exp-opt-text flex-1 min-w-0">${escapeHtml(o)}</span>
        ${tag}
      </div>
    `;
  }).join('');

  const understoodBtnCls = isUnderstood
    ? 'q-understood-btn exp-action-btn exp-understood-btn is-understood px-2.5 py-1.5'
    : 'q-understood-btn exp-action-btn exp-understood-btn px-2.5 py-1.5';
  const cardBorderCls = isUnderstood ? 'border-emerald-200' : isReview ? 'border-rose-200' : 'border-slate-200';
  const cardStateCls = isUnderstood ? 'is-understood-card ' : isReview ? 'is-review-card ' : '';

  const hasNote = Boolean(noteVal.trim());
  const safeQid = escapeHtml(q.id);
  return `
    <article data-exp-qid="${safeQid}" class="${animate ? 'anim-feedback-reveal ' : ''}explorer-q-card ${cardStateCls}bg-white rounded-2xl border ${cardBorderCls} p-4 sm:p-5 shadow-sm space-y-3 print-avoid-break">
      <!-- Header Kartu: Metadata Soal & Badge Status Penguasaan -->
      <div class="exp-card-meta flex flex-wrap items-center gap-1.5">
        <span class="font-extrabold text-xs text-slate-500">#${idx + 1}</span>
        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${q.subtest === 'TWK' ? 'bg-blue-100 text-blue-800' : q.subtest === 'TIU' ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'}">${escapeHtml(q.subtest)}</span>
        <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">${escapeHtml(q.aspect)}</span>
        ${q.level === 'HOTS' ? '<span class="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[11px] font-bold">HOTS</span>' : ''}
        ${badgeMeta ? `<span data-mastery-badge class="${badgeMeta.cls}">${badgeMeta.text}</span>` : ''}
        <span class="text-[11px] text-slate-400 hidden sm:inline">· ${escapeHtml(q.source || 'Bank Soal SiapASN')}</span>
      </div>

      <p class="text-sm font-medium text-slate-800 leading-relaxed whitespace-pre-line">${escapeHtml(q.text)}</p>
      ${q.visualSvg ? renderZoomableVisualSvg(q.visualSvg) : ''}
      <div class="space-y-1.5">${optHtml}</div>

      ${isRevealed ? `
        <div class="exp-box rounded-xl bg-blue-50/70 border border-blue-100 p-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed space-y-2">
          <div><strong class="text-blue-900">Pembahasan:</strong> ${hl(q.explanation)}</div>
          ${q.trick ? `<div class="trick-box rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950"><strong>⚡ Trik Cepat:</strong> ${hl(q.trick, { maxMarks: 4 })}</div>` : ''}
          ${renderTkpRankStrip(q)}
        </div>
      ` : `
        <button type="button" data-reveal-id="${safeQid}" class="reveal-single-btn no-print w-full py-2.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/40 hover:bg-blue-50 text-blue-700 text-xs font-bold transition">
          Tampilkan Kunci Jawaban & Pembahasan
        </button>
      `}

      <!-- Footer Kartu Responsif: Catatan Pribadi + 4 Tombol Aksi -->
      <div class="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center gap-2.5 md:gap-3">
        <div class="q-note-wrap flex-1 min-w-0 ${hasNote ? 'has-note' : ''}">
          <input type="text" maxlength="5000" data-q-note="${safeQid}" value="${escapeHtml(noteVal)}" placeholder="Catatan pribadi Anda untuk soal ini..." class="q-note-input no-print w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <div class="q-note-print text-xs text-slate-700"><strong>Catatan Pribadi:</strong> <span class="q-note-print-text">${escapeHtml(noteVal)}</span></div>
        </div>
        <div class="flex items-center justify-between md:justify-end gap-1.5 shrink-0 no-print">
          <button type="button" data-q-understood="${safeQid}" class="${understoodBtnCls}" aria-pressed="${isUnderstood}">
            <i data-lucide="${isUnderstood ? 'rotate-cw' : 'check-circle-2'}" class="w-3.5 h-3.5 shrink-0"></i>
            <span>${isUnderstood ? 'Tandai Perlu Diulang' : 'Tandai Sudah Dipahami'}</span>
          </button>
          <button type="button" data-q-bm="${safeQid}" class="q-bm-btn exp-action-btn exp-bm-btn px-2.5 py-1.5 ${isBm ? 'is-bookmarked' : ''}">
            <i data-lucide="bookmark" class="w-3.5 h-3.5 shrink-0"></i>
            <span>${isBm ? 'Tersimpan' : 'Simpan'}</span>
          </button>
          <button type="button" data-q-speak="${safeQid}" class="q-speak-btn exp-action-btn px-2 py-1.5" title="Baca Soal & Pembahasan" aria-label="Baca Soal dan Pembahasan">
            <i data-lucide="volume-2" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="hidden min-[400px]:inline">Suara</span>
          </button>
          <button type="button" data-q-copy="${safeQid}" class="q-copy-btn exp-action-btn px-2 py-1.5" title="Salin Soal & Pembahasan" aria-label="Salin Soal dan Pembahasan">
            <i data-lucide="copy" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="hidden min-[400px]:inline">Salin</span>
          </button>
        </div>
      </div>
    </article>
  `;
}

function updateExplorerFooter(loadedCount, totalFiltered) {
  const remaining = Math.max(0, totalFiltered - loadedCount);
  const countEl = document.getElementById('explorerResultCount');
  if (countEl) {
    countEl.textContent = totalFiltered === QUESTION_BANK.length
      ? `Menampilkan ${loadedCount} dari ${totalFiltered} soal`
      : `Menampilkan ${loadedCount} dari ${totalFiltered} soal cocok (total ${QUESTION_BANK.length})`;
  }
  const sentinel = document.getElementById('explorerSentinel');
  const loadMoreBtn = document.getElementById('explorerLoadMoreBtn');
  const loadMoreLabel = document.getElementById('explorerLoadMoreLabel');
  if (sentinel) sentinel.classList.toggle('hidden', remaining <= 0);
  if (loadMoreBtn) loadMoreBtn.classList.toggle('hidden', remaining <= 0);
  if (loadMoreLabel && remaining > 0) {
    loadMoreLabel.textContent = `Muat ${Math.min(appState.expPageSize, remaining)} Soal Lagi (sisa ${remaining})`;
  }
}

function setupExplorerObserver() {
  if (appState.expObserver) {
    appState.expObserver.disconnect();
    appState.expObserver = null;
  }
  const sentinel = document.getElementById('explorerSentinel');
  if (!sentinel || typeof IntersectionObserver === 'undefined') return;
  appState.expObserver = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      loadMoreExplorerBatch();
    }
  }, { rootMargin: '160px 0px' });
  appState.expObserver.observe(sentinel);
}

let expSearchDebounceTimer = null;

function cancelExplorerBatchLoading() {
  if (appState.expBatchTimer) {
    clearTimeout(appState.expBatchTimer);
    appState.expBatchTimer = null;
  }
  if (expSearchDebounceTimer) {
    clearTimeout(expSearchDebounceTimer);
    expSearchDebounceTimer = null;
  }
  appState.expLoadingMore = false;
  appState.expRenderGen = (appState.expRenderGen || 0) + 1;
  if (appState.expObserver) {
    appState.expObserver.disconnect();
    appState.expObserver = null;
  }
  const loaderRow = document.getElementById('explorerLoaderRow');
  if (loaderRow) {
    loaderRow.classList.add('hidden');
    loaderRow.classList.remove('flex');
  }
}

function loadMoreExplorerBatch() {
  if (appState.currentView !== 'explorer') return;
  const filtered = appState.expFilteredCache || [];
  if (appState.expLoadingMore || appState.expLimit >= filtered.length) return;
  appState.expLoadingMore = true;
  const myGen = appState.expRenderGen;

  const loaderRow = document.getElementById('explorerLoaderRow');
  const loadMoreBtn = document.getElementById('explorerLoadMoreBtn');
  if (loaderRow) {
    loaderRow.classList.remove('hidden');
    loaderRow.classList.add('flex');
  }
  if (loadMoreBtn) loadMoreBtn.classList.add('hidden');

  if (appState.expBatchTimer) {
    clearTimeout(appState.expBatchTimer);
    appState.expBatchTimer = null;
  }

  const delayMs = prefersReducedMotion() ? 0 : 240;
  appState.expBatchTimer = setTimeout(() => {
    appState.expBatchTimer = null;
    if (appState.currentView !== 'explorer' || myGen !== appState.expRenderGen) {
      appState.expLoadingMore = false;
      return;
    }

    const listEl = document.getElementById('explorerList');
    const latestFiltered = appState.expFilteredCache || [];
    const startIdx = appState.expLimit;
    const nextLimit = Math.min(latestFiltered.length, startIdx + appState.expPageSize);
    const batch = latestFiltered.slice(startIdx, nextLimit);

    if (listEl && batch.length > 0) {
      const html = batch.map((q, offset) => buildExplorerCardHtml(q, startIdx + offset, true)).join('');
      listEl.insertAdjacentHTML('beforeend', html);
      appState.expLimit = nextLimit;
      if (window.lucide) lucide.createIcons();
    }

    if (loaderRow) {
      loaderRow.classList.add('hidden');
      loaderRow.classList.remove('flex');
    }
    updateExplorerFooter(Math.min(appState.expLimit, latestFiltered.length), latestFiltered.length);
    appState.expLoadingMore = false;
  }, delayMs);
}

function renderExplorer() {
  if (appState.expBatchTimer) {
    clearTimeout(appState.expBatchTimer);
    appState.expBatchTimer = null;
  }
  appState.expRenderGen = (appState.expRenderGen || 0) + 1;
  appState.expLoadingMore = false;
  const basePool = QUESTION_BANK.filter(matchesExplorerBaseFilters);
  const filtered = basePool.filter((q) => (
    matchesExplorerTopicFilter(q, appState.expSub, appState.expTiuGroup, appState.expTopic)
  ));
  appState.expFilteredCache = filtered;
  updateExplorerProgressAndCounts();
  renderExplorerContextBanner(basePool);

  const visible = filtered.slice(0, appState.expLimit);
  document.getElementById('explorerRevealAllLabel').textContent = appState.expActiveRecall
    ? 'Active Recall Aktif (Tampilkan Semua Kunci)'
    : 'Mode Active Recall (Sembunyikan Kunci)';

  const listEl = document.getElementById('explorerList');
  const loaderRow = document.getElementById('explorerLoaderRow');
  if (loaderRow) {
    loaderRow.classList.add('hidden');
    loaderRow.classList.remove('flex');
  }

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="bg-white rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Tidak ada soal yang cocok dengan filter atau kata kunci Anda.</div>`;
    updateExplorerFooter(0, 0);
    if (window.lucide) lucide.createIcons();
    return;
  }

  listEl.innerHTML = visible.map((q, idx) => buildExplorerCardHtml(q, idx, false)).join('');
  updateExplorerFooter(visible.length, filtered.length);
  setupExplorerObserver();
  if (window.lucide) lucide.createIcons();
}

// =========================================================================
// 9. MATERI, CATATAN PRIBADI, FLASHCARD MASTERY & CONTEKAN
// =========================================================================
function renderMaterials() {
  // Subtest progress strip
  const strip = document.getElementById('materialMasteryStrip');
  if (strip) {
    const groups = [
      { cat: 'TWK', label: 'TWK · Kebangsaan', color: 'bg-blue-600' },
      { cat: 'TIU', label: 'TIU · Intelegensia', color: 'bg-indigo-600' },
      { cat: 'TKP', label: 'TKP · Karakteristik', color: 'bg-emerald-600' }
    ];
    strip.innerHTML = groups.map((g) => {
      const all = MATERIALS_DATA.filter((m) => m.cat === g.cat);
      const done = all.filter((m) => appState.studiedMaterials.includes(m.id)).length;
      const pct = Math.round((done / all.length) * 100);
      return `
        <div class="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-2">
          <div class="flex items-center justify-between text-xs font-bold">
            <span class="text-slate-800">${g.label}</span>
            <span class="text-slate-500">${done} / ${all.length} (${pct}%)</span>
          </div>
          <div class="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
            <div class="${g.color} h-1.5 rounded-full transition-all" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  const q = appState.materialQuery.trim().toLowerCase();
  const list = MATERIALS_DATA.filter((m) => {
    const matchCat = appState.materialCat === 'ALL' || m.cat === appState.materialCat;
    const noteText = (appState.materialNotes[m.id] || '').toLowerCase();
    const matchQuery = !q ||
      m.title.toLowerCase().includes(q) ||
      m.summary.toLowerCase().includes(q) ||
      m.points.some((p) => p.toLowerCase().includes(q)) ||
      m.tip.toLowerCase().includes(q) ||
      noteText.includes(q);
    return matchCat && matchQuery;
  });

  const grid = document.getElementById('materialsGrid');
  if (list.length === 0) {
    grid.innerHTML = `<div class="md:col-span-2 p-8 text-center text-sm text-slate-500 bg-white rounded-2xl border border-dashed border-slate-200">Tidak ada materi yang cocok dengan pencarian "${escapeHtml(appState.materialQuery)}".</div>`;
    return;
  }

  grid.innerHTML = list.map((m) => {
    const studied = appState.studiedMaterials.includes(m.id);
    const noteVal = appState.materialNotes[m.id] || '';
    const catColor = m.cat === 'TWK'
      ? 'bg-blue-100 text-blue-800'
      : m.cat === 'TIU'
        ? 'bg-indigo-100 text-indigo-800'
        : 'bg-emerald-100 text-emerald-800';

    const safeId = escapeHtml(m.id);
    const safeCat = escapeHtml(m.cat);
    const safeTitle = escapeHtml(m.title);
    const safeSummary = escapeHtml(m.summary);
    const safeDrillTopic = escapeHtml(m.drillTopic);
    return `
      <article class="bg-white rounded-2xl border ${studied ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200'} p-5 shadow-sm flex flex-col justify-between space-y-4">
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div class="space-y-1">
              <span class="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${catColor}">${safeCat}</span>
              <h3 class="font-bold text-slate-900 text-base">${safeTitle}</h3>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-speak-mat="${safeId}" class="speak-mat-btn p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition" title="Baca Ringkasan Materi">
                <i data-lucide="volume-2" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" data-toggle-studied="${safeId}" class="toggle-studied-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${studied ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}">
                <i data-lucide="${studied ? 'check-circle-2' : 'circle'}" class="w-3.5 h-3.5"></i>
                <span>${studied ? 'Sudah Dipelajari' : 'Tandai Selesai'}</span>
              </button>
            </div>
          </div>
          <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">${safeSummary}</p>
          <ul class="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
            ${m.points.map((p) => `<li>${hl(p)}</li>`).join('')}
          </ul>
        </div>
        <div class="space-y-3">
          <div class="rounded-xl bg-amber-50 border border-amber-200/80 p-3 text-xs text-amber-950 leading-relaxed">
            <strong>Trik Cepat:</strong> ${hl(m.tip)}
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-500 mb-1">Catatan Pribadi Topik Ini:</label>
            <textarea rows="2" maxlength="5000" data-mat-note="${safeId}" placeholder="Tambahkan rangkuman atau poin hafalan Anda sendiri..." class="mat-note-input w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y">${escapeHtml(noteVal)}</textarea>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button type="button" data-open-module="${safeId}" class="open-module-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-bold transition">
              <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
              <span>Buka Modul &amp; Kuis</span>
            </button>
            <button type="button" data-mat-drill-cat="${safeCat}" data-mat-drill-topic="${safeDrillTopic}" class="mat-drill-btn inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline">
              <span>Latih Soal ${safeTitle}</span>
              <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

// =========================================================================
// 10B. JALUR BELAJAR PEMULA (BERURUTAN + RUANG MODUL + KUIS LANGSUNG)
// =========================================================================
function getNextUnstudiedModule() {
  const sorted = [...MATERIALS_DATA].sort((a, b) => a.order - b.order);
  return sorted.find((m) => !appState.studiedMaterials.includes(m.id)) || sorted[0];
}

function getModuleQuizQuestions(mod) {
  const ids = Array.isArray(mod.quizIds) ? mod.quizIds : [];
  let qs = ids.map((id) => QUESTION_BANK.find((q) => q.id === id)).filter(Boolean);
  if (qs.length < 3 && mod.drillTopic) {
    const extra = QUESTION_BANK.filter((q) => matchesTopicFilter(q, mod.drillTopic) && !qs.some((x) => x.id === q.id));
    qs = qs.concat(extra.slice(0, 4 - qs.length));
  }
  return qs.map((q) => getShuffledModuleQuestion(mod.id, q));
}

function renderLearningPath() {
  const roadmapEl = document.getElementById('pathRoadmapContainer');
  const readerEl = document.getElementById('moduleReaderPane');
  if (!roadmapEl || !readerEl) return;

  if (appState.activeModuleId) {
    roadmapEl.classList.add('hidden');
    readerEl.classList.remove('hidden');
    renderModuleReader(appState.activeModuleId);
    return;
  }

  readerEl.classList.add('hidden');
  roadmapEl.classList.remove('hidden');

  const total = MATERIALS_DATA.length;
  const doneCount = MATERIALS_DATA.filter((m) => appState.studiedMaterials.includes(m.id)).length;
  const pct = Math.round((doneCount / total) * 100);
  const nextMod = getNextUnstudiedModule();

  let htmlParts = `
    <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="space-y-1 flex-1">
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold uppercase tracking-wide text-blue-700">Progres Jalur Belajar Berurutan</span>
          <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">${doneCount} / ${total} Modul (${pct}%)</span>
        </div>
        <p class="text-xs sm:text-sm text-slate-600">Klik modul secara berurutan dari <strong>01</strong> hingga <strong>${String(MATERIALS_DATA.length).padStart(2, '0')}</strong>. Di dalam setiap modul sudah tersedia materi ringkas, contoh kasus/rumus, serta kuis latihan variatif dengan pembahasan langsung.</p>
        <div class="w-full max-w-lg bg-slate-100 rounded-full h-2 mt-2 overflow-hidden">
          <div class="bg-blue-600 h-2 rounded-full transition-all" style="width: ${pct}%"></div>
        </div>
      </div>
      ${nextMod ? `
      <button type="button" data-open-module="${escapeHtml(nextMod.id)}" class="open-module-btn shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm transition">
        <i data-lucide="play-circle" class="w-4 h-4"></i>
        <span>${doneCount === 0 ? 'Mulai dari Modul 01' : `Lanjut Modul ${String(nextMod.order).padStart(2, '0')}`}</span>
      </button>` : ''}
    </div>
  `;

  LEARNING_STAGES.forEach((stage) => {
    const mods = MATERIALS_DATA.filter((m) => m.stage === stage.id).sort((a, b) => a.order - b.order);
    const stageDone = mods.filter((m) => appState.studiedMaterials.includes(m.id)).length;
    const badgeCls = stage.color === 'blue'
      ? 'bg-blue-100 text-blue-800'
      : stage.color === 'indigo'
        ? 'bg-indigo-100 text-indigo-800'
        : 'bg-emerald-100 text-emerald-800';

    htmlParts += `
      <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${badgeCls}">${escapeHtml(stage.badge)}</span>
              <h2 class="font-extrabold text-slate-900 text-base">${escapeHtml(stage.title)}</h2>
            </div>
            <p class="text-xs text-slate-500 mt-1">${escapeHtml(stage.desc)}</p>
          </div>
          <span class="text-xs font-bold text-slate-600 shrink-0">${stageDone} / ${mods.length} Selesai</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${mods.map((m) => {
            const isDone = appState.studiedMaterials.includes(m.id);
            const isRecommended = nextMod && nextMod.id === m.id && !isDone;
            const qCount = getModuleQuizQuestions(m).length;
            const stepNum = String(m.order).padStart(2, '0');
            return `
              <button type="button" data-open-module="${escapeHtml(m.id)}" class="open-module-btn text-left p-4 rounded-xl border transition flex items-start gap-3.5 ${isDone ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50/70' : isRecommended ? 'border-2 border-blue-500 bg-blue-50/40 hover:bg-blue-50/70 shadow-xs' : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50'}">
                <div class="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center font-extrabold text-sm ${isDone ? 'bg-emerald-600 text-white' : isRecommended ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}">
                  ${isDone ? '<i data-lucide="check" class="w-4 h-4"></i>' : stepNum}
                </div>
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${escapeHtml(m.cat)}</span>
                    <span class="text-[11px] text-slate-500">${escapeHtml(m.duration)} · ${qCount} soal kuis</span>
                    ${isRecommended ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-600 text-white">Langkah Berikutnya</span>' : ''}
                  </div>
                  <div class="font-bold text-sm text-slate-900 leading-snug">${escapeHtml(m.title)}</div>
                  <p class="text-xs text-slate-600 line-clamp-2">${escapeHtml(m.summary)}</p>
                </div>
                <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400 shrink-0 mt-1"></i>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  });

  // Tahap 4: Evaluasi Simulasi CAT Penuh
  htmlParts += `
    <div class="path-cta-banner rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="space-y-1">
        <span class="path-cta-badge inline-block px-2.5 py-0.5 rounded-full text-xs font-bold">Tahap 4 · Uji Kecepatan &amp; Ketepatan</span>
        <h2 class="path-cta-title text-base sm:text-lg font-extrabold">Siap Uji Kemampuan di Simulasi CAT SKD?</h2>
        <p class="path-cta-desc text-xs leading-relaxed">Setelah menyelesaikan modul di atas, uji pemahaman lewat Tryout Paket 1 (30 soal bertimer) sebelum melanjutkan ke Full Marathon 110 Soal (100 menit) di Simulasi CAT.</p>
      </div>
      <div class="flex flex-wrap gap-2 shrink-0">
        <button type="button" id="pathStartMarathonBtn" class="path-cta-btn-secondary px-4 py-2 rounded-xl text-xs font-bold transition">Full Marathon 110</button>
        <button type="button" id="pathStartPkg1Btn" class="path-cta-btn-primary px-4 py-2 rounded-xl text-xs font-bold transition shadow-xs">Mulai Tryout Paket 1 →</button>
      </div>
    </div>
  `;

  roadmapEl.innerHTML = htmlParts;
  if (window.lucide) lucide.createIcons();
}

function openModuleReader(modId) {
  stopSpeechIfSpeaking();
  appState.activeModuleId = modId;
  if (!appState.moduleQuizAnswers[modId]) {
    appState.moduleQuizAnswers[modId] = {};
  }
  if (appState.materialTab !== 'modul') {
    setMaterialTab('modul');
  } else {
    syncModulPaneUI();
  }
  triggerEnterAnim(document.getElementById('moduleReaderPane'), 'anim-view-enter');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderModuleReader(modId) {
  const readerEl = document.getElementById('moduleReaderPane');
  const mod = MATERIALS_DATA.find((m) => m.id === modId);
  if (!readerEl || !mod) {
    appState.activeModuleId = null;
    renderLearningPath();
    return;
  }

  const sorted = [...MATERIALS_DATA].sort((a, b) => a.order - b.order);
  const currIdx = sorted.findIndex((m) => m.id === modId);
  const prevMod = currIdx > 0 ? sorted[currIdx - 1] : null;
  const nextMod = currIdx < sorted.length - 1 ? sorted[currIdx + 1] : null;
  const isDone = appState.studiedMaterials.includes(mod.id);
  const noteVal = appState.materialNotes[mod.id] || '';
  const quizQs = getModuleQuizQuestions(mod);
  const userAns = appState.moduleQuizAnswers[mod.id] || {};
  const answeredCount = Object.keys(userAns).length;

  let correctOrHigh = 0;
  quizQs.forEach((q) => {
    const chosen = userAns[q.id] === undefined ? undefined : q._order.indexOf(userAns[q.id]);
    if (chosen === undefined) return;
    if (q.subtest === 'TKP') {
      if (q.weights[chosen] >= 4) correctOrHigh += 1;
    } else if (chosen === q.correctIndex) {
      correctOrHigh += 1;
    }
  });

  const letters = ['A', 'B', 'C', 'D', 'E'];

  readerEl.innerHTML = `
    <!-- Top Navigation Bar + 3-Step Interactive Stepper -->
    <div class="bg-white rounded-2xl border border-slate-200 px-4 py-3 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button type="button" id="backToRoadmapBtn" class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-700 hover:text-blue-600 transition">
          <i data-lucide="arrow-left" class="w-4 h-4"></i>
          <span>Daftar ${MATERIALS_DATA.length} Modul</span>
        </button>
        <div class="flex items-center gap-2 text-xs">
          <span class="px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 font-bold">Modul ${mod.order} / ${sorted.length}</span>
          <span class="px-2.5 py-1 rounded-full ${isDone ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'} font-bold">${isDone ? 'Selesai' : 'Aktif'}</span>
        </div>
      </div>
      <div class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px] sm:text-xs font-bold">
        <a href="#readerStep1" class="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-blue-50 text-blue-800 hover:bg-blue-100 transition">
          <span>1. Materi</span>
        </a>
        <a href="#readerStep2" class="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition">
          <span>2. Kuis (${answeredCount}/${quizQs.length})</span>
        </a>
        <a href="#readerStep3" class="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition">
          <span>3. Lanjut →</span>
        </a>
      </div>
    </div>

    <!-- LANGKAH 1: PELAJARI MATERI -->
    <article id="readerStep1" class="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-xs font-bold">Langkah 1 · Pelajari Materi</span>
            <span class="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">${escapeHtml(mod.cat)} · ${escapeHtml(mod.duration)}</span>
          </div>
          <h2 class="text-xl sm:text-2xl font-extrabold text-slate-900">${escapeHtml(mod.order)}. ${escapeHtml(mod.title)}</h2>
          <p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(mod.summary)}</p>
        </div>
        <button type="button" id="readerSpeakBtn" class="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition">
          <i data-lucide="volume-2" class="w-4 h-4"></i>
          <span>Baca Suara</span>
        </button>
      </div>

      <div class="space-y-3">
        <h3 class="text-sm font-extrabold text-slate-900 uppercase tracking-wide">Poin Penting Wajib Paham</h3>
        <ul class="space-y-2.5 text-sm text-slate-700 leading-relaxed">
          ${mod.points.map((p, idx) => `
            <li class="flex items-start gap-2.5">
              <span class="w-5 h-5 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">${idx + 1}</span>
              <span>${hl(p)}</span>
            </li>
          `).join('')}
        </ul>
      </div>

      ${mod.example ? `
      <div class="rounded-xl bg-indigo-50 border border-indigo-200/80 p-4 text-xs sm:text-sm text-indigo-950 leading-relaxed">
        <div class="font-bold text-indigo-900 mb-1 flex items-center gap-1.5">
          <i data-lucide="lightbulb" class="w-4 h-4"></i>
          <span>Contoh Kasus / Rumus Cepat</span>
        </div>
        <p>${hl(mod.example)}</p>
      </div>` : ''}

      <div class="rounded-xl bg-amber-50 border border-amber-200/80 p-4 text-xs sm:text-sm text-amber-950 leading-relaxed">
        <strong>Trik Anti-Jebakan:</strong> ${hl(mod.tip)}
      </div>

      <div>
        <label for="readerNoteInput" class="block text-xs font-bold text-slate-600 mb-1.5">Catatan Pribadi Anda untuk Modul Ini:</label>
        <textarea id="readerNoteInput" rows="2" maxlength="5000" placeholder="Tulis kata kunci hafalan atau rangkuman versi Anda sendiri..." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y">${escapeHtml(noteVal)}</textarea>
      </div>
    </article>

    <!-- LANGKAH 2: KUIS LATIHAN LANGSUNG BERPEMBAHASAN -->
    <section id="readerStep2" class="bg-white rounded-2xl border-2 border-emerald-200 p-5 sm:p-7 shadow-sm space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-bold">Langkah 2 · Latihan Soal Langsung</span>
            <span class="text-xs font-bold text-slate-500">${answeredCount} / ${quizQs.length} Terjawab · ${correctOrHigh} Tepat/Skor Tinggi</span>
          </div>
          <h3 class="text-lg sm:text-xl font-extrabold text-slate-900">Kuis Variatif Modul Ini (${quizQs.length} Soal + Pembahasan)</h3>
          <p class="text-xs sm:text-sm text-slate-600">Pilih jawaban A–E untuk langsung melihat benar/salah dan pembahasan lengkapnya di bawah setiap soal.</p>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" id="resetModuleQuizBtn" class="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition">Ulangi Kuis</button>
          <button type="button" data-mat-drill-cat="${escapeHtml(mod.cat === 'DASAR' ? 'ALL' : mod.cat)}" data-mat-drill-topic="${escapeHtml(mod.cat === 'DASAR' ? 'ALL' : mod.drillTopic)}" id="readerMoreDrillBtn" class="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold transition">Latih Semua Soal Topik Ini →</button>
        </div>
      </div>

      <div class="space-y-5" id="moduleQuizList">
        ${quizQs.map((q, qIdx) => {
          const chosen = userAns[q.id] === undefined ? undefined : q._order.indexOf(userAns[q.id]);
          const isAnswered = chosen !== undefined;
          const isTkp = q.subtest === 'TKP';
          const isCorrect = isAnswered && (isTkp ? q.weights[chosen] === 5 : chosen === q.correctIndex);
          const scoreText = isAnswered
            ? (isTkp ? `Skor Anda: ${q.weights[chosen]} / 5` : (isCorrect ? 'Jawaban Benar (+5)' : `Kurang Tepat · Kunci: ${letters[q.correctIndex]}`))
            : '';

          return `
            <div class="rounded-xl border ${isAnswered ? (isCorrect ? 'border-emerald-300 bg-emerald-50/20' : 'border-amber-300 bg-amber-50/20') : 'border-slate-200 bg-slate-50/40'} p-4 sm:p-5 space-y-3.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="px-2 py-0.5 rounded-md bg-slate-900 text-white text-xs font-bold">Soal ${qIdx + 1}</span>
                  <span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[11px] font-bold">${escapeHtml(q.subtest)}</span>
                  <span class="text-xs text-slate-500 font-medium">${escapeHtml(q.aspect)}</span>
                </div>
                ${isAnswered ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${scoreText}</span>` : ''}
              </div>
              <p class="text-sm font-medium text-slate-900 leading-relaxed">${hl(q.text)}</p>
              ${q.visualSvg ? `<div class="my-2">${renderZoomableVisualSvg(q.visualSvg)}</div>` : ''}
              <div class="space-y-2">
                ${q.options.map((opt, optIdx) => {
                  let btnCls = 'border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 text-slate-800';
                  let badgeExtra = '';
                  if (isAnswered) {
                    if (isTkp) {
                      const w = q.weights[optIdx];
                      badgeExtra = `<span class="ml-auto shrink-0 px-2 py-0.5 rounded text-[11px] font-bold ${w === 5 ? 'bg-emerald-600 text-white' : w === 4 ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-600'}">Skor ${w}</span>`;
                      if (optIdx === chosen) {
                        btnCls = w >= 4 ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold' : 'border-amber-500 bg-amber-50 text-amber-950 font-semibold';
                      } else if (w === 5) {
                        btnCls = 'border-emerald-400 bg-emerald-50/60 text-emerald-950';
                      }
                    } else {
                      if (optIdx === q.correctIndex) {
                        btnCls = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
                        badgeExtra = '<span class="ml-auto shrink-0 px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-bold">Kunci</span>';
                      } else if (optIdx === chosen) {
                        btnCls = 'border-rose-400 bg-rose-50 text-rose-950';
                        badgeExtra = '<span class="ml-auto shrink-0 px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold">Pilihan Anda</span>';
                      }
                    }
                  }
                  return `
                    <button type="button" data-mq-qid="${escapeHtml(q.id)}" data-mq-opt="${optIdx}" ${isAnswered ? 'disabled aria-disabled="true"' : ''} class="mq-opt-btn ${isAnswered ? 'option-locked ' : ''}w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition flex items-start justify-between gap-2.5 ${btnCls}">
                      <span class="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">${letters[optIdx]}</span>
                      <span class="flex-1 min-w-0 leading-relaxed">${escapeHtml(opt)}</span>
                      ${badgeExtra}
                    </button>
                  `;
                }).join('')}
              </div>
              ${isAnswered ? `
                <div class="mq-explanation-box exp-box anim-feedback-reveal rounded-xl bg-blue-50 border border-blue-200 p-3.5 text-xs sm:text-sm text-blue-950 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <strong class="text-blue-900">Pembahasan Lengkap:</strong>
                    <button type="button" data-mq-speak="${escapeHtml(q.id)}" class="mq-speak-btn inline-exp-btn no-print">
                      <i data-lucide="volume-2" class="w-3.5 h-3.5"></i>
                      <span>Baca</span>
                    </button>
                  </div>
                  <p class="leading-relaxed">${hl(q.explanation)}</p>
                  ${q.trick ? `<div class="trick-box rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950"><strong>⚡ Trik Cepat:</strong> ${hl(q.trick)}</div>` : ''}
                  ${isTkp ? renderTkpRankStrip(q) : ''}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <div class="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <span class="text-xs text-slate-600 font-medium">
          ${answeredCount > 0
            ? `Jawaban tersimpan otomatis (${answeredCount}/${quizQs.length} terjawab · ${correctOrHigh} tepat/skor tinggi).`
            : 'Jawaban kuis modul tersimpan otomatis agar tetap aman saat halaman dimuat ulang.'}
        </span>
        <button type="button" id="resetModuleQuizBottomBtn" class="reset-module-quiz-btn no-print shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition">
          <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
          <span>Ulangi Kuis Modul</span>
        </button>
      </div>
    </section>

    <!-- LANGKAH 3: TANDAI SELESAI & LANJUT MODUL BERIKUTNYA -->
    <div id="readerStep3" class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        ${prevMod ? `
          <button type="button" data-open-module="${escapeHtml(prevMod.id)}" class="open-module-btn px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 inline-flex items-center gap-1.5 transition">
            <i data-lucide="arrow-left" class="w-4 h-4"></i>
            <span>Modul ${escapeHtml(prevMod.order)}</span>
          </button>` : ''}
        <button type="button" id="readerToggleDoneBtn" class="px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition ${isDone ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}">
          <i data-lucide="${isDone ? 'check-circle-2' : 'circle'}" class="w-4 h-4"></i>
          <span>${isDone ? 'Sudah Selesai' : 'Tandai Selesai'}</span>
        </button>
      </div>
      ${nextMod ? `
        <button type="button" id="readerCompleteAndNextBtn" data-next-module="${escapeHtml(nextMod.id)}" class="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm inline-flex items-center justify-center gap-2 transition">
          <span>Selesai &amp; Lanjut ke Modul ${escapeHtml(nextMod.order)}: ${escapeHtml(String(nextMod.title || '').split(':')[0])}</span>
          <i data-lucide="arrow-right" class="w-4 h-4"></i>
        </button>` : `
        <button type="button" id="readerFinishAllBtn" class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm inline-flex items-center justify-center gap-2 transition">
          <span>Tandai Selesai &amp; Mulai Tryout CAT →</span>
        </button>`}
    </div>
  `;

  if (window.lucide) lucide.createIcons();
}

// (data ebook dimuat dari ./data/modules.json -> OFFLINE_EBOOK_CHAPTERS)

// =========================================================================
// 10C. KAMUS ISTILAH SKD (24 ISTILAH) & EFEK SUARA HALUS (WEB AUDIO API)
// =========================================================================
// (data glosarium dimuat dari ./data/modules.json -> GLOSSARY_TERMS)

function renderGlossary(query = '') {
  const grid = document.getElementById('glossaryGrid');
  if (!grid) return;
  const q = query.trim().toLowerCase();
  const list = !q
    ? GLOSSARY_TERMS
    : GLOSSARY_TERMS.filter((g) => g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q) || g.cat.toLowerCase().includes(q));
  if (!list.length) {
    grid.innerHTML = '<div class="sm:col-span-2 lg:col-span-3 text-center text-xs text-slate-500 py-4">Tidak ada istilah yang cocok.</div>';
    return;
  }
  grid.innerHTML = list.map((g) => `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
      <div class="flex items-center justify-between gap-1">
        <span class="glossary-term-title font-bold text-xs text-slate-900">${escapeHtml(g.term)}</span>
        <span class="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-600">${escapeHtml(g.cat)}</span>
      </div>
      <p class="text-[11px] text-slate-600 leading-relaxed">${hl(g.def)}</p>
    </div>
  `).join('');
}

let currentVideoCat = 'ALL';
function renderYoutubeVideos() {
  const grid = document.getElementById('youtubeVideosGrid');
  if (!grid) return;
  const list = currentVideoCat === 'ALL'
    ? OFFLINE_EBOOK_CHAPTERS
    : OFFLINE_EBOOK_CHAPTERS.filter((c) => c.cat === currentVideoCat);

  grid.innerHTML = list.map((c) => {
    const badgeCls = c.cat === 'TWK'
      ? 'bg-blue-100 text-blue-800'
      : c.cat === 'TIU'
        ? 'bg-indigo-100 text-indigo-800'
        : 'bg-emerald-100 text-emerald-800';
    return `
      <article class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-3">
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}">${escapeHtml(c.badge)}</span>
            <button type="button" data-speak-eb="${escapeHtml(c.id)}" class="speak-eb-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 text-[11px] font-bold transition">
              <i data-lucide="volume-2" class="w-3.5 h-3.5"></i>
              <span>Baca Suara</span>
            </button>
          </div>
          <h3 class="font-extrabold text-sm sm:text-base text-slate-900 leading-snug">${escapeHtml(c.title)}</h3>
          <ul class="space-y-2 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
            ${c.bullets.map((b) => `<li>${hl(b)}</li>`).join('')}
          </ul>
        </div>
      </article>
    `;
  }).join('');
  renderGlossary(document.getElementById('glossarySearchInput') ? document.getElementById('glossarySearchInput').value : '');
  if (window.lucide) lucide.createIcons();
}

// Pomodoro Focus Timer (25m Focus / 5m Break) berbasis timestamp absolut agar akurat saat tab di latar belakang
const pomoState = {
  running: false,
  isBreak: false,
  seconds: 25 * 60,
  endTime: null,
  interval: null,
  lastDisplayText: null,
  lastRunningState: null,
  lastBreakState: null
};
function resetPomodoro() {
  clearInterval(pomoState.interval);
  Object.assign(pomoState, {
    interval: null,
    endTime: null,
    running: false,
    isBreak: false,
    seconds: 25 * 60,
    lastDisplayText: null,
    lastRunningState: null,
    lastBreakState: null
  });
  updatePomoUI();
}
function updatePomoUI() {
  const lbl = document.getElementById('pomoTimerLabel');
  const btn = document.getElementById('pomoToggleBtn');
  if (!lbl || !btn) return;
  const safeSec = Math.max(0, Math.ceil(pomoState.seconds));
  const m = String(Math.floor(safeSec / 60)).padStart(2, '0');
  const s = String(safeSec % 60).padStart(2, '0');
  const displayText = `${pomoState.isBreak ? 'Ist ' : ''}${m}:${s}`;
  const livePill = document.getElementById('pomoHeaderLivePill');
  const liveTxt = document.getElementById('pomoHeaderLiveText');
  const zenPomoBadge = document.getElementById('zenPomoBadge');
  const zenPomoText = document.getElementById('zenPomoText');

  if (displayText !== pomoState.lastDisplayText) {
    pomoState.lastDisplayText = displayText;
    lbl.textContent = displayText;
    if (liveTxt) liveTxt.textContent = displayText;
    if (zenPomoText) zenPomoText.textContent = displayText;
  }

  if (pomoState.running !== pomoState.lastRunningState || pomoState.isBreak !== pomoState.lastBreakState) {
    pomoState.lastRunningState = pomoState.running;
    pomoState.lastBreakState = pomoState.isBreak;
    btn.classList.toggle('is-pomo-focus', pomoState.running && !pomoState.isBreak);
    btn.classList.toggle('is-pomo-break', pomoState.running && pomoState.isBreak);
    btn.setAttribute('aria-label', pomoState.running ? 'Jeda Timer Pomodoro' : 'Mulai Timer Pomodoro');
    const playIcon = btn.querySelector('.pomo-icon-play');
    const pauseIcon = btn.querySelector('.pomo-icon-pause');
    if (playIcon && pauseIcon) {
      playIcon.classList.toggle('hidden', pomoState.running);
      pauseIcon.classList.toggle('hidden', !pomoState.running);
    }
    if (livePill) livePill.classList.toggle('hidden', !pomoState.running);
    if (zenPomoBadge) zenPomoBadge.classList.toggle('hidden', !pomoState.running);
  }
}
function syncPomodoroTimer() {
  if (!pomoState.running || !pomoState.endTime) return;
  const rem = Math.ceil((pomoState.endTime - Date.now()) / 1000);
  if (rem <= 0) {
    pomoState.isBreak = !pomoState.isBreak;
    pomoState.seconds = pomoState.isBreak ? 5 * 60 : 25 * 60;
    pomoState.endTime = Date.now() + pomoState.seconds * 1000;
    showToast(pomoState.isBreak ? 'Sesi fokus 25 menit selesai! Istirahat 5 menit.' : 'Istirahat selesai! Siap fokus belajar lagi.');
  } else {
    pomoState.seconds = rem;
  }
  updatePomoUI();
}
function togglePomodoro() {
  if (pomoState.running) {
    syncPomodoroTimer();
    clearInterval(pomoState.interval);
    pomoState.interval = null;
    pomoState.endTime = null;
    pomoState.running = false;
    showToast('Timer Fokus dijeda. Klik lagi untuk lanjut.');
  } else {
    pomoState.running = true;
    pomoState.endTime = Date.now() + Math.max(1, pomoState.seconds) * 1000;
    showToast(pomoState.isBreak ? 'Waktu istirahat 5 menit dimulai.' : 'Sesi fokus belajar 25 menit dimulai!');
    pomoState.interval = setInterval(syncPomodoroTimer, 500);
  }
  updatePomoUI();
}

// =========================================================================
// 9B. TRYOUT CAT 20-PAKET + MARATHON PROGRESS & BEST SCORE INDICATORS
// =========================================================================
function inferHistoryPkg(h) {
  if (!h || typeof h !== 'object') return '';
  if (typeof h.pkg === 'string' && h.pkg.trim()) return h.pkg.trim();
  const lbl = String(h.label || '');
  if (/full\s+marathon/i.test(lbl) || h.kind === 'full') return 'marathon';
  const m = lbl.match(/\bPaket\s+(\d{1,2})\b/i);
  if (m) return `paket${Number(m[1])}`;
  if (/acak/i.test(lbl)) return 'random';
  return '';
}

function getCatPackageProgressMap() {
  const map = {};
  (appState.history || []).forEach((h) => {
    if (h.mode !== 'cat') return;
    const pkg = inferHistoryPkg(h);
    if (!pkg) return;
    let rawTotal = Number.isFinite(Number(h.rawTotal)) ? Number(h.rawTotal) : null;
    let rawMax = Number.isFinite(Number(h.rawMax)) ? Number(h.rawMax) : null;
    if (rawTotal === null || rawMax === null) {
      const m = String(h.totalDisplay || '').match(/^(\d+)\s*\/\s*(\d+)/);
      if (m) {
        rawTotal = Number(m[1]);
        rawMax = Number(m[2]);
      }
    }
    const pct = Number.isFinite(Number(h.pct))
      ? Number(h.pct)
      : (rawMax > 0 ? Math.round((rawTotal / rawMax) * 100) : 0);
    const projTotal = Number(h.projectedTotal) || 0;

    if (!map[pkg]) {
      map[pkg] = { attempts: 0, bestRaw: 0, rawMax: rawMax || 150, bestPct: 0, bestProj: 0 };
    }
    const rec = map[pkg];
    rec.attempts += 1;
    if (pkg === 'marathon') {
      if (projTotal >= rec.bestProj) rec.bestProj = projTotal;
    } else if (pct > rec.bestPct || (pct === rec.bestPct && (rawTotal || 0) > rec.bestRaw)) {
      rec.bestPct = pct;
      rec.bestRaw = rawTotal !== null ? rawTotal : Math.round((pct / 100) * (rawMax || 150));
      rec.rawMax = rawMax || 150;
    }
  });
  return map;
}

function applyCatPackageGroupFilter() {
  const group = appState.selectedCatPkgGroup || 'ALL';
  const cards = Array.from(document.querySelectorAll('#catRegularPackagesGrid .cat-pkg-card'));
  let visibleCount = 0;

  cards.forEach((card) => {
    const pkg = card.getAttribute('data-cat-pkg') || '';
    const num = Number(pkg.replace('paket', '')) || 0;
    const isDone = card.classList.contains('is-completed');
    let show = true;
    if (group === '1-10') show = num >= 1 && num <= 10;
    else if (group === '11-20') show = num >= 11 && num <= 20;
    else if (group === '21-30') show = num >= 21 && num <= 30;
    else if (group === '31-40') show = num >= 31 && num <= 40;
    else if (group === '41-50') show = num >= 41 && num <= 50;
    else if (group === 'TODO') show = !isDone;
    card.classList.toggle('hidden', !show);
    if (show) visibleCount += 1;
  });

  document.querySelectorAll('#catPkgGroupFilter .cat-pkg-group-btn').forEach((btn) => {
    const active = (btn.getAttribute('data-pkg-group') || 'ALL') === group;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  const emptyEl = document.getElementById('catPkgEmptyState');
  if (emptyEl) {
    emptyEl.classList.toggle('hidden', visibleCount > 0);
  }
}

function renderCatPackageProgress() {
  const map = getCatPackageProgressMap();

  // 1. Marathon Best Badge
  const mBadge = document.getElementById('marathonBestBadge');
  if (mBadge) {
    if (map.marathon && map.marathon.attempts > 0) {
      mBadge.textContent = `✓ Terbaik: ${map.marathon.bestProj}/550`;
      mBadge.classList.remove('hidden');
    } else {
      mBadge.classList.add('hidden');
    }
  }

  // 2. Regular Package Cards (50 Packages)
  const cards = Array.from(document.querySelectorAll('#catRegularPackagesGrid .cat-pkg-card'));
  const totalPkgs = cards.length || 50;
  let doneCount = 0;
  cards.forEach((card) => {
    const pkg = card.getAttribute('data-cat-pkg');
    const info = map[pkg];
    const isDone = Boolean(info && info.attempts > 0);
    if (isDone) doneCount += 1;
    card.classList.toggle('is-completed', isDone);

    // Update or remove status row cleanly
    let statusRow = card.querySelector('.cat-pkg-status-row');
    if (isDone) {
      const pillMod = info.bestPct >= 75 ? 'pkg-score-pill--good' : 'pkg-score-pill--warn';
      if (!statusRow) {
        statusRow = document.createElement('div');
        statusRow.className = 'cat-pkg-status-row flex flex-wrap items-center gap-1.5 pt-1';
        const topWrap = card.firstElementChild;
        if (topWrap) topWrap.appendChild(statusRow);
      }
      statusRow.innerHTML = `
        <span class="pkg-done-badge">✓ Selesai</span>
        <span class="pkg-score-pill ${pillMod}">Terbaik: ${info.bestRaw}/${info.rawMax} (${info.bestPct}%)</span>
      `;
    } else if (statusRow) {
      statusRow.remove();
    }

    // Update bottom CTA label (Mulai → vs Ulangi →)
    const cta = card.querySelector('.cat-pkg-cta');
    if (cta) {
      cta.innerHTML = `${isDone ? 'Ulangi' : 'Mulai'} <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>`;
    }
  });

  // 3. Summary Strip & Todo Counter above package grid
  const pct = totalPkgs > 0 ? Math.round((doneCount / totalPkgs) * 100) : 0;
  const todoCount = Math.max(0, totalPkgs - doneCount);
  const lbl = document.getElementById('catPkgProgressLabel');
  const pctEl = document.getElementById('catPkgProgressPct');
  const pctMob = document.getElementById('catPkgProgressPctMobile');
  const bar = document.getElementById('catPkgProgressBar');
  const track = document.getElementById('catPkgProgressTrack');
  const todoBadge = document.getElementById('catPkgTodoCount');
  if (lbl) lbl.textContent = `Progres Paket: ${doneCount} / ${totalPkgs} Selesai`;
  if (pctEl) pctEl.textContent = `${pct}%`;
  if (pctMob) pctMob.textContent = `${pct}%`;
  if (bar) bar.style.width = `${pct}%`;
  if (track) track.setAttribute('aria-valuenow', String(pct));
  if (todoBadge) todoBadge.textContent = String(todoCount);

  applyCatPackageGroupFilter();
  if (window.lucide) lucide.createIcons();
}

const MATERIAL_TABS = ['modul', 'flash', 'tricks', 'kisi'];

function syncModulPaneUI() {
  const switcherEl = document.getElementById('modulModeSwitcher');
  const pathPane = document.getElementById('materials-path-pane');
  const listPane = document.getElementById('materials-list-pane');
  const subMode = appState.modulSubMode === 'catalog' ? 'catalog' : 'path';

  document.querySelectorAll('#modulModeSwitcher [data-modul-mode]').forEach((btn) => {
    const isActive = btn.getAttribute('data-modul-mode') === subMode;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });

  if (appState.activeModuleId) {
    switcherEl?.classList.add('hidden');
    listPane?.classList.add('hidden');
    pathPane?.classList.remove('hidden');
    renderLearningPath();
    return;
  }

  switcherEl?.classList.remove('hidden');
  if (subMode === 'catalog') {
    pathPane?.classList.add('hidden');
    listPane?.classList.remove('hidden');
    renderMaterials();
  } else {
    listPane?.classList.add('hidden');
    pathPane?.classList.remove('hidden');
    renderLearningPath();
  }
}

function setModulSubMode(subMode) {
  stopSpeechIfSpeaking();
  appState.modulSubMode = subMode === 'catalog' ? 'catalog' : 'path';
  appState.materialMode = appState.modulSubMode === 'catalog' ? 'list' : 'path';
  appState.activeModuleId = null;
  if (appState.materialTab !== 'modul') {
    setMaterialTab('modul');
    return;
  }
  syncModulPaneUI();
}

function syncTricksPaneUI() {
  const cheatPane = document.getElementById('materials-cheat-pane');
  const videoPane = document.getElementById('materials-video-pane');
  const subMode = appState.tricksSubMode === 'ebook' ? 'ebook' : 'cheat';

  document.querySelectorAll('#tricksModeSwitcher [data-tricks-mode]').forEach((btn) => {
    const isActive = btn.getAttribute('data-tricks-mode') === subMode;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });

  if (subMode === 'ebook') {
    cheatPane?.classList.add('hidden');
    videoPane?.classList.remove('hidden');
    renderYoutubeVideos();
  } else {
    videoPane?.classList.add('hidden');
    cheatPane?.classList.remove('hidden');
    renderGlossary(document.getElementById('glossarySearchInput')?.value || '');
    if (window.lucide) lucide.createIcons();
  }
}

function setTricksSubMode(subMode) {
  stopSpeechIfSpeaking();
  appState.tricksSubMode = subMode === 'ebook' ? 'ebook' : 'cheat';
  appState.materialMode = appState.tricksSubMode === 'ebook' ? 'video' : 'cheat';
  if (appState.materialTab !== 'tricks') {
    setMaterialTab('tricks');
    return;
  }
  syncTricksPaneUI();
}

function setMaterialTab(tab, { focusTab = false } = {}) {
  stopSpeechIfSpeaking();
  const target = MATERIAL_TABS.includes(tab) ? tab : 'modul';
  appState.materialTab = target;

  document.getElementById('materials-modul-pane')?.classList.toggle('hidden', target !== 'modul');
  document.getElementById('materials-flash-pane')?.classList.toggle('hidden', target !== 'flash');
  document.getElementById('materials-tricks-pane')?.classList.toggle('hidden', target !== 'tricks');
  document.getElementById('materials-kisi-pane')?.classList.toggle('hidden', target !== 'kisi');

  document.querySelectorAll('#materialsSubTabs [data-mat-tab]').forEach((btn) => {
    const isActive = btn.getAttribute('data-mat-tab') === target;
    btn.classList.toggle('mat-underline-tab-active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
    btn.setAttribute('tabindex', isActive ? '0' : '-1');
    if (isActive && focusTab) btn.focus();
  });

  if (target === 'modul') {
    appState.materialMode = appState.modulSubMode === 'catalog' ? 'list' : 'path';
    syncModulPaneUI();
  } else if (target === 'flash') {
    appState.materialMode = 'flash';
    renderFlashcard();
  } else if (target === 'tricks') {
    appState.materialMode = appState.tricksSubMode === 'ebook' ? 'video' : 'cheat';
    syncTricksPaneUI();
  } else if (target === 'kisi') {
    appState.materialMode = 'kisi';
    renderKisiKisiBlock();
    if (window.lucide) lucide.createIcons();
  }
}

// Backward-compatible wrapper untuk seluruh pemanggil lama ('path','list','all','modules','flash','cheat','tricks','video','ebook','kisi')
function setMaterialMode(mode) {
  const m = String(mode || 'path').toLowerCase();
  if (m === 'path' || m === 'modul' || m === 'modules') {
    appState.modulSubMode = 'path';
    setMaterialTab('modul');
  } else if (m === 'list' || m === 'all' || m === 'catalog') {
    appState.modulSubMode = 'catalog';
    appState.activeModuleId = null;
    setMaterialTab('modul');
  } else if (m === 'flash') {
    setMaterialTab('flash');
  } else if (m === 'cheat' || m === 'tricks') {
    appState.tricksSubMode = 'cheat';
    setMaterialTab('tricks');
  } else if (m === 'video' || m === 'ebook') {
    appState.tricksSubMode = 'ebook';
    setMaterialTab('tricks');
  } else if (m === 'kisi') {
    setMaterialTab('kisi');
  } else {
    appState.modulSubMode = 'path';
    setMaterialTab('modul');
  }
}

function setFlashCategory(cat) {
  appState.flashCat = cat;
  if (cat === 'ALL') {
    appState.flashDeck = [...FLASHCARDS_DATA];
  } else if (cat === 'REVIEW') {
    appState.flashDeck = FLASHCARDS_DATA.filter((f) => !appState.masteredFlashcards.includes(f.id));
    if (!appState.flashDeck.length) {
      showToast('Semua flashcard sudah ditandai hafal! Menampilkan semua kartu.');
      appState.flashCat = 'ALL';
      appState.flashDeck = [...FLASHCARDS_DATA];
    }
  } else {
    appState.flashDeck = FLASHCARDS_DATA.filter((f) => f.cat === cat);
  }
  appState.flashIndex = 0;
  appState.flashFlipped = false;

  document.querySelectorAll('.flash-cat-btn').forEach((btn) => {
    const active = btn.getAttribute('data-flash-cat') === appState.flashCat;
    btn.className = active
      ? 'flash-cat-btn px-3 py-1 rounded-lg text-xs font-bold bg-blue-600 text-white'
      : 'flash-cat-btn px-3 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200';
  });
  renderFlashcard();
}

function renderFlashcard() {
  const badge = document.getElementById('flashMasteryBadge');
  if (badge) badge.textContent = `${appState.masteredFlashcards.length} / ${FLASHCARDS_DATA.length} Hafal`;
  if (!appState.flashDeck.length) return;

  const card = appState.flashDeck[appState.flashIndex];
  const isMastered = appState.masteredFlashcards.includes(card.id);
  document.getElementById('flashCounter').textContent = `${appState.flashIndex + 1} / ${appState.flashDeck.length}`;
  document.getElementById('flashFrontTag').textContent = `${card.cat} · Kartu #${appState.flashIndex + 1}${isMastered ? ' · Hafal ✓' : ''}`;
  document.getElementById('flashFrontText').textContent = card.front;
  document.getElementById('flashBackText').textContent = card.back;
  document.getElementById('flashcardInner')?.classList.toggle('is-flipped', appState.flashFlipped);

  const mLabel = document.getElementById('flashMasteredBtnLabel');
  if (mLabel) mLabel.textContent = isMastered ? 'Sudah Hafal ✓' : 'Tandai Sudah Hafal';
}

// =========================================================================
// 10. KALKULATOR & RASIONALISASI TARGET PRIBADI
// =========================================================================
function syncSliderFill(inputEl) {
  if (!inputEl) return;
  const min = Number(inputEl.min) || 0;
  const max = Number(inputEl.max) || 100;
  const val = Number(inputEl.value) || 0;
  const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
  inputEl.style.setProperty('--slider-pct', `${pct.toFixed(1)}%`);
}

function getFormasiMinTarget(formasi) {
  return formasi === 'khusus' ? 286 : 311;
}

function getUserTryoutProjection() {
  const catSessions = (appState.history || []).filter((h) => h && h.mode === 'cat');
  if (!catSessions.length) return { hasData: false };
  const recent = catSessions.slice(-3);
  const sum = recent.reduce((acc, h) => {
    acc.twk += Number(h.projTwk) || 0;
    acc.tiu += Number(h.projTiu) || 0;
    acc.tkp += Number(h.projTkp) || 0;
    return acc;
  }, { twk: 0, tiu: 0, tkp: 0 });
  const n = recent.length;
  const twkCorrect = Math.min(30, Math.max(0, Math.round((sum.twk / n) / 5)));
  const tiuCorrect = Math.min(35, Math.max(0, Math.round((sum.tiu / n) / 5)));
  const tkpScore = Math.min(225, Math.max(0, Math.round(sum.tkp / n)));
  return {
    hasData: true,
    twkCorrect,
    tiuCorrect,
    tkpScore,
    projectedTotal: twkCorrect * 5 + tiuCorrect * 5 + tkpScore,
    sessionCount: catSessions.length
  };
}

function distributeTargetAcrossSliders(targetScore, formasi) {
  const minTarget = getFormasiMinTarget(formasi);
  const goal = Math.min(550, Math.max(minTarget, Math.round(Number(targetScore) || 400)));
  const floor = formasi === 'umum'
    ? { twk: 13, tiu: 16, tkp: 166 }
    : formasi === 'cumlaude'
      ? { twk: 12, tiu: 17, tkp: 166 }
      : { twk: 11, tiu: 12, tkp: 171 };
  const floorTotal = floor.twk * 5 + floor.tiu * 5 + floor.tkp;
  if (goal <= floorTotal) {
    const tkpAdj = Math.max(0, Math.min(225, goal - floor.twk * 5 - floor.tiu * 5));
    return { twk: floor.twk, tiu: floor.tiu, tkp: tkpAdj };
  }
  const extra = goal - floorTotal;
  let twk = Math.min(30, floor.twk + Math.round((extra * 0.27) / 5));
  let tiu = Math.min(35, floor.tiu + Math.round((extra * 0.35) / 5));
  let tkp = goal - twk * 5 - tiu * 5;
  while (tkp > 225 && (twk < 30 || tiu < 35)) {
    if (tiu < 35) tiu += 1;
    else if (twk < 30) twk += 1;
    tkp = goal - twk * 5 - tiu * 5;
  }
  while (tkp < floor.tkp && (tiu > floor.tiu || twk > floor.twk)) {
    if (twk > floor.twk) twk -= 1;
    else if (tiu > floor.tiu) tiu -= 1;
    tkp = goal - twk * 5 - tiu * 5;
  }
  tkp = Math.min(225, Math.max(0, tkp));
  return { twk, tiu, tkp };
}

function updateCalculator({ clampInput = false, formasiChanged = false } = {}) {
  const formasi = document.getElementById('calcFormasi').value;
  const minTarget = getFormasiMinTarget(formasi);
  const targetInput = document.getElementById('calcPersonalTarget');
  const targetLabel = document.getElementById('calcPersonalTargetLabel');
  if (targetInput) targetInput.min = String(minTarget);
  if (targetLabel) targetLabel.textContent = `Target Pribadi Saya (${minTarget}–550)`;

  const rawTarget = Number(targetInput.value);
  const baseTarget = Number.isFinite(rawTarget) && rawTarget > 0
    ? Math.round(rawTarget)
    : (Number(appState.prefs.targetScore) || 400);
  const personalTarget = Math.min(550, Math.max(minTarget, baseTarget));
  const shouldWriteBack = clampInput || (formasiChanged && baseTarget < minTarget);
  if (shouldWriteBack && targetInput) targetInput.value = String(personalTarget);
  appState.prefs.targetScore = personalTarget;
  savePersistedState();

  const twkRange = document.getElementById('calcTwkRange');
  const tiuRange = document.getElementById('calcTiuRange');
  const tkpRange = document.getElementById('calcTkpRange');
  const twkCorrect = Number(twkRange.value) || 0;
  const tiuCorrect = Number(tiuRange.value) || 0;
  const tkpScore = Number(tkpRange.value) || 0;

  syncSliderFill(twkRange);
  syncSliderFill(tiuRange);
  syncSliderFill(tkpRange);

  const twkScore = twkCorrect * 5;
  const tiuScore = tiuCorrect * 5;
  const total = twkScore + tiuScore + tkpScore;
  const tkpAvg = (tkpScore / 45).toFixed(1);

  document.getElementById('calcTwkCorrect').textContent = String(twkCorrect);
  document.getElementById('calcTwkScore').textContent = String(twkScore);
  const twkWrongEl = document.getElementById('calcTwkWrong');
  if (twkWrongEl) twkWrongEl.textContent = String(Math.max(0, 30 - twkCorrect));
  document.getElementById('calcTiuCorrect').textContent = String(tiuCorrect);
  document.getElementById('calcTiuScore').textContent = String(tiuScore);
  const tiuWrongEl = document.getElementById('calcTiuWrong');
  if (tiuWrongEl) tiuWrongEl.textContent = String(Math.max(0, 35 - tiuCorrect));
  document.getElementById('calcTkpScore').textContent = String(tkpScore);
  document.getElementById('calcTkpAvg').textContent = tkpAvg;
  document.getElementById('calcTotalScore').textContent = String(total);

  // Sync Passing Grade tick markers on sliders according to formasi
  const twkMark = document.getElementById('calcTwkPgMark');
  const tiuMark = document.getElementById('calcTiuPgMark');
  const tkpMark = document.getElementById('calcTkpPgMark');
  const twkLbl = document.getElementById('calcTwkPgLabel');
  const tiuLbl = document.getElementById('calcTiuPgLabel');
  const tkpLbl = document.getElementById('calcTkpPgLabel');

  let pgCumul = 311;
  const checks = [];
  let overallPass = false;

  if (formasi === 'umum') {
    pgCumul = 311;
    if (twkMark) { twkMark.style.display = 'block'; twkMark.style.left = `${((13 / 30) * 100).toFixed(1)}%`; }
    if (tiuMark) { tiuMark.style.display = 'block'; tiuMark.style.left = `${((16 / 35) * 100).toFixed(1)}%`; }
    if (tkpMark) { tkpMark.style.display = 'block'; tkpMark.style.left = `${((166 / 225) * 100).toFixed(1)}%`; }
    if (twkLbl) twkLbl.textContent = 'PG Umum: 13 benar (65)';
    if (tiuLbl) tiuLbl.textContent = 'PG Umum: 16 benar (80)';
    if (tkpLbl) tkpLbl.textContent = 'PG Umum: 166 (~3.7/soal)';
    const cTwk = twkScore >= 65;
    const cTiu = tiuScore >= 80;
    const cTkp = tkpScore >= 166;
    overallPass = cTwk && cTiu && cTkp;
    checks.push({ label: 'TWK (Min. 65)', val: twkScore, min: 65, pass: cTwk });
    checks.push({ label: 'TIU (Min. 80)', val: tiuScore, min: 80, pass: cTiu });
    checks.push({ label: 'TKP (Min. 166)', val: tkpScore, min: 166, pass: cTkp });
  } else if (formasi === 'cumlaude') {
    pgCumul = 311;
    if (twkMark) twkMark.style.display = 'none';
    if (tiuMark) { tiuMark.style.display = 'block'; tiuMark.style.left = `${((17 / 35) * 100).toFixed(1)}%`; }
    if (tkpMark) tkpMark.style.display = 'none';
    if (twkLbl) twkLbl.textContent = 'Tanpa batas minimum TWK';
    if (tiuLbl) tiuLbl.textContent = 'PG Cumlaude: 17 benar (85)';
    if (tkpLbl) tkpLbl.textContent = 'Kumulatif min. 311';
    const cTiu = tiuScore >= 85;
    const cTot = total >= 311;
    overallPass = cTiu && cTot;
    checks.push({ label: 'TIU Cumlaude/Diaspora (Min. 85)', val: tiuScore, min: 85, pass: cTiu });
    checks.push({ label: 'Total Kumulatif (Min. 311)', val: total, min: 311, pass: cTot });
  } else {
    pgCumul = 286;
    if (twkMark) twkMark.style.display = 'none';
    if (tiuMark) { tiuMark.style.display = 'block'; tiuMark.style.left = `${((12 / 35) * 100).toFixed(1)}%`; }
    if (tkpMark) tkpMark.style.display = 'none';
    if (twkLbl) twkLbl.textContent = 'Tanpa batas minimum TWK';
    if (tiuLbl) tiuLbl.textContent = 'PG Khusus: 12 benar (60)';
    if (tkpLbl) tkpLbl.textContent = 'Kumulatif min. 286';
    const cTiu = tiuScore >= 60;
    const cTot = total >= 286;
    overallPass = cTiu && cTot;
    checks.push({ label: 'TIU Disabilitas / Papua (Min. 60)', val: tiuScore, min: 60, pass: cTiu });
    checks.push({ label: 'Total Kumulatif (Min. 286)', val: total, min: 286, pass: cTot });
  }

  // Tiered Visual Progress Bar (0 -> PG -> Target -> 550)
  const tierFill = document.getElementById('calcTierBarFill');
  const tierPgTick = document.getElementById('calcTierPgTick');
  const tierTargetTick = document.getElementById('calcTierTargetTick');
  const tierLegend = document.getElementById('calcTierLegend');
  const scorePct = Math.max(0, Math.min(100, (total / 550) * 100));
  if (tierFill) {
    tierFill.style.width = `${scorePct.toFixed(1)}%`;
    tierFill.className = `h-3 rounded-full transition-all duration-200 ${!overallPass ? 'bg-rose-500' : (total >= personalTarget ? 'bg-emerald-500' : 'bg-blue-600')}`;
  }
  if (tierPgTick) tierPgTick.style.left = `${((pgCumul / 550) * 100).toFixed(1)}%`;
  if (tierTargetTick) tierTargetTick.style.left = `${((personalTarget / 550) * 100).toFixed(1)}%`;
  if (tierLegend) tierLegend.textContent = `PG ${pgCumul} · Target ${personalTarget}`;

  const overallBadge = document.getElementById('calcOverallBadge');
  if (overallPass) {
    overallBadge.className = 'mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800';
    overallBadge.innerHTML = '<i data-lucide="check-circle-2" class="w-4 h-4"></i> MEMENUHI AMBANG BATAS';
  } else {
    overallBadge.className = 'mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-100 text-rose-800';
    overallBadge.innerHTML = '<i data-lucide="alert-circle" class="w-4 h-4"></i> BELUM MEMENUHI AMBANG BATAS';
  }

  const gapBox = document.getElementById('calcTargetGapBox');
  const gap = personalTarget - total;
  if (gap <= 0) {
    gapBox.innerHTML = `<strong>Target Pribadi Saya (${personalTarget}) Tercapai!</strong> Surplus <strong>+${Math.abs(gap)} poin</strong> di atas target.`;
  } else {
    const extraQuestions = Math.ceil(gap / 5);
    const extraTkpAvg = (gap / 45).toFixed(2);
    gapBox.innerHTML = `<strong>Jarak ke Target Pribadi Saya (${personalTarget}):</strong> Butuh <strong>+${gap} poin lagi</strong> ≈ tambah <strong>${extraQuestions} benar TWK/TIU</strong> atau naikkan rata-rata TKP sekitar <strong>+${extraTkpAvg}/soal</strong>.`;
  }

  // Compact 2-Way Sync Bar & "Terapkan ke Target" button
  const syncTextEl = document.getElementById('calcSyncStatusText');
  const applyTargetBtn = document.getElementById('calcApplyToTargetBtn');
  if (syncTextEl) {
    if (gap > 0) {
      const approxQ = Math.ceil(gap / 5);
      syncTextEl.innerHTML = `Total simulasi <strong>${total}</strong> · kurang <strong>${gap} poin</strong> dari Target (${personalTarget}) [≈ ${approxQ} soal TWK/TIU]`;
    } else if (gap < 0) {
      syncTextEl.innerHTML = `Total simulasi <strong>${total}</strong> · melampaui Target (<strong>+${Math.abs(gap)} poin</strong>)`;
    } else {
      syncTextEl.innerHTML = `Total simulasi <strong>${total}</strong> · <strong>Pas dengan Target Pribadi</strong>`;
    }
  }
  if (applyTargetBtn) {
    const canApply = total !== personalTarget && overallPass && total >= minTarget && total <= 550;
    applyTargetBtn.classList.toggle('hidden', !canApply);
  }

  // Dynamic 3rd Preset Button (Proyeksi Tryout Saya vs Kompetitif 3x Formasi 420)
  const adaptiveBtn = document.getElementById('calcAdaptivePresetBtn');
  if (adaptiveBtn) {
    const proj = getUserTryoutProjection();
    adaptiveBtn.textContent = proj.hasData ? 'Proyeksi Tryout Saya' : 'Kompetitif 3× Formasi (420)';
    adaptiveBtn.title = proj.hasData
      ? `Isi slider dari proyeksi tryout terakhir (${proj.projectedTotal} / 550)`
      : 'Isi kombinasi kompetitif realistis: TWK 100 (20 benar), TIU 130 (26 benar), TKP 190';
  }

  document.getElementById('calcChecksList').innerHTML = checks.map((c) => {
    const diff = c.val - c.min;
    const diffText = diff >= 0 ? `+${diff} di atas PG` : `Kurang ${Math.abs(diff)} poin`;
    return `
      <div class="flex items-center justify-between p-3 rounded-xl border ${c.pass ? 'border-emerald-200 bg-emerald-50/50' : 'border-rose-200 bg-rose-50/50'} text-xs">
        <span class="font-semibold text-slate-800">${c.label}</span>
        <span class="font-bold ${c.pass ? 'text-emerald-700' : 'text-rose-700'}">${c.val} (${diffText})</span>
      </div>
    `;
  }).join('');

  const adviceBox = document.getElementById('calcAdviceBox');
  if (!overallPass) {
    adviceBox.innerHTML = '<strong>Saran Strategi:</strong> Pastikan seluruh syarat ambang batas terpenuhi terlebih dahulu. Di formasi umum, gagal di satu subtes saja langsung menggugurkan meskipun skor total tinggi.';
  } else if (total < personalTarget) {
    adviceBox.innerHTML = '<strong>Saran Strategi:</strong> Ambang batas sudah terpenuhi. Namun, kelanjutan ke tahap SKB ditentukan peringkat 3× formasi dibanding peserta lain, sehingga tingkatkan latihan TIU & TKP untuk mengejar target pribadi.';
  } else {
    adviceBox.innerHTML = '<strong>Saran Strategi:</strong> Skor simulasi sudah melampaui target pribadi. Pertahankan konsistensi kecepatan ≤ 54 detik/soal di simulasi Full Marathon CAT!';
  }

  if (window.lucide) lucide.createIcons();
}

// =========================================================================
// 11. SHARED QUESTION ACTIONS (Bookmark, Speak, Copy, Notes) & EVENTS
// =========================================================================
function handleSharedQuestionClick(e, reRenderCallback) {
  const bmBtn = e.target.closest('.q-bm-btn');
  if (bmBtn) {
    const id = bmBtn.getAttribute('data-q-bm');
    const idx = appState.bookmarks.indexOf(id);
    if (idx >= 0) {
      appState.bookmarks.splice(idx, 1);
      showToast('Soal dihapus dari Bookmark.');
    } else {
      appState.bookmarks.push(id);
      showToast('Soal disimpan ke Bookmark.');
    }
    savePersistedState();
    updateSmartBankBadges();
    if (typeof reRenderCallback === 'function') reRenderCallback();
    return;
  }

  const speakBtn = e.target.closest('.q-speak-btn');
  if (speakBtn) {
    const id = speakBtn.getAttribute('data-q-speak');
    const q = QUESTION_BANK.find((item) => item.id === id);
    if (q) speakText(`${q.text}. Pembahasan: ${q.explanation}`, `question:${q.id}`);
    return;
  }

  const copyBtn = e.target.closest('.q-copy-btn');
  if (copyBtn) {
    const id = copyBtn.getAttribute('data-q-copy');
    const q = QUESTION_BANK.find((item) => item.id === id);
    if (q) copyTextToClipboard(formatQuestionForCopy(q));
    return;
  }

  const revBtn = e.target.closest('.reveal-single-btn');
  if (revBtn) {
    const id = revBtn.getAttribute('data-reveal-id');
    appState.expRevealedIds[id] = true;
    renderExplorer();
  }
}

function bindEvents() {
  // Comfort controls: Segmented Tema (Terang | Gelap) & Segmented Ukuran Teks (A | A+ | A++)
  const themeGroup = document.getElementById('themeSegmentedGroup');
  if (themeGroup) {
    themeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-theme-opt]');
      if (!btn) return;
      const nextDark = btn.getAttribute('data-theme-opt') === 'dark';
      if (Boolean(appState.prefs.darkMode) === nextDark) return;
      appState.prefs.darkMode = nextDark;
      savePersistedState();
      applyPreferences();
      if (appState.currentView === 'dashboard') renderDashboard();
    });
  }

  const fontGroup = document.getElementById('fontScaleGroup');
  if (fontGroup) {
    fontGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-font-scale]');
      if (!btn) return;
      const nextScale = Number(btn.getAttribute('data-font-scale')) || 0;
      appState.prefs.fontScale = nextScale;
      savePersistedState();
      applyPreferences();
      const labels = ['Normal', 'Besar', 'Ekstra Besar'];
      showToast(`Ukuran teks diatur ke: ${labels[appState.prefs.fontScale]}.`);
    });
  }

  // Chart Mode Toggle
  document.querySelectorAll('.chart-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.chartMode = btn.getAttribute('data-chart-mode');
      document.querySelectorAll('.chart-mode-btn').forEach((b) => {
        const active = b.getAttribute('data-chart-mode') === appState.chartMode;
        b.className = active
          ? 'chart-mode-btn px-2.5 py-1 rounded-md text-xs font-bold bg-white text-slate-900 shadow-xs'
          : 'chart-mode-btn px-2.5 py-1 rounded-md text-xs font-semibold text-slate-600';
      });
      renderDashboard();
    });
  });

  // Local Backup Export / Import (tervalidasi, batas ukuran 10 MiB, pratinjau sebelum menimpa)
  function validateBackupPayload(raw) {
    return validateBackupPayloadCore(raw, {
      defaultPrefs: appState.prefs,
      maxHistoryItems: MAX_HISTORY_ITEMS
    });
  }

  function formatBackupByteSize(bytes) {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  function exportBackupData() {
    syncUnderstoodArrayFromMastery();
    const dataStr = JSON.stringify({
      app: 'SiapASN',
      version: 4,
      exportedAt: new Date().toISOString(),
      history: trimHistoryToLatest(appState.history, MAX_HISTORY_ITEMS),
      studiedMaterials: appState.studiedMaterials,
      masteredFlashcards: appState.masteredFlashcards,
      materialNotes: appState.materialNotes,
      questionNotes: appState.questionNotes,
      errorBank: appState.errorBank,
      bookmarks: appState.bookmarks,
      understoodQuestions: appState.understoodQuestions,
      questionMastery: appState.questionMastery || {},
      aspectStats: appState.aspectStats,
      dailyLog: appState.dailyLog,
      moduleQuizAnswers: appState.moduleQuizAnswers,
      moduleQuizOrders: appState.moduleQuizOrders,
      prefs: appState.prefs
    });
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'siapasn-progres-pribadi.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Backup progres & catatan pribadi berhasil diunduh (${formatBackupByteSize(blob.size)}).`);
  }

  function handleImportBackupFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      showToast('Ukuran file backup melebihi batas maksimal 10 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const validated = validateBackupPayload(parsed);
        const noteCount = Object.keys(validated.materialNotes).length + Object.keys(validated.questionNotes).length;
        const quizModCount = Object.keys(validated.moduleQuizAnswers || {}).length;
        const masteryEntries = Object.values(validated.questionMastery || {});
        const reviewCount = masteryEntries.filter((x) => x && x.status === 'review').length;
        const dateInfo = validated.exportedAt ? `Tanggal ekspor: ${validated.exportedAt.slice(0, 10)}. ` : '';
        const adjList = Array.isArray(validated.adjustments) ? validated.adjustments : [];
        const adjNote = adjList.length > 0
          ? ` Peringatan penyesuaian impor: ${adjList.join('; ')}.`
          : '';
        const previewText =
          `${dateInfo}Isi backup yang akan memulihkan data Anda: ` +
          `${validated.history.length} riwayat sesi, ` +
          `${validated.studiedMaterials.length} modul selesai, ` +
          `${quizModCount} kuis modul, ` +
          `${validated.masteredFlashcards.length} flashcard hafal, ` +
          `${noteCount} catatan pribadi, ` +
          `${validated.bookmarks.length} bookmark, ` +
          `${validated.understoodQuestions.length} soal sudah dipahami, ` +
          `${reviewCount} soal perlu diulang, dan ` +
          `${validated.errorBank.length} bank kesalahan.${adjNote} ` +
          `Progres belajar saat ini akan ditimpa. Lanjutkan?`;

        if (typeof toggleSettingsPopover === 'function') toggleSettingsPopover(false);
        openModal({
          title: 'Pratinjau & Konfirmasi Impor Backup',
          body: previewText,
          confirmText: 'Pulihkan Backup',
          onConfirm: () => {
            const previousLoadIssue = storageLoadIssue;
            storageLoadIssue = null; // Pemulihan disetujui secara eksplisit.
            appState.history = validated.history;
            appState.studiedMaterials = validated.studiedMaterials;
            appState.masteredFlashcards = validated.masteredFlashcards;
            appState.materialNotes = validated.materialNotes;
            appState.questionNotes = validated.questionNotes;
            appState.errorBank = validated.errorBank;
            appState.bookmarks = validated.bookmarks;
            appState.questionMastery = validated.questionMastery || {};
            syncUnderstoodArrayFromMastery();
            appState.aspectStats = validated.aspectStats;
            appState.dailyLog = validated.dailyLog || {};
            appState.moduleQuizAnswers = validated.moduleQuizAnswers || {};
            appState.moduleQuizOrders = validated.moduleQuizOrders || {};
            Object.keys(moduleQuizShuffleCache).forEach((k) => delete moduleQuizShuffleCache[k]);
            appState.prefs = validated.prefs;
            const savedOk = savePersistedState();
            if (!savedOk) storageLoadIssue = previousLoadIssue || { key: STORAGE_KEY, type: 'gagal menyimpan hasil impor' };
            updateStorageIssueNotice();
            applyPreferences();
            renderDashboard();
            updateSmartBankBadges();
            renderCatPackageProgress();
            updateCalculator();
            if (appState.currentView === 'explorer') {
              renderExplorer();
            }
            if (appState.currentView === 'materials') {
              if (appState.activeModuleId) renderModuleReader(appState.activeModuleId);
              else { renderMaterials(); renderLearningPath(); }
            }
            if (savedOk) {
              showToast(adjList.length > 0
                ? `Backup dipulihkan dengan penyesuaian: ${adjList.join('; ')}.`
                : 'Backup progres & catatan berhasil dipulihkan!');
            }
          }
        });
      } catch (err) {
        showToast(`File backup tidak valid: ${err && err.message ? err.message : 'Pastikan format JSON dari SiapASN.'}`);
      }
      e.target.value = '';
    };
    reader.onerror = () => {
      showToast('Gagal membaca file backup.');
      e.target.value = '';
    };
    reader.readAsText(file);
  }

  document.getElementById('retrySaveResultBtn')?.addEventListener('click', () => {
    const { savedOk } = finalizeSessionSave({
      saveState: () => savePersistedState(),
      clearActive: () => clearActiveSession()
    });
    appState.lastSaveFailed = !savedOk;
    renderSaveFailureBanner(!savedOk);
    if (savedOk) {
      showToast('Hasil simulasi berhasil disimpan ke penyimpanan lokal.');
    } else {
      showToast('Penyimpanan masih gagal. Gunakan Unduh Backup Darurat (.json) agar hasil tidak hilang.');
    }
  });
  document.getElementById('emergencyBackupBtn')?.addEventListener('click', () => {
    exportBackupData();
  });

  document.getElementById('settingsExportBackupBtn')?.addEventListener('click', exportBackupData);
  document.getElementById('settingsImportBackupInput')?.addEventListener('change', handleImportBackupFile);

  // Nav & Hero buttons
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.getAttribute('data-nav')));
  });
  document.getElementById('brandHomeBtn')?.addEventListener('click', () => switchView('dashboard'));
  document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
    const mobileNav = document.getElementById('mobileNav');
    const menuBtn = document.getElementById('mobileMenuBtn');
    if (!mobileNav) return;
    if (isOverlayVisible(mobileNav)) {
      animateOverlayClose(mobileNav, 160);
      menuBtn?.setAttribute('aria-expanded', 'false');
    } else {
      animateOverlayOpen(mobileNav);
      menuBtn?.setAttribute('aria-expanded', 'true');
    }
  });

  document.getElementById('resumeCatHeaderBtn')?.addEventListener('click', () => {
    resumeActiveSessionDirectly();
  });
  // Beranda Overhauled CTAs & Interactive Tabs
  const heroStartCatBtn = document.getElementById('heroStartCatBtn');
  if (heroStartCatBtn) {
    heroStartCatBtn.addEventListener('click', () => {
      switchView('practice');
      showPracticeSubView('setup');
      setPracticeSetupTab('tryout');
    });
  }
  const heroOpenMaterialsBtn = document.getElementById('heroOpenMaterialsBtn');
  if (heroOpenMaterialsBtn) {
    heroOpenMaterialsBtn.addEventListener('click', () => {
      appState.materialTab = 'modul';
      appState.modulSubMode = 'path';
      appState.materialMode = 'path';
      appState.activeModuleId = null;
      switchView('materials');
    });
  }
  const homeEditTargetBtn = document.getElementById('homeEditTargetBtn');
  if (homeEditTargetBtn) {
    homeEditTargetBtn.addEventListener('click', () => switchView('calculator'));
  }
  const homeOpenPackagesBtn = document.getElementById('homeOpenPackagesBtn');
  if (homeOpenPackagesBtn) {
    homeOpenPackagesBtn.addEventListener('click', () => {
      switchView('practice');
      showPracticeSubView('setup');
      setPracticeSetupTab('tryout');
    });
  }

  // Peta Kelemahan Sub-Materi Tabs & Actions
  const weakTabsEl = document.getElementById('weaknessSubtestTabs');
  if (weakTabsEl) {
    weakTabsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.weak-tab-btn');
      if (!btn) return;
      appState.activeWeaknessSubtest = btn.getAttribute('data-weak-sub') || 'TWK';
      renderWeaknessDiagnostics();
    });
  }
  const weakBoxEl = document.getElementById('weaknessAnalysisBox');
  if (weakBoxEl) {
    weakBoxEl.addEventListener('click', (e) => {
      const drillBtn = e.target.closest('.drill-subtest-btn');
      if (drillBtn) {
        const sub = drillBtn.getAttribute('data-drill-subtest');
        const topic = drillBtn.getAttribute('data-drill-topic');
        startSession('practice', sub, { topic, level: 'ALL', count: 'ALL' });
        return;
      }
      const expBtn = e.target.closest('.weak-explore-btn');
      if (expBtn) {
        const sub = expBtn.getAttribute('data-exp-subtest') || 'ALL';
        const topic = expBtn.getAttribute('data-exp-topic') || '';
        appState.expSub = sub;
        appState.expStatus = 'ALL';
        appState.expTiuGroup = 'ALL';
        appState.expTopic = 'ALL';
        appState.expQuery = topic;
        const searchEl = document.getElementById('explorerSearchInput');
        if (searchEl) searchEl.value = topic;
        document.querySelectorAll('#explorerSubtestTabs .exp-sub-btn').forEach((b) => {
          const active = b.getAttribute('data-exp-sub') === sub;
          b.className = active
            ? 'exp-sub-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white'
            : 'exp-sub-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200';
        });
        document.querySelectorAll('#explorerStatusTabs .exp-status-btn').forEach((b) => {
          b.classList.remove('is-active');
          b.setAttribute('aria-pressed', 'false');
        });
        switchView('explorer');
      }
    });
  }
  const drillErrorsQuickBtn = document.getElementById('drillErrorsQuickBtn');
  if (drillErrorsQuickBtn) {
    drillErrorsQuickBtn.addEventListener('click', () => {
      startSession('practice', 'ALL', { special: 'errors' });
    });
  }

  // Kisi-Kisi Resmi 2026 Tabs & Latih Topik Buttons
  const kisiTabsEl = document.getElementById('kisiSubtestTabs');
  const KISI_TABS = ['TWK', 'TIU', 'TKP'];
  if (kisiTabsEl) {
    kisiTabsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.kisi-tab-btn');
      if (!btn) return;
      appState.activeKisiTab = btn.getAttribute('data-kisi-tab') || 'TWK';
      renderKisiKisiBlock();
    });
    kisiTabsEl.addEventListener('keydown', (e) => {
      const curIdx = KISI_TABS.indexOf(appState.activeKisiTab || 'TWK');
      if (curIdx < 0) return;
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % KISI_TABS.length;
      else if (e.key === 'ArrowLeft') nextIdx = (curIdx - 1 + KISI_TABS.length) % KISI_TABS.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = KISI_TABS.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        appState.activeKisiTab = KISI_TABS[nextIdx];
        renderKisiKisiBlock({ focusTab: true });
      }
    });
  }
  const kisiContentEl = document.getElementById('kisiKisiContent');
  if (kisiContentEl) {
    kisiContentEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.kisi-drill-btn');
      if (!btn) return;
      const sub = btn.getAttribute('data-kisi-sub') || 'ALL';
      const topic = btn.getAttribute('data-kisi-topic') || 'ALL';
      startSession('practice', sub, { topic, level: 'ALL', count: 'ALL' });
    });
  }

  // History Filter Tabs, Pagination (+5 / Semua), and Delete Single Session
  document.getElementById('historyFilterTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.hist-filter-btn');
    if (!btn) return;
    appState.historyFilter = btn.getAttribute('data-hist-filter') || 'ALL';
    appState.historyLimit = 5;
    renderHistorySection();
    if (window.lucide) lucide.createIcons();
  });

  document.getElementById('historyList')?.addEventListener('click', (e) => {
    if (e.target.closest('#histShowMoreBtn')) {
      appState.historyLimit = (Number(appState.historyLimit) || 5) + 5;
      renderHistorySection();
      if (window.lucide) lucide.createIcons();
      return;
    }
    if (e.target.closest('#histShowAllBtn')) {
      appState.historyLimit = Math.max(appState.history.length, 500);
      renderHistorySection();
      if (window.lucide) lucide.createIcons();
      return;
    }
    const viewBtn = e.target.closest('.hist-view-btn');
    if (viewBtn) {
      const idx = Number(viewBtn.getAttribute('data-view-hist-idx'));
      if (Number.isInteger(idx) && idx >= 0 && idx < appState.history.length) {
        openHistoryResultView(idx);
      }
      return;
    }
    const delBtn = e.target.closest('.hist-del-btn');
    if (delBtn) {
      const idx = Number(delBtn.getAttribute('data-del-hist-idx'));
      if (!Number.isInteger(idx) || idx < 0 || idx >= appState.history.length) return;
      const target = appState.history[idx];
      openModal({
        title: 'Hapus 1 Riwayat Sesi?',
        body: `Sesi "${target.label || 'Latihan'}" (${formatCompactHistoryDate(target.dateLabel)}) akan dihapus dari riwayat. Sesi lain tetap aman.`,
        confirmText: 'Hapus Sesi',
        danger: true,
        onConfirm: () => {
          appState.history.splice(idx, 1);
          savePersistedState();
          renderDashboard();
          renderCatPackageProgress();
          updateCalculator();
          showToast('1 riwayat sesi berhasil dihapus.');
        }
      });
    }
  });

  // Reset Progres (Tersentralisasi di Modal Setelan dengan Peringatan Backup)
  function promptResetAllProgress() {
    if (typeof toggleSettingsPopover === 'function') toggleSettingsPopover(false);
    openModal({
      title: 'Reset Semua Progres Belajar?',
      body: 'Seluruh riwayat sesi, status penguasaan soal, bank kesalahan, bookmark, catatan pribadi, hafalan flashcard, dan progres materi akan dihapus permanen (pengaturan tema tampilan tetap dipertahankan). Disarankan Ekspor Backup (.json) terlebih dahulu sebelum melanjutkan.',
      confirmText: 'Ya, Reset Progres',
      altText: 'Ekspor Backup Dulu',
      onAlt: () => {
        exportBackupData();
      },
      danger: true,
      onConfirm: () => {
        stopTimer();
        stopSpeechIfSpeaking();
        appState.session = null;
        resetPomodoro();
        const scratch = document.getElementById('scratchpadInput');
        if (scratch) scratch.value = '';
        document.getElementById('scratchpadBox')?.classList.add('hidden');
        document.getElementById('questionVisual')?.replaceChildren();
        document.getElementById('optionsContainer')?.replaceChildren();
        showPracticeSubView('setup');
        appState.history = [];
        appState.historyFilter = 'ALL';
        appState.historyLimit = 5;
        appState.studiedMaterials = [];
        appState.masteredFlashcards = [];
        appState.materialNotes = {};
        appState.questionNotes = {};
        appState.errorBank = [];
        appState.bookmarks = [];
        appState.questionMastery = {};
        appState.understoodQuestions = [];
        appState.aspectStats = {};
        appState.dailyLog = {};
        appState.moduleQuizAnswers = {};
        appState.moduleQuizOrders = {};
        appState.prefs.targetScore = 400;
        appState.prefs.guideSeenOnce = false;
        appState.prefs.alwaysShowGuide = true;
        delete appState.prefs.quickStartDismissed;
        const targetInp = document.getElementById('calcPersonalTarget');
        if (targetInp) targetInp.value = '400';
        Object.keys(moduleQuizShuffleCache).forEach((k) => delete moduleQuizShuffleCache[k]);
        const previousLoadIssue = storageLoadIssue;
        const removedActive = clearActiveSession();
        const removedMastery = safeStorageRemove(QUESTION_MASTERY_KEY);
        const removedV2 = safeStorageRemove('siapasn_cpns_2026_v2');
        const removedV3 = safeStorageRemove('siapasn_cpns_2026_v3');
        storageLoadIssue = null; // Reset disetujui secara eksplisit.
        const savedOk = savePersistedState();
        const resetOk = removedActive && removedMastery && removedV2 && removedV3 && savedOk;
        if (!resetOk) storageLoadIssue = previousLoadIssue || { key: STORAGE_KEY, type: 'reset penyimpanan gagal' };
        updateStorageIssueNotice();
        applyPreferences();
        renderDashboard();
        updateSmartBankBadges();
        renderCatPackageProgress();
        updateCalculator();
        if (appState.currentView === 'explorer') {
          renderExplorer();
        }
        if (appState.currentView === 'materials') {
          renderMaterials();
          renderLearningPath();
        }
        showToast(resetOk ? 'Seluruh progres belajar berhasil direset.' : 'Reset penyimpanan gagal. Data lama mungkin masih ada; periksa akses penyimpanan dan coba lagi.');
      }
    });
  }
  document.getElementById('settingsResetProgressBtn')?.addEventListener('click', promptResetAllProgress);

  document.getElementById('modalCancelBtn')?.addEventListener('click', () => {
    const fn = appState.modalCancelAction;
    closeModal();
    if (typeof fn === 'function') fn();
  });
  const modalAltBtn = document.getElementById('modalAltBtn');
  if (modalAltBtn) {
    modalAltBtn.addEventListener('click', () => {
      const fn = appState.modalAltAction;
      closeModal();
      if (typeof fn === 'function') fn();
    });
  }
  document.getElementById('modalConfirmBtn')?.addEventListener('click', () => {
    const fn = appState.modalConfirmAction;
    closeModal();
    if (typeof fn === 'function') fn();
  });

  // Tryout CAT: Direct 1-click launch for Full Marathon, Paket Acak, and 30 Regular Packages
  const catPkgGroup = document.getElementById('catPackageGroup');
  if (catPkgGroup) {
    catPkgGroup.addEventListener('click', (e) => {
      const durBtn = e.target.closest('.marathon-dur-btn');
      if (durBtn) {
        const mins = Number(durBtn.getAttribute('data-marathon-min')) === 130 ? 130 : 100;
        appState.selectedMarathonMinutes = mins;
        catPkgGroup.querySelectorAll('.marathon-dur-btn').forEach((b) => {
          const active = Number(b.getAttribute('data-marathon-min')) === mins;
          b.setAttribute('aria-pressed', String(active));
          b.classList.toggle('is-active', active);
        });
        const lbl = document.getElementById('marathonDurTitleLabel');
        if (lbl) lbl.textContent = mins === 130 ? '130 Menit (Disabilitas Netra · Formasi Khusus)' : '100 Menit';
        return;
      }

      const grpBtn = e.target.closest('.cat-pkg-group-btn');
      if (grpBtn) {
        appState.selectedCatPkgGroup = grpBtn.getAttribute('data-pkg-group') || 'ALL';
        applyCatPackageGroupFilter();
        return;
      }

      const startBtn = e.target.closest('[data-start-cat], [data-cat-pkg]');
      if (!startBtn) return;
      const pkg = startBtn.getAttribute('data-start-cat') || startBtn.getAttribute('data-cat-pkg');
      if (!pkg) return;
      appState.selectedCatPackage = pkg;
      startSession('cat', 'ALL', { pkg });
    });
  }

  // Practice setup controls (Event Delegation + Semantic State)
  const subtestGroup = document.getElementById('practiceSubtestGroup');
  if (subtestGroup) {
    subtestGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.practice-subtest-btn');
      if (!btn) return;
      appState.selectedPracticeSubtest = btn.getAttribute('data-subtest') || 'TWK';
      populateTopicDropdown();
    });
  }

  const levelGroup = document.getElementById('levelFilterGroup');
  if (levelGroup) {
    levelGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.level-filter-btn');
      if (!btn) return;
      appState.selectedLevel = btn.getAttribute('data-level') || 'ALL';
      syncCustomPracticeChips();
      updateCustomPracticeMatchCount();
    });
  }

  const topicSelect = document.getElementById('practiceTopicSelect');
  if (topicSelect) {
    topicSelect.addEventListener('change', updateCustomPracticeMatchCount);
  }
  const countSelect = document.getElementById('practiceCountSelect');
  if (countSelect) {
    countSelect.addEventListener('change', updateCustomPracticeMatchCount);
  }

  document.getElementById('startPracticeBtn')?.addEventListener('click', () => {
    const topicVal = topicSelect ? topicSelect.value : 'ALL';
    const countVal = countSelect ? countSelect.value : '10';
    startSession('practice', appState.selectedPracticeSubtest, {
      topic: topicVal,
      level: appState.selectedLevel,
      count: countVal
    });
  });
  document.getElementById('startErrorBankBtn')?.addEventListener('click', () => {
    startSession('practice', 'ALL', { special: 'errors' });
  });
  document.getElementById('startBookmarkBankBtn')?.addEventListener('click', () => {
    startSession('practice', 'ALL', { special: 'bookmarks' });
  });
  const figuralDrillBtn = document.getElementById('startFiguralDrillBtn');
  if (figuralDrillBtn) {
    figuralDrillBtn.addEventListener('click', () => {
      startSession('practice', 'TIU', { topic: 'Figural', count: 'ALL', level: 'ALL' });
    });
  }

  // Exam runner interactions
  document.getElementById('speakQuestionBtn')?.addEventListener('click', () => {
    if (!appState.session) return;
    const q = appState.session.questions[appState.session.currentIndex];
    if (q) speakText(q.text, `exam-q:${q.id}`);
  });

  document.getElementById('instantExplanation')?.addEventListener('click', (e) => {
    const sp = e.target.closest('.inline-speak-exp-btn');
    if (sp) {
      const q = QUESTION_BANK.find((item) => item.id === sp.getAttribute('data-speak-exp'));
      if (q) speakText(q.explanation, `exam-exp:${q.id}`);
      return;
    }
    const cp = e.target.closest('.inline-copy-q-btn');
    if (cp) {
      const q = findDisplayedQuestion(cp.getAttribute('data-copy-q'));
      if (q) {
        pulseButtonIcon(cp);
        copyTextToClipboard(formatQuestionForCopy(q));
      }
    }
  });

  const optionsContainerEl = document.getElementById('optionsContainer');
  optionsContainerEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('.option-btn');
    if (!btn || !appState.session || appState.session.finished) return;
    if (checkActiveCatDeadline()) return;
    const s = appState.session;
    const q = s.questions[s.currentIndex];
    // Kunci jawaban setelah 1x pilih khusus Mode Belajar (pembahasan instan)
    if (s.mode === 'practice' && s.answers[q.id] !== undefined) return;
    const optIdx = Number(btn.getAttribute('data-option-idx'));
    s.answers[q.id] = optIdx;
    renderCurrentQuestion();
    renderQuestionGrid();
    saveActiveSession({ silent: true });
    // UX-08: Pulihkan fokus keyboard ke tombol opsi terpilih
    const activeOptBtn = document.querySelector(`#optionsContainer .option-btn[data-option-idx="${optIdx}"]`);
    if (activeOptBtn && !activeOptBtn.disabled) activeOptBtn.focus({ preventScroll: true });
  });

  // A11Y-03: Navigasi keyboard standar WAI-ARIA radiogroup (Arrow/Home/End) pada opsi jawaban CAT
  optionsContainerEl?.addEventListener('keydown', (e) => {
    const btn = e.target.closest('.option-btn[role="radio"]');
    if (!btn || !appState.session || appState.session.finished) return;
    const isNext = e.key === 'ArrowDown' || e.key === 'ArrowRight';
    const isPrev = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
    const isHome = e.key === 'Home';
    const isEnd = e.key === 'End';
    if (!isNext && !isPrev && !isHome && !isEnd) return;

    e.preventDefault();
    e.stopPropagation();

    const btns = Array.from(optionsContainerEl.querySelectorAll('.option-btn[role="radio"]'));
    if (!btns.length) return;
    const curIdx = btns.indexOf(btn);
    if (curIdx < 0) return;

    const nextIdx = isNext
      ? (curIdx + 1) % btns.length
      : isPrev
        ? (curIdx - 1 + btns.length) % btns.length
        : isHome
          ? 0
          : btns.length - 1;

    const s = appState.session;
    const q = s.questions[s.currentIndex];
    const isLocked = s.mode === 'practice' && s.answers[q.id] !== undefined;
    if (!isLocked) {
      if (checkActiveCatDeadline()) return;
      s.answers[q.id] = nextIdx;
      renderCurrentQuestion();
      renderQuestionGrid();
      saveActiveSession({ silent: true });
      const activeOptBtn = optionsContainerEl.querySelector(`.option-btn[data-option-idx="${nextIdx}"]`);
      if (activeOptBtn && !activeOptBtn.disabled) activeOptBtn.focus({ preventScroll: true });
    } else {
      btns.forEach((b, i) => b.setAttribute('tabindex', i === nextIdx ? '0' : '-1'));
      if (!btns[nextIdx].disabled) btns[nextIdx].focus({ preventScroll: true });
    }
  });

  document.getElementById('questionGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.q-jump-btn');
    if (!btn || !appState.session) return;
    navigateToQuestion(Number(btn.getAttribute('data-q-jump')));
  });

  document.getElementById('mobileQuestionDrawerBtn')?.addEventListener('click', () => {
    toggleMobileQuestionDrawer();
  });
  document.getElementById('closeMobileQDrawerBtn')?.addEventListener('click', () => {
    toggleMobileQuestionDrawer(false, { restoreFocus: true });
  });
  document.getElementById('mobileQuestionGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.q-jump-btn');
    if (!btn || !appState.session) return;
    navigateToQuestion(Number(btn.getAttribute('data-q-jump')));
    toggleMobileQuestionDrawer(false);
  });
  ['mobileQFilterGroup', 'desktopQFilterGroup'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', (e) => {
      const btn = e.target.closest('.q-nav-filter-btn');
      if (!btn) return;
      appState.qNavFilter = btn.getAttribute('data-q-nav-filter') || 'ALL';
      renderQuestionGrid();
    });
  });

  document.getElementById('bookmarkQuestionBtn')?.addEventListener('click', () => {
    if (!appState.session) return;
    const q = appState.session.questions[appState.session.currentIndex];
    const idx = appState.bookmarks.indexOf(q.id);
    if (idx >= 0) {
      appState.bookmarks.splice(idx, 1);
      showToast('Soal dihapus dari Bookmark.');
    } else {
      appState.bookmarks.push(q.id);
      showToast('Soal disimpan ke Bookmark.');
    }
    savePersistedState();
    updateSmartBankBadges();
    renderCurrentQuestion();
    pulseButtonIcon(document.getElementById('bookmarkQuestionBtn'));
  });

  document.getElementById('flagQuestionBtn')?.addEventListener('click', () => {
    if (!appState.session || appState.session.finished) return;
    if (checkActiveCatDeadline()) return;
    const q = appState.session.questions[appState.session.currentIndex];
    appState.session.flagged[q.id] = !appState.session.flagged[q.id];
    renderCurrentQuestion();
    renderQuestionGrid();
    saveActiveSession({ silent: true });
    pulseButtonIcon(document.getElementById('flagQuestionBtn'));
  });

  document.getElementById('prevQuestionBtn')?.addEventListener('click', () => {
    if (!appState.session || appState.session.currentIndex <= 0) return;
    navigateToQuestion(appState.session.currentIndex - 1);
  });

  document.getElementById('nextQuestionBtn')?.addEventListener('click', () => {
    if (!appState.session) return;
    if (appState.session.currentIndex < appState.session.questions.length - 1) {
      navigateToQuestion(appState.session.currentIndex + 1);
    } else {
      confirmFinishExam();
    }
  });

  document.getElementById('finishExamBtn')?.addEventListener('click', confirmFinishExam);

  document.getElementById('exitExamBtn')?.addEventListener('click', () => {
    openModal({
      title: 'Batalkan Sesi Ini?',
      body: 'Anda akan kembali ke menu pilihan simulasi dan progres sesi saat ini tidak disimpan.',
      confirmText: 'Ya, Kembali',
      danger: true,
      onConfirm: () => {
        stopTimer();
        stopSpeechIfSpeaking();
        clearActiveSession();
        appState.session = null;
        showPracticeSubView('setup');
      }
    });
  });

  // Results actions + Diagnosis Personal CTAs + Consistent Top Back Bar
  document.getElementById('backToDashboardFromResultBtn')?.addEventListener('click', () => {
    stopSpeechIfSpeaking();
    const fromHist = Boolean(appState.session && appState.session.fromHistory);
    appState.session = null;
    updateSmartBankBadges();
    if (fromHist) {
      switchView('dashboard');
    } else {
      showPracticeSubView('setup');
    }
  });
  document.getElementById('resultDiagnosisCard')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-diag-action]');
    if (!btn) return;
    const act = btn.getAttribute('data-diag-action');
    if (act === 'retry' && appState.session) {
      const { mode, subtest, customOptions } = appState.session;
      startSession(mode, subtest, customOptions);
    } else if (act === 'review_all' || act === 'review_wrong') {
      appState.reviewFilter = act === 'review_wrong' ? 'wrong' : 'all';
      updateReviewFilterButtons();
      renderReviewList();
      document.getElementById('resultReviewSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (act === 'drill_weakest') {
      const sub = btn.getAttribute('data-diag-sub') || 'ALL';
      const aspect = btn.getAttribute('data-diag-aspect') || 'ALL';
      startSession('practice', sub, { topic: aspect, level: 'ALL', count: '10', prioritizeUnmastered: true });
    } else if (act === 'open_module') {
      const modId = btn.getAttribute('data-diag-mod');
      switchView('materials');
      if (modId) {
        setMaterialMode('path');
        openModuleReader(modId);
      }
    } else if (act === 'next_pkg') {
      const pkg = btn.getAttribute('data-diag-pkg') || 'paket1';
      startSession('cat', 'ALL', { pkg });
    } else if (act === 'marathon') {
      startSession('cat', 'ALL', { pkg: 'marathon' });
    }
  });
  document.getElementById('retrySessionBtn')?.addEventListener('click', () => {
    if (!appState.session) return;
    const { mode, subtest, customOptions } = appState.session;
    startSession(mode, subtest, customOptions);
  });
  document.getElementById('backToSetupBtn')?.addEventListener('click', () => {
    appState.session = null;
    updateSmartBankBadges();
    showPracticeSubView('setup');
  });
  document.querySelectorAll('.review-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.reviewFilter = btn.getAttribute('data-review-filter');
      updateReviewFilterButtons();
      renderReviewList();
    });
  });
  // Live-sync personal notes to print-static containers as the user types
  function syncSingleNotePrint(inp) {
    const wrap = inp.closest('.q-note-wrap');
    if (!wrap) return;
    const trimmed = (inp.value || '').trim();
    wrap.classList.toggle('has-note', Boolean(trimmed));
    const txt = wrap.querySelector('.q-note-print-text');
    if (txt) txt.textContent = trimmed;
  }

  document.getElementById('reviewList')?.addEventListener('click', (e) => handleSharedQuestionClick(e, renderReviewList));
  document.getElementById('reviewList')?.addEventListener('input', (e) => {
    const inp = e.target.closest('.q-note-input');
    if (!inp) return;
    appState.questionNotes[inp.getAttribute('data-q-note')] = inp.value.slice(0, 5000);
    syncSingleNotePrint(inp);
    savePersistedState();
  });

  // Explorer events
  document.getElementById('explorerToggleRevealAllBtn')?.addEventListener('click', () => {
    appState.expActiveRecall = !appState.expActiveRecall;
    appState.expRevealedIds = {};
    renderExplorer();
  });
  // Explorer Subtes Underline Tab Bar
  const expSubTabs = document.getElementById('explorerSubtestTabs');
  if (expSubTabs) {
    expSubTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.exp-sub-btn');
      if (!btn) return;
      appState.expSub = btn.getAttribute('data-exp-sub') || 'ALL';
      appState.expTiuGroup = 'ALL';
      appState.expTopic = 'ALL';
      appState.expLimit = appState.expPageSize;
      expSubTabs.querySelectorAll('.exp-sub-btn').forEach((b) => {
        const active = b.getAttribute('data-exp-sub') === appState.expSub;
        b.classList.toggle('mat-underline-tab-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderExplorer();
    });
  }
  // Explorer Contextual Topic Sub-Chips (TWK / TIU 2-level / TKP)
  const expTopicBar = document.getElementById('explorerTopicBar');
  if (expTopicBar) {
    expTopicBar.addEventListener('click', (e) => {
      const tiuGrpBtn = e.target.closest('[data-exp-tiu-group]');
      if (tiuGrpBtn) {
        appState.expTiuGroup = tiuGrpBtn.getAttribute('data-exp-tiu-group') || 'ALL';
        appState.expTopic = 'ALL';
        appState.expLimit = appState.expPageSize;
        renderExplorer();
        return;
      }
      const topicBtn = e.target.closest('[data-exp-topic]');
      if (topicBtn) {
        appState.expTopic = topicBtn.getAttribute('data-exp-topic') || 'ALL';
        appState.expLimit = appState.expPageSize;
        renderExplorer();
      }
    });
  }
  // Explorer Mastery Status Filter Chips (Semua | Perlu Diulang | Sudah Dipahami | Belum Dikerjakan)
  const expMasteryTabs = document.getElementById('explorerMasteryTabs');
  if (expMasteryTabs) {
    expMasteryTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.exp-mastery-btn');
      if (!btn) return;
      appState.expMastery = btn.getAttribute('data-exp-mastery') || 'ALL';
      appState.expLimit = appState.expPageSize;
      renderExplorer();
    });
  }
  // Explorer Quick Special Filter Chips (toggleable: click active chip again to reset to ALL)
  const expStatusTabs = document.getElementById('explorerStatusTabs');
  if (expStatusTabs) {
    expStatusTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.exp-status-btn');
      if (!btn) return;
      const val = btn.getAttribute('data-exp-status') || 'ALL';
      appState.expStatus = appState.expStatus === val ? 'ALL' : val;
      appState.expLimit = appState.expPageSize;
      expStatusTabs.querySelectorAll('.exp-status-btn').forEach((b) => {
        const active = b.getAttribute('data-exp-status') === appState.expStatus;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      renderExplorer();
    });
  }
  document.getElementById('explorerSearchInput')?.addEventListener('input', (e) => {
    appState.expQuery = e.target.value;
    appState.expLimit = appState.expPageSize;
    if (expSearchDebounceTimer) {
      clearTimeout(expSearchDebounceTimer);
      expSearchDebounceTimer = null;
    }
    if (!appState.expQuery.trim()) {
      renderExplorer();
      return;
    }
    expSearchDebounceTimer = setTimeout(() => {
      expSearchDebounceTimer = null;
      renderExplorer();
    }, 180);
  });
  const expBanner = document.getElementById('explorerContextBanner');
  if (expBanner) {
    expBanner.addEventListener('click', (e) => {
      if (e.target.closest('#expBannerDrillErrorsBtn')) {
        startSession('practice', 'ALL', { special: 'errors' });
      }
    });
  }
  const expLoadMoreBtn = document.getElementById('explorerLoadMoreBtn');
  if (expLoadMoreBtn) {
    expLoadMoreBtn.addEventListener('click', () => loadMoreExplorerBatch());
  }
  document.getElementById('explorerList')?.addEventListener('click', (e) => {
    const understoodBtn = e.target.closest('.q-understood-btn');
    if (understoodBtn) {
      const qid = understoodBtn.getAttribute('data-q-understood');
      const cur = appState.questionMastery && appState.questionMastery[qid];
      const targetStatus = cur && cur.status === 'understood' ? 'review' : 'understood';
      const nowUnderstood = targetStatus === 'understood';
      appState.questionMastery = applyManualMasteryOverride(appState.questionMastery, qid, targetStatus, Date.now());
      syncUnderstoodArrayFromMastery();
      let removedFromErr = false;
      if (nowUnderstood) {
        const errIdx = appState.errorBank.indexOf(qid);
        if (errIdx !== -1) {
          appState.errorBank.splice(errIdx, 1);
          removedFromErr = true;
        }
      }
      savePersistedState();
      updateExplorerProgressAndCounts();
      if (removedFromErr) updateSmartBankBadges();
      if (appState.expMastery !== 'ALL' || (removedFromErr && appState.expStatus === 'ERROR')) {
        renderExplorer();
      } else {
        understoodBtn.setAttribute('aria-pressed', String(nowUnderstood));
        understoodBtn.classList.toggle('is-understood', nowUnderstood);
        understoodBtn.innerHTML = `<i data-lucide="${nowUnderstood ? 'rotate-cw' : 'check-circle-2'}" class="w-3.5 h-3.5 shrink-0"></i><span>${nowUnderstood ? 'Tandai Perlu Diulang' : 'Tandai Sudah Dipahami'}</span>`;
        const card = understoodBtn.closest('article');
        if (card) {
          card.classList.toggle('is-understood-card', nowUnderstood);
          card.classList.toggle('is-review-card', !nowUnderstood);
          card.classList.toggle('border-emerald-200', nowUnderstood);
          card.classList.toggle('border-rose-200', !nowUnderstood);
          card.classList.remove('border-slate-200');
          const badgeMeta = getMasteryBadgeMeta(appState.questionMastery[qid]);
          let badgeEl = card.querySelector('[data-mastery-badge]');
          if (badgeMeta) {
            if (!badgeEl) {
              badgeEl = document.createElement('span');
              badgeEl.setAttribute('data-mastery-badge', '');
              const metaRow = card.querySelector('.exp-card-meta');
              if (metaRow) {
                const sourceSpan = metaRow.querySelector('.text-slate-400');
                if (sourceSpan) metaRow.insertBefore(badgeEl, sourceSpan);
                else metaRow.appendChild(badgeEl);
              }
            }
            badgeEl.className = badgeMeta.cls;
            badgeEl.textContent = badgeMeta.text;
          } else if (badgeEl) {
            badgeEl.remove();
          }
        }
        if (window.lucide) lucide.createIcons();
        pulseButtonIcon(understoodBtn);
      }
      showToast(
        nowUnderstood
          ? (removedFromErr ? 'Ditandai Sudah Dipahami & dihapus dari daftar Pernah Salah.' : 'Ditandai Sudah Dipahami.')
          : 'Ditandai Perlu Diulang.'
      );
      return;
    }
    handleSharedQuestionClick(e, renderExplorer);
  });

  // Floating Back-to-Top Button + Explorer Infinite-Scroll Guard
  const backToTopBtn = document.getElementById('backToTopBtn');
  let backTopVisible = false;
  window.addEventListener('scroll', () => {
    if (backToTopBtn) {
      const shouldShow = window.scrollY > 480;
      if (shouldShow !== backTopVisible) {
        backTopVisible = shouldShow;
        if (shouldShow) animateOverlayOpen(backToTopBtn);
        else animateOverlayClose(backToTopBtn, 180);
      }
    }
    if (appState.currentView === 'explorer' && !appState.expLoadingMore) {
      const sentinel = document.getElementById('explorerSentinel');
      if (sentinel && !sentinel.classList.contains('hidden')) {
        const rect = sentinel.getBoundingClientRect();
        if (rect.top <= window.innerHeight + 220) {
          loadMoreExplorerBatch();
        }
      }
    }
  }, { passive: true });
  if (backToTopBtn) {
    backToTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
  }
  document.getElementById('explorerList')?.addEventListener('input', (e) => {
    const inp = e.target.closest('.q-note-input');
    if (!inp) return;
    appState.questionNotes[inp.getAttribute('data-q-note')] = inp.value.slice(0, 5000);
    syncSingleNotePrint(inp);
    savePersistedState();
  });

  // Materials: 4 Sub-Tabs (Modul | Flashcard | Trik & E-Book | Kisi-Kisi) + Mode Switchers
  const matSubTabsEl = document.getElementById('materialsSubTabs');
  if (matSubTabsEl) {
    matSubTabsEl.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-mat-tab]');
      if (!tabBtn) return;
      const tab = tabBtn.getAttribute('data-mat-tab');
      if (tab === 'modul') appState.activeModuleId = null;
      setMaterialTab(tab);
    });
    matSubTabsEl.addEventListener('keydown', (e) => {
      const currentIdx = MATERIAL_TABS.indexOf(appState.materialTab || 'modul');
      if (currentIdx < 0) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setMaterialTab(MATERIAL_TABS[(currentIdx + 1) % MATERIAL_TABS.length], { focusTab: true });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setMaterialTab(MATERIAL_TABS[(currentIdx - 1 + MATERIAL_TABS.length) % MATERIAL_TABS.length], { focusTab: true });
      } else if (e.key === 'Home') {
        e.preventDefault();
        setMaterialTab(MATERIAL_TABS[0], { focusTab: true });
      } else if (e.key === 'End') {
        e.preventDefault();
        setMaterialTab(MATERIAL_TABS[MATERIAL_TABS.length - 1], { focusTab: true });
      }
    });
  }
  document.getElementById('modulModePathBtn')?.addEventListener('click', () => setModulSubMode('path'));
  document.getElementById('modulModeCatalogBtn')?.addEventListener('click', () => setModulSubMode('catalog'));
  document.getElementById('tricksModeCheatBtn')?.addEventListener('click', () => setTricksSubMode('cheat'));
  document.getElementById('tricksModeEbookBtn')?.addEventListener('click', () => setTricksSubMode('ebook'));
  document.getElementById('pomoToggleBtn')?.addEventListener('click', togglePomodoro);
  const pomoResetBtn = document.getElementById('pomoResetBtn');
  if (pomoResetBtn) {
    pomoResetBtn.addEventListener('click', () => {
      resetPomodoro();
      showToast('Timer Pomodoro direset ke 25:00.');
    });
  }
  const ttsRateSelect = document.getElementById('ttsRateSelect');
  if (ttsRateSelect) {
    ttsRateSelect.addEventListener('change', () => {
      appState.prefs.ttsRate = Number(ttsRateSelect.value) || 1;
      savePersistedState();
      showToast(`Kecepatan Baca Suara diatur ke ${appState.prefs.ttsRate}×.`);
    });
  }
  const dailyGoalSelect = document.getElementById('dailyGoalSelect');
  if (dailyGoalSelect) {
    dailyGoalSelect.addEventListener('change', () => {
      appState.prefs.dailyGoal = Number(dailyGoalSelect.value) || 15;
      savePersistedState();
      renderHomeSubtestBars(appState.history.filter((h) => getSessionKind(h) === 'full'));
      showToast(`Target harian diubah menjadi ${appState.prefs.dailyGoal} soal/hari.`);
    });
  }
  const hideTimerToggleBtn = document.getElementById('hideTimerToggleBtn');
  if (hideTimerToggleBtn) {
    hideTimerToggleBtn.addEventListener('click', () => {
      appState.prefs.hideTimer = !appState.prefs.hideTimer;
      savePersistedState();
      applyPreferences();
      showToast(appState.prefs.hideTimer
        ? 'Timer disembunyikan saat ujian (peringatan otomatis di ≤ 5 mnt).'
        : 'Hitungan mundur timer ditampilkan saat ujian.');
    });
  }
  const shuffleOptionsToggleBtn = document.getElementById('shuffleOptionsToggleBtn');
  if (shuffleOptionsToggleBtn) {
    shuffleOptionsToggleBtn.addEventListener('click', () => {
      appState.prefs.shuffleOptions = appState.prefs.shuffleOptions === false ? true : false;
      savePersistedState();
      applyPreferences();
      showToast(appState.prefs.shuffleOptions
        ? 'Urutan opsi jawaban akan diacak pada sesi berikutnya.'
        : 'Urutan opsi jawaban diatur ke urutan baku A–E pada sesi berikutnya.');
    });
  }
  const keyboardShortcutsToggleBtn = document.getElementById('keyboardShortcutsToggleBtn');
  if (keyboardShortcutsToggleBtn) {
    keyboardShortcutsToggleBtn.addEventListener('click', () => {
      appState.prefs.keyboardShortcuts = appState.prefs.keyboardShortcuts === false ? true : false;
      savePersistedState();
      applyPreferences();
      showToast(appState.prefs.keyboardShortcuts
        ? 'Pintasan keyboard (A–E, R) diaktifkan untuk layar ujian.'
        : 'Pintasan keyboard (A–E, R) dimatikan.');
    });
  }

  // UX-05: Delegasi Lightbox Zoom untuk seluruh visual SVG Figural (ikon pojok + klik langsung pada SVG)
  document.addEventListener('click', (e) => {
    const zoomBtn = e.target.closest('.figural-zoom-btn');
    if (zoomBtn) {
      const wrap = zoomBtn.closest('.figural-zoom-wrap');
      const svgEl = wrap && wrap.querySelector('svg');
      if (svgEl) openSvgLightbox(svgEl.outerHTML, zoomBtn);
      return;
    }
    const zoomSvg = e.target.closest('.figural-zoom-wrap svg');
    if (zoomSvg) {
      const wrap = zoomSvg.closest('.figural-zoom-wrap');
      const btn = wrap && wrap.querySelector('.figural-zoom-btn');
      openSvgLightbox(zoomSvg.outerHTML, btn || zoomSvg);
      return;
    }
    if (e.target.id === 'svgLightbox' || e.target.closest('#closeSvgLightboxBtn')) {
      closeSvgLightbox();
    }
  });
  // Automatic Light-Mode Print / PDF Export Management (Ctrl+P & #printCheatBtn)
  let wasDarkBeforePrint = false;
  let isPrintModeActive = false;

  function syncAllPrintNotes() {
    document.querySelectorAll('.q-note-input').forEach((inp) => syncSingleNotePrint(inp));
  }

  function syncPrintPartialNotice() {
    const noticeEl = document.getElementById('printPartialNotice');
    if (!noticeEl) return;
    if (appState.currentView === 'explorer') {
      const filtered = appState.expFilteredCache || getExplorerFilteredQuestions();
      const total = filtered.length;
      const loaded = Math.min(appState.expLimit, total);
      if (loaded < total) {
        noticeEl.textContent = `Mencetak ${loaded} dari ${total} soal (sesuai kartu yang dimuat)`;
        noticeEl.classList.remove('hidden');
        return;
      }
    }
    noticeEl.textContent = '';
    noticeEl.classList.add('hidden');
  }

  function enterPrintMode() {
    if (isPrintModeActive) return;
    isPrintModeActive = true;
    wasDarkBeforePrint = document.body.classList.contains('dark-mode');
    if (wasDarkBeforePrint) {
      document.documentElement.classList.remove('dark-mode');
      document.body.classList.remove('dark-mode');
    }
    document.body.classList.add('is-printing');
    syncAllPrintNotes();
    syncPrintPartialNotice();
    if (wasDarkBeforePrint && appState.currentView === 'dashboard') {
      const catSessions = appState.history.filter((h) => getSessionKind(h) === 'full');
      renderDashboardChart(catSessions);
    }
  }

  function exitPrintMode() {
    if (!isPrintModeActive) return;
    isPrintModeActive = false;
    document.body.classList.remove('is-printing');
    const shouldRestoreDark = wasDarkBeforePrint || Boolean(appState.prefs.darkMode);
    document.documentElement.classList.toggle('dark-mode', shouldRestoreDark);
    document.body.classList.toggle('dark-mode', shouldRestoreDark);
    if (shouldRestoreDark) {
      document.body.classList.add('dark-mode');
    }
    wasDarkBeforePrint = false;
    if (appState.currentView === 'dashboard') {
      const catSessions = appState.history.filter((h) => getSessionKind(h) === 'full');
      renderDashboardChart(catSessions);
    }
  }

  function triggerPrintWindow() {
    enterPrintMode();
    requestAnimationFrame(() => {
      window.print();
      setTimeout(() => {
        const inPrint = typeof window.matchMedia === 'function' && window.matchMedia('print').matches;
        if (!inPrint && isPrintModeActive) exitPrintMode();
      }, 300);
    });
  }

  window.addEventListener('beforeprint', enterPrintMode);
  window.addEventListener('afterprint', exitPrintMode);
  if (typeof window.matchMedia === 'function') {
    const printMql = window.matchMedia('print');
    const onPrintMediaChange = (e) => {
      if (e.matches) enterPrintMode();
      else exitPrintMode();
    };
    if (typeof printMql.addEventListener === 'function') {
      printMql.addEventListener('change', onPrintMediaChange);
    } else if (typeof printMql.addListener === 'function') {
      printMql.addListener(onPrintMediaChange);
    }
  }

  const printCheatBtn = document.getElementById('printCheatBtn');
  if (printCheatBtn) {
    printCheatBtn.addEventListener('click', () => {
      toggleSettingsPopover(false);
      if (appState.currentView === 'explorer') {
        const filtered = appState.expFilteredCache || getExplorerFilteredQuestions();
        const total = filtered.length;
        const loaded = Math.min(appState.expLimit, total);
        if (loaded < total) {
          const heavyWarn = total > 100
            ? ` Peringatan: memuat semua ${total} soal sekaligus dapat menghasilkan ratusan halaman cetak dan terasa berat pada browser HP.`
            : '';
          openModal({
            title: 'Cetak Bank Pembahasan Parsial',
            body: `Saat ini baru ${loaded} dari ${total} soal hasil filter yang dimuat di layar. Anda bisa langsung mencetak ${loaded} soal yang sudah tampil (cepat & ringan), atau memuat lalu mencetak seluruh ${total} hasil filter.${heavyWarn}`,
            altText: `Cetak ${loaded} soal yang tampil`,
            confirmText: `Muat & cetak semua ${total} soal`,
            cancelText: 'Batal',
            onAlt: () => {
              triggerPrintWindow();
            },
            onConfirm: () => {
              appState.expLimit = total;
              renderExplorer();
              triggerPrintWindow();
            }
          });
          return;
        }
      }
      triggerPrintWindow();
    });
  }
  const glossIn = document.getElementById('glossarySearchInput');
  if (glossIn) {
    glossIn.addEventListener('input', () => renderGlossary(glossIn.value));
  }
  const toggleScratch = document.getElementById('toggleScratchpadBtn');
  const scratchBox = document.getElementById('scratchpadBox');
  const clearScratch = document.getElementById('clearScratchpadBtn');
  const scratchInput = document.getElementById('scratchpadInput');
  if (toggleScratch && scratchBox) {
    toggleScratch.addEventListener('click', () => {
      scratchBox.classList.toggle('hidden');
      if (!scratchBox.classList.contains('hidden') && scratchInput) scratchInput.focus();
    });
  }
  if (clearScratch && scratchInput) {
    clearScratch.addEventListener('click', () => { scratchInput.value = ''; if (appState.session && !appState.session.finished) saveActiveSession({ silent: true }); });
  }
  if (scratchInput) scratchInput.addEventListener('input', () => {
    scratchInput.value = scratchInput.value.slice(0, 5000);
    if (appState.session && !appState.session.finished) saveActiveSession({ silent: true });
  });
  const kwBtn = document.getElementById('kwToggleBtn');
  if (kwBtn) {
    kwBtn.addEventListener('click', () => {
      appState.prefs.highlightKeywords = appState.prefs.highlightKeywords === false ? true : false;
      savePersistedState();
      updateKeywordToggleUI();
      showToast(appState.prefs.highlightKeywords ? 'Sorot Kata Kunci AKTIF pada pembahasan & trik.' : 'Sorot Kata Kunci dimatikan (teks polos).');
    });
  }
  // v10: Practice Setup 3-Tab Switcher (Full-Width Underline Tab Bar seragam dengan Materi)
  const SETUP_TABS = ['quick', 'tryout', 'custom'];
  let activePracticeSetupTab = 'quick';
  function setPracticeSetupTab(tab, { focusTab = false } = {}) {
    const resolved = SETUP_TABS.includes(tab) ? tab : 'quick';
    activePracticeSetupTab = resolved;
    SETUP_TABS.forEach((t) => {
      const pane = document.getElementById(`setup-pane-${t}`);
      if (pane) pane.classList.toggle('hidden', t !== resolved);
    });
    document.querySelectorAll('.setup-tab-btn').forEach((b) => {
      const active = b.getAttribute('data-setup-tab') === resolved;
      b.classList.toggle('mat-underline-tab-active', active);
      b.setAttribute('aria-selected', String(active));
      b.setAttribute('tabindex', active ? '0' : '-1');
      if (active && focusTab) b.focus();
    });
  }
  const practiceSetupTabsEl = document.getElementById('practiceSetupTabs');
  if (practiceSetupTabsEl) {
    practiceSetupTabsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.setup-tab-btn');
      if (!btn) return;
      setPracticeSetupTab(btn.getAttribute('data-setup-tab'));
    });
    practiceSetupTabsEl.addEventListener('keydown', (e) => {
      const curIdx = SETUP_TABS.indexOf(activePracticeSetupTab);
      if (curIdx < 0) return;
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % SETUP_TABS.length;
      else if (e.key === 'ArrowLeft') nextIdx = (curIdx - 1 + SETUP_TABS.length) % SETUP_TABS.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = SETUP_TABS.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        setPracticeSetupTab(SETUP_TABS[nextIdx], { focusTab: true });
      }
    });
  }

  const readinessBtn = document.getElementById('startReadinessBtn');
  if (readinessBtn) readinessBtn.addEventListener('click', () => startSession('cat', 'ALL', { pkg: 'readiness' }));
  const sprintQuickBtn = document.getElementById('startSprintQuickBtn');
  if (sprintQuickBtn) sprintQuickBtn.addEventListener('click', () => startSession('cat', 'ALL', { pkg: 'sprint' }));
  const dailyQuickBtn = document.getElementById('startDailyQuickBtn');
  if (dailyQuickBtn) dailyQuickBtn.addEventListener('click', () => startSession('practice', 'ALL', { topic: 'ALL', level: 'ALL', count: '5' }));
  document.querySelectorAll('.quick-sub-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sub = btn.getAttribute('data-quick-sub');
      startSession('practice', sub, { topic: 'ALL', level: 'ALL', count: '10' });
    });
  });

  // v11: Clean Settings Popover Toggle
  const settingsPopover = document.getElementById('settingsPopover');
  const openSettingsBtn = document.getElementById('openSettingsBtn');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const pomoLivePill = document.getElementById('pomoHeaderLivePill');

  function toggleSettingsPopover(forceState, { tab = 'prefs', restoreFocus = false } = {}) {
    if (!settingsPopover || !openSettingsBtn) return;
    const wasOpen = isOverlayVisible(settingsPopover);
    const willOpen = forceState !== undefined ? forceState : !wasOpen;
    if (willOpen) {
      if (isFeatureGuideOpen()) {
        closeFeatureGuideModal({ restoreFocus: false, markSeen: true });
      }
      setSettingsTab(tab);
      animateOverlayOpen(settingsPopover);
    } else {
      animateOverlayClose(settingsPopover, 160);
      if (wasOpen && restoreFocus && !isFeatureGuideOpen() && typeof openSettingsBtn.focus === 'function') {
        openSettingsBtn.focus();
      }
    }
    openSettingsBtn.setAttribute('aria-expanded', String(willOpen));
  }
  toggleSettingsPopoverGlobal = toggleSettingsPopover;

  // Setelan 2 Sub-Tab (Preferensi | Data & Backup)
  const settingsTablistEl = document.getElementById('settingsTablist');
  if (settingsTablistEl) {
    settingsTablistEl.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-settings-tab]');
      if (!tabBtn) return;
      setSettingsTab(tabBtn.getAttribute('data-settings-tab'));
    });
    settingsTablistEl.addEventListener('keydown', (e) => {
      const currentIdx = SETTINGS_TABS.indexOf(activeSettingsTab);
      if (currentIdx < 0) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSettingsTab(SETTINGS_TABS[(currentIdx + 1) % SETTINGS_TABS.length], { focusTab: true });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSettingsTab(SETTINGS_TABS[(currentIdx - 1 + SETTINGS_TABS.length) % SETTINGS_TABS.length], { focusTab: true });
      } else if (e.key === 'Home') {
        e.preventDefault();
        setSettingsTab(SETTINGS_TABS[0], { focusTab: true });
      } else if (e.key === 'End') {
        e.preventDefault();
        setSettingsTab(SETTINGS_TABS[SETTINGS_TABS.length - 1], { focusTab: true });
      }
    });
  }

  // Popup Tunggal "Alur Belajar SiapASN 2026": Event Bindings
  document.getElementById('settingsOpenGuideBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openFeatureGuideModal({ triggerEl: openSettingsBtn || e.currentTarget });
  });
  document.getElementById('footerOpenGuideBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openFeatureGuideModal({ triggerEl: e.currentTarget });
  });

  const featureGuideModalEl = document.getElementById('featureGuideModal');
  if (featureGuideModalEl) {
    featureGuideModalEl.addEventListener('click', (e) => {
      if (e.target === featureGuideModalEl) {
        closeFeatureGuideModal({ restoreFocus: true, markSeen: true });
      }
    });
  }
  document.getElementById('closeFeatureGuideBtn')?.addEventListener('click', () => {
    closeFeatureGuideModal({ restoreFocus: true, markSeen: true });
  });
  document.getElementById('fgCloseSecondaryBtn')?.addEventListener('click', () => {
    closeFeatureGuideModal({ restoreFocus: true, markSeen: true });
  });
  document.getElementById('fgAlwaysShowCheck')?.addEventListener('change', (e) => {
    setAlwaysShowGuidePref(Boolean(e.target.checked));
  });
  document.getElementById('fgOpenBackupBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openSettingsModal({ tab: 'backup' });
    requestAnimationFrame(() => {
      document.getElementById('settingsTabBtn-backup')?.focus();
    });
  });
  document.querySelectorAll('#featureGuideModal [data-fg-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetView = btn.getAttribute('data-fg-nav');
      closeFeatureGuideModal({ restoreFocus: false, markSeen: true });
      if (targetView) switchView(targetView);
    });
  });
  if (openSettingsBtn) {
    openSettingsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSettingsPopover();
    });
  }
  if (closeSettingsBtn) {
    closeSettingsBtn.addEventListener('click', () => toggleSettingsPopover(false, { restoreFocus: true }));
  }
  if (pomoLivePill) {
    pomoLivePill.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSettingsPopover(true);
    });
  }
  document.addEventListener('click', (e) => {
    if (!isOverlayVisible(settingsPopover)) return;
    if (!settingsPopover.contains(e.target) && (!openSettingsBtn || !openSettingsBtn.contains(e.target))) {
      toggleSettingsPopover(false);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOverlayVisible(settingsPopover)) {
      e.preventDefault();
      toggleSettingsPopover(false, { restoreFocus: true });
    }
  });

  // v10+: Advanced Zen Focus Mode (Hides full header/footer + Floating Pill + Shortcut Z)
  const zenBtn = document.getElementById('zenToggleBtn');
  const exitZenBtn = document.getElementById('exitZenBtn');
  const zenOpenSettingsBtn = document.getElementById('zenOpenSettingsBtn');
  const settingsAnchorParent = settingsPopover ? settingsPopover.parentElement : null;

  function setZenMode(active, { silent = false } = {}) {
    document.body.classList.toggle('zen-mode', active);
    if (zenBtn) zenBtn.setAttribute('aria-checked', String(active));
    if (settingsPopover) {
      if (active) {
        document.body.appendChild(settingsPopover);
        settingsPopover.classList.add('zen-popover-fixed');
      } else if (settingsAnchorParent) {
        settingsPopover.classList.remove('zen-popover-fixed');
        settingsAnchorParent.appendChild(settingsPopover);
      }
    }
    updatePomoUI();
    if (!silent) {
      showToast(active ? 'Mode Fokus (Zen) AKTIF — tekan Z atau klik Keluar Zen untuk kembali.' : 'Mode Fokus (Zen) dimatikan.');
    }
  }

  if (zenBtn) {
    zenBtn.addEventListener('click', () => {
      const next = !document.body.classList.contains('zen-mode');
      if (next) toggleSettingsPopover(false);
      setZenMode(next);
    });
  }
  if (exitZenBtn) {
    exitZenBtn.addEventListener('click', () => setZenMode(false));
  }
  if (zenOpenSettingsBtn) {
    zenOpenSettingsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSettingsPopover();
    });
  }
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.ctrlKey || e.metaKey || e.altKey) return;
    const modal = document.getElementById('appModal');
    if ((modal && !modal.classList.contains('hidden')) || isFeatureGuideOpen()) return;
    if (e.key && e.key.toLowerCase() === 'z' && document.body.classList.contains('zen-mode')) {
      e.preventDefault();
      setZenMode(false);
    }
  });

  const dailyBtn = document.getElementById('homeDailyChallengeBtn');
  if (dailyBtn) {
    dailyBtn.addEventListener('click', () => {
      startSession('practice', 'ALL', { topic: 'ALL', level: 'ALL', count: '5' });
    });
  }
  const ebGrid = document.getElementById('youtubeVideosGrid');
  if (ebGrid) {
    ebGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.speak-eb-btn');
      if (!btn) return;
      const ch = OFFLINE_EBOOK_CHAPTERS.find((x) => x.id === btn.getAttribute('data-speak-eb'));
      if (ch) speakText(`${ch.title}. ${ch.bullets.join('. ')}`, `ebook:${ch.id}`);
    });
  }
  document.querySelectorAll('.vid-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentVideoCat = btn.getAttribute('data-vid-cat');
      document.querySelectorAll('.vid-cat-btn').forEach((b) => {
        const active = b.getAttribute('data-vid-cat') === currentVideoCat;
        b.className = active
          ? 'vid-cat-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white'
          : 'vid-cat-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200';
      });
      renderYoutubeVideos();
    });
  });

  // Delegated events for Sequential Path & Module Reader
  document.getElementById('materials-path-pane')?.addEventListener('click', (e) => {
    const openBtn = e.target.closest('.open-module-btn');
    if (openBtn) {
      openModuleReader(openBtn.getAttribute('data-open-module'));
      return;
    }
    const launchPathCat = (catOptions) => startSession('cat', 'ALL', catOptions);
    if (e.target.closest('#pathStartPkg1Btn')) {
      launchPathCat({ pkg: 'paket1' }, 'Tryout Paket 1 (30 Soal)');
      return;
    }
    if (e.target.closest('#pathStartMarathonBtn')) {
      launchPathCat({ pkg: 'marathon', marathonMinutes: 100 }, 'Full Marathon 110 Soal (100 Menit)');
      return;
    }
    if (e.target.closest('#backToRoadmapBtn')) {
      stopSpeechIfSpeaking();
      appState.activeModuleId = null;
      syncModulPaneUI();
      return;
    }
    if (e.target.closest('#readerSpeakBtn')) {
      const m = MATERIALS_DATA.find((item) => item.id === appState.activeModuleId);
      if (m) speakText(`${m.title}. ${m.summary}. ${m.points.join('. ')}. Trik anti jebakan: ${m.tip}`, `module-reader:${m.id}`);
      return;
    }
    const optBtn = e.target.closest('.mq-opt-btn');
    if (optBtn && appState.activeModuleId) {
      const qid = optBtn.getAttribute('data-mq-qid');
      const optIdx = Number(optBtn.getAttribute('data-mq-opt'));
      if (!appState.moduleQuizAnswers[appState.activeModuleId]) {
        appState.moduleQuizAnswers[appState.activeModuleId] = {};
      }
      // Kunci jawaban kuis modul setelah 1x pilih (pembahasan langsung terbuka)
      if (appState.moduleQuizAnswers[appState.activeModuleId][qid] !== undefined) return;
      const modQs = getModuleQuizQuestions(MATERIALS_DATA.find((m) => m.id === appState.activeModuleId) || {});
      const qObj = modQs.find((x) => x.id === qid);
      // simpan indeks ASLI (sebelum diacak) agar tetap valid setelah reload
      appState.moduleQuizAnswers[appState.activeModuleId][qid] = qObj ? qObj._order[optIdx] : optIdx;
      recordDailyProgress(1);
      savePersistedState();
      renderModuleReader(appState.activeModuleId);
      return;
    }
    const mqSpeak = e.target.closest('.mq-speak-btn');
    if (mqSpeak) {
      const q = QUESTION_BANK.find((item) => item.id === mqSpeak.getAttribute('data-mq-speak'));
      if (q) speakText(`Pembahasan. ${q.explanation}`, `module-quiz:${q.id}`);
      return;
    }
    if ((e.target.closest('#resetModuleQuizBtn') || e.target.closest('#resetModuleQuizBottomBtn')) && appState.activeModuleId) {
      appState.moduleQuizAnswers[appState.activeModuleId] = {};
      resetModuleQuizShuffle(appState.activeModuleId);
      savePersistedState();
      renderModuleReader(appState.activeModuleId);
      showToast('Kuis modul direset. Silakan coba lagi!');
      return;
    }
    const moreDrill = e.target.closest('#readerMoreDrillBtn');
    if (moreDrill) {
      const cat = moreDrill.getAttribute('data-mat-drill-cat');
      const topic = moreDrill.getAttribute('data-mat-drill-topic');
      startSession('practice', cat, { topic, level: 'ALL', count: 'ALL' });
      return;
    }
    if (e.target.closest('#readerToggleDoneBtn') && appState.activeModuleId) {
      const id = appState.activeModuleId;
      const idx = appState.studiedMaterials.indexOf(id);
      if (idx >= 0) {
        appState.studiedMaterials.splice(idx, 1);
        showToast('Tanda selesai modul dibatalkan.');
      } else {
        appState.studiedMaterials.push(id);
        showToast('Modul ditandai selesai!');
      }
      savePersistedState();
      renderModuleReader(id);
      return;
    }
    const nextBtn = e.target.closest('#readerCompleteAndNextBtn');
    if (nextBtn && appState.activeModuleId) {
      const id = appState.activeModuleId;
      if (!appState.studiedMaterials.includes(id)) {
        appState.studiedMaterials.push(id);
        savePersistedState();
      }
      showToast('Modul selesai! Melanjutkan ke modul berikutnya...');
      openModuleReader(nextBtn.getAttribute('data-next-module'));
      return;
    }
    if (e.target.closest('#readerFinishAllBtn') && appState.activeModuleId) {
      const id = appState.activeModuleId;
      if (!appState.studiedMaterials.includes(id)) {
        appState.studiedMaterials.push(id);
        savePersistedState();
      }
      showToast('Selamat! Semua modul selesai. Membuka Simulasi CAT...');
      switchView('practice');
      showPracticeSubView('setup');
    }
  });

  document.getElementById('materials-path-pane')?.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'readerNoteInput' && appState.activeModuleId) {
      appState.materialNotes[appState.activeModuleId] = e.target.value.slice(0, 5000);
      savePersistedState();
    }
  });

  document.querySelectorAll('.mat-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.materialCat = btn.getAttribute('data-mat-cat');
      document.querySelectorAll('.mat-cat-btn').forEach((b) => {
        const active = b.getAttribute('data-mat-cat') === appState.materialCat;
        b.className = active
          ? 'mat-cat-btn px-3.5 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white'
          : 'mat-cat-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200';
      });
      renderMaterials();
    });
  });

  document.getElementById('materialSearchInput')?.addEventListener('input', (e) => {
    appState.materialQuery = e.target.value;
    renderMaterials();
  });

  document.getElementById('materialsGrid')?.addEventListener('click', (e) => {
    const openBtn = e.target.closest('.open-module-btn');
    if (openBtn) {
      openModuleReader(openBtn.getAttribute('data-open-module'));
      return;
    }
    const toggleBtn = e.target.closest('.toggle-studied-btn');
    if (toggleBtn) {
      const id = toggleBtn.getAttribute('data-toggle-studied');
      const idx = appState.studiedMaterials.indexOf(id);
      if (idx >= 0) {
        appState.studiedMaterials.splice(idx, 1);
      } else {
        appState.studiedMaterials.push(id);
        showToast('Materi ditandai sudah dipelajari!');
      }
      savePersistedState();
      renderMaterials();
      return;
    }
    const speakBtn = e.target.closest('.speak-mat-btn');
    if (speakBtn) {
      const m = MATERIALS_DATA.find((item) => item.id === speakBtn.getAttribute('data-speak-mat'));
      if (m) speakText(`${m.title}. ${m.summary}. ${m.points.join('. ')}. Trik cepat: ${m.tip}`, `module:${m.id}`);
      return;
    }
    const drillBtn = e.target.closest('.mat-drill-btn');
    if (drillBtn) {
      const cat = drillBtn.getAttribute('data-mat-drill-cat');
      const topic = drillBtn.getAttribute('data-mat-drill-topic');
      startSession('practice', cat, { topic, level: 'ALL', count: 'ALL' });
    }
  });

  document.getElementById('materialsGrid')?.addEventListener('input', (e) => {
    const ta = e.target.closest('.mat-note-input');
    if (!ta) return;
    appState.materialNotes[ta.getAttribute('data-mat-note')] = ta.value.slice(0, 5000);
    savePersistedState();
  });

  // Flashcards
  document.querySelectorAll('.flash-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => setFlashCategory(btn.getAttribute('data-flash-cat')));
  });
  document.getElementById('flashcardContainer')?.addEventListener('click', () => {
    appState.flashFlipped = !appState.flashFlipped;
    renderFlashcard();
  });
  document.getElementById('flashFlipBtn')?.addEventListener('click', () => {
    appState.flashFlipped = !appState.flashFlipped;
    renderFlashcard();
  });
  document.getElementById('flashPrevBtn')?.addEventListener('click', () => {
    appState.flashFlipped = false;
    appState.flashIndex = (appState.flashIndex - 1 + appState.flashDeck.length) % appState.flashDeck.length;
    renderFlashcard();
  });
  document.getElementById('flashNextBtn')?.addEventListener('click', () => {
    appState.flashFlipped = false;
    appState.flashIndex = (appState.flashIndex + 1) % appState.flashDeck.length;
    renderFlashcard();
  });
  document.getElementById('flashShuffleBtn')?.addEventListener('click', () => {
    appState.flashDeck = shuffleArray(appState.flashDeck);
    appState.flashIndex = 0;
    appState.flashFlipped = false;
    renderFlashcard();
    showToast('Urutan flashcard diacak.');
  });
  document.getElementById('flashMarkMasteredBtn')?.addEventListener('click', () => {
    if (!appState.flashDeck.length) return;
    const card = appState.flashDeck[appState.flashIndex];
    if (!appState.masteredFlashcards.includes(card.id)) {
      appState.masteredFlashcards.push(card.id);
      savePersistedState();
      showToast('Kartu ditandai sudah hafal!');
    }
    appState.flashFlipped = false;
    if (appState.flashCat === 'REVIEW') {
      setFlashCategory('REVIEW');
    } else {
      appState.flashIndex = (appState.flashIndex + 1) % appState.flashDeck.length;
      renderFlashcard();
    }
  });
  document.getElementById('flashMarkReviewBtn')?.addEventListener('click', () => {
    if (!appState.flashDeck.length) return;
    const card = appState.flashDeck[appState.flashIndex];
    const idx = appState.masteredFlashcards.indexOf(card.id);
    if (idx >= 0) {
      appState.masteredFlashcards.splice(idx, 1);
      savePersistedState();
    }
    showToast('Kartu ditandai perlu diulang.');
    appState.flashFlipped = false;
    appState.flashIndex = (appState.flashIndex + 1) % appState.flashDeck.length;
    renderFlashcard();
  });

  // Calculator + Stepper (±5) + Custom Sliders + 2-Way Sync & Adaptive Presets
  const calcFormasiEl = document.getElementById('calcFormasi');
  if (calcFormasiEl) {
    calcFormasiEl.addEventListener('change', () => updateCalculator({ formasiChanged: true }));
    calcFormasiEl.addEventListener('input', () => updateCalculator({ formasiChanged: true }));
  }
  ['calcTwkRange', 'calcTiuRange', 'calcTkpRange'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => updateCalculator());
  });
  const calcTargetInput = document.getElementById('calcPersonalTarget');
  if (calcTargetInput) {
    calcTargetInput.addEventListener('input', () => updateCalculator());
    calcTargetInput.addEventListener('change', () => updateCalculator({ clampInput: true }));
    calcTargetInput.addEventListener('blur', () => updateCalculator({ clampInput: true }));
  }
  const adjustPersonalTarget = (delta) => {
    if (!calcTargetInput) return;
    const formasi = document.getElementById('calcFormasi')?.value || 'umum';
    const minTarget = getFormasiMinTarget(formasi);
    const cur = Number(calcTargetInput.value) || Number(appState.prefs.targetScore) || 400;
    const next = Math.min(550, Math.max(minTarget, cur + delta));
    calcTargetInput.value = String(next);
    updateCalculator({ clampInput: true });
  };
  const minusTargetBtn = document.getElementById('calcTargetMinusBtn');
  const plusTargetBtn = document.getElementById('calcTargetPlusBtn');
  if (minusTargetBtn) minusTargetBtn.addEventListener('click', () => adjustPersonalTarget(-5));
  if (plusTargetBtn) plusTargetBtn.addEventListener('click', () => adjustPersonalTarget(5));

  document.getElementById('calcApplyToTargetBtn')?.addEventListener('click', () => {
    const twkScore = (Number(document.getElementById('calcTwkRange')?.value) || 0) * 5;
    const tiuScore = (Number(document.getElementById('calcTiuRange')?.value) || 0) * 5;
    const tkpScore = Number(document.getElementById('calcTkpRange')?.value) || 0;
    const nextTarget = twkScore + tiuScore + tkpScore;
    if (calcTargetInput) calcTargetInput.value = String(nextTarget);
    updateCalculator({ clampInput: true });
    renderDashboard();
    showToast(`Target Pribadi diperbarui menjadi ${appState.prefs.targetScore} / 550.`);
  });

  document.querySelectorAll('.calc-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.getAttribute('data-preset');
      const formasi = document.getElementById('calcFormasi')?.value || 'umum';
      if (preset === 'pg') {
        if (formasi === 'umum') {
          document.getElementById('calcTwkRange').value = 13;
          document.getElementById('calcTiuRange').value = 16;
          document.getElementById('calcTkpRange').value = 166;
        } else if (formasi === 'cumlaude') {
          document.getElementById('calcTwkRange').value = 13;
          document.getElementById('calcTiuRange').value = 17;
          document.getElementById('calcTkpRange').value = 161;
        } else {
          document.getElementById('calcTwkRange').value = 12;
          document.getElementById('calcTiuRange').value = 12;
          document.getElementById('calcTkpRange').value = 166;
        }
      } else if (preset === 'aman') {
        const target = Number(appState.prefs.targetScore) || 400;
        const dist = distributeTargetAcrossSliders(target, formasi);
        document.getElementById('calcTwkRange').value = dist.twk;
        document.getElementById('calcTiuRange').value = dist.tiu;
        document.getElementById('calcTkpRange').value = dist.tkp;
      } else if (preset === 'adaptive') {
        const proj = getUserTryoutProjection();
        if (proj.hasData) {
          document.getElementById('calcTwkRange').value = proj.twkCorrect;
          document.getElementById('calcTiuRange').value = proj.tiuCorrect;
          document.getElementById('calcTkpRange').value = proj.tkpScore;
          showToast(`Slider diisi dari proyeksi tryout Anda (${proj.projectedTotal} / 550).`);
        } else {
          document.getElementById('calcTwkRange').value = 20;
          document.getElementById('calcTiuRange').value = 26;
          document.getElementById('calcTkpRange').value = 190;
        }
      }
      updateCalculator();
    });
  });

  // Keyboard shortcuts for CAT runner (UX-04: hanya aktif saat layar soal terbuka, tanpa overlay/modal, dan fokus aman)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const lb = document.getElementById('svgLightbox');
      if (lb && !lb.classList.contains('hidden')) {
        e.preventDefault();
        closeSvgLightbox();
        return;
      }
      const mobDrawer = document.getElementById('mobileQuestionDrawer');
      if (mobDrawer && !mobDrawer.classList.contains('hidden')) {
        e.preventDefault();
        toggleMobileQuestionDrawer(false, { restoreFocus: true });
        return;
      }
    }
    if (appState.prefs.keyboardShortcuts === false) return;
    if (!appState.session || appState.session.finished || appState.currentView !== 'practice') return;
    const runnerHidden = document.getElementById('practice-runner')?.classList.contains('hidden');
    if (runnerHidden) return;
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;
    if ((tag === 'button' || tag === 'a') && !e.target.closest('#optionsContainer')) return;
    const modalOpen = !document.getElementById('appModal')?.classList.contains('hidden');
    const lightboxOpen = !document.getElementById('svgLightbox')?.classList.contains('hidden');
    const drawerOpen = !document.getElementById('mobileQuestionDrawer')?.classList.contains('hidden');
    const mobileNavOpen = !document.getElementById('mobileNav')?.classList.contains('hidden');
    const guideOpen = isFeatureGuideOpen();
    const settingsOpen = isOverlayVisible(settingsPopover);
    if (modalOpen || lightboxOpen || drawerOpen || mobileNavOpen || guideOpen || settingsOpen) return;

    const key = e.key.toLowerCase();
    const optMap = { a: 0, b: 1, c: 2, d: 3, e: 4, 1: 0, 2: 1, 3: 2, 4: 3, 5: 4 };
    if (key in optMap) {
      if (checkActiveCatDeadline()) return;
      const s = appState.session;
      const q = s.questions[s.currentIndex];
      // Blokir shortcut A-E/1-5 jika soal sudah dijawab di Mode Belajar (pembahasan instan)
      if (s.mode === 'practice' && s.answers[q.id] !== undefined) return;
      const optIdx = optMap[key];
      s.answers[q.id] = optIdx;
      renderCurrentQuestion();
      renderQuestionGrid();
      saveActiveSession({ silent: true });
      const activeOptBtn = document.querySelector(`#optionsContainer .option-btn[data-option-idx="${optIdx}"]`);
      if (activeOptBtn && !activeOptBtn.disabled) activeOptBtn.focus({ preventScroll: true });
    } else if (e.key === 'ArrowRight') {
      if (e.target && e.target.closest && e.target.closest('#optionsContainer')) return;
      if (appState.session.currentIndex < appState.session.questions.length - 1) {
        navigateToQuestion(appState.session.currentIndex + 1);
      }
    } else if (e.key === 'ArrowLeft') {
      if (e.target && e.target.closest && e.target.closest('#optionsContainer')) return;
      if (appState.session.currentIndex > 0) {
        navigateToQuestion(appState.session.currentIndex - 1);
      }
    } else if (key === 'r') {
      if (checkActiveCatDeadline()) return;
      const q = appState.session.questions[appState.session.currentIndex];
      appState.session.flagged[q.id] = !appState.session.flagged[q.id];
      renderCurrentQuestion();
      renderQuestionGrid();
      saveActiveSession({ silent: true });
    }
  });

  // Sinkronisasi timer berbasis timestamp saat tab kembali aktif (CAT & Pomodoro) & autosave saat ditinggalkan
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && pomoState.running) {
      syncPomodoroTimer();
    }
    if (!appState.session || appState.session.finished) return;
    if (document.hidden) {
      recordCurrentQuestionTime();
      pauseQuestionTiming();
      saveActiveSession({ silent: true });
    } else {
      if (checkActiveCatDeadline()) return;
      if (appState.currentView === 'practice') beginQuestionTiming();
      if (appState.session.mode === 'cat' && appState.currentView === 'practice') syncSessionTimer();
    }
  });
  window.addEventListener('focus', () => { checkActiveCatDeadline(); });

  window.addEventListener('pagehide', () => {
    stopSpeechIfSpeaking();
  });

  window.addEventListener('beforeunload', () => {
    if (appState.session && !appState.session.finished) {
      recordCurrentQuestionTime();
      saveActiveSession({ silent: true });
    }
  });
}

function confirmFinishExam() {
  const s = appState.session;
  if (!s) return;
  if (checkActiveCatDeadline()) return;
  const unanswered = s.questions.length - Object.keys(s.answers).length;
  const body = unanswered > 0
    ? `Masih ada ${unanswered} soal yang belum dijawab. Ingat, tidak ada pengurangan nilai untuk jawaban salah. Yakin ingin menyelesaikan sekarang?`
    : 'Seluruh soal sudah terjawab. Siap menyelesaikan sesi dan melihat analisis skor, waktu, serta pembahasan?';

  openModal({
    sessionId: s.sessionId,
    title: 'Selesaikan & Hitung Nilai?',
    body,
    confirmText: 'Selesaikan Sekarang',
    onConfirm: finishSession
  });
}

// =========================================================================
// CUSTOM ACCESSIBLE DROPDOWN (PROGRESSIVE ENHANCEMENT FOR ALL <select>)
// =========================================================================
const customSelectRegistry = new Map();
let customSelectGlobalBound = false;

function closeAllCustomSelects(exceptSelect = null) {
  customSelectRegistry.forEach((entry, sel) => {
    if (sel === exceptSelect) return;
    entry.wrap.classList.remove('is-open');
    entry.menu.classList.add('hidden');
    entry.trigger.setAttribute('aria-expanded', 'false');
    entry.focusedIndex = -1;
  });
}

function syncCustomSelect(selectEl) {
  if (!selectEl) return;
  const entry = customSelectRegistry.get(selectEl);
  if (!entry) return;
  const options = Array.from(selectEl.options);
  const selectedOpt = selectEl.selectedOptions[0] || options[0] || null;
  entry.labelEl.textContent = selectedOpt ? selectedOpt.textContent : '';
  entry.trigger.disabled = Boolean(selectEl.disabled);

  entry.menu.innerHTML = options.map((opt, idx) => {
    const isSel = opt.value === selectEl.value;
    const checkSvg = isSel
      ? '<svg class="csel-check" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg>'
      : '';
    return `<li role="option" data-csel-idx="${idx}" data-csel-val="${escapeHtml(opt.value)}" aria-selected="${String(isSel)}" class="csel-option ${isSel ? 'is-selected' : ''}"><span>${escapeHtml(opt.textContent)}</span>${checkSvg}</li>`;
  }).join('');
}

function syncAllCustomSelects() {
  customSelectRegistry.forEach((_, sel) => syncCustomSelect(sel));
}

function initCustomSelects() {
  const selects = Array.from(document.querySelectorAll('select'));
  selects.forEach((sel, idx) => {
    if (customSelectRegistry.has(sel)) {
      syncCustomSelect(sel);
      return;
    }
    const selId = sel.id || `csel-${idx}`;
    const menuId = `${selId}-listbox`;

    const wrap = document.createElement('div');
    wrap.className = 'csel-wrap';
    if (sel.classList.contains('settings-select')) wrap.classList.add('csel-compact');
    if (sel.classList.contains('calc-formasi-select')) wrap.classList.add('csel-calc');

    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.classList.add('sr-only');
    sel.setAttribute('tabindex', '-1');
    sel.setAttribute('aria-hidden', 'true');

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'csel-trigger';
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', menuId);
    trigger.setAttribute('data-csel-for', selId);

    const assocLabel = sel.id ? document.querySelector(`label[for="${CSS.escape(sel.id)}"]`) : null;
    if (assocLabel) {
      if (!assocLabel.id) assocLabel.id = `${selId}-label`;
      trigger.setAttribute('aria-labelledby', assocLabel.id);
    } else if (sel.getAttribute('aria-label')) {
      trigger.setAttribute('aria-label', sel.getAttribute('aria-label'));
    }

    const labelEl = document.createElement('span');
    labelEl.className = 'csel-label';
    trigger.appendChild(labelEl);
    trigger.insertAdjacentHTML(
      'beforeend',
      '<svg class="csel-chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7.5L10 12.5L15 7.5"/></svg>'
    );

    const menu = document.createElement('ul');
    menu.id = menuId;
    menu.className = 'csel-menu hidden thin-scroll';
    menu.setAttribute('role', 'listbox');

    wrap.appendChild(trigger);
    wrap.appendChild(menu);

    const entry = { wrap, trigger, labelEl, menu, focusedIndex: -1 };
    customSelectRegistry.set(sel, entry);
    syncCustomSelect(sel);

    const openMenu = () => {
      closeAllCustomSelects(sel);
      syncCustomSelect(sel);
      wrap.classList.add('is-open');
      menu.classList.remove('hidden');
      trigger.setAttribute('aria-expanded', 'true');
      const curIdx = Math.max(0, sel.selectedIndex);
      setFocusedOption(curIdx);
    };

    const closeMenu = (restoreFocus = false) => {
      wrap.classList.remove('is-open');
      menu.classList.add('hidden');
      trigger.setAttribute('aria-expanded', 'false');
      entry.focusedIndex = -1;
      if (restoreFocus) trigger.focus();
    };

    const setFocusedOption = (targetIdx) => {
      const items = Array.from(menu.querySelectorAll('.csel-option'));
      if (!items.length) return;
      const clamped = ((targetIdx % items.length) + items.length) % items.length;
      entry.focusedIndex = clamped;
      items.forEach((li, i) => li.classList.toggle('is-focused', i === clamped));
      items[clamped].scrollIntoView({ block: 'nearest' });
    };

    const selectByIndex = (targetIdx) => {
      const opt = sel.options[targetIdx];
      if (!opt) return;
      const changed = sel.value !== opt.value;
      sel.value = opt.value;
      syncCustomSelect(sel);
      closeMenu(true);
      if (changed) {
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      if (wrap.classList.contains('is-open')) closeMenu(false);
      else openMenu();
    });

    trigger.addEventListener('keydown', (e) => {
      const isOpen = wrap.classList.contains('is-open');
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!isOpen) openMenu();
        else setFocusedOption(entry.focusedIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!isOpen) openMenu();
        else setFocusedOption(entry.focusedIndex - 1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!isOpen) openMenu();
        else if (entry.focusedIndex >= 0) selectByIndex(entry.focusedIndex);
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
    });

    menu.addEventListener('click', (e) => {
      const li = e.target.closest('.csel-option');
      if (!li) return;
      e.stopPropagation();
      selectByIndex(Number(li.getAttribute('data-csel-idx')));
    });

    sel.addEventListener('change', () => syncCustomSelect(sel));

    const observer = new MutationObserver(() => syncCustomSelect(sel));
    observer.observe(sel, { childList: true, subtree: true, attributes: true, characterData: true });
  });

  if (!customSelectGlobalBound) {
    customSelectGlobalBound = true;
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.csel-wrap')) closeAllCustomSelects();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllCustomSelects();
    });
  }
}

function initDashboardAccordions() {
  const weakAcc = document.getElementById('accWeaknessPanel');
  const chartAcc = document.getElementById('accChartPanel');
  const histAcc = document.getElementById('accHistoryPanel');

  if (weakAcc) weakAcc.open = false;
  if (chartAcc) chartAcc.open = false;
  if (histAcc) histAcc.open = false;

  document.querySelectorAll('.dashboard-accordion').forEach((el) => {
    const sum = el.querySelector(':scope > summary');
    if (sum) sum.setAttribute('aria-expanded', String(Boolean(el.open)));
    el.addEventListener('toggle', () => {
      if (sum) sum.setAttribute('aria-expanded', String(Boolean(el.open)));
    });
  });

  if (weakAcc) {
    weakAcc.addEventListener('toggle', () => {
      if (weakAcc.open) {
        const box = document.getElementById('weaknessAnalysisBox');
        if (!box || box.children.length === 0 || box.textContent.trim() === '') {
          if (!appDataLoaded && appDataLoadError) {
            renderDataLoadRetryFallback(box, 'Peta Kelemahan');
          } else {
            try {
              renderWeaknessDiagnostics();
              if (window.lucide) lucide.createIcons();
            } catch (err) {
              console.error('[SiapASN accordion] Gagal merender Peta Kelemahan saat dibuka:', err);
            }
          }
        }
      }
    });
  }

  if (histAcc) {
    histAcc.addEventListener('toggle', () => {
      if (histAcc.open) {
        const list = document.getElementById('historyList');
        if (!list || list.children.length === 0 || list.textContent.trim() === '') {
          if (!appDataLoaded && appDataLoadError) {
            renderDataLoadRetryFallback(list, 'Riwayat Sesi');
          } else {
            try {
              renderHistorySection();
              if (window.lucide) lucide.createIcons();
            } catch (err) {
              console.error('[SiapASN accordion] Gagal merender Riwayat Sesi saat dibuka:', err);
            }
          }
        }
      }
    });
  }

  if (chartAcc) {
    chartAcc.addEventListener('toggle', () => {
      if (chartAcc.open) {
        requestAnimationFrame(() => {
          try {
            const catSessions = appState.history.filter((h) => getSessionKind(h) === 'full');
            renderDashboardChart(catSessions);
            if (appState.dashboardChart && typeof appState.dashboardChart.resize === 'function') {
              appState.dashboardChart.resize();
            }
          } catch (err) {
            console.error('[SiapASN accordion] Gagal merender grafik saat dibuka:', err);
          }
        });
      }
    });
  }
}

function safeRunInitStep(name, fn) {
  try {
    fn();
  } catch (err) {
    console.error(`[SiapASN init] Gagal menjalankan ${name}:`, err);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  updateStorageIssueNotice();
  // Pasang kontrol utama (navigasi, tema, pengaturan) dan ikon sejak awal agar UI tidak pernah mati
  safeRunInitStep('applyPreferences', () => applyPreferences());
  safeRunInitStep('bindEvents', () => bindEvents());
  safeRunInitStep('initCustomSelects', () => initCustomSelects());
  safeRunInitStep('initDashboardAccordions', () => initDashboardAccordions());
  safeRunInitStep('lucide.createIcons (early)', () => {
    if (window.lucide) lucide.createIcons();
  });

  try {
    await loadAppData();
  } catch (err) {
    showDataLoadError(err);
    return;
  }

  safeRunInitStep('updateDynamicCounts', () => updateDynamicCounts());
  safeRunInitStep('populateTopicDropdown', () => populateTopicDropdown());
  safeRunInitStep('syncAllCustomSelects', () => syncAllCustomSelects());
  safeRunInitStep('renderCatPackageProgress', () => renderCatPackageProgress());
  safeRunInitStep('renderKisiKisiBlock', () => renderKisiKisiBlock());
  safeRunInitStep('doSwitchView(dashboard)', () => doSwitchView('dashboard'));
  safeRunInitStep('lucide.createIcons', () => {
    if (window.lucide) lucide.createIcons();
  });
  safeRunInitStep('tryResumeSavedSession', () => tryResumeSavedSession());
  safeRunInitStep('updateResumeCatHeaderBtn', () => updateResumeCatHeaderBtn());
  safeRunInitStep('maybeAutoShowFeatureGuide', () => maybeAutoShowFeatureGuide());
});
