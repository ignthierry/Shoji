# Aplikasi Manajemen RT 27 — Perumahan Shojiland (PWA)

Aplikasi web responsif (*Progressive Web App*) untuk manajemen lingkungan **RT 27 Perumahan Shojiland**, dirancang sederhana, berdaya kontras tinggi, ringan di HP spesifikasi rendah, serta memiliki **Mode Lansia** khusus warga lanjut usia.

## Fitur Tahap 4.1 (Aktif)
- **Autentikasi Ramah Lansia**: Login menggunakan Nomor HP + PIN 6 digit (dengan tombol angka besar, tombol lihat PIN, dan proteksi kunci otomatis saat salah PIN 5×).
- **5 Hak Akses (RBAC)**: Admin RW, Ketua RT 27, Sekretaris, Bendahara, dan Warga.
- **Curves Mobile App Shell**: Header & navigasi bawah melengkung, tanda air (*watermark*) logo Perumahan Shojiland di kartu, Maskot interaktif **Si Shoji** (5 pose WebP ringan), serta **Tombol Darurat Satpam/RT** yang tersimpan *offline*.
- **Enkripsi Data Sensitif**: NIK & No. KK terenkripsi **AES-256-GCM** + *Blind Index* HMAC-SHA256 di MySQL `shoji_db`, serta pencatatan **Audit Log**.

## Cara Menjalankan
1. Salin `.env.example` menjadi `.env` dan isi kredensial MySQL serta kunci enkripsi.
2. Instal dependensi:
   ```bash
   npm install
   ```
3. Sinkronkan skema database & isi data awal:
   ```bash
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```
4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
5. Buka `http://localhost:3000`.

## Akun Uji Coba (PIN Default: `123456`)
| Peran | Nomor HP | Keterangan |
| :--- | :--- | :--- |
| Admin RW 07 | `081100000001` | Rekap & persetujuan surat tahap RW |
| Ketua RT 27 | `081100000002` | Kelola penuh RT 27 (`Blok EJ No 01`) |
| Sekretaris RT | `081100000003` | Data warga, surat & bantu reset PIN |
| Bendahara RT | `081100000004` | Iuran & buku kas (`Blok EK No 05`) |
| Warga RT 27 | `081100000005` | Warga `Blok EJ No 02` |
