import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { formatHouseAddress } from "../src/lib/format";

const prisma = new PrismaClient();

const BLOCKS = ["EA", "EB", "EC", "ED", "EE", "EF", "EG", "EH", "EI", "EJ"];
const HOUSES_PER_BLOCK = 28;

/**
 * Script Seed Khusus PRODUKSI (BERSIH TANPA DATA DUMMY WARGA / KAS / TAGIHAN):
 * 1. Profil RT 27 / RW 06 Perumahan Shojiland
 * 2. 1 Kategori Iuran Aktif: "Iuran Kas RT 27 (per KK)" = Rp 15.000
 * 3. 280 Kerangka Alamat Rumah (Blok EA No 01 – Blok EJ No 28) berstatus kosong,
 *    siap diisi otomatis saat warga mendaftar mandiri melalui /daftar
 * 4. 4 Akun Pengurus Awal (Admin RW 06, Ketua RT 27, Sekretaris, Bendahara)
 * 5. Jadwal Satpam & Kebersihan Cluster E Desember 2026 dari PDF Estate Management
 */
async function main() {
  console.log("Mulai inisialisasi data BERSIH PRODUKSI RT 27 / RW 06 Perumahan Shojiland...");

  // 1. Master Profil RT 27 / RW 06
  const existingSetting = await prisma.rtSetting.findFirst();
  if (!existingSetting) {
    await prisma.rtSetting.create({
      data: {
        rtNumber: "27",
        rwNumber: "06",
        housingName: "Perumahan Shojiland",
        kelurahan: "Karangtanjung",
        kecamatan: "Candi",
        city: "Kabupaten Sidoarjo",
        bankName: "BCA",
        bankAccountNumber: "018-2727-0027",
        bankAccountHolder: "Kas RT 27 Shojiland",
        securityPhone: "081511014498",
        rtPhone: "081100000002",
        rtHeadName: "Ketua RT 27",
        rwHeadName: "Ketua RW 06",
      },
    });
  }

  // 2. Master Tarif Iuran Rp 15.000 / bulan / KK
  const existingCat = await prisma.duesCategory.findFirst({
    where: { name: "Iuran Kas RT 27 (per KK)" },
  });
  if (!existingCat) {
    await prisma.duesCategory.create({
      data: {
        name: "Iuran Kas RT 27 (per KK)",
        amountNormal: 15000,
        amountKontrak: 15000,
        amountKos: 15000,
        amountKosong: 0,
        isActive: true,
      },
    });
  }

  // 3. 280 Kerangka Alamat Rumah Cluster E (Blok EA No 01 – Blok EJ No 28)
  const houseRows = [];
  for (const blok of BLOCKS) {
    for (let num = 1; num <= HOUSES_PER_BLOCK; num++) {
      const noRumah = String(num).padStart(2, "0");
      houseRows.push({
        rtNumber: "27",
        blok,
        noRumah,
        fullAddress: formatHouseAddress(blok, noRumah),
        occupancyStatus: "kosong" as const,
        duesTier: "kosong" as const,
      });
    }
  }
  await prisma.house.createMany({ data: houseRows, skipDuplicates: true });
  console.log("280 kerangka rumah (Blok EA No 01 – Blok EJ No 28) siap.");

  // 4. 4 Akun Pengurus Awal (PIN default: 123456 — WAJIB segera diganti di /pengaturan)
  const defaultPinHash = await bcrypt.hash("123456", 10);
  const staffSeeds = [
    { fullName: "Admin RW 06", phone: "081100000001", role: "admin_rw" as const },
    { fullName: "Ketua RT 27", phone: "081100000002", role: "ketua_rt" as const },
    { fullName: "Sekretaris RT 27", phone: "081100000003", role: "sekretaris" as const },
    { fullName: "Bendahara RT 27", phone: "081100000004", role: "bendahara" as const },
  ];
  for (const s of staffSeeds) {
    await prisma.user.upsert({
      where: { phone: s.phone },
      update: {},
      create: {
        fullName: s.fullName,
        phone: s.phone,
        pinHash: defaultPinHash,
        role: s.role,
        isActive: true,
      },
    });
  }

  // 5. Jadwal Satpam & Kebersihan Cluster E Desember 2026 (Resmi Estate Management)
  const build31 = (cycle: Array<"P" | "M" | "O">): string[] =>
    Array.from({ length: 31 }, (_, i) => cycle[i % cycle.length]);

  const guards = [
    { guardName: "HENRI", phone: "0895-4020-91125", shifts: build31(["O", "O", "P", "P", "M", "M"]) },
    { guardName: "AHMAD ISTIFAN", phone: "0838-9194-5273", shifts: build31(["P", "P", "M", "M", "O", "O"]) },
    { guardName: "YONATAN PANDIE", phone: "0812-3695-5507", shifts: build31(["M", "M", "O", "O", "P", "P"]) },
  ];
  for (const g of guards) {
    await prisma.securityGuardShift.upsert({
      where: {
        clusterName_guardName_periodYear_periodMonth: {
          clusterName: "CLUSTER E",
          guardName: g.guardName,
          periodYear: 2026,
          periodMonth: 12,
        },
      },
      update: { phone: g.phone, dailyShifts: g.shifts },
      create: {
        clusterName: "CLUSTER E",
        guardName: g.guardName,
        phone: g.phone,
        periodYear: 2026,
        periodMonth: 12,
        dailyShifts: g.shifts,
      },
    });
  }

  const existingCleaning = await prisma.cleaningSchedule.count();
  if (existingCleaning === 0) {
    await prisma.cleaningSchedule.createMany({
      data: [
        { scheduleDate: new Date(2026, 11, 3), category: "pruning", officerName: "Pak Aan", areaLabel: "PRUNING CLUSTER E" },
        { scheduleDate: new Date(2026, 11, 4), category: "musholla", officerName: "Tim Cluster E (Yasin - Fajar)", areaLabel: "Pembersihan Musholla Shojiland" },
        { scheduleDate: new Date(2026, 11, 5), category: "kerja_bakti", officerName: "Pak Aan & Tim Estate", areaLabel: "Kerja Bakti Lingkungan Cluster E" },
        { scheduleDate: new Date(2026, 11, 16), category: "rumput_blok", officerName: "Pak Aan", areaLabel: "Blok EI – EJ" },
        { scheduleDate: new Date(2026, 11, 17), category: "rumput_blok", officerName: "Pak Aan", areaLabel: "Blok EG – EH" },
        { scheduleDate: new Date(2026, 11, 18), category: "rumput_blok", officerName: "Pak Aan", areaLabel: "Blok EE – EF" },
        { scheduleDate: new Date(2026, 11, 19), category: "rumput_blok", officerName: "Pak Aan", areaLabel: "Blok EC – ED" },
        { scheduleDate: new Date(2026, 11, 21), category: "rumput_blok", officerName: "Pak Aan", areaLabel: "Blok EA – EB" },
        { scheduleDate: new Date(2026, 11, 25), category: "libur", officerName: "Estate Management Shojiland", areaLabel: "LIBUR NATAL" },
        { scheduleDate: new Date(2026, 11, 31), category: "libur", officerName: "Estate Management Shojiland", areaLabel: "LIBUR TAHUN BARU" },
      ],
    });
  }

  console.log("Inisialisasi produksi bersih selesai! Warga kini dapat mendaftar mandiri di /daftar.");
}

main()
  .catch((e) => {
    console.error("Error seed produksi:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
