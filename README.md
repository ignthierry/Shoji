# Aplikasi Manajemen RT 27 — Perumahan Shojiland (PWA)

Aplikasi web responsif (*Progressive Web App*) untuk manajemen lingkungan **RT 27 Perumahan Shojiland (Blok EA–EJ No 01–28)**, dirancang sederhana, berdaya kontras tinggi, ringan di HP spesifikasi rendah, serta dilengkapi **Mode Lansia** untuk warga lanjut usia.

## Modul Lengkap MVP (Semua Aktif)
1. **Autentikasi Ramah Lansia & RBAC 5 Peran** (`/login`, `/pengaturan`): Login Nomor HP + PIN 6 digit dengan tombol angka besar untuk HP & PIN, kunci otomatis 10 menit bila salah PIN 5×, ubah PIN, kelola akun & reset PIN warga, serta **Audit Log**.
2. **Data Rumah, KK, Warga Detail & Peta Blok EA–EJ** (`/warga`): 280 unit rumah (`Blok EA No 01` – `Blok EJ No 28`), enkripsi **AES-256-GCM + Blind Index HMAC-SHA256** untuk NIK & No. KK, riwayat mutasi (*Datang / Pindah / Meninggal*), input Data Master, serta Buku Saku.
3. **Iuran Bulanan & Verifikasi Bendahara** (`/iuran`): Tagihan otomatis 280 rumah, upload bukti transfer/QRIS terkompresi WebP, pencatatan bayar tunai oleh Bendahara, antrean verifikasi, *progress bar* kolektibilitas, 🔥 *Streak* tepat waktu, serta Master Tarif.
4. **Laporan Kas Transparan + Ekspor PDF & Excel** (`/kas`): Saldo real-time transparan, mutasi pemasukan/pengeluaran + foto nota asli, serta ekspor **PDF** (kop Shojiland) dan **Excel (.xlsx)**.
5. **Surat Pengantar Online + PDF Otomatis & QR Verifikasi** (`/surat`, `/verifikasi-surat/[code]`): Pengajuan Domisili/SKTM/KTP/Nikah/Usaha, persetujuan berjenjang **RT 27 → RW 07**, nomor surat otomatis, PDF bertanda tangan & stempel digital, serta halaman verifikasi QR publik tanpa login.
6. **Pengumuman & Agenda Lingkungan** (`/info`): Mading digital dengan pin penting & foto, serta jadwal kerja bakti, rapat, posyandu, dan 17 Agustus.
7. **Pengaduan Warga + Foto & Status Penanganan** (`/pengaduan`): Lapor masalah lingkungan dengan foto & lokasi, tindak lanjut pengurus (*Baru → Diproses → Selesai*).
8. **Keamanan Lingkungan** (`/keamanan` + **Tombol Darurat Offline**): Jadwal ronda mingguan per blok, formulir **Lapor Tamu Menginap 1×24 Jam**, dan kontak cepat Satpam/Ketua RT yang tersimpan *offline* di PWA.

## Cara Menjalankan
1. Salin `.env.example` menjadi `.env` dan isi kredensial MySQL `shoji_db` serta kunci enkripsi.
2. Instal dependensi & sinkronkan database:
   ```bash
   npm install
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```
3. Jalankan aplikasi:
   ```bash
   npm run dev
   ```
4. Buka `http://localhost:3000`.

## Akun Uji Coba (PIN Default: `123456`)
| Peran | Nomor HP | Keterangan |
| :--- | :--- | :--- |
| Admin RW 07 | `081100000001` | Rekap & persetujuan surat tahap RW |
| Ketua RT 27 | `081100000002` | Kelola penuh RT 27 (`Blok EJ No 01`) |
| Sekretaris RT | `081100000003` | Data warga, surat & bantu reset PIN (`Blok EB No 05`) |
| Bendahara RT | `081100000004` | Iuran, verifikasi & buku kas (`Blok EA No 05`) |
| Warga RT 27 | `081100000005` | Warga `Blok EJ No 02` |
