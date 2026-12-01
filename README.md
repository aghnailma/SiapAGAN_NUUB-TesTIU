# SiapASN — Ruang Belajar Pribadi & Simulasi CAT CPNS 2026

Aplikasi web statis untuk belajar mandiri dan simulasi CAT SKD CPNS 2026 (TWK, TIU, TKP) yang dirancang ringan, gratis, tanpa login, dan siap di-deploy ke **GitHub Pages**.

## Fitur Utama
- **Selaras 100% Kisi-Kisi KepmenPANRB No. 674 Tahun 2026 (Lampiran I & II)**:
  - **TWK (5 Aspek Resmi):** Nasionalisme, Integritas, Bela Negara, *Empat Konsensus Kebangsaan*, dan *Bahasa Indonesia*.
  - **TIU (3 Kelompok / 10 Sub-Aspek Resmi + Pengayaan):** Verbal (Silogisme, *Penalaran Induktif*, Analitis + Pengayaan Analogi), Numerik (Berhitung, Deret Angka, Perbandingan Kuantitatif, Soal Cerita), dan Figural (Serial, Analogi, *Penalaran Matriks* + Pengayaan Ketidaksamaan & Ruang/Pencerminan).
  - **TKP (6 Aspek Resmi):** Pelayanan Publik, Jejaring Kerja, Sosial Budaya, *Adaptasi terhadap Perkembangan TIK*, Profesionalisme, dan Anti Radikalisme.
- **Beranda Terstruktur & Diagnostik**: hero ringkas + pita kredibilitas regulasi (`jdih.menpan.go.id`), progres subtes dengan penanda ambang batas vertikal (TWK 65, TIU 80, TKP 166), peta kelemahan bertab (`TWK | TIU | TKP`), panduan kisi-kisi interaktif 2026, kartu passing grade, alur belajar 2×2, grafik tren Chart.js, serta backup/pulihkan JSON.
- **1.500 Soal Terkurasi** (`500 TWK`, `500 TIU` termasuk `150 Figural`: `120 Figural SVG` + `30 Figural Teks`, `500 TKP`; `500 Standar + 1.000 HOTS`; `50` paket seragam @ 30 soal dengan filter kelompok paket `1–10`, `11–20`, `21–30`, `31–40`, `41–50`, & `Belum Dikerjakan` + mode **Full Marathon 110 Soal · 100/130 Menit**, Mini Tryout, Sprint 54 Detik, Tes Kesiapan Awal) dengan pengacakan urutan opsi per sesi.
- **Jalur Belajar Pemula & Pendalaman (30 Modul)** berurutan dilengkapi ringkasan materi, trik cepat, dan kuis latihan langsung berpembahasan (tersimpan otomatis).
- **Bank Pembahasan Lengkap** dengan infinite scroll ringan, status *Sudah Dipahami*, sorot kata kunci otomatis, mode *active recall*, pencarian, filter subtes & **Figural (150: 120 SVG · 30 Teks)** (`Semua`, `Serial`, `Analogi`, `Penalaran Matriks`, `Pengayaan`), catatan pribadi, bookmark, dan baca suara (TTS).
- **100 Flashcard Hafalan**, **10 Bab E-Book Ringkas SKD 2026**, dan **30 Istilah Kunci SKD**.
- **Stabilitas & Privasi**: timer berbasis timestamp (auto-submit bila waktu habis), autosave sesi ujian ke `localStorage`, serta ekspor/impor backup JSON tervalidasi.

## Struktur Proyek
```text
.
├── index.html            # Halaman utama aplikasi
├── styles.css            # Gaya khusus, Dark Mode, micro-interactions, reduced-motion, & print
├── app.js                # Logika aplikasi (memuat data JSON via fetch relatif)
├── .nojekyll             # Mencegah pemrosesan Jekyll di GitHub Pages
├── data/
│   ├── questions.json    # 1.500 soal SKD dalam 50 paket seragam (500 TWK, 500 TIU, 500 TKP; 150 Figural)
│   ├── modules.json      # 30 modul, 3 tahap belajar, 10 bab e-book, 30 glosarium
│   └── flashcards.json   # 100 kartu flashcard
└── scripts/
    └── validate.js       # Validasi skema 1.500 soal, 50 paket, 150 figural, 30 modul & simulasi skor 550 / 100%
```

## Cara Menjalankan Secara Lokal
Aplikasi memuat data JSON menggunakan `fetch('./data/...')`. Karena kebijakan keamanan browser (CORS), jangan membuka `index.html` langsung lewat `file://`. Jalankan server lokal di folder proyek:

```bash
# Opsi 1: Node.js
npx serve .

# Opsi 2: Python 3
python -m http.server 8080
```

Kemudian buka `http://localhost:8080` (atau port yang ditampilkan `serve`) di browser.

## Validasi Bank Soal
Untuk memastikan skema seluruh 1.500 soal valid, 50 paket seragam (@ 30 soal), tepat 150 Figural (`120 SVG + 30 Teks`), seluruh 30 kuis modul valid, dan simulasi kunci benar menghasilkan skor maksimal (`550 / 100%`):

```bash
node scripts/validate.js
```

## Cara Deploy ke GitHub Pages
1. Push repositori ini ke GitHub (branch `main`). File `.nojekyll` dan `.gitignore` sudah disiapkan agar arsip lama di `_archive/` tidak ikut terunggah.
2. Buka repositori di GitHub → **Settings** → **Pages**.
3. Pada bagian **Build and deployment**, pilih:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` dan folder `/ (root)`
4. Klik **Save** dan tunggu 1–2 menit hingga situs aktif di `https://<username>.github.io/<nama-repo>/`.

---
*Buatan Aghna Ilma*
