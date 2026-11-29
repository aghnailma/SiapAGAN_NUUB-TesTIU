# SiapASN — Ruang Belajar Pribadi & Simulasi CAT CPNS 2026

Aplikasi web statis untuk belajar mandiri dan simulasi CAT SKD CPNS 2026 (TWK, TIU, TKP) yang dirancang ringan, gratis, tanpa login, dan siap di-deploy ke **GitHub Pages**.

## Fitur Utama
- **474 Soal Terkurasi** (`150 TWK`, `174 TIU` termasuk `35 Figural Bergambar SVG` + `10 Figural Teks`, `150 TKP`; `15` paket latihan + mode **Full Marathon 110 Soal · 100/130 Menit**, Mini Tryout, Sprint 54 Detik, Tes Kesiapan Awal) dengan pengacakan urutan opsi per sesi.
- **Jalur Belajar Pemula & Pendalaman (30 Modul)** berurutan dilengkapi ringkasan materi, trik cepat, dan kuis latihan langsung berpembahasan.
- **Bank Pembahasan Lengkap** dengan infinite scroll ringan, status *Sudah Dipahami*, mode *active recall*, pencarian, filter subtes & Figural Bergambar, catatan pribadi, bookmark, dan baca suara (TTS).
- **75 Flashcard Hafalan**, **10 Bab E-Book Ringkas**, dan **24 Istilah Kunci SKD**.
- **Kalkulator & Passing Grade SKD** mengacu pada **KepmenPANRB Nomor 674 Tahun 2026**.
- **Stabilitas & Privasi**: timer berbasis timestamp (auto-submit bila waktu habis), autosave sesi ujian ke `localStorage`, serta ekspor/impor backup JSON tervalidasi.

## Struktur Proyek
```text
.
├── index.html            # Halaman utama aplikasi
├── styles.css            # Gaya khusus, Dark Mode, micro-interactions, reduced-motion, & print
├── app.js                # Logika aplikasi (memuat data JSON via fetch relatif)
├── .nojekyll             # Mencegah pemrosesan Jekyll di GitHub Pages
├── data/
│   ├── questions.json    # 474 soal SKD (TWK 150, TIU 174, TKP 150)
│   ├── modules.json      # 30 modul, 3 tahap belajar, 10 bab e-book, 24 glosarium
│   └── flashcards.json   # 75 kartu flashcard
└── scripts/
    └── validate.js       # Validasi skema 474 soal & simulasi skor 550 / 100%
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
Untuk memastikan skema seluruh 474 soal valid dan simulasi kunci benar menghasilkan skor maksimal (`550 / 100%`):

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
