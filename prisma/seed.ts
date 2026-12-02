import {
  DuesTier,
  FamilyRelation,
  Gender,
  OccupancyStatus,
  PrismaClient,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import {
  createBlindIndex,
  encryptSensitive,
  maskIdentityNumber,
} from "../src/lib/crypto";
import { formatHouseAddress } from "../src/lib/format";

const prisma = new PrismaClient();

const BLOCKS = ["EA", "EB", "EC", "ED", "EE", "EF", "EG", "EH", "EI", "EJ"];
const HOUSES_PER_BLOCK = 28;

const MALE_FIRST_NAMES = [
  "Agus",
  "Bambang",
  "Budi",
  "Dedi",
  "Eko",
  "Fajar",
  "Gunawan",
  "Hadi",
  "Hendra",
  "Imam",
  "Joko",
  "Kurniawan",
  "Lukman",
  "Mulyono",
  "Nugroho",
  "Pramono",
  "Rahmat",
  "Rizky",
  "Slamet",
  "Sugeng",
  "Surya",
  "Taufik",
  "Wahyu",
  "Yusuf",
  "Arif",
  "Bayu",
  "Cahyono",
  "Dimas",
];

const FEMALE_FIRST_NAMES = [
  "Ani",
  "Dewi",
  "Endang",
  "Fitri",
  "Hartini",
  "Indah",
  "Kartini",
  "Lestari",
  "Maya",
  "Ningsih",
  "Nurul",
  "Puji",
  "Ratna",
  "Rina",
  "Sari",
  "Siti",
  "Sri",
  "Sulastri",
  "Tri",
  "Wahyuni",
  "Yanti",
  "Yuni",
  "Lina",
  "Mega",
  "Putri",
  "Rini",
  "Tuti",
  "Wulandari",
];

const LAST_NAMES = [
  "Santoso",
  "Wijaya",
  "Pratama",
  "Susanto",
  "Hidayat",
  "Saputra",
  "Setiawan",
  "Kusuma",
  "Purnomo",
  "Wibowo",
  "Nugraha",
  "Hakim",
  "Maulana",
  "Rahmawati",
  "Utomo",
  "Firmansyah",
  "Hartono",
  "Suryadi",
  "Kurnia",
  "Permana",
  "Widodo",
  "Puspita",
  "Handayani",
  "Ramadhan",
];

const OCCUPATIONS_ADULT = [
  "Karyawan Swasta",
  "Wiraswasta",
  "PNS",
  "Guru",
  "Pensiunan BUMN",
  "Pedagang",
  "Teknisi",
  "Akuntan",
  "Dokter",
  "Perawat",
  "Pengusaha UMKM",
  "Driver Online",
];

const RELIGIONS = ["Islam", "Islam", "Islam", "Islam", "Kristen", "Katolik", "Hindu"];
const EDUCATIONS = ["SMA", "D3", "S1", "S1", "S2", "SMK"];

function pick<T>(arr: T[], idx: number): T {
  return arr[idx % arr.length];
}

function make16Digits(prefix: string, seq: number): string {
  return `${prefix}${String(seq).padStart(16 - prefix.length, "0")}`;
}

async function main() {
  console.log("Mulai seeding data dummy lengkap RT 27 Perumahan Shojiland (Blok EA–EJ No 01–28)...");

  // 1. Pengaturan RT 27 Shojiland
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
        securityPhone: "081127002727",
        rtPhone: "081100000002",
        rtHeadName: "Bpk. Hendra Wijaya",
        rwHeadName: "Bpk. Bambang Sutrisno",
      },
    });
  }

  // 2. Kategori Iuran Bulanan RT 27 (Rp 15.000 / bulan / KK)
  const categorySeeds = [
    {
      name: "Iuran Kas RT 27 (per KK)",
      amountNormal: 15000,
      amountKontrak: 15000,
      amountKos: 15000,
      amountKosong: 0,
    },
  ];

  // Nonaktifkan kategori lama jika ada agar total iuran tepat Rp 15.000/KK
  await prisma.duesCategory.updateMany({
    where: { name: { not: "Iuran Kas RT 27 (per KK)" } },
    data: { isActive: false },
  });

  const categories: Array<{
    id: number;
    name: string;
    amountNormal: number;
    amountKontrak: number;
    amountKos: number;
    amountKosong: number;
  }> = [];
  for (const item of categorySeeds) {
    const existing = await prisma.duesCategory.findFirst({
      where: { name: item.name },
    });
    if (existing) {
      categories.push(
        await prisma.duesCategory.update({
          where: { id: existing.id },
          data: { ...item, isActive: true },
        })
      );
    } else {
      categories.push(await prisma.duesCategory.create({ data: item }));
    }
  }

  // Bersihkan blok lama di luar EA-EJ (misal contoh awal EK-05) agar peta blok tepat EA-EJ
  const oldEk = await prisma.house.findUnique({
    where: { rtNumber_blok_noRumah: { rtNumber: "27", blok: "EK", noRumah: "05" } },
  });
  if (oldEk) {
    await prisma.house.delete({ where: { id: oldEk.id } });
  }

  // 3. Generate 280 Rumah: Blok EA sampai EJ, Nomor 01 sampai 28
  const houseRows: Array<{
    rtNumber: string;
    blok: string;
    noRumah: string;
    fullAddress: string;
    occupancyStatus: OccupancyStatus;
    duesTier: DuesTier;
  }> = [];

  for (let bIdx = 0; bIdx < BLOCKS.length; bIdx++) {
    const blok = BLOCKS[bIdx];
    for (let num = 1; num <= HOUSES_PER_BLOCK; num++) {
      const noRumah = String(num).padStart(2, "0");
      const fullAddress = formatHouseAddress(blok, noRumah);
      const seedNum = bIdx * HOUSES_PER_BLOCK + num;

      let occupancyStatus: OccupancyStatus = "tetap";
      if (blok === "EJ" && (num === 1 || num === 2)) {
        occupancyStatus = "tetap";
      } else if (blok === "EJ" && num === 3) {
        occupancyStatus = "kontrak";
      } else if (blok === "EA" && num === 5) {
        occupancyStatus = "tetap";
      } else if (seedNum % 14 === 0) {
        occupancyStatus = "kosong";
      } else if (seedNum % 17 === 0) {
        occupancyStatus = "kos";
      } else if (seedNum % 7 === 0) {
        occupancyStatus = "kontrak";
      }

      const duesTier: DuesTier =
        occupancyStatus === "tetap" ? "normal" : occupancyStatus;

      houseRows.push({
        rtNumber: "27",
        blok,
        noRumah,
        fullAddress,
        occupancyStatus,
        duesTier,
      });
    }
  }

  await prisma.house.createMany({
    data: houseRows,
    skipDuplicates: true,
  });

  const allHouses = await prisma.house.findMany({
    where: { blok: { in: BLOCKS } },
    orderBy: [{ blok: "asc" }, { noRumah: "asc" }],
  });
  const houseMap = new Map(allHouses.map((h) => [`${h.blok}-${h.noRumah}`, h]));

  console.log(`Total rumah tersimpan (EA–EJ): ${allHouses.length}`);

  // 4. Generate Kartu Keluarga (KK) untuk setiap rumah yang dihuni
  const existingHouseholds = await prisma.household.findMany({
    select: { houseId: true },
  });
  const housesWithKk = new Set(existingHouseholds.map((hh) => hh.houseId));

  const kkToCreate: Array<{
    houseId: number;
    noKkEncrypted: string;
    noKkHash: string;
    noKkMasked: string;
    headOfFamilyName: string;
    moveInDate: Date;
    isActive: boolean;
  }> = [];

  for (let i = 0; i < allHouses.length; i++) {
    const h = allHouses[i];
    if (h.occupancyStatus === "kosong" || housesWithKk.has(h.id)) continue;

    let headName = `${pick(MALE_FIRST_NAMES, i * 3 + 1)} ${pick(LAST_NAMES, i * 5 + 2)}`;
    if (h.blok === "EJ" && h.noRumah === "01") headName = "Hendra Wijaya";
    if (h.blok === "EJ" && h.noRumah === "02") headName = "Budi Santoso";
    if (h.blok === "EJ" && h.noRumah === "03") headName = "Andi Pratama";
    if (h.blok === "EA" && h.noRumah === "05") headName = "Siti Rahmawati";
    if (h.blok === "EB" && h.noRumah === "05") headName = "Rina Kusuma";

    const noKk = make16Digits("35150827", i + 1001);
    kkToCreate.push({
      houseId: h.id,
      noKkEncrypted: encryptSensitive(noKk),
      noKkHash: createBlindIndex(noKk),
      noKkMasked: maskIdentityNumber(noKk),
      headOfFamilyName: headName,
      moveInDate: new Date(2019 + (i % 6), i % 12, 1 + (i % 25)),
      isActive: true,
    });
  }

  if (kkToCreate.length > 0) {
    await prisma.household.createMany({
      data: kkToCreate,
      skipDuplicates: true,
    });
  }

  const allHouseholds = await prisma.household.findMany({
    include: {
      house: true,
      _count: { select: { residents: true } },
    },
    orderBy: { id: "asc" },
  });

  // 5. Generate Anggota Keluarga Detail (Kepala Keluarga + Istri + Anak)
  const residentsToCreate: Array<{
    householdId: number;
    nikEncrypted: string;
    nikHash: string;
    nikMasked: string;
    fullName: string;
    birthPlace: string;
    birthDate: Date;
    gender: Gender;
    religion: string;
    maritalStatus: string;
    education: string;
    occupation: string;
    familyRelation: FamilyRelation;
    phone: string | null;
    hidePhoneInDirectory: boolean;
    residencyStatus: "aktif";
  }> = [];

  let nikSeq = 50001;
  for (let i = 0; i < allHouseholds.length; i++) {
    const hh = allHouseholds[i];
    if (hh._count.residents > 0) continue;

    const addrKey = `${hh.house.blok}-${hh.house.noRumah}`;
    const isFemaleHead = addrKey === "EA-05" || addrKey === "EB-05";
    const headNik = make16Digits("3515081", nikSeq++);

    let headPhone = `0812${String(27000000 + i + 1).slice(0, 8)}`;
    if (addrKey === "EJ-01") headPhone = "081100000002";
    if (addrKey === "EJ-02") headPhone = "081100000005";
    if (addrKey === "EA-05") headPhone = "081100000004";
    if (addrKey === "EB-05") headPhone = "081100000003";

    const headBirthYear =
      addrKey === "EJ-02" ? 1962 : i % 6 === 0 ? 1958 + (i % 8) : 1974 + (i % 20);

    // 1) Kepala Keluarga
    residentsToCreate.push({
      householdId: hh.id,
      nikEncrypted: encryptSensitive(headNik),
      nikHash: createBlindIndex(headNik),
      nikMasked: maskIdentityNumber(headNik),
      fullName: hh.headOfFamilyName,
      birthPlace: i % 3 === 0 ? "Surabaya" : "Sidoarjo",
      birthDate: new Date(headBirthYear, i % 12, 1 + (i % 27)),
      gender: isFemaleHead ? "P" : "L",
      religion: pick(RELIGIONS, i),
      maritalStatus: "Kawin",
      education: pick(EDUCATIONS, i),
      occupation:
        headBirthYear <= 1965
          ? "Pensiunan BUMN"
          : pick(OCCUPATIONS_ADULT, i),
      familyRelation: "kepala_keluarga",
      phone: headPhone,
      hidePhoneInDirectory: i % 3 === 0,
      residencyStatus: "aktif",
    });

    // 2) Pasangan / Istri (untuk mayoritas rumah tetap & kontrak)
    if (hh.house.occupancyStatus !== "kos") {
      const spouseNik = make16Digits("3515085", nikSeq++);
      const spouseName = isFemaleHead
        ? `${pick(MALE_FIRST_NAMES, i + 7)} ${pick(LAST_NAMES, i + 3)}`
        : `${pick(FEMALE_FIRST_NAMES, i + 2)} ${hh.headOfFamilyName.split(" ").pop() ?? "Wati"}`;

      residentsToCreate.push({
        householdId: hh.id,
        nikEncrypted: encryptSensitive(spouseNik),
        nikHash: createBlindIndex(spouseNik),
        nikMasked: maskIdentityNumber(spouseNik),
        fullName: spouseName,
        birthPlace: "Sidoarjo",
        birthDate: new Date(headBirthYear + 2, (i + 4) % 12, 5 + (i % 20)),
        gender: isFemaleHead ? "L" : "P",
        religion: pick(RELIGIONS, i),
        maritalStatus: "Kawin",
        education: pick(EDUCATIONS, i + 1),
        occupation: i % 2 === 0 ? "Ibu Rumah Tangga" : "Karyawan Swasta",
        familyRelation: "istri",
        phone: null,
        hidePhoneInDirectory: true,
        residencyStatus: "aktif",
      });
    }

    // 3) Anak (untuk ~60% keluarga agar jumlah warga realistis ~600+)
    if (hh.house.occupancyStatus === "tetap" && i % 5 !== 0) {
      const childNik = make16Digits("3515082", nikSeq++);
      const childGender: Gender = i % 2 === 0 ? "L" : "P";
      const childFirst =
        childGender === "L"
          ? pick(MALE_FIRST_NAMES, i + 11)
          : pick(FEMALE_FIRST_NAMES, i + 11);
      const familyLast = hh.headOfFamilyName.split(" ").pop() ?? "Putra";

      residentsToCreate.push({
        householdId: hh.id,
        nikEncrypted: encryptSensitive(childNik),
        nikHash: createBlindIndex(childNik),
        nikMasked: maskIdentityNumber(childNik),
        fullName: `${childFirst} ${familyLast}`,
        birthPlace: "Sidoarjo",
        birthDate: new Date(2004 + (i % 15), (i + 2) % 12, 3 + (i % 24)),
        gender: childGender,
        religion: pick(RELIGIONS, i),
        maritalStatus: "Belum Kawin",
        education: "Pelajar",
        occupation: "Pelajar / Mahasiswa",
        familyRelation: "anak",
        phone: null,
        hidePhoneInDirectory: true,
        residencyStatus: "aktif",
      });
    }
  }

  if (residentsToCreate.length > 0) {
    // Batch per 200 agar cepat & stabil di koneksi MySQL remote
    for (let i = 0; i < residentsToCreate.length; i += 200) {
      await prisma.resident.createMany({
        data: residentsToCreate.slice(i, i + 200),
        skipDuplicates: true,
      });
    }
  }

  const totalActiveResidents = await prisma.resident.count({
    where: { residencyStatus: "aktif" },
  });
  console.log(`Total warga aktif tersimpan: ${totalActiveResidents}`);

  // 6. Sinkronkan 5 Akun Demo (Semua Peran, PIN default: 123456)
  const defaultPinHash = await bcrypt.hash("123456", 10);

  async function findHeadResidentId(blok: string, noRumah: string) {
    const r = await prisma.resident.findFirst({
      where: {
        familyRelation: "kepala_keluarga",
        household: { house: { blok, noRumah } },
      },
      select: { id: true },
    });
    return r?.id ?? null;
  }

  const [resKetuaId, resSekretarisId, resBendaharaId, resWargaEj02Id] =
    await Promise.all([
      findHeadResidentId("EJ", "01"),
      findHeadResidentId("EB", "05"),
      findHeadResidentId("EA", "05"),
      findHeadResidentId("EJ", "02"),
    ]);

  const userSeeds = [
    {
      fullName: "Bambang Sutrisno (RW 06)",
      phone: "081100000001",
      role: "admin_rw" as const,
      residentId: null,
    },
    {
      fullName: "Hendra Wijaya (Ketua RT 27)",
      phone: "081100000002",
      role: "ketua_rt" as const,
      residentId: resKetuaId,
    },
    {
      fullName: "Rina Kusuma (Sekretaris)",
      phone: "081100000003",
      role: "sekretaris" as const,
      residentId: resSekretarisId,
    },
    {
      fullName: "Siti Rahmawati (Bendahara)",
      phone: "081100000004",
      role: "bendahara" as const,
      residentId: resBendaharaId,
    },
    {
      fullName: "Budi Santoso",
      phone: "081100000005",
      role: "warga" as const,
      residentId: resWargaEj02Id,
    },
  ];

  let ketuaUserId = 1;
  let bendaharaUserId = 1;
  for (const u of userSeeds) {
    const rec = await prisma.user.upsert({
      where: { phone: u.phone },
      update: { fullName: u.fullName, role: u.role, residentId: u.residentId },
      create: {
        fullName: u.fullName,
        phone: u.phone,
        pinHash: defaultPinHash,
        role: u.role,
        residentId: u.residentId,
        isActive: true,
      },
    });
    if (u.role === "ketua_rt") ketuaUserId = rec.id;
    if (u.role === "bendahara") bendaharaUserId = rec.id;
  }

  // 7. Sample Mutasi Warga (Datang / Pindah)
  const existingMutations = await prisma.residentMutation.count();
  if (existingMutations === 0) {
    const sampleResidents = await prisma.resident.findMany({
      take: 6,
      include: { household: true },
    });
    if (sampleResidents.length > 0) {
      await prisma.residentMutation.createMany({
        data: sampleResidents.map((r, idx) => ({
          residentId: r.id,
          houseId: r.household.houseId,
          mutationType: idx % 3 === 0 ? "pindah" : "datang",
          mutationDate: new Date(2026, 9 + (idx % 2), 4 + idx * 3),
          originOrDestination:
            idx % 3 === 0
              ? "Pindah tugas kerja ke Malang"
              : "Pindahan dari Perumahan Pondok Candra, Sidoarjo",
          notes: "Sudah melapor ke Sekretaris RT 27",
          recordedById: ketuaUserId,
        })),
      });
    }
  }

  // 8. Tagihan Iuran Bulan Berjalan untuk seluruh 280 rumah (batch cepat)
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const dueDate = new Date(currentYear, currentMonth - 1, 10);

  const invoiceRows = allHouses.map((h, idx) => {
    const totalAmount = categories.reduce((sum, cat) => {
      if (h.duesTier === "kontrak") return sum + cat.amountKontrak;
      if (h.duesTier === "kos") return sum + cat.amountKos;
      if (h.duesTier === "kosong") return sum + cat.amountKosong;
      return sum + cat.amountNormal;
    }, 0);

    const isEj02 = h.blok === "EJ" && h.noRumah === "02";
    const status = isEj02
      ? ("belum_bayar" as const)
      : idx % 10 === 0
      ? ("menunggu_verifikasi" as const)
      : idx % 6 === 0
      ? ("belum_bayar" as const)
      : ("lunas" as const);

    return {
      houseId: h.id,
      periodYear: currentYear,
      periodMonth: currentMonth,
      totalAmount,
      status,
      dueDate,
      paidAt: status === "lunas" ? new Date(currentYear, currentMonth - 1, 3 + (idx % 6)) : null,
      isOnTime: status === "lunas",
    };
  });

  await prisma.duesInvoice.createMany({
    data: invoiceRows,
    skipDuplicates: true,
  });

  // 9. Data Kas Transparan Realistis
  const existingCashCount = await prisma.cashLedger.count();
  if (existingCashCount < 5) {
    await prisma.cashLedger.createMany({
      data: [
        {
          transactionDate: new Date(currentYear, currentMonth - 1, 3),
          type: "pemasukan",
          category: "Iuran Bulanan",
          description: "Rekap penerimaan iuran Blok EA–EE tahap 1",
          amount: 9450000,
          createdById: bendaharaUserId,
        },
        {
          transactionDate: new Date(currentYear, currentMonth - 1, 5),
          type: "pemasukan",
          category: "Iuran Bulanan",
          description: "Rekap penerimaan iuran Blok EF–EJ tahap 1",
          amount: 8820000,
          createdById: bendaharaUserId,
        },
        {
          transactionDate: new Date(currentYear, currentMonth - 1, 6),
          type: "pengeluaran",
          category: "Gaji Satpam",
          description: "Honor 3 petugas keamanan portal Perumahan Shojiland RT 27",
          amount: 6600000,
          createdById: bendaharaUserId,
        },
        {
          transactionDate: new Date(currentYear, currentMonth - 1, 7),
          type: "pengeluaran",
          category: "Kebersihan & Sampah",
          description: "Retribusi pengangkutan sampah Blok EA–EJ",
          amount: 3200000,
          createdById: bendaharaUserId,
        },
        {
          transactionDate: new Date(currentYear, currentMonth - 1, 8),
          type: "pengeluaran",
          category: "Perbaikan Fasilitas",
          description: "Penggantian 4 lampu PJU LED di jalur Blok EC & EG",
          amount: 850000,
          createdById: bendaharaUserId,
        },
      ],
    });
  }

  // 10. Pengumuman & Agenda Lengkap
  const existingInfoCount = await prisma.announcementEvent.count();
  if (existingInfoCount < 4) {
    await prisma.announcementEvent.createMany({
      data: [
        {
          type: "agenda",
          title: "Posyandu Balita & Cek Tensi Lansia RT 27",
          content:
            "Pemeriksaan tekanan darah, gula darah gratis untuk warga senior, dan vitamin balita bersama kader Posyandu Shojiland.",
          category: "posyandu",
          eventStartAt: new Date(currentYear, currentMonth - 1, 18, 8, 0),
          location: "Balai Warga RT 27 Shojiland",
          isPinned: false,
          createdById: ketuaUserId,
        },
        {
          type: "pengumuman",
          title: "Jadwal Fogging DBD Blok EA sampai EJ",
          content:
            "Mohon Bapak/Ibu menutup makanan dan membuka sedikit ventilasi luar pada hari Sabtu pukul 07.30 WIB saat petugas fogging melintas di Blok EA–EJ.",
          category: "penting",
          isPinned: false,
          createdById: ketuaUserId,
        },
        {
          type: "agenda",
          title: "Rapat Rutin Pengurus & Perwakilan Blok EA–EJ",
          content:
            "Pembahasan laporan kas transparan, perbaikan drainase Blok EF, dan persiapan jadwal ronda akhir tahun.",
          category: "rapat",
          eventStartAt: new Date(currentYear, currentMonth - 1, 22, 19, 30),
          location: "Pendopo Taman Utama Shojiland",
          isPinned: false,
          createdById: ketuaUserId,
        },
      ],
    });
  }

  // 11. Contoh Pengaduan, Jadwal Ronda & Tamu 1x24 Jam
  const existingComplaints = await prisma.complaint.count();
  if (existingComplaints === 0) {
    const ec12 = houseMap.get("EC-12");
    const ef08 = houseMap.get("EF-08");
    await prisma.complaint.createMany({
      data: [
        {
          houseId: ec12?.id ?? null,
          category: "lampu",
          title: "Lampu PJU depan Blok EC No 12 padam",
          description: "Sudah padam 2 malam sehingga jalan agak gelap untuk warga pulang malam.",
          locationDetail: "Depan Blok EC No 12",
          status: "diproses",
          handlerNotes: "Teknisi RT sudah membeli lampu LED baru, dijadwalkan pasang sore ini.",
          handledById: ketuaUserId,
        },
        {
          houseId: ef08?.id ?? null,
          category: "jalan",
          title: "Paving bergelombang di pertigaan Blok EF",
          description: "Mohon perbaikan karena cukup licin saat hujan bagi pengendara motor.",
          locationDetail: "Pertigaan Blok EF No 08",
          status: "baru",
        },
      ],
    });
  }

  const existingPatrols = await prisma.patrolSchedule.count();
  if (existingPatrols === 0) {
    await prisma.patrolSchedule.createMany({
      data: [
        {
          patrolDate: new Date(currentYear, currentMonth - 1, 12),
          shiftLabel: "22:00 - 04:00",
          blokArea: "Blok EA – EC",
          assignedMembers: [
            "Bpk. Agus (Blok EA No 01)",
            "Bpk. Dedi (Blok EB No 04)",
            "Bpk. Fajar (Blok EC No 09)",
          ],
          status: "terjadwal",
          createdById: ketuaUserId,
        },
        {
          patrolDate: new Date(currentYear, currentMonth - 1, 19),
          shiftLabel: "22:00 - 04:00",
          blokArea: "Blok ED – EG",
          assignedMembers: [
            "Bpk. Gunawan (Blok ED No 03)",
            "Bpk. Imam (Blok EE No 11)",
            "Bpk. Lukman (Blok EF No 06)",
          ],
          status: "terjadwal",
          createdById: ketuaUserId,
        },
      ],
    });
  }

  // 12. Contoh Surat Pengantar (3 tahap: disetujui_rw, disetujui_rt, diajukan) & Tamu 1x24 Jam
  const existingLetters = await prisma.letterRequest.count();
  if (existingLetters === 0) {
    const [wargaUser, rwUser, resEj02, resEa01, resEc05] = await Promise.all([
      prisma.user.findFirst({ where: { role: "warga" } }),
      prisma.user.findFirst({ where: { role: "admin_rw" } }),
      prisma.resident.findFirst({
        where: { household: { house: { blok: "EJ", noRumah: "02" } } },
      }),
      prisma.resident.findFirst({
        where: { household: { house: { blok: "EA", noRumah: "01" } } },
      }),
      prisma.resident.findFirst({
        where: { household: { house: { blok: "EC", noRumah: "05" } } },
      }),
    ]);

    if (wargaUser && rwUser && resEj02 && resEa01 && resEc05) {
      await prisma.letterRequest.createMany({
        data: [
          {
            letterNumber: "001/RT27-SHJ/XII/2026",
            verificationCode: crypto.randomUUID(),
            residentId: resEj02.id,
            requestedById: wargaUser.id,
            letterType: "domisili",
            purpose: "Persyaratan administrasi perpanjangan rekening pensiun bank.",
            status: "disetujui_rw",
            rtApprovedById: ketuaUserId,
            rtApprovedAt: new Date(now.getTime() - 86400000 * 2),
            rwApprovedById: rwUser.id,
            rwApprovedAt: new Date(now.getTime() - 86400000),
          },
          {
            letterNumber: "002/RT27-SHJ/XII/2026",
            verificationCode: crypto.randomUUID(),
            residentId: resEa01.id,
            requestedById: wargaUser.id,
            letterType: "pengantar_ktp_kk",
            purpose: "Pembuatan KTP elektronik baru bagi anggota keluarga.",
            status: "disetujui_rt",
            rtApprovedById: ketuaUserId,
            rtApprovedAt: new Date(now.getTime() - 3600000 * 5),
          },
          {
            verificationCode: crypto.randomUUID(),
            residentId: resEc05.id,
            requestedById: wargaUser.id,
            letterType: "keterangan_usaha",
            purpose: "Pengajuan izin usaha mikro (UMKM) katering rumahan Shojiland.",
            status: "diajukan",
          },
        ],
      });
    }
  }

  const existingGuests = await prisma.guestReport.count();
  if (existingGuests === 0) {
    const ej02 = houseMap.get("EJ-02");
    const wargaUser = await prisma.user.findFirst({ where: { role: "warga" } });
    if (ej02 && wargaUser) {
      await prisma.guestReport.create({
        data: {
          hostHouseId: ej02.id,
          reportedById: wargaUser.id,
          guestName: "Bpk. Slamet Riyadi",
          guestIdLast4: "0419",
          originAddress: "Malang, Jawa Timur",
          arrivalDate: now,
          expectedDepartureDate: new Date(now.getTime() + 86400000 * 3),
          purpose: "Silaturahmi keluarga",
          status: "menginap",
        },
      });
    }
  }

  // 13. Jadwal Jaga Security Cluster E — Desember 2026 (Sesuai PDF Estate Management Shojiland)
  const build31Shifts = (cycle: Array<"P" | "M" | "O">): string[] =>
    Array.from({ length: 31 }, (_, i) => cycle[i % cycle.length]);

  const clusterEGuards = [
    {
      guardName: "HENRI",
      phone: "0895-4020-91125",
      dailyShifts: build31Shifts(["O", "O", "P", "P", "M", "M"]),
    },
    {
      guardName: "AHMAD ISTIFAN",
      phone: "0838-9194-5273",
      dailyShifts: build31Shifts(["P", "P", "M", "M", "O", "O"]),
    },
    {
      guardName: "YONATAN PANDIE",
      phone: "0812-3695-5507",
      dailyShifts: build31Shifts(["M", "M", "O", "O", "P", "P"]),
    },
  ];

  for (const g of clusterEGuards) {
    await prisma.securityGuardShift.upsert({
      where: {
        clusterName_guardName_periodYear_periodMonth: {
          clusterName: "CLUSTER E",
          guardName: g.guardName,
          periodYear: 2026,
          periodMonth: 12,
        },
      },
      update: { phone: g.phone, dailyShifts: g.dailyShifts },
      create: {
        clusterName: "CLUSTER E",
        guardName: g.guardName,
        phone: g.phone,
        periodYear: 2026,
        periodMonth: 12,
        dailyShifts: g.dailyShifts,
      },
    });
  }

  // 14. Jadwal Kebersihan, Pemotongan Rumput, Musholla & Fasum Cluster E — Desember 2026
  const existingCleaning = await prisma.cleaningSchedule.count();
  if (existingCleaning === 0) {
    await prisma.cleaningSchedule.createMany({
      data: [
        {
          scheduleDate: new Date(2026, 11, 3),
          category: "pruning",
          officerName: "Pak Aan",
          areaLabel: "PRUNING CLUSTER E",
          notes: "Pemangkasan tanaman & kerapian jalur hijau Cluster E",
        },
        {
          scheduleDate: new Date(2026, 11, 4),
          category: "musholla",
          officerName: "Tim Cluster E (Yasin - Fajar)",
          areaLabel: "Pembersihan Musholla Shojiland",
          notes: "Jadwal rutin Jum'at bersih Musholla oleh Tim Cluster E",
        },
        {
          scheduleDate: new Date(2026, 11, 5),
          category: "kerja_bakti",
          officerName: "Pak Aan & Tim Estate",
          areaLabel: "Kerja Bakti Lingkungan Cluster E",
          notes: "Kebersihan saluran & lingkungan bersama",
        },
        {
          scheduleDate: new Date(2026, 11, 16),
          category: "rumput_blok",
          officerName: "Pak Aan",
          areaLabel: "Blok EI – EJ",
          notes: "Pemotongan rumput & pembersihan bahu jalan Blok EI sampai EJ",
        },
        {
          scheduleDate: new Date(2026, 11, 17),
          category: "rumput_blok",
          officerName: "Pak Aan",
          areaLabel: "Blok EG – EH",
          notes: "Pemotongan rumput & pembersihan bahu jalan Blok EG sampai EH",
        },
        {
          scheduleDate: new Date(2026, 11, 18),
          category: "rumput_blok",
          officerName: "Pak Aan",
          areaLabel: "Blok EE – EF",
          notes: "Pemotongan rumput & pembersihan bahu jalan Blok EE sampai EF",
        },
        {
          scheduleDate: new Date(2026, 11, 19),
          category: "rumput_blok",
          officerName: "Pak Aan",
          areaLabel: "Blok EC – ED",
          notes: "Pemotongan rumput & pembersihan bahu jalan Blok EC sampai ED",
        },
        {
          scheduleDate: new Date(2026, 11, 21),
          category: "rumput_blok",
          officerName: "Pak Aan",
          areaLabel: "Blok EA – EB & Area Cluster E",
          notes: "Pemotongan rumput lanjutan area Blok EA – EB",
        },
        {
          scheduleDate: new Date(2026, 11, 23),
          category: "fasum",
          officerName: "Tim Maintenance Estate Management",
          areaLabel: "Maintenance Musholla (23–25 Des)",
          notes: "Perawatan sarana prasarana Musholla Shojiland",
        },
        {
          scheduleDate: new Date(2026, 11, 25),
          category: "libur",
          officerName: "Estate Management Shojiland",
          areaLabel: "LIBUR NATAL",
          notes: "Petugas kebersihan libur Hari Raya Natal (Security tetap siaga 24 jam)",
        },
        {
          scheduleDate: new Date(2026, 11, 26),
          category: "fasum",
          officerName: "Tim Maintenance Estate Management",
          areaLabel: "Maintenance Pos Security Cluster E (26–31 Des)",
          notes: "Pemeliharaan seluruh Pos Security Shojiland termasuk Pos Cluster E",
        },
        {
          scheduleDate: new Date(2026, 11, 31),
          category: "libur",
          officerName: "Estate Management Shojiland",
          areaLabel: "LIBUR TAHUN BARU",
          notes: "Petugas kebersihan libur Tahun Baru (Security tetap siaga 24 jam)",
        },
      ],
    });
  }

  // Perbarui nomor darurat pos security ke kontak resmi pelaporan Estate Management jika masih default lama
  await prisma.rtSetting.updateMany({
    where: { securityPhone: "081127002727" },
    data: { securityPhone: "081511014498" },
  });

  console.log("Seeding 280 rumah (Blok EA–EJ No 01–28) & data dummy lengkap selesai!");
}

main()
  .catch((e) => {
    console.error("Error saat seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
