/** Format angka ke Rupiah Indonesia, contoh: 90000 -> "Rp 90.000" */
export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Format alamat standar RT 27 Shojiland, contoh: ("EJ", "02") -> "Blok EJ No 02" */
export function formatHouseAddress(blok: string, noRumah: string): string {
  const cleanBlok = blok.trim().toUpperCase();
  const cleanNo = noRumah.trim().padStart(2, "0");
  return `Blok ${cleanBlok} No ${cleanNo}`;
}

/** Format tanggal ke Bahasa Indonesia, contoh: "1 Desember 2026" */
export function formatTanggalID(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

/** Format nama bulan Indonesia (1 = Januari ... 12 = Desember) */
export function getNamaBulanID(month: number): string {
  const months = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  return months[(month - 1) % 12] ?? "";
}

/** Sapaan ramah sesuai jam WIB */
export function getGreetingID(date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return "Selamat Pagi";
  if (hour >= 11 && hour < 15) return "Selamat Siang";
  if (hour >= 15 && hour < 18) return "Selamat Sore";
  return "Selamat Malam";
}
