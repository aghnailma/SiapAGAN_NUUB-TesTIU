# SiapASN 2026 — Platform Belajar & Simulasi CAT SKD CPNS

> *Buatan Aghna Ilma*

**SiapASN 2026** adalah aplikasi web *client-side* murni (HTML5, CSS3, Vanilla JavaScript, dan data JSON statis) tanpa backend maupun database, dirancang untuk belajar mandiri dan simulasi CAT SKD CPNS mengacu pada **KepmenPANRB No. 674 Tahun 2026**. Aplikasi ini ringan, gratis, tanpa akun/login, siap di-host di **GitHub Pages**, maupun disematkan (*embed*) di **Google Sites**.

---

## Struktur Bank Konten (Tervalidasi 100% — 21 Indikator Resmi 2026)

Seluruh bank soal terdiri atas **1.500 soal** yang tersusun dalam **50 paket seragam** (@ 30 soal: 10 TWK, 10 TIU, 10 TKP) dengan komposisi **500 Standar + 1.000 HOTS**, 100% murni **21 indikator resmi KepmenPANRB No. 674 Tahun 2026** (0 soal di luar indikator resmi):

| Subtes | Jumlah Soal | Indikator Resmi 2026 | Keterangan Kualitas |
|---|---:|---|---|
| **TWK** | **500** | 5 indikator: Nasionalisme (104), Integritas (81), Bela Negara (70), Empat Konsensus Dasar / Kebangsaan (139), Bahasa Indonesia (106) | Kunci & pembahasan terverifikasi konsisten dengan UUD NRI 1945 & EYD V |
| **TIU** | **500** | 10 indikator dalam 3 kelompok:<br>• **Verbal (156):** Silogisme (57), Penalaran Induktif (57), Analitis (42)<br>• **Numerik (194):** Berhitung (31), Deret Angka (50), Perbandingan Kuantitatif (43), Soal Cerita (70)<br>• **Figural (150):** Serial (44), Analogi (46), Penalaran Matriks (60) | Figural terdiri atas **120 visual SVG** (`sanitizeSvg` allowlist-safe) + **30 soal teks** |
| **TKP** | **500** | 6 indikator: Pelayanan Publik (121), Jejaring Kerja (93), Sosial Budaya (60), Adaptasi TIK (88), Profesionalisme (88), Anti Radikalisme (50) | Sebaran posisi **skor 5 merata tepat 20%** pada opsi A–E (`100` per posisi) |
| **Total Bank Soal** | **1.500** | **21 indikator resmi** (`50 paket seragam`) | **500 Standar + 1.000 HOTS** |

**Konten Pendukung Terintegrasi:**
- **30 Modul Pembelajaran** bertahap (Tahap 1–3) lengkap dengan ringkasan, contoh, trik cepat, dan kuis latihan terintegrasi (`30/30` kuis modul tervalidasi).
- **100 Flashcard Hafalan** berbasis penguasaan (*spaced-repetition mastery*).
- **30 Istilah Kunci (Glosarium)** & **10 Bab E-Book Ringkas / Contekan Cepat SKD 2026**.

---

## Fitur Utama Aplikasi

- **Alur Belajar 5 Tab Terstruktur:**
  **`Beranda`** → **`Materi`** → **`Simulasi CAT`** → **`Bank Pembahasan`** → **`Target & Skor`** (konsisten pada navigasi Desktop dan drawer Mobile).
- **Mode Simulasi CAT Lengkap:**
  - **50 Paket Tryout (30 Soal / 28 Menit)** dengan pengelompokan paket `1–10` hingga `41–50` serta filter `Belum Dikerjakan`.
  - **Full Marathon 110 Soal (100 Menit)** berstandar BKN (`30 TWK`, `35 TIU`, `45 TKP`; skor maksimal `550`) lengkap dengan penegakan batas waktu otomatis berbasis *timestamp* (`enforceCatDeadlineIfExpired`), autosave sesi aktif, serta urutan penyimpanan hasil yang aman saat `localStorage` penuh.
  - **Latihan Kustom** berdasarkan subtes, indikator/topik, jumlah soal, dan tingkat kesulitan (`Standar` / `HOTS`), serta pengacakan urutan opsi per sesi.
- **Bank Pembahasan Interaktif:**
  - **Filter Turunan Kontekstual (*Dynamic Sub-Chips*):** Filter indikator spesifik per subtes — 1 tingkat untuk **TWK** (5 indikator) & **TKP** (6 indikator), serta 2 tingkat untuk **TIU** (`Verbal` / `Numerik` / `Figural` → sub-indikator) dengan hitungan dinamis yang harmonis dengan status penguasaan (`Perlu Diulang`, `Sudah Dipahami`, `Belum Dikerjakan`), filter atribut (`HOTS`, `Bookmark`, `Pernah Salah`, `Catatan`), dan pencarian teks.
  - Mode ***Active Recall*** (sembunyikan kunci & pembahasan), sorot kata kunci otomatis, catatan pribadi per soal, bookmark, salin teks, dan baca suara (**TTS**).
- **Aksesibilitas & Ergonomi Mobile:**
  - **Tema Terang & Gelap** dengan kontras warna **WCAG 2.1 AA** (≥ 4,5:1 untuk teks/tombol utama dan ≥ 3:1 untuk border input).
  - ***Lightbox Zoom* untuk Figural SVG** (tombol `Perbesar Gambar` di layar ujian, pembahasan, Bank Pembahasan, dan kuis modul) dengan wadah *scrollable* lebar penuh, tombol tutup `44×44 px`, klik backdrop, dan dukungan tombol `Esc`.
  - **Custom Dropdown Aksesibel** (`role="combobox"` + `role="listbox"` + navigasi keyboard `ArrowUp/ArrowDown/Enter/Space/Escape`) pada seluruh `<select>`, semantik `role="radiogroup"`/`role="radio"` dengan pemulihan fokus opsi, `aria-current="step"` pada navigator soal, target sentuh mobile ≥ `40×40 px`, **Pintasan Keyboard (`A–E`, `R`)** yang dapat diaktifkan/nonaktifkan di Setelan, serta dukungan cetak (`@media print`).
- **Kalkulator Target & Passing Grade:**
  - Mendukung ambang batas resmi **Formasi Umum** (`TWK ≥ 65`, `TIU ≥ 80`, `TKP ≥ 166`), **Cumlaude & Diaspora** (`TIU ≥ 85`, kumulatif ≥ `311`), serta **Disabilitas / Putra-Putri Papua / Daerah Tertinggal** (`TIU ≥ 60`, kumulatif ≥ `286`).

---

## Panduan Penggunaan & Backup Data (Untuk Peserta Belajar)

Seluruh progres belajar Anda—riwayat tryout beserta snapshot pembahasan, status penguasaan soal (`Sudah Dipahami` / `Perlu Diulang`), bank kesalahan, bookmark, progres modul & kuis, flashcard, serta catatan pribadi—disimpan **secara lokal di `localStorage` browser** pada perangkat Anda (tidak dikirim ke server mana pun).

Agar progres Anda tetap aman saat **berganti perangkat**, **mengganti browser**, atau **membersihkan data/cache browser**:
1. **Ekspor Backup (`.json`):**
   - Buka menu **Setelan** (ikon gerigi di pojok kanan atas) → bagian **Data & Cadangan** → klik **Ekspor**.
   - Browser akan mengunduh berkas JSON ringkas (`siapasn-progres-pribadi.json`) dan menampilkan ukuran berkasnya. Simpan berkas ini di Google Drive, flashdisk, atau folder aman Anda.
2. **Impor / Pulihkan Backup:**
   - Pada perangkat atau browser tujuan, buka **Setelan** → **Data & Cadangan** → klik **Impor** lalu pilih berkas `.json` backup Anda.
   - Mendukung ukuran berkas hingga **10 MiB** dan sesi latihan panjang hingga **1.500 butir soal** per snapshot, lengkap dengan pratinjau isi backup dan peringatan eksplisit bila ada penyesuaian sebelum menimpa data lokal.
3. **Pemulihan Darurat:**
   - Jika ruang penyimpanan browser penuh saat menyelesaikan tryout, autosave sesi aktif tetap dipertahankan dan layar hasil menyediakan tombol **Coba Simpan Ulang** serta **Unduh Backup Darurat (`.json`)**.

---

## Struktur Repositori

```text
.
├── index.html            # Halaman utama aplikasi (5 tab alur belajar, modal, & lightbox SVG)
├── styles.css            # Gaya antarmuka, tema Terang/Gelap (WCAG AA), custom dropdown, & cetak
├── app.js                # Logika aplikasi, mesin CAT, filter dinamis, backup, & core pure logic
├── favicon.svg           # Ikon aplikasi
├── .nojekyll             # Menonaktifkan pemrosesan Jekyll di GitHub Pages
├── data/
│   ├── questions.json    # 1.500 soal SKD (50 paket seragam; 21 indikator resmi 2026; 120 SVG + 30 teks Figural)
│   ├── modules.json      # 30 modul pembelajaran, 3 tahap belajar, 10 bab e-book, & 30 istilah kunci
│   └── flashcards.json   # 100 kartu flashcard hafalan
└── scripts/
    └── validate.js       # Skrip validasi skema 1.500 soal, kunci ketat 21 indikator, simulasi CAT, & uji unit inti
```

---

## Menjalankan Secara Lokal

Karena aplikasi memuat berkas JSON menggunakan `fetch('./data/...')`, browser modern memblokir pemuatan langsung lewat protokol `file://` (kebijakan CORS). Jalankan server HTTP statis dari direktori proyek:

```bash
# Opsi 1: Node.js (serve)
npx serve .

# Opsi 2: Node.js (http-server)
npx http-server . -p 8080 -c-1

# Opsi 3: Python 3
python -m http.server 8080
```

Atau gunakan ekstensi **Live Server** di VS Code, lalu buka alamat lokal (mis. `http://localhost:8080`) di browser.

---

## Validasi Integritas Data & Uji Unit

Jalankan skrip validasi berikut untuk memverifikasi seluruh 1.500 soal (skema, kunci ketat 21 indikator resmi 2026, 50 paket seragam, paritas 120 SVG + 30 teks Figural, 30/30 kuis modul, 100 flashcard, 30 glosarium, 200 sesi simulasi Marathon `550/550`), serta seluruh uji unit fungsi inti (`sanitizeSvg`, `enforceCatDeadlineIfExpired`, round-trip backup 201 & 1.500 soal, urutan simpan aman `finalizeSessionSave`, sanitasi `questionNotes`, dll.):

```bash
node scripts/validate.js
```

---

## Deploy ke GitHub Pages / Sematkan di Google Sites

1. Unggah (*push*) repositori ke GitHub pada branch `main` (file `.nojekyll` sudah tersedia).
2. Buka **Settings → Pages** di repositori GitHub, pilih **Source: `Deploy from a branch`**, branch **`main`**, folder **`/ (root)`**, lalu klik **Save**.
3. Setelah aktif di `https://<username>.github.io/<nama-repo>/`, URL tersebut dapat langsung diakses atau disematkan melalui fitur **Embed → By URL** di Google Sites.

---

*Buatan Aghna Ilma*
