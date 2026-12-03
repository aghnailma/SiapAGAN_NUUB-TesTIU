# SiapASN 2026 — Platform Belajar & Simulasi CAT SKD CPNS

> *Buatan AI*

**SiapASN 2026** adalah aplikasi web belajar mandiri dan simulasi CAT SKD CPNS berbasis **KepmenPANRB No. 674 Tahun 2026**. Aplikasi berjalan 100% *client-side* (HTML5, CSS3, Vanilla JavaScript, dan data JSON statis), gratis, tanpa login, dan menyimpan seluruh progres secara lokal di `localStorage` browser perangkat Anda.

- **Akses Langsung:** https://aghnailma.github.io/SiapASN/
- **Catatan Independen:** SiapASN adalah sarana belajar mandiri yang mengacu pada regulasi publik **KepmenPANRB No. 674 Tahun 2026** dan **bukan** situs resmi BKN maupun KemenPANRB.

---

## Struktur 5 Tab Utama & Fitur Terkini

Navigasi utama tersusun berurutan pada Desktop maupun Mobile: **`Beranda`** → **`Materi`** → **`Simulasi CAT`** → **`Bank Pembahasan`** → **`Target & Skor`**, ditambah menu **`Setelan`** (ikon gerigi).

### 1. Beranda
- **Dasbor Pribadi (`Progres & Target Belajar Saya`):** Ringkasan capaian proyeksi TWK, TIU, dan TKP terhadap ambang batas serta target skor pribadi.
- **3 Panel Accordion Tertutup Default:**
  - `Peta Kelemahan Sub-Materi Saya` (urut dari akurasi terendah, dengan tombol cepat *Latih* & *Pembahasan*).
  - `Analisis & Tren Skor Saya` (grafik perbandingan subtes & kurva tren Full Marathon dengan tooltip kontras tinggi di Light & Dark Mode).
  - `Riwayat Sesi Latihan Saya` (filter `Semua`, `Full Marathon`, dan `Tryout & Latihan` beserta snapshot hasil & pembahasan).

### 2. Materi (4 Sub-Tab Berurutan)
1. **`Modul (30)`:** Tersedia dalam 2 mode tampilan — **Jalur Pemula (1–30)** berurutan (Tahap 1–3) dan **Katalog & Filter** — masing-masing dilengkapi ringkasan, contoh kasus/rumus, trik anti-jebakan, catatan pribadi, serta kuis latihan terintegrasi (`30/30` kuis modul tervalidasi).
2. **`Flashcard (100)`:** Kartu hafalan interaktif berbasis penguasaan (*spaced-repetition mastery*) dengan dukungan skala teks `A`/`A+`/`A++`.
3. **`Trik & E-Book`:** Gabungan **Trik & Contekan Cepat**, **Glosarium 30 Istilah Kunci** (pencarian instan), dan **E-Book Ringkas 10 Bab** yang dilengkapi baca suara (**TTS**).
4. **`Kisi-Kisi (21)`:** Daftar lengkap **21 indikator resmi SKD 2026** (`TWK` 5 aspek, `TIU` 3 kelompok / 10 indikator, `TKP` 6 aspek) lengkap dengan penanda pembaruan 2026 dan tombol **Latih Topik** langsung ke soal terkait.

### 3. Simulasi CAT
- **`Tes Cepat`:** Tes Kesiapan Awal (**15 soal / 10 menit**), Sprint Cepat (**10 soal**), dan Latihan Santai (**5 soal**) serta pintasan latihan cepat per subtes.
- **`Tryout CAT`:**
  - **50 Paket Seragam** (@ 30 soal: 10 TWK, 10 TIU, 10 TKP; `28 menit`) dengan pengelompokan paket `1–10` hingga `41–50` dan filter `Belum Dikerjakan`.
  - **Full Marathon 110 Soal (100 Menit)** berstandar BKN (`30 TWK`, `35 TIU`, `45 TKP`; skor maksimal `550`, tersedia pula opsi `130 menit` untuk Disabilitas Netra).
- **`Latihan Kustom`:** Pilih subtes, topik/indikator, jumlah soal, tingkat kesulitan (`Standar` / `HOTS`), atau ulangi dari Bank Kesalahan / Bookmark / Drill Figural.
- **Mesin Ujian & Ergonomi:** Timer berbasis *timestamp* deadline (`enforceCatDeadline`), *autosave recovery* saat halaman dimuat ulang, papan coretan (*scratchpad*), **Mode Zen**, *Lightbox Zoom* untuk visual Figural SVG, serta navigasi keyboard penuh (`A`–`E` / `1`–`5`, panah `radiogroup`, `R` untuk ragu-ragu).

### 4. Bank Pembahasan
- Eksplorasi seluruh **1.500 soal** dengan filter subtes, *Dynamic Sub-Chips* per indikator/topik, status penguasaan (`Perlu Diulang`, `Sudah Dipahami`, `Belum Dikerjakan`), filter atribut (`HOTS`, `Bookmark`, `Pernah Salah`, `Catatan`), serta pencarian teks instan (*debounced* `180 ms`).
- Dilengkapi **Mode *Active Recall*** (sembunyikan kunci & pembahasan), **catatan pribadi** per soal (maks. `5.000` karakter), bookmark, salin teks, dan baca suara (**TTS**).

### 5. Target & Skor
- **Kalkulator & Target Skor Saya:** Simulasi interaktif kombinasi skor TWK, TIU, dan TKP terhadap target pribadi (`311–550` / `286–550`) serta proyeksi otomatis dari riwayat tryout.
- **Referensi Resmi Nilai Ambang Batas SKD 2026:** Formasi Umum (`TWK ≥ 65`, `TIU ≥ 80`, `TKP ≥ 166`), Cumlaude & Diaspora (`TIU ≥ 85`, kumulatif `≥ 311`), serta Disabilitas / Putra-Putri Papua / Daerah Tertinggal (`TIU ≥ 60`, kumulatif `≥ 286`).

### 6. Setelan (2 Sub-Tab) & Panduan Alur
- **`Preferensi`:** Tema Terang (*Cool Matte Paper*) & Gelap (*Midnight Obsidian–Lavender* WCAG 2.1 AA), ukuran teks (`A` / `A+` / `A++`), sorot kata kunci otomatis, kecepatan baca suara (**TTS**), **Timer Pomodoro (`25/5` menit)**, cetak halaman (`@media print`), serta tombol buka ulang **Popup Alur Belajar SiapASN**.
- **`Data & Backup`:** Ekspor & impor progres dalam format `.json` tervalidasi hingga **`10 MiB`** (mendukung snapshot sesi panjang hingga `1.500` soal) beserta pratinjau sebelum impor, serta **Reset Semua Data**.

---

## Ringkasan Bank Konten (Tervalidasi 100%)

| Subtes | Jumlah Soal | Indikator Resmi 2026 | Keterangan |
|---|---:|---|---|
| **TWK** | **500** | 5 indikator: Nasionalisme (104), Integritas (81), Bela Negara (70), Empat Konsensus Kebangsaan (139), Bahasa Indonesia (106) | Mengacu UUD NRI 1945 & EYD V |
| **TIU** | **500** | 10 indikator dalam 3 kelompok:<br>• **Verbal (156):** Silogisme (57), Penalaran Induktif (57), Analitis (42)<br>• **Numerik (194):** Berhitung (31), Deret Angka (50), Perbandingan Kuantitatif (43), Soal Cerita (70)<br>• **Figural (150):** Serial (44), Analogi (46), Penalaran Matriks (60) | Figural: **120 visual SVG** (`sanitizeSvg` allowlist-safe) + **30 soal teks** |
| **TKP** | **500** | 6 indikator: Pelayanan Publik (121), Jejaring Kerja (93), Sosial Budaya (60), Adaptasi TIK (88), Profesionalisme (88), Anti Radikalisme (50) | Sebaran opsi skor 5 merata tepat **20%** pada A–E (`100` per posisi) |
| **Total** | **1.500** | **21 indikator resmi** (`50 paket seragam` @ 30 soal) | **500 Standar + 1.000 HOTS** |

Konten pendukung terintegrasi: **30 Modul + Kuis**, **100 Flashcard**, **30 Istilah Kunci (Glosarium)**, dan **10 Bab E-Book Ringkas**.

---

## Struktur Repositori & Validasi Teknis (Untuk Pengelola)

```text
.
├── index.html            # Aplikasi utama (5 tab, 4 sub-tab Materi, Setelan 2 sub-tab, modal & lightbox)
├── styles.css            # Desain sistem Light/Dark Mode (WCAG 2.1 AA), skala teks, responsif, & cetak
├── app.js                # Mesin CAT, filter explorer, backup tervalidasi, TTS, Pomodoro, & aksesibilitas
├── .nojekyll             # Konfigurasi statis GitHub Pages
├── assets/
│   ├── favicon.svg       # Ikon aplikasi
│   ├── apple-touch-icon.png
│   └── og-preview.png    # Gambar pratinjau Open Graph / Twitter Card
├── data/
│   ├── questions.json    # 1.500 soal SKD (50 paket; 21 indikator resmi 2026; 120 SVG + 30 teks Figural)
│   ├── modules.json      # 30 modul, 3 tahap belajar, 10 bab e-book, & 30 istilah kunci
│   └── flashcards.json   # 100 kartu flashcard hafalan
└── scripts/
    └── validate.js       # Validasi skema 1.500 soal, 50 paket, 30 modul, 100 flashcard, & 11 uji unit inti
```

Untuk memverifikasi integritas seluruh 1.500 soal, 50 paket, 30 modul, 100 flashcard, 30 istilah kunci, simulasi Marathon (`200/200` sesi = `550/550`), dan 11 uji unit internal:

```bash
node scripts/validate.js
```

---

*Buatan AI*
