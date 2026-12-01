'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const questions = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/questions.json'), 'utf8'));
const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

const errors = [];
const fail = (id, msg) => errors.push(`${id}: ${msg}`);

// ---------------------------------------------------------------------------
// Muat fungsi murni asli dari app.js (blok SHARED-CORE) agar yang diuji
// adalah kode yang benar-benar dipakai aplikasi.
// ---------------------------------------------------------------------------
const coreMatch = appSrc.match(/\/\/ <SHARED-CORE>[\s\S]*?\/\/ <\/SHARED-CORE>/);
if (!coreMatch) {
  console.error('Blok SHARED-CORE tidak ditemukan di app.js');
  process.exit(1);
}
const core = new Function(
  `${coreMatch[0]}\nreturn { shuffleArray, prepareQuestion, scoreQuestion, bestOptionIndex, isFiguralQuestion, selectFullMarathonQuestions, trimHistoryToLatest, sanitizeSvg, applyDailyProgressLog, sanitizeQuestionMasteryMap, computeQuestionMasteryEntry, applySessionMasteryUpdate, applyManualMasteryOverride, getMasteryBadgeMeta, pruneHistorySnapshots, reconstructSessionFromSnapshot, buildSessionDiagnosis, isCatDeadlineExpired, enforceCatDeadlineIfExpired, finalizeSessionSave, sanitizeNotesMap, validateBackupPayloadCore };`
)();

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// 1. Skema seluruh bank soal
// ---------------------------------------------------------------------------
const EXPECTED_TOTAL = 1500;
const EXPECTED_SUBTESTS = { TWK: 500, TIU: 500, TKP: 500 };
const EXPECTED_PACKAGES = 50;
const EXPECTED_FIGURAL_SVG = 120;
const EXPECTED_FIGURAL_TEXT = 30;
const EXPECTED_FIGURAL_TOTAL = 150;
const SUBTESTS = ['TWK', 'TIU', 'TKP'];
const LEVELS = ['Standar', 'HOTS'];

const TWK_OFFICIAL_ASPECTS = new Set([
  'Nasionalisme',
  'Integritas',
  'Bela Negara',
  'Empat Konsensus Kebangsaan',
  'Bahasa Indonesia'
]);

const TIU_OFFICIAL_ASPECTS = new Set([
  'Verbal - Silogisme',
  'Verbal - Penalaran Induktif',
  'Verbal - Analitis',
  'Verbal - Analogi (Pengayaan)',
  'Numerik - Berhitung',
  'Numerik - Deret Angka',
  'Numerik - Perbandingan Kuantitatif',
  'Numerik - Soal Cerita',
  'Figural - Serial',
  'Figural - Analogi',
  'Figural - Penalaran Matriks',
  'Figural - Ketidaksamaan (Pengayaan)',
  'Figural - Ruang & Pencerminan (Pengayaan)'
]);

const TKP_OFFICIAL_ASPECTS = new Set([
  'Pelayanan Publik',
  'Jejaring Kerja',
  'Sosial Budaya',
  'Adaptasi terhadap Perkembangan TIK',
  'Profesionalisme',
  'Anti Radikalisme'
]);

const LEGACY_ASPECT_RE = /^(Pilar Negara|Bahasa Negara|Teknologi Informasi \(TIK\)|Anti-Radikalisme)\b/i;

if (!Array.isArray(questions) || questions.length !== EXPECTED_TOTAL) {
  fail('questions.json', `jumlah soal ${Array.isArray(questions) ? questions.length : 'bukan array'}, seharusnya ${EXPECTED_TOTAL}`);
}

const seenIds = new Set();
const seenTexts = new Set();
const counts = { TWK: 0, TIU: 0, TKP: 0 };
const levelCounts = { Standar: 0, HOTS: 0 };
const letterRef = /\b(opsi|pilihan|jawaban|option|kalimat)\s+\(?[A-E]\b|(?<![A-Za-z])\([A-E]\)/i;
const junkText = /No Subtes|Kunci Pembahasan Singkat|Urutan Skor \(5 → 1\)|Rasionalisasi Indikator TKP/i;

questions.forEach((q) => {
  const id = q.id || '(tanpa id)';
  if (typeof q.id !== 'string' || !q.id) fail(id, 'id wajib string');
  if (seenIds.has(q.id)) fail(id, 'id duplikat');
  seenIds.add(q.id);
  const normText = (q.text || '').trim().toLowerCase();
  if (normText && seenTexts.has(normText)) fail(id, 'teks soal duplikat dengan soal lain');
  seenTexts.add(normText);

  if (!SUBTESTS.includes(q.subtest)) fail(id, `subtest tidak valid: ${q.subtest}`);
  else counts[q.subtest] += 1;
  if (!/^paket\d+$/.test(q.pkg || '')) fail(id, `pkg tidak valid (harus paket1..paket${EXPECTED_PACKAGES}): ${q.pkg}`);
  if (!LEVELS.includes(q.level)) fail(id, `level tidak valid (hanya boleh Standar atau HOTS): ${q.level}`);
  else levelCounts[q.level] += 1;
  ['aspect', 'text', 'explanation', 'source'].forEach((f) => {
    if (typeof q[f] !== 'string' || !q[f].trim()) fail(id, `${f} wajib string tidak kosong`);
  });

  if (!Array.isArray(q.options) || q.options.length !== 5) {
    fail(id, 'options harus array berisi 5 opsi');
  } else {
    q.options.forEach((o, i) => {
      if (typeof o !== 'string' || !o.trim()) fail(id, `options[${i}] kosong`);
    });
    if (new Set(q.options).size !== q.options.length) fail(id, 'options duplikat');
  }

  // Properti lama dilarang
  if ('answer' in q) fail(id, 'properti "answer" harus dihapus (pakai correctIndex)');
  if ('svg' in q) fail(id, 'properti "svg" harus dihapus (pakai visualSvg)');

  const mainAspect = (q.aspect || '').split('·')[0].trim();
  if (LEGACY_ASPECT_RE.test(mainAspect)) {
    fail(id, `masih memakai label aspek lama (harus selaras KepmenPANRB 674/2026): "${q.aspect}"`);
  }

  if (q.subtest === 'TKP') {
    if (!Array.isArray(q.weights) || q.weights.length !== 5 ||
        [...q.weights].sort((a, b) => a - b).join() !== '1,2,3,4,5') {
      fail(id, 'TKP wajib punya weights berupa permutasi 1-5');
    }
    if ('correctIndex' in q) fail(id, 'TKP tidak boleh punya correctIndex');
    if (!TKP_OFFICIAL_ASPECTS.has(mainAspect)) {
      fail(id, `aspek TKP tidak termasuk 6 aspek resmi KepmenPANRB 674/2026: "${q.aspect}"`);
    }
  } else if (q.subtest === 'TWK' || q.subtest === 'TIU') {
    if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 4) {
      fail(id, `${q.subtest} wajib punya correctIndex 0-4`);
    }
    if ('weights' in q) fail(id, `${q.subtest} tidak boleh punya weights`);
    if (q.subtest === 'TWK' && !TWK_OFFICIAL_ASPECTS.has(mainAspect)) {
      fail(id, `aspek TWK tidak termasuk 5 aspek resmi KepmenPANRB 674/2026: "${q.aspect}"`);
    }
    if (q.subtest === 'TIU' && !TIU_OFFICIAL_ASPECTS.has(mainAspect)) {
      fail(id, `aspek TIU tidak termasuk daftar resmi/pengayaan KepmenPANRB 674/2026: "${q.aspect}"`);
    }
  }

  if ('visualSvg' in q) {
    if (typeof q.visualSvg !== 'string' || !/^\s*<svg\b/i.test(q.visualSvg) || !/<\/svg>\s*$/i.test(q.visualSvg)) {
      fail(id, 'visualSvg wajib berupa elemen root <svg>...</svg> murni (bukan <div>)');
    } else {
      if (!/\bviewBox="[^"]+"/.test(q.visualSvg)) fail(id, 'visualSvg wajib memiliki atribut viewBox');
      if (!/role="img"/.test(q.visualSvg)) fail(id, 'visualSvg wajib memiliki role="img"');
      if (!/aria-label="[^"]{10,}"/.test(q.visualSvg)) fail(id, 'visualSvg wajib memiliki aria-label deskriptif');
      if (/<(script|foreignObject|iframe|image)\b|javascript:|on[a-z]+\s*=/i.test(q.visualSvg)) {
        fail(id, 'visualSvg mengandung tag/atribut berbahaya');
      }
    }
  }

  // Kebersihan teks & larangan HTML mentah di data teks
  const rawHtmlTag = /<\/?[a-z][^>]*>/i;
  ['text', 'explanation', 'trick'].forEach((f) => {
    if (typeof q[f] !== 'string') return;
    if (letterRef.test(q[f])) fail(id, `${f} menyebut huruf opsi statis`);
    if (junkText.test(q[f])) fail(id, `${f} mengandung teks sisa`);
    if ((f === 'explanation' || f === 'trick') && rawHtmlTag.test(q[f])) {
      fail(id, `${f} mengandung tag HTML mentah (harus teks polos)`);
    }
  });
  if (typeof q.trick !== 'string' || !q.trick.trim()) {
    fail(id, 'trick wajib string tidak kosong');
  }
  (q.options || []).forEach((o, i) => {
    if (typeof o === 'string' && junkText.test(o)) fail(id, `options[${i}] mengandung teks sisa`);
  });

  // Notasi matematika rusak (pecahan/pangkat hilang) pada TIU Paket 8-14
  const pkgNum = Number((q.pkg || '').replace('paket', ''));
  if (q.subtest === 'TIU' && pkgNum >= 8) {
    const fields = [q.text, q.explanation, q.trick || '', ...(q.options || [])];
    fields.forEach((s) => {
      if (/\d \d{1,3}(?![\d.,:%/\sa-zA-Z])/.test(s) || /[a-z]\d\b(?!\s*[a-z])/.test(s) && /\b[a-z]\d\s*[-−+]/.test(s)) {
        fail(id, `indikasi notasi matematika rusak: "${s.slice(0, 60)}"`);
      }
    });
  }
});

['TWK', 'TIU', 'TKP'].forEach((s) => {
  if (counts[s] !== EXPECTED_SUBTESTS[s]) fail('questions.json', `jumlah ${s} = ${counts[s]}, seharusnya ${EXPECTED_SUBTESTS[s]}`);
});
if (levelCounts.Standar + levelCounts.HOTS !== questions.length) {
  fail('questions.json', `Standar (${levelCounts.Standar}) + HOTS (${levelCounts.HOTS}) !== ${questions.length}`);
}

// Kunci ketat 21 indikator resmi KepmenPANRB No. 674/2026 (0 soal Pengayaan)
const OFFICIAL_21_INDICATORS = {
  TWK: new Set([
    'Nasionalisme',
    'Integritas',
    'Bela Negara',
    'Empat Konsensus Kebangsaan',
    'Bahasa Indonesia'
  ]),
  TIU: new Set([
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
  ]),
  TKP: new Set([
    'Pelayanan Publik',
    'Jejaring Kerja',
    'Sosial Budaya',
    'Adaptasi terhadap Perkembangan TIK',
    'Profesionalisme',
    'Anti Radikalisme'
  ])
};
questions.forEach((q) => {
  const asp = String(q.aspect || '').trim();
  if (/\(Pengayaan\)/i.test(asp)) {
    fail(q.id, `aspek masih mengandung label Pengayaan: "${asp}"`);
    return;
  }
  const baseAsp = asp.split('·')[0].trim();
  const allowed = OFFICIAL_21_INDICATORS[q.subtest];
  if (!allowed || !allowed.has(baseAsp)) {
    fail(q.id, `aspek di luar 21 indikator resmi 2026 (${q.subtest}): "${asp}"`);
  }
});

// Koreksi spesifik
const byId = Object.fromEntries(questions.map((q) => [q.id, q]));
const p7 = byId['p7-twk-1'];
if (!p7 || p7.options[p7.correctIndex] !== '21 Bab, 73 Pasal, dan 170 Ayat') {
  fail('p7-twk-1', 'kunci harus "21 Bab, 73 Pasal, dan 170 Ayat"');
}
const p13 = byId['p13-tiu-3'];
if (!p13 || p13.options[p13.correctIndex] !== 'Persegi') fail('p13-tiu-3', 'kunci harus "Persegi"');

// app.js tidak boleh lagi membaca properti lama
if (/\bq\.answer\b|\bqObj\.answer\b|\bq\.svg\b/.test(appSrc)) {
  fail('app.js', 'masih ada referensi ke properti lama (.answer / .svg)');
}

// ---------------------------------------------------------------------------
// 2. Pengacakan: opsi benar tetap sama teksnya setelah correctIndex/weights dipetakan
// ---------------------------------------------------------------------------
const SEEDS = 25;
questions.forEach((q) => {
  if (!Array.isArray(q.options) || q.options.length !== 5) return;
  const bestText = q.options[core.bestOptionIndex(q)];
  const bestWeightTexts = q.subtest === 'TKP'
    ? q.weights.map((w, i) => [q.options[i], w])
    : null;
  for (let s = 1; s <= SEEDS; s++) {
    const p = core.prepareQuestion(q, mulberry32(s * 7919 + q.id.length));
    if (p.options.slice().sort().join('|') !== q.options.slice().sort().join('|')) {
      fail(q.id, 'pengacakan mengubah isi options');
      break;
    }
    if (p.options[core.bestOptionIndex(p)] !== bestText) {
      fail(q.id, `pengacakan (seed ${s}) memindahkan kunci ke teks lain`);
      break;
    }
    if (bestWeightTexts && !bestWeightTexts.every(([t, w]) => p.weights[p.options.indexOf(t)] === w)) {
      fail(q.id, `pengacakan (seed ${s}) merusak pemetaan weights`);
      break;
    }
  }
});

// ---------------------------------------------------------------------------
// 3. Simulasi skor: semua kunci benar => skor maksimal
// ---------------------------------------------------------------------------
const MAX = { TWK: 150, TIU: 175, TKP: 225 };

function evaluate(list) {
  const stats = { TWK: { raw: 0, maxRaw: 0 }, TIU: { raw: 0, maxRaw: 0 }, TKP: { raw: 0, maxRaw: 0 } };
  list.forEach((q) => {
    const ans = core.bestOptionIndex(q);
    stats[q.subtest].raw += core.scoreQuestion(q, ans);
    stats[q.subtest].maxRaw += 5;
  });
  const proj = (s) => (stats[s].maxRaw > 0 ? Math.round((stats[s].raw / stats[s].maxRaw) * MAX[s]) : 0);
  const total = proj('TWK') + proj('TIU') + proj('TKP');
  const pct = Math.round((Object.values(stats).reduce((a, s) => a + s.raw, 0) /
    Object.values(stats).reduce((a, s) => a + s.maxRaw, 0)) * 100);
  return { stats, total, pct };
}

// 3a. Seluruh 600 soal (urutan asli dan teracak)
const allOriginal = evaluate(questions);
const allShuffled = evaluate(questions.map((q, i) => core.prepareQuestion(q, mulberry32(i + 1))));
[[`${EXPECTED_TOTAL} soal (asli)`, allOriginal], [`${EXPECTED_TOTAL} soal (teracak)`, allShuffled]].forEach(([label, r]) => {
  if (r.pct !== 100) fail(label, `akurasi ${r.pct}% (harus 100%)`);
  SUBTESTS.forEach((s) => {
    if (r.stats[s].raw !== r.stats[s].maxRaw) fail(label, `${s} ${r.stats[s].raw}/${r.stats[s].maxRaw} (harus penuh)`);
  });
});

// 3b. Simulasi CAT Full Marathon (30 TWK + 35 TIU [9–10 Figural] + 45 TKP) berulang kali
let marathonOk = 0;
let minFiguralInMarathon = Infinity;
let maxFiguralInMarathon = 0;
const MARATHON_RUNS = 200;
for (let i = 1; i <= MARATHON_RUNS; i++) {
  const rng = mulberry32(1000 + i);
  const picked = core.selectFullMarathonQuestions(questions, rng);
  const uniqueCount = new Set(picked.map((q) => q.id)).size;
  const figuralCount = picked.filter((q) => core.isFiguralQuestion(q)).length;
  const tiuCount = picked.filter((q) => q.subtest === 'TIU').length;
  if (figuralCount < minFiguralInMarathon) minFiguralInMarathon = figuralCount;
  if (figuralCount > maxFiguralInMarathon) maxFiguralInMarathon = figuralCount;
  if (uniqueCount !== 110) fail(`marathon #${i}`, `soal tidak unik (${uniqueCount}/110)`);
  if (tiuCount !== 35 || figuralCount < 9 || figuralCount > 10) {
    fail(`marathon #${i}`, `proporsi TIU Figural tidak sesuai (${figuralCount}/${tiuCount}, seharusnya 9-10/35)`);
  }
  const session = picked.map((q) => core.prepareQuestion(q, rng));
  const r = evaluate(session);
  if (session.length === 110 && r.total === 550 && r.pct === 100) marathonOk += 1;
  else fail(`marathon #${i}`, `skor ${r.total}/550 (${r.pct}%)`);
}

// 3c. Setiap paket (seragam @ 30 soal: 10 TWK, 10 TIU, 10 TKP) harus 100% dengan kunci benar
const pkgs = [...new Set(questions.map((q) => q.pkg))].sort((a, b) => Number(a.replace('paket', '')) - Number(b.replace('paket', '')));
if (pkgs.length !== EXPECTED_PACKAGES) {
  fail('packages', `jumlah paket ${pkgs.length}, seharusnya ${EXPECTED_PACKAGES}`);
}
for (let pNum = 1; pNum <= EXPECTED_PACKAGES; pNum++) {
  const pkg = `paket${pNum}`;
  const rawList = questions.filter((q) => q.pkg === pkg);
  const subC = { TWK: 0, TIU: 0, TKP: 0 };
  rawList.forEach((q) => { if (subC[q.subtest] !== undefined) subC[q.subtest] += 1; });
  if (rawList.length !== 30 || subC.TWK !== 10 || subC.TIU !== 10 || subC.TKP !== 10) {
    fail(pkg, `komposisi paket tidak seragam (${rawList.length}: ${subC.TWK}/${subC.TIU}/${subC.TKP}, seharusnya 30: 10/10/10)`);
  }
  const list = rawList.map((q, i) => core.prepareQuestion(q, mulberry32(i + 3)));
  const r = evaluate(list);
  if (r.pct !== 100) fail(pkg, `akurasi ${r.pct}% (harus 100%)`);
}

// ---------------------------------------------------------------------------
// 3d. Validasi modules.json (30 modul + 30 kuis modul 100% + 30 glosarium) & flashcards.json (100 kartu)
// ---------------------------------------------------------------------------
const modulesJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/modules.json'), 'utf8'));
const flashcardsJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/flashcards.json'), 'utf8'));
const mods = Array.isArray(modulesJson.materials) ? modulesJson.materials : [];
if (mods.length !== 30) fail('modules.json', `jumlah modul ${mods.length}, seharusnya 30`);
const seenModIds = new Set();
let moduleQuizzesOk = 0;
mods.forEach((m, modIdx) => {
  if (!m.id || seenModIds.has(m.id)) fail('modules.json', `id modul duplikat/kosong: ${m.id}`);
  seenModIds.add(m.id);
  if (!Array.isArray(m.quizIds) || m.quizIds.length === 0) {
    fail(`module:${m.id}`, 'quizIds kosong');
  } else {
    const modQuestions = [];
    m.quizIds.forEach((qid) => {
      if (!byId[qid]) fail(`module:${m.id}`, `quizId tidak ditemukan di questions.json: ${qid}`);
      else modQuestions.push(core.prepareQuestion(byId[qid], mulberry32(5000 + modIdx * 31 + modQuestions.length)));
    });
    if (modQuestions.length === m.quizIds.length) {
      const mr = evaluate(modQuestions);
      if (mr.pct === 100) moduleQuizzesOk += 1;
      else fail(`module:${m.id}`, `kuis modul skor ${mr.pct}% (harus 100%)`);
    }
  }
});
if (!Array.isArray(flashcardsJson) || flashcardsJson.length !== 100) {
  fail('flashcards.json', `jumlah flashcard ${Array.isArray(flashcardsJson) ? flashcardsJson.length : 0}, seharusnya 100`);
}
const glossaryList = Array.isArray(modulesJson.glossaryTerms) ? modulesJson.glossaryTerms : [];
if (glossaryList.length !== 30) {
  fail('modules.json', `jumlah istilah kunci ${glossaryList.length}, seharusnya 30`);
}
const seenFcIds = new Set();
(flashcardsJson || []).forEach((fc) => {
  if (!fc.id || seenFcIds.has(fc.id)) fail('flashcards.json', `id flashcard duplikat/kosong: ${fc.id}`);
  seenFcIds.add(fc.id);
  if (!fc.front || !fc.back) fail(`flashcard:${fc.id}`, 'front/back wajib tidak kosong');
});

// ---------------------------------------------------------------------------
// 4. Metrik Bias Panjang Opsi TKP (skor 5 sebagai opsi terpanjang)
// ---------------------------------------------------------------------------
const tkpQuestions = questions.filter((q) => q.subtest === 'TKP');
let tkp5LongestTotal = 0;
let tkp5StrictlyLongest = 0;
const tkpLenSum = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
const tkpBiasByPkg = {};
const tkpPos5Counts = [0, 0, 0, 0, 0];

tkpQuestions.forEach((q) => {
  if (!tkpBiasByPkg[q.pkg]) tkpBiasByPkg[q.pkg] = { total: 0, s5Longest: 0 };
  tkpBiasByPkg[q.pkg].total += 1;
  const pos5 = q.weights.indexOf(5);
  if (pos5 >= 0 && pos5 < 5) tkpPos5Counts[pos5] += 1;

  const lengths = q.options.map((o, i) => ({ w: q.weights[i], len: o.length }));
  lengths.forEach((item) => {
    tkpLenSum[item.w] += item.len;
  });
  const maxLen = Math.max(...lengths.map((item) => item.len));
  const len5 = lengths.find((item) => item.w === 5).len;
  const maxOther = Math.max(...lengths.filter((item) => item.w !== 5).map((item) => item.len));

  if (len5 === maxLen) {
    tkp5LongestTotal += 1;
    tkpBiasByPkg[q.pkg].s5Longest += 1;
  }
  if (len5 > maxOther) {
    tkp5StrictlyLongest += 1;
  }
});

const tkpBiasPct = tkpQuestions.length > 0
  ? ((tkp5LongestTotal / tkpQuestions.length) * 100).toFixed(1)
  : '0.0';
if (Number(tkpBiasPct) >= 35) {
  fail('TKP-bias', `bias panjang opsi skor 5 terlalu tinggi (${tkpBiasPct}%, batas <35%)`);
}
const tkpPos5Pcts = tkpPos5Counts.map((c) => (tkpQuestions.length ? (c / tkpQuestions.length) * 100 : 0));
const tkpMaxSinglePosPct = Math.max(...tkpPos5Pcts);
const tkpAbPct = tkpPos5Pcts[0] + tkpPos5Pcts[1];
if (tkpMaxSinglePosPct > 40) {
  fail('TKP-pos5', `distribusi skor 5 menumpuk >40% di satu huruf (${tkpPos5Counts.join('/')})`);
}
if (tkpAbPct > 60) {
  fail('TKP-pos5', `distribusi skor 5 menumpuk >60% di A/B (${tkpAbPct.toFixed(1)}%)`);
}
const tkpPosSummary = ['A', 'B', 'C', 'D', 'E']
  .map((ltr, i) => `${ltr}=${tkpPos5Counts[i]} (${tkpPos5Pcts[i].toFixed(1)}%)`)
  .join(', ');
const tkpAvgSummary = [1, 2, 3, 4, 5]
  .map((w) => `S${w}=${Math.round(tkpLenSum[w] / (tkpQuestions.length || 1))}`)
  .join(', ');

// ---------------------------------------------------------------------------
// Laporan & Cek Figural + Statistik Terpisah Paket 1-20 vs Paket 21-30
// ---------------------------------------------------------------------------
const figuralTotal = questions.filter((q) => core.isFiguralQuestion(q)).length;
const figuralSvg = questions.filter((q) => typeof q.visualSvg === 'string' && q.visualSvg.trim().length > 0).length;
const figuralText = figuralTotal - figuralSvg;

if (figuralSvg !== EXPECTED_FIGURAL_SVG) {
  fail('figural-svg', `jumlah Figural SVG = ${figuralSvg}, seharusnya ${EXPECTED_FIGURAL_SVG}`);
}
if (figuralText !== EXPECTED_FIGURAL_TEXT) {
  fail('figural-text', `jumlah Figural Teks = ${figuralText}, seharusnya ${EXPECTED_FIGURAL_TEXT}`);
}
if (figuralTotal !== EXPECTED_FIGURAL_TOTAL) {
  fail('figural-total', `total Figural = ${figuralTotal}, seharusnya ${EXPECTED_FIGURAL_TOTAL}`);
}

function summarizeTkpRange(fromPkg, toPkg) {
  const subset = tkpQuestions.filter((q) => {
    const n = Number((q.pkg || '').replace('paket', ''));
    return n >= fromPkg && n <= toPkg;
  });
  let longest = 0;
  let strict = 0;
  const p5 = [0, 0, 0, 0, 0];
  subset.forEach((q) => {
    const idx5 = q.weights.indexOf(5);
    if (idx5 >= 0) p5[idx5] += 1;
    const lens = q.options.map((o) => o.length);
    const maxLen = Math.max(...lens);
    const maxOther = Math.max(...lens.filter((_, i) => i !== idx5));
    if (lens[idx5] === maxLen) longest += 1;
    if (lens[idx5] > maxOther) strict += 1;
  });
  const pct = subset.length ? ((longest / subset.length) * 100).toFixed(1) : '0.0';
  return { count: subset.length, longest, strict, pct, p5 };
}

const tkpRange1 = summarizeTkpRange(1, 20);
const tkpRange2 = summarizeTkpRange(21, 30);
const tkpRange3 = summarizeTkpRange(31, 40);
const tkpRange4 = summarizeTkpRange(41, 50);

if (levelCounts.Standar !== 500 || levelCounts.HOTS !== 1000) {
  fail('level-balance', `distribusi level Standar=${levelCounts.Standar}, HOTS=${levelCounts.HOTS}, seharusnya 500 Standar + 1000 HOTS`);
}
if (tkpPos5Counts.some((c) => c !== 100)) {
  fail('TKP-pos5-exact', `distribusi posisi skor 5 TKP harus tepat 100 per huruf A–E, hasil: [${tkpPos5Counts.join(', ')}]`);
}

console.log(`Soal dicek      : ${questions.length} (TWK ${counts.TWK}, TIU ${counts.TIU} [Figural ${figuralTotal}: ${figuralSvg} SVG + ${figuralText} teks], TKP ${counts.TKP})`);
console.log(`Level soal      : Standar ${levelCounts.Standar} + HOTS ${levelCounts.HOTS} = ${levelCounts.Standar + levelCounts.HOTS}`);
console.log(`Paket dicek     : ${pkgs.length} paket seragam @ 30 soal (10 TWK, 10 TIU, 10 TKP)`);
console.log(`Konten ekstra   : ${mods.length} modul (${moduleQuizzesOk}/${mods.length} kuis modul 100%) | ${flashcardsJson.length} flashcard | ${glossaryList.length} istilah kunci`);
console.log(`Skor ${questions.length} soal   : asli ${allOriginal.pct}% | teracak ${allShuffled.pct}%`);
console.log(`Simulasi CAT    : ${marathonOk}/${MARATHON_RUNS} sesi Marathon = 550/550 (100%) | Figural TIU: ${minFiguralInMarathon}–${maxFiguralInMarathon}/35`);
console.log(`Posisi Skor5 TKP: ${tkpPosSummary}`);
console.log(`Bias Panjang TKP: ${tkp5LongestTotal}/${tkpQuestions.length} (${tkpBiasPct}%) opsi skor 5 terpanjang [ketat: ${tkp5StrictlyLongest}/${tkpQuestions.length}]`);
console.log(`  - Paket 1–20  : ${tkpRange1.longest}/${tkpRange1.count} (${tkpRange1.pct}%) [ketat: ${tkpRange1.strict}/${tkpRange1.count}] | pos5 A–E: [${tkpRange1.p5.join(', ')}]`);
console.log(`  - Paket 21–30 : ${tkpRange2.longest}/${tkpRange2.count} (${tkpRange2.pct}%) [ketat: ${tkpRange2.strict}/${tkpRange2.count}] | pos5 A–E: [${tkpRange2.p5.join(', ')}]`);
console.log(`  - Paket 31–40 : ${tkpRange3.longest}/${tkpRange3.count} (${tkpRange3.pct}%) [ketat: ${tkpRange3.strict}/${tkpRange3.count}] | pos5 A–E: [${tkpRange3.p5.join(', ')}]`);
console.log(`  - Paket 41–50 : ${tkpRange4.longest}/${tkpRange4.count} (${tkpRange4.pct}%) [ketat: ${tkpRange4.strict}/${tkpRange4.count}] | pos5 A–E: [${tkpRange4.p5.join(', ')}]`);
console.log(`Rata2 Karakter  : ${tkpAvgSummary}`);
console.log('Per Paket (S5 terpanjang):');
pkgs.forEach((pkg) => {
  const b = tkpBiasByPkg[pkg];
  if (!b) return;
  const pct = Math.round((b.s5Longest / b.total) * 100);
  console.log(`  - ${pkg.padEnd(7)}: ${b.s5Longest}/${b.total} (${pct}%)`);
});

// ---------------------------------------------------------------------------
// 5. Uji Unit Keamanan & Integritas Logika (Audit Codex)
// ---------------------------------------------------------------------------
// 5a. Sanitasi backup >500 riwayat mempertahankan 500 sesi TERBARU
const fake520 = Array.from({ length: 520 }, (_, i) => ({ id: i + 1 }));
const trimmed500 = core.trimHistoryToLatest(fake520, 500);
if (trimmed500.length !== 500 || trimmed500[0].id !== 21 || trimmed500[499].id !== 520) {
  fail('unit:trimHistoryToLatest', `harus mempertahankan 500 sesi terbaru (21..520), hasil: len=${trimmed500.length}, first=${trimmed500[0]?.id}, last=${trimmed500[499]?.id}`);
}

// 5b. Sanitizer SVG menolak tag/atribut berbahaya dan mempertahankan elemen SVG aman
const evilSvg = '<svg viewBox="0 0 100 100" onload="alert(1)" role="img" aria-label="test"><script>alert(2)</script><foreignObject><div>x</div></foreignObject><iframe src="javascript:alert(3)"></iframe><rect x="0" y="0" width="10" height="10" onclick="evil()" fill="javascript:alert(4)" stroke="#0f172a"/></svg>';
const cleanedSvg = core.sanitizeSvg(evilSvg);
if (/<(script|foreignObject|iframe|div)\b|onload|onclick|javascript:/i.test(cleanedSvg)) {
  fail('unit:sanitizeSvg', `payload berbahaya masih lolos: ${cleanedSvg}`);
}
if (!/^<svg\b/i.test(cleanedSvg) || !/<rect\b/i.test(cleanedSvg) || !/stroke="#0f172a"/i.test(cleanedSvg)) {
  fail('unit:sanitizeSvg', `elemen SVG aman ikut terhapus: ${cleanedSvg}`);
}
const nonSvgRejected = core.sanitizeSvg('<div onclick="alert(1)">bukan svg</div>');
if (nonSvgRejected !== '') {
  fail('unit:sanitizeSvg', `root non-SVG harus ditolak, hasil: ${nonSvgRejected}`);
}

// 5c. Target harian (applyDailyProgressLog) tidak menghitung sesi dengan 0 jawaban
let testLog = {};
testLog = core.applyDailyProgressLog(testLog, '2026-11-30', 0);
testLog = core.applyDailyProgressLog(testLog, '2026-11-30', -3);
if (testLog['2026-11-30'] !== undefined) {
  fail('unit:applyDailyProgressLog', `0 jawaban tidak boleh menambah target harian, hasil: ${testLog['2026-11-30']}`);
}
testLog = core.applyDailyProgressLog(testLog, '2026-11-30', 2);
testLog = core.applyDailyProgressLog(testLog, '2026-11-30', 3);
if (testLog['2026-11-30'] !== 5) {
  fail('unit:applyDailyProgressLog', `2 + 3 jawaban harus = 5, hasil: ${testLog['2026-11-30']}`);
}

// 5d. Sinkronisasi status penguasaan soal (CAT/Latihan -> Bank Pembahasan)
const sampleTwk = questions.find((q) => q.subtest === 'TWK');
const sampleTiu = questions.find((q) => q.subtest === 'TIU');
const sampleTkp = questions.find((q) => q.subtest === 'TKP');
if (!sampleTwk || !sampleTiu || !sampleTkp) {
  fail('unit:questionMastery', 'sampel TWK/TIU/TKP tidak ditemukan');
} else {
  const twkWrongIdx = (sampleTwk.correctIndex + 1) % 5;
  const tkpIdx5 = sampleTkp.weights.indexOf(5);
  const tkpIdx4 = sampleTkp.weights.indexOf(4);

  // (i) TWK benar=5 -> understood/correct, TIU salah=0 -> review/wrong, kosong -> review/skipped, TKP 4 -> review/tkp_suboptimal
  let m = core.applySessionMasteryUpdate({}, [sampleTwk, sampleTiu, sampleTkp], {
    [sampleTwk.id]: sampleTwk.correctIndex,
    [sampleTiu.id]: (sampleTiu.correctIndex + 1) % 5,
    [sampleTkp.id]: tkpIdx4
  }, 1700000001);
  if (m[sampleTwk.id]?.status !== 'understood' || m[sampleTwk.id]?.lastScore !== 5 || m[sampleTwk.id]?.reason !== 'correct') {
    fail('unit:questionMastery', `TWK benar harus understood/5/correct, hasil: ${JSON.stringify(m[sampleTwk.id])}`);
  }
  if (m[sampleTiu.id]?.status !== 'review' || m[sampleTiu.id]?.lastScore !== 0 || m[sampleTiu.id]?.reason !== 'wrong') {
    fail('unit:questionMastery', `TIU salah harus review/0/wrong, hasil: ${JSON.stringify(m[sampleTiu.id])}`);
  }
  if (m[sampleTkp.id]?.status !== 'review' || m[sampleTkp.id]?.lastScore !== 4 || m[sampleTkp.id]?.reason !== 'tkp_suboptimal') {
    fail('unit:questionMastery', `TKP skor 4 harus review/4/tkp_suboptimal, hasil: ${JSON.stringify(m[sampleTkp.id])}`);
  }
  if (core.getMasteryBadgeMeta(m[sampleTkp.id])?.text !== 'Perlu Diulang · TKP 4/5') {
    fail('unit:questionMastery', `badge TKP 4/5 tidak sesuai: ${core.getMasteryBadgeMeta(m[sampleTkp.id])?.text}`);
  }

  // (ii) Kosong -> review/skipped, TWK salah -> menimpa understood lama, TKP 5 -> menimpa review lama menjadi understood
  m = core.applySessionMasteryUpdate(m, [sampleTwk, sampleTiu, sampleTkp], {
    [sampleTwk.id]: twkWrongIdx,
    [sampleTkp.id]: tkpIdx5
    // sampleTiu sengaja kosong (skipped)
  }, 1700000002);
  if (m[sampleTwk.id]?.status !== 'review' || m[sampleTwk.id]?.reason !== 'wrong') {
    fail('unit:questionMastery', `hasil terakhir TWK salah harus menimpa status understood lama: ${JSON.stringify(m[sampleTwk.id])}`);
  }
  if (m[sampleTiu.id]?.status !== 'review' || m[sampleTiu.id]?.lastScore !== 0 || m[sampleTiu.id]?.reason !== 'skipped') {
    fail('unit:questionMastery', `soal kosong harus review/0/skipped: ${JSON.stringify(m[sampleTiu.id])}`);
  }
  if (core.getMasteryBadgeMeta(m[sampleTiu.id])?.text !== 'Perlu Diulang · Terlewat') {
    fail('unit:questionMastery', `badge soal kosong tidak sesuai: ${core.getMasteryBadgeMeta(m[sampleTiu.id])?.text}`);
  }
  if (m[sampleTkp.id]?.status !== 'understood' || m[sampleTkp.id]?.lastScore !== 5 || m[sampleTkp.id]?.reason !== 'correct') {
    fail('unit:questionMastery', `hasil terakhir TKP 5 harus menimpa review lama menjadi understood: ${JSON.stringify(m[sampleTkp.id])}`);
  }
  if (core.getMasteryBadgeMeta(m[sampleTkp.id])?.text !== '✓ Sudah Dipahami') {
    fail('unit:questionMastery', `badge understood tidak sesuai: ${core.getMasteryBadgeMeta(m[sampleTkp.id])?.text}`);
  }

  // (iii) Override manual (review <-> understood) + sanitasi payload rusak
  m = core.applyManualMasteryOverride(m, sampleTwk.id, 'understood', 1700000003);
  if (m[sampleTwk.id]?.status !== 'understood' || m[sampleTwk.id]?.reason !== 'manual') {
    fail('unit:questionMastery', `override manual -> understood gagal: ${JSON.stringify(m[sampleTwk.id])}`);
  }
  m = core.applyManualMasteryOverride(m, sampleTwk.id, 'review', 1700000004);
  if (m[sampleTwk.id]?.status !== 'review' || m[sampleTwk.id]?.reason !== 'manual' || core.getMasteryBadgeMeta(m[sampleTwk.id])?.text !== 'Perlu Diulang') {
    fail('unit:questionMastery', `override manual -> review gagal: ${JSON.stringify(m[sampleTwk.id])}`);
  }
  const san = core.sanitizeQuestionMasteryMap({
    [sampleTwk.id]: m[sampleTwk.id],
    bad1: { status: 'invalid', lastScore: 99 },
    bad2: 'corrupt'
  });
  if (Object.keys(san).length !== 1 || !san[sampleTwk.id]) {
    fail('unit:questionMastery', `sanitizeQuestionMasteryMap gagal menyaring entri rusak: ${JSON.stringify(san)}`);
  }
}

// 5e. Retensi snapshot riwayat (50 terbaru punya snapshot, ke-51+ dibersihkan tanpa hapus ringkasan)
const fake65Hist = Array.from({ length: 65 }, (_, i) => ({
  label: `Sesi ${i + 1}`,
  projectedTotal: 350 + (i % 50),
  snapshot: { items: [['twk-1', 0, 12, 0]], mode: 'cat', pkg: 'paket1', title: `Sesi ${i + 1}`, elapsedSec: 60, limitSec: 1680 }
}));
const pruned65 = core.pruneHistorySnapshots(fake65Hist, 50);
const keptSnapCount = pruned65.filter((h) => Boolean(h.snapshot)).length;
if (pruned65.length !== 65 || keptSnapCount !== 50 || pruned65[14].snapshot !== undefined || !pruned65[15].snapshot || pruned65[0].projectedTotal !== 350) {
  fail('unit:pruneHistorySnapshots', `retensi 50 snapshot terbaru gagal: len=${pruned65.length}, kept=${keptSnapCount}, idx14=${Boolean(pruned65[14]?.snapshot)}, idx15=${Boolean(pruned65[15]?.snapshot)}`);
}

// 5f. Rekonstruksi skor snapshot konsisten dengan Acak Opsi ON dan OFF
const qTwkSnap = questions.find((q) => q.subtest === 'TWK');
const qTiuSnap1 = questions.find((q) => q.subtest === 'TIU' && q.aspect === 'Figural - Penalaran Matriks');
const qTiuSnap2 = questions.find((q) => q.subtest === 'TIU' && q.id !== qTiuSnap1?.id);
const qTkpSnap = questions.find((q) => q.subtest === 'TKP');
if (qTwkSnap && qTiuSnap1 && qTiuSnap2 && qTkpSnap) {
  const tkp4Idx = qTkpSnap.weights.indexOf(4);
  const testSnap = {
    items: [
      [qTwkSnap.id, qTwkSnap.correctIndex, 20, 0],
      [qTiuSnap1.id, (qTiuSnap1.correctIndex + 1) % 5, 72, 1],
      [qTiuSnap2.id, null, 15, 0],
      [qTkpSnap.id, tkp4Idx, 25, 0]
    ],
    mode: 'cat',
    pkg: 'paket1',
    title: 'Uji Snapshot',
    elapsedSec: 132,
    limitSec: 1680,
    targetScoreAtSubmit: 400
  };
  const recOff = core.reconstructSessionFromSnapshot(testSnap, questions, { shuffleOptions: false });
  const recOn = core.reconstructSessionFromSnapshot(testSnap, questions, { shuffleOptions: true, rng: mulberry32(2026) });
  if (!recOff || !recOn || recOff.res.rawTotal !== 9 || recOn.res.rawTotal !== 9 || recOff.res.rawMax !== 20 || recOn.res.rawMax !== 20) {
    fail('unit:reconstructSnapshot', `skor rekonstruksi ON/OFF harus 9/20, hasil OFF=${recOff?.res?.rawTotal}/${recOff?.res?.rawMax}, ON=${recOn?.res?.rawTotal}/${recOn?.res?.rawMax}`);
  }
  if (!recOff.session.flagged[qTiuSnap1.id] || !recOn.session.flagged[qTiuSnap1.id]) {
    fail('unit:reconstructSnapshot', 'flag ragu-ragu tidak terekonstruksi');
  }
}

// 5g. Diagnosis Personal (buildSessionDiagnosis): 3 skenario wajib
const pkg1Qs = questions.filter((q) => q.pkg === 'paket1').slice(0, 10);
// (a) Data belum cukup (0/10 terjawab dalam 5 dtk)
const diagZero = core.buildSessionDiagnosis({
  questions: pkg1Qs,
  answers: {},
  questionTimes: {},
  kind: 'mini',
  pkg: 'sprint',
  elapsedSeconds: 5,
  targetScore: 400
});
if (diagZero.tier !== 'insufficient_data' || diagZero.weakestAspect !== null || !diagZero.summary.includes('0 dari 10') || !diagZero.summary.includes('00:05')) {
  fail('unit:buildSessionDiagnosis(insufficient)', `harus insufficient_data tanpa vonis aspek lemah, hasil: ${JSON.stringify({ tier: diagZero.tier, weak: diagZero.weakestAspect, summary: diagZero.summary })}`);
}

// (b) Ada aspek lemah spesifik + tempo lambat (> 54 dtk/soal)
const matQs = questions.filter((q) => q.aspect === 'Figural - Penalaran Matriks').slice(0, 2);
const twk2 = questions.filter((q) => q.subtest === 'TWK' && q.aspect === 'Nasionalisme').slice(0, 2);
const tkp2 = questions.filter((q) => q.subtest === 'TKP' && q.aspect === 'Pelayanan Publik').slice(0, 2);
const mixQs = [...twk2, ...matQs, ...tkp2];
const mixAns = {
  [twk2[0].id]: twk2[0].correctIndex,
  [twk2[1].id]: twk2[1].correctIndex,
  [matQs[0].id]: (matQs[0].correctIndex + 1) % 5,
  [matQs[1].id]: (matQs[1].correctIndex + 1) % 5,
  [tkp2[0].id]: tkp2[0].weights.indexOf(5),
  [tkp2[1].id]: tkp2[1].weights.indexOf(5)
};
const mixTimes = {
  [twk2[0].id]: 25, [twk2[1].id]: 25,
  [matQs[0].id]: 72, [matQs[1].id]: 68,
  [tkp2[0].id]: 30, [tkp2[1].id]: 30
};
const diagWeak = core.buildSessionDiagnosis({
  questions: mixQs,
  answers: mixAns,
  questionTimes: mixTimes,
  kind: 'mini',
  pkg: 'paket1',
  elapsedSeconds: 250,
  targetScore: 400
});
const paceRowText = (diagWeak.rows.find((r) => r.kind === 'pace') || {}).text || '';
if (diagWeak.tier !== 'needs_work' || diagWeak.weakestAspect?.aspect !== 'Figural - Penalaran Matriks' || !paceRowText.includes('70 dtk/soal')) {
  fail('unit:buildSessionDiagnosis(needs_work)', `harus needs_work + aspek Matriks + tempo 70 dtk/soal, hasil: ${JSON.stringify({ tier: diagWeak.tier, weak: diagWeak.weakestAspect, pace: paceRowText })}`);
}

// (c) Performa sangat kuat (>= 85% & tempo <= 54 dtk/soal)
const strongAns = {};
const strongTimes = {};
pkg1Qs.forEach((q) => {
  strongAns[q.id] = core.bestOptionIndex(q);
  strongTimes[q.id] = 30;
});
const diagStrong = core.buildSessionDiagnosis({
  questions: pkg1Qs,
  answers: strongAns,
  questionTimes: strongTimes,
  kind: 'mini',
  pkg: 'paket1',
  elapsedSeconds: 300,
  targetScore: 400
});
if (diagStrong.tier !== 'strong' || !diagStrong.actions.some((a) => a.type === 'next_pkg' && a.pkg === 'paket2')) {
  fail('unit:buildSessionDiagnosis(strong)', `harus strong dengan rekomendasi next_pkg=paket2, hasil: ${JSON.stringify({ tier: diagStrong.tier, actions: diagStrong.actions })}`);
}

// 5h. T-01: enforceCatDeadlineIfExpired (tolak perubahan & picu timeout saat melewati endTime)
let timeoutReason = null;
const expiredCatSession = { mode: 'cat', finished: false, endTime: 10000, answers: {} };
const activeCatSession = { mode: 'cat', finished: false, endTime: 20000, answers: {} };
const didExpire1 = core.enforceCatDeadlineIfExpired(expiredCatSession, {
  nowTs: 10000,
  onTimeout: (opts) => { timeoutReason = opts && opts.reason; }
});
const didExpire2 = core.enforceCatDeadlineIfExpired(activeCatSession, {
  nowTs: 15000,
  onTimeout: () => { fail('unit:enforceCatDeadline', 'sesi belum melewati endTime tidak boleh timeout'); }
});
if (!didExpire1 || timeoutReason !== 'timeout' || didExpire2) {
  fail('unit:enforceCatDeadline', `didExpire1=${didExpire1}, reason=${timeoutReason}, didExpire2=${didExpire2}`);
}

// 5i. T-02 & T-03: Round-trip impor–ekspor backup sesi panjang (201 soal & 1.500 soal) tanpa pemotongan diam-diam
const makeSnapItems = (n) => Array.from({ length: n }, (_, i) => [questions[i % questions.length].id, i % 5, 12, 0]);
const longBackupRaw = {
  app: 'SiapASN',
  version: 4,
  exportedAt: new Date().toISOString(),
  history: [
    {
      isoDate: '2026-12-01T08:00:00.000Z',
      dateLabel: '01 Des 08:00',
      mode: 'practice',
      pkg: 'custom',
      kind: 'practice',
      totalQuestions: 201,
      answeredCount: 201,
      rawTotal: 905,
      rawMax: 1005,
      label: 'Latihan 201 Soal',
      snapshot: { items: makeSnapItems(201), mode: 'practice', title: 'Latihan 201 Soal', elapsedSec: 1200, limitSec: 0, totalMax: 1005 }
    },
    {
      isoDate: '2026-12-01T09:00:00.000Z',
      dateLabel: '01 Des 09:00',
      mode: 'practice',
      pkg: 'custom',
      kind: 'practice',
      totalQuestions: 1500,
      answeredCount: 1500,
      rawTotal: 7500,
      rawMax: 7500,
      label: 'Latihan 1500 Soal',
      snapshot: { items: makeSnapItems(1500), mode: 'practice', title: 'Latihan 1500 Soal', elapsedSec: 3600, limitSec: 0, totalMax: 7500 }
    }
  ]
};
const roundTripJson = JSON.parse(JSON.stringify(longBackupRaw));
const validatedLong = core.validateBackupPayloadCore(roundTripJson);
if (
  validatedLong.history.length !== 2 ||
  validatedLong.history[0].totalQuestions !== 201 ||
  validatedLong.history[0].snapshot.items.length !== 201 ||
  validatedLong.history[1].totalQuestions !== 1500 ||
  validatedLong.history[1].rawTotal !== 7500 ||
  validatedLong.history[1].snapshot.items.length !== 1500 ||
  validatedLong.adjustments.length !== 0
) {
  fail('unit:backupLongSession', `round-trip 201 & 1500 soal terpotong: len0=${validatedLong.history[0]?.snapshot?.items?.length}, len1=${validatedLong.history[1]?.snapshot?.items?.length}, raw1=${validatedLong.history[1]?.rawTotal}`);
}

// 5j. T-04: Simulasi kegagalan penyimpanan pada finishSession (autosave aktif tidak terhapus saat gagal)
let activeClearedOnFail = false;
const failSaveRes = core.finalizeSessionSave({
  saveState: () => false,
  clearActive: () => { activeClearedOnFail = true; }
});
let activeClearedOnThrow = false;
const throwSaveRes = core.finalizeSessionSave({
  saveState: () => { throw new Error('QuotaExceededError'); },
  clearActive: () => { activeClearedOnThrow = true; }
});
let activeClearedOnOk = false;
const okSaveRes = core.finalizeSessionSave({
  saveState: () => true,
  clearActive: () => { activeClearedOnOk = true; }
});
if (failSaveRes.savedOk || activeClearedOnFail || throwSaveRes.savedOk || activeClearedOnThrow || !okSaveRes.savedOk || !activeClearedOnOk) {
  fail('unit:finalizeSessionSave', 'urutan simpan aman gagal menjaga autosave aktif saat storage error');
}

// 5k. T-09: Sanitasi questionNotes korup (angka, null, objek, array tidak crash)
const cleanNotesTest = core.sanitizeNotesMap({
  'twk-1': 'Catatan valid',
  'twk-2': 12345,
  'twk-3': null,
  'twk-4': { nested: true },
  'twk-5': ['arr']
});
if (Object.keys(cleanNotesTest).length !== 1 || cleanNotesTest['twk-1'] !== 'Catatan valid') {
  fail('unit:sanitizeNotesMap', `gagal menyaring catatan korup: ${JSON.stringify(cleanNotesTest)}`);
}

console.log('Uji Unit Audit  : trimHistoryToLatest (500 terbaru) OK | sanitizeSvg (allowlist) OK | applyDailyProgressLog (0 jawab = +0) OK | questionMastery OK | pruneHistorySnapshots (50 terbaru) OK | reconstructSnapshot (ON/OFF) OK | buildSessionDiagnosis (3 kondisi) OK | enforceCatDeadline OK | backupLongSession (201 & 1500) OK | finalizeSessionSave OK | sanitizeNotesMap OK');

if (errors.length) {
  console.error(`\nVALIDASI GAGAL (${errors.length} masalah):`);
  errors.slice(0, 50).forEach((e) => console.error(' - ' + e));
  if (errors.length > 50) console.error(` ... dan ${errors.length - 50} lainnya`);
  process.exit(1);
}
console.log(`\nVALIDASI LULUS: skema ${questions.length} soal valid dan semua kunci benar menghasilkan skor maksimal (550 / 100%).`);
