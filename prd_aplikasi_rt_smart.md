# Product Requirements Document (PRD)
**Nama Produk:** RT Smart App (PWA)
**Versi:** 1.0
**Tanggal Dokumen:** 1 Desember 2026
**Status:** Draft / Perencanaan

---

## 1. Ringkasan Produk (Product Overview)
RT Smart App adalah aplikasi berbasis *Progressive Web App* (PWA) yang dirancang untuk mendigitalisasi administrasi rukun tetangga (RT/RW). Aplikasi ini menggunakan pendekatan *gamification* (gaya visual interaktif seperti Duolingo dengan dominasi warna merah ceria) untuk mendorong partisipasi warga dalam membayar iuran, membaca pengumuman, dan bersosialisasi secara digital tanpa merasa kaku.

### 1.1. Pernyataan Masalah
*   Pencatatan iuran manual rentan hilang/salah.
*   Warga sering menunggak karena lupa atau kurangnya disiplin, sementara pengurus segan menagih secara langsung.
*   Tidak ada transparansi kas RT secara *real-time*, memicu prasangka warga.
*   Pengumuman kertas tidak efisien; warga baru kesulitan mengenali tetangga.

### 1.2. Solusi
Sebuah PWA satu pintu di mana warga bisa mengecek tagihan, melihat laporan kas, membaca mading, dan melihat profil tetangga. Diperkuat dengan notifikasi WhatsApp otomatis dan sistem *reward* visual (Streak/Maskot).

---

## 2. Metrik Kesuksesan (Success Metrics)
*   **Adoption Rate:** 80% dari total KK (Kepala Keluarga) menggunakan/membuka aplikasi setidaknya sebulan sekali.
*   **Collection Rate:** Mengurangi angka tunggakan iuran bulanan hingga 90% pada tanggal jatuh tempo.
*   **Time-to-Pay:** Waktu rata-rata warga membayar iuran setelah notifikasi tagihan dikirimkan berkurang dari rata-rata 7-14 hari menjadi 1-3 hari.

---

## 3. Persona Pengguna (User Personas)

**1. Warga (End-User)**
*   **Karakteristik:** Sibuk bekerja, kadang pelupa, mencakup rentang usia dari milenial hingga warga senior.
*   **Kebutuhan:** Ingin cara instan mengecek tagihan, transparansi penggunaan uang iuran, dan tidak mau repot install aplikasi berat.

**2. Pengurus RT / Bendahara (Admin)**
*   **Karakteristik:** Bekerja sukarela, butuh alat bantu rekap yang otomatis.
*   **Kebutuhan:** Sistem yang otomatis menerbitkan tagihan, merekap warga yang menunggak secara visual, dan kemudahan melakukan *broadcast* pengumuman.

---

## 4. Spesifikasi Fitur Utama (Core Features)

### Epic 1: Smart Billing & Gamification (Modul Iuran)
*   **FR-1.1 Auto-Generate Tagihan:** Sistem otomatis membuat tagihan baru (Keamanan, Sampah, Kas) untuk setiap rumah pada tanggal 1 setiap bulan.
*   **FR-1.2 Gamifikasi & Streak:** Menampilkan ikon "Api" (Streak) untuk warga yang membayar tepat waktu >2 bulan berturut-turut. Jika menunggak, maskot aplikasi akan menampilkan ekspresi sedih.
*   **FR-1.3 Upload Bukti Bayar / Konfirmasi:** (Tahap MVP) Warga mentransfer via bank manual, lalu menekan tombol "Saya Sudah Transfer" dan mengunggah foto resi. 
*   **FR-1.4 Dashboard Admin:** Halaman khusus bendahara untuk memverifikasi pembayaran. Warga dengan status menunggak disorot dengan warna khusus (merah).

### Epic 2: Transparansi Keuangan
*   **FR-2.1 Laporan Kas Real-time:** Halaman *read-only* bagi warga yang menampilkan total saldo kas saat ini menggunakan visual *progress bar* atau celengan.
*   **FR-2.2 Mutasi Kas:** Riwayat uang masuk (dari iuran) dan uang keluar (pengeluaran RT).
*   **FR-2.3 Input Pengeluaran (Admin):** Bendahara dapat mencatat pengeluaran beserta unggah foto nota asli.

### Epic 3: Komunikasi & Notifikasi
*   **FR-3.1 Mading Digital:** Pengurus dapat membuat *postingan* pengumuman (teks + gambar). 
*   **FR-3.2 Integrasi WhatsApp Blast:** Sistem (*backend*) terhubung dengan WhatsApp API (n8n + WAHA).
    *   *Trigger 1:* Tagihan baru terbit.
    *   *Trigger 2:* Pengingat H+3 bagi yang belum bayar.
    *   *Trigger 3:* Pengumuman darurat/penting dari mading.

### Epic 4: Direktori Warga (Buku Saku)
*   **FR-4.1 Peta Blok / Daftar Rumah:** Menampilkan daftar nomor rumah (misal: Blok A1 - A20).
*   **FR-4.2 Profil Warga:** Nama Kepala Keluarga, jumlah anggota keluarga, tahun mulai menetap, dan status (Dihuni/Kosong). *Nomor HP bisa disembunyikan berdasarkan pengaturan privasi*.
*   **FR-4.3 Tombol Darurat:** Tombol akses cepat (Panic Button / Call) untuk menghubungi Satpam/Keamanan yang aktif secara *offline-first* berkat *cache* PWA.

---

## 5. UI/UX & Ketentuan Visual
*   **Tema UI:** "Friendly Red" (*Crimson / Coral Red*).
*   **Gaya Desain:** *Claymorphism* (Bentuk melengkung `rounded-2xl`, *border* tebal, dan efek 3D *drop-shadow* seperti tombol yang bisa ditekan).
*   **Font:** San-serif membulat (misal: Quicksand, Nunito, atau Poppins).
*   **Maskot:** Harus ada 1 karakter maskot utama (misal: "Si Jaga" / anjing komplek) yang memiliki minimal 3 *state* (Senang/Lunas, Sedih/Menunggak, Netral/Menyapa).
*   **Transisi:** Menggunakan *Framer Motion* untuk animasi halaman memantul (*bouncy/spring*) khas Duolingo.

---

## 6. Persyaratan Teknis (Tech Stack)
*   **Frontend (PWA):** Next.js (React) atau Vue/Nuxt.js + Tailwind CSS + Framer Motion. 
*   **PWA Features:** *Manifest.json* wajib ada (untuk Add to Homescreen), *Service Worker* aktif (untuk *cache* Direktori & Nomor Satpam secara offline).
*   **Backend & API:** Laravel (PHP) atau Node.js (Express).
*   **Database:** MySQL / PostgreSQL.
*   **Automasi Notifikasi:** Dockerized `n8n` + WhatsApp HTTP API (WAHA).
*   **Hosting:** VPS berbasis Linux (Ubuntu), Nginx Reverse Proxy, SSL / HTTPS wajib untuk fitur PWA.

---

## 7. Out of Scope (Di Luar Cakupan Rilis 1.0)
*   *Payment Gateway* otomatis (Midtrans/Xendit) - untuk rilis pertama, guna menekan biaya admin, pembayaran menggunakan transfer bank manual + unggah bukti.
*   Forum diskusi/chat antar warga di dalam aplikasi - difokuskan komunikasi satu arah (dari pengurus ke warga) untuk menghindari konflik internal di dalam *platform*. Diskusi tetap via Grup WA.