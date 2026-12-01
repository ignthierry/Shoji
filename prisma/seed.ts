import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  createBlindIndex,
  encryptSensitive,
  maskIdentityNumber,
} from "../src/lib/crypto";
import { formatHouseAddress } from "../src/lib/format";

const prisma = new PrismaClient();

async function main() {
  console.log("Mulai mengisi data awal RT 27 Perumahan Shojiland ke shoji_db...");

  // 1. Pengaturan RT 27 Shojiland
  const existingSetting = await prisma.rtSetting.findFirst();
  if (!existingSetting) {
    await prisma.rtSetting.create({
      data: {
        rtNumber: "27",
        rwNumber: "07",
        housingName: "Perumahan Shojiland",
        kelurahan: "Karangtanjung",
        kecamatan: "Candi",
        city: "Kabupaten Sidoarjo",
        bankName: "BCA",
        bankAccountNumber: "018-2727-0027",
        bankAccountHolder: "Kas RT 27 Shojiland",
        securityPhone: "081127002727",
        rtPhone: "081100000002",
        rtHeadName: "Bpk. Hendra Wijaya",
        rwHeadName: "Bpk. Bambang Sutrisno",
      },
    });
  }

  // 2. Kategori Iuran Bulanan
  const categorySeeds = [
    {
      name: "Keamanan & Satpam",
      amountNormal: 50000,
      amountKontrak: 50000,
      amountKos: 35000,
      amountKosong: 25000,
    },
    {
      name: "Kebersihan & Sampah",
      amountNormal: 25000,
      amountKontrak: 25000,
      amountKos: 20000,
      amountKosong: 10000,
    },
    {
      name: "Kas Sosial & RT",
      amountNormal: 15000,
      amountKontrak: 15000,
      amountKos: 10000,
      amountKosong: 5000,
    },
  ];

  const categories = [];
  for (const item of categorySeeds) {
    const existing = await prisma.duesCategory.findFirst({
      where: { name: item.name },
    });
    if (existing) {
      categories.push(existing);
    } else {
      categories.push(await prisma.duesCategory.create({ data: item }));
    }
  }

  // 3. Contoh Unit Rumah RT 27 (format "Blok EJ No 02")
  const houseSeeds = [
    { blok: "EJ", noRumah: "01", occupancyStatus: "tetap" as const, duesTier: "normal" as const },
    { blok: "EJ", noRumah: "02", occupancyStatus: "tetap" as const, duesTier: "normal" as const },
    { blok: "EJ", noRumah: "03", occupancyStatus: "kontrak" as const, duesTier: "kontrak" as const },
    { blok: "EK", noRumah: "05", occupancyStatus: "tetap" as const, duesTier: "normal" as const },
  ];

  const housesByKey: Record<string, { id: number; fullAddress: string }> = {};
  for (const h of houseSeeds) {
    const fullAddress = formatHouseAddress(h.blok, h.noRumah);
    const record = await prisma.house.upsert({
      where: {
        rtNumber_blok_noRumah: {
          rtNumber: "27",
          blok: h.blok,
          noRumah: h.noRumah,
        },
      },
      update: { fullAddress },
      create: {
        rtNumber: "27",
        blok: h.blok,
        noRumah: h.noRumah,
        fullAddress,
        occupancyStatus: h.occupancyStatus,
        duesTier: h.duesTier,
      },
    });
    housesByKey[`${h.blok}-${h.noRumah}`] = record;
  }

  // 4. Contoh KK & Anggota Keluarga (NIK & No. KK terenkripsi AES-256-GCM)
  async function ensureFamily(params: {
    houseKey: string;
    noKk: string;
    headName: string;
    nik: string;
    phone: string;
    occupation: string;
    birthDate: string;
  }) {
    const house = housesByKey[params.houseKey];
    const kkHash = createBlindIndex(params.noKk);
    let household = await prisma.household.findUnique({
      where: { noKkHash: kkHash },
    });
    if (!household) {
      household = await prisma.household.create({
        data: {
          houseId: house.id,
          noKkEncrypted: encryptSensitive(params.noKk),
          noKkHash: kkHash,
          noKkMasked: maskIdentityNumber(params.noKk),
          headOfFamilyName: params.headName,
          moveInDate: new Date("2022-05-01"),
        },
      });
    }

    const nikHash = createBlindIndex(params.nik);
    let resident = await prisma.resident.findUnique({
      where: { nikHash },
    });
    if (!resident) {
      resident = await prisma.resident.create({
        data: {
          householdId: household.id,
          nikEncrypted: encryptSensitive(params.nik),
          nikHash,
          nikMasked: maskIdentityNumber(params.nik),
          fullName: params.headName,
          birthPlace: "Sidoarjo",
          birthDate: new Date(params.birthDate),
          gender: "L",
          religion: "Islam",
          maritalStatus: "Kawin",
          education: "S1",
          occupation: params.occupation,
          familyRelation: "kepala_keluarga",
          phone: params.phone,
          hidePhoneInDirectory: false,
          residencyStatus: "aktif",
        },
      });
    }
    return resident;
  }

  const resKetuaRt = await ensureFamily({
    houseKey: "EJ-01",
    noKk: "3515080101220001",
    headName: "Hendra Wijaya",
    nik: "3515081405780001",
    phone: "081100000002",
    occupation: "Wiraswasta",
    birthDate: "1978-05-14",
  });

  const resWargaEj02 = await ensureFamily({
    houseKey: "EJ-02",
    noKk: "3515080101220002",
    headName: "Budi Santoso",
    nik: "3515082108620002",
    phone: "081100000005",
    occupation: "Pensiunan BUMN",
    birthDate: "1962-08-21",
  });

  const resBendahara = await ensureFamily({
    houseKey: "EK-05",
    noKk: "3515080101220004",
    headName: "Siti Rahmawati",
    nik: "3515085203840004",
    phone: "081100000004",
    occupation: "Akuntan",
    birthDate: "1984-03-12",
  });

  // 5. Akun Demo untuk 5 Peran (PIN default: 123456 — silakan ganti di menu Pengaturan)
  const defaultPinHash = await bcrypt.hash("123456", 10);

  const userSeeds = [
    {
      fullName: "Bambang Sutrisno (RW 07)",
      phone: "081100000001",
      role: "admin_rw" as const,
      residentId: null,
    },
    {
      fullName: "Hendra Wijaya (Ketua RT 27)",
      phone: "081100000002",
      role: "ketua_rt" as const,
      residentId: resKetuaRt.id,
    },
    {
      fullName: "Rina Kusuma (Sekretaris)",
      phone: "081100000003",
      role: "sekretaris" as const,
      residentId: null,
    },
    {
      fullName: "Siti Rahmawati (Bendahara)",
      phone: "081100000004",
      role: "bendahara" as const,
      residentId: resBendahara.id,
    },
    {
      fullName: "Budi Santoso",
      phone: "081100000005",
      role: "warga" as const,
      residentId: resWargaEj02.id,
    },
  ];

  let ketuaUserId = 1;
  let bendaharaUserId = 1;
  for (const u of userSeeds) {
    const record = await prisma.user.upsert({
      where: { phone: u.phone },
      update: { fullName: u.fullName, role: u.role },
      create: {
        fullName: u.fullName,
        phone: u.phone,
        pinHash: defaultPinHash,
        role: u.role,
        residentId: u.residentId,
        isActive: true,
      },
    });
    if (u.role === "ketua_rt") ketuaUserId = record.id;
    if (u.role === "bendahara") bendaharaUserId = record.id;
  }

  // 6. Contoh Tagihan Bulan Berjalan untuk Blok EJ No 02
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const ej02 = housesByKey["EJ-02"];

  const existingInvoice = await prisma.duesInvoice.findUnique({
    where: {
      houseId_periodYear_periodMonth: {
        houseId: ej02.id,
        periodYear: currentYear,
        periodMonth: currentMonth,
      },
    },
  });

  if (!existingInvoice) {
    const total = categories.reduce((acc, c) => acc + c.amountNormal, 0);
    await prisma.duesInvoice.create({
      data: {
        houseId: ej02.id,
        periodYear: currentYear,
        periodMonth: currentMonth,
        totalAmount: total,
        status: "belum_bayar",
        dueDate: new Date(currentYear, currentMonth - 1, 10),
        items: {
          create: categories.map((c) => ({
            categoryId: c.id,
            categoryNameSnapshot: c.name,
            amount: c.amountNormal,
          })),
        },
      },
    });
  }

  // 7. Contoh Saldo Kas Awal Transparan
  const existingCash = await prisma.cashLedger.count();
  if (existingCash === 0) {
    await prisma.cashLedger.createMany({
      data: [
        {
          transactionDate: new Date(currentYear, currentMonth - 1, 1),
          type: "pemasukan",
          category: "Saldo Kas Awal",
          description: "Saldo akhir kas RT 27 Perumahan Shojiland bulan sebelumnya",
          amount: 12450000,
          createdById: bendaharaUserId,
        },
        {
          transactionDate: new Date(currentYear, currentMonth - 1, 2),
          type: "pengeluaran",
          category: "Listrik & PJU",
          description: "Pembayaran token listrik pos satpam & lampu taman Blok EJ",
          amount: 450000,
          createdById: bendaharaUserId,
        },
      ],
    });
  }

  // 8. Contoh Pengumuman & Agenda
  const existingAnnouncements = await prisma.announcementEvent.count();
  if (existingAnnouncements === 0) {
    await prisma.announcementEvent.createMany({
      data: [
        {
          type: "pengumuman",
          title: "Selamat Datang di Aplikasi RT 27 Shojiland!",
          content:
            "Bapak/Ibu warga RT 27 kini dapat melihat iuran bulanan, kas transparan, pengumuman, serta mengajukan surat pengantar langsung dari HP. Aktifkan Mode Lansia di pojok kanan atas untuk teks lebih besar.",
          category: "penting",
          isPinned: true,
          createdById: ketuaUserId,
        },
        {
          type: "agenda",
          title: "Kerja Bakti Saluran Air Blok EJ & EK",
          content:
            "Mari bergotong-royong membersihkan selokan menyambut musim penghujan. Disediakan sarapan dan kopi hangat di balai RT.",
          category: "kerja_bakti",
          eventStartAt: new Date(currentYear, currentMonth - 1, 14, 7, 0),
          location: "Taman Utama Blok EJ, Shojiland",
          isPinned: false,
          createdById: ketuaUserId,
        },
      ],
    });
  }

  console.log("Seeding RT 27 Perumahan Shojiland selesai!");
}

main()
  .catch((e) => {
    console.error("Error saat seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
