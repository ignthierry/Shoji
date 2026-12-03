import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Users,
  Wallet,
  PiggyBank,
  FileText,
  Megaphone,
  MessageSquareWarning,
  ShieldCheck,
  Settings,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { getSessionUser, ROLE_LABELS } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  formatRupiah,
  formatTanggalID,
  getGreetingID,
  getNamaBulanID,
} from "@/lib/format";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { InteractiveMascotHero } from "@/components/mascot/InteractiveMascotHero";
import { HomeInfoFeed } from "@/components/home/HomeInfoFeed";
import { ClusterEScheduleCard } from "@/components/home/ClusterEScheduleCard";
import { AdminNotificationDashboard } from "@/components/home/AdminNotificationDashboard";
import { BendaharaNotificationDashboard } from "@/components/home/BendaharaNotificationDashboard";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const isRtRw = user.role === "ketua_rt" || user.role === "admin_rw";
  const isBendahara = user.role === "bendahara";
  const letterStatusFilter =
    user.role === "admin_rw" ? "disetujui_rt" : "diajukan";

  // Ambil ringkasan langsung dari MySQL shoji_db
  const [
    totalHouses,
    totalResidents,
    cashInAgg,
    cashOutAgg,
    latestInfo,
    myInvoice,
    pendingInvoicesCount,
    clusterEGuards,
    nextCleaning,
    pendingUsersCount,
    pendingUsersRaw,
    pendingLettersCount,
    pendingLettersRaw,
    pendingPaymentsCount,
    newComplaintsCount,
    pendingPaymentsListRaw,
  ] = await Promise.all([
    prisma.house.count(),
    prisma.resident.count({ where: { residencyStatus: "aktif" } }),
    prisma.cashLedger.aggregate({
      where: { type: "pemasukan" },
      _sum: { amount: true },
    }),
    prisma.cashLedger.aggregate({
      where: { type: "pengeluaran" },
      _sum: { amount: true },
    }),
    prisma.announcementEvent.findMany({
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 3,
      include: { createdBy: { select: { fullName: true } } },
    }),
    user.houseId
      ? prisma.duesInvoice.findUnique({
          where: {
            houseId_periodYear_periodMonth: {
              houseId: user.houseId,
              periodYear: currentYear,
              periodMonth: currentMonth,
            },
          },
        })
      : Promise.resolve(null),
    prisma.duesInvoice.count({
      where: {
        periodYear: currentYear,
        periodMonth: currentMonth,
        status: { in: ["belum_bayar", "menunggu_verifikasi"] },
      },
    }),
    !isRtRw
      ? prisma.securityGuardShift.findMany({
          where: {
            clusterName: "CLUSTER E",
            periodYear: currentYear,
            periodMonth: currentMonth,
          },
          orderBy: { id: "asc" },
        })
      : Promise.resolve([]),
    !isRtRw
      ? prisma.cleaningSchedule.findFirst({
          where: {
            scheduleDate: {
              gte: new Date(currentYear, currentMonth - 1, now.getDate()),
            },
          },
          orderBy: { scheduleDate: "asc" },
        })
      : Promise.resolve(null),
    isRtRw
      ? prisma.user.count({
          where: { role: "warga", isActive: false, lastLoginAt: null },
        })
      : Promise.resolve(0),
    isRtRw
      ? prisma.user.findMany({
          where: { role: "warga", isActive: false, lastLoginAt: null },
          orderBy: { createdAt: "desc" },
          take: 3,
          select: {
            id: true,
            fullName: true,
            phone: true,
            createdAt: true,
            resident: {
              select: {
                household: {
                  select: { house: { select: { fullAddress: true } } },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
    isRtRw
      ? prisma.letterRequest.count({
          where: { status: letterStatusFilter },
        })
      : Promise.resolve(0),
    isRtRw
      ? prisma.letterRequest.findMany({
          where: { status: letterStatusFilter },
          orderBy: { createdAt: "desc" },
          take: 3,
          select: {
            id: true,
            letterType: true,
            purpose: true,
            createdAt: true,
            resident: {
              select: {
                fullName: true,
                household: {
                  select: { house: { select: { fullAddress: true } } },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
    isRtRw
      ? prisma.duesPayment.count({
          where: { verificationStatus: "pending" },
        })
      : Promise.resolve(0),
    isRtRw
      ? prisma.complaint.count({
          where: { status: "baru" },
        })
      : Promise.resolve(0),
    isBendahara
      ? prisma.duesPayment.findMany({
          where: { verificationStatus: "pending" },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            amountPaid: true,
            paymentMethod: true,
            proofImageUrl: true,
            notes: true,
            createdAt: true,
            submittedBy: { select: { fullName: true } },
            invoice: {
              select: {
                periodMonth: true,
                periodYear: true,
                house: { select: { fullAddress: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const todayIdx = now.getDate() - 1;
  const todayPagi = clusterEGuards.find(
    (g) => Array.isArray(g.dailyShifts) && (g.dailyShifts as string[])[todayIdx] === "P"
  );
  const todayMalam = clusterEGuards.find(
    (g) => Array.isArray(g.dailyShifts) && (g.dailyShifts as string[])[todayIdx] === "M"
  );

  const cashBalance =
    (cashInAgg._sum.amount ?? 0) - (cashOutAgg._sum.amount ?? 0);

  const greeting = getGreetingID(now);
  const periodeLabel = `${getNamaBulanID(currentMonth)} ${currentYear}`;

  // Pesan dinamis dari Maskot Si Shoji
  let mascotMood: "happy" | "neutral" | "alert" = "happy";
  let mascotMessage = `${greeting}, ${user.fullName}! Semua layanan RT 27 Perumahan Shojiland siap membantu Anda hari ini.`;

  if (isRtRw) {
    const totalPendingTasks =
      pendingUsersCount + pendingLettersCount + newComplaintsCount;
    if (totalPendingTasks > 0) {
      mascotMood = "alert";
      const parts: string[] = [];
      if (pendingUsersCount > 0) parts.push(`${pendingUsersCount} akun warga baru`);
      if (pendingLettersCount > 0) parts.push(`${pendingLettersCount} pengajuan surat`);
      if (newComplaintsCount > 0) parts.push(`${newComplaintsCount} pengaduan baru`);
      mascotMessage = `${greeting}, ${user.fullName}! Ada ${parts.join(", ")} yang menunggu tindakan Anda hari ini.`;
    } else {
      mascotMood = "happy";
      mascotMessage = `${greeting}, ${user.fullName}! Semua antrean aktivasi akun & surat RT 27 / RW 06 sudah beres.`;
    }
  } else if (isBendahara) {
    if (pendingPaymentsListRaw.length > 0) {
      mascotMood = "alert";
      mascotMessage = `${greeting}, ${user.fullName}! Ada ${pendingPaymentsListRaw.length} bukti pembayaran warga yang menunggu verifikasi Anda hari ini.`;
    } else {
      mascotMood = "happy";
      mascotMessage = `${greeting}, ${user.fullName}! Semua bukti pembayaran iuran warga sudah terverifikasi rapi.`;
    }
  } else if (myInvoice && myInvoice.status === "belum_bayar") {
    mascotMood = "alert";
    mascotMessage = `${greeting}! Iuran ${periodeLabel} untuk ${user.houseAddress ?? "rumah Anda"} sebesar ${formatRupiah(myInvoice.totalAmount)} belum dibayar. Yuk lunasi tepat waktu!`;
  } else if (myInvoice && myInvoice.status === "lunas") {
    mascotMood = "happy";
    mascotMessage = `Terima kasih! Iuran ${periodeLabel} untuk ${user.houseAddress} sudah LUNAS. Si Shoji bangga dengan kedisiplinan Anda!`;
  }

  const menuItems = [
    {
      href: "/warga",
      title: "Data Warga",
      desc: "Peta EA–EJ, KK & buku saku",
      icon: Users,
      accent: "bg-[#FFF0EC] text-[#CE1F26]",
      stage: "Aktif",
    },
    {
      href: "/iuran",
      title: "Iuran Bulanan",
      desc: "Tagihan & bukti bayar",
      icon: Wallet,
      accent: "bg-[#FFF6E5] text-[#B45309]",
      stage: "Aktif",
    },
    {
      href: "/kas",
      title: "Kas Transparan",
      desc: "Laporan kas & PDF/Excel",
      icon: PiggyBank,
      accent: "bg-[#ECFDF3] text-[#15803D]",
      stage: "Aktif",
    },
    {
      href: "/surat",
      title: "Surat Pengantar",
      desc: "Domisili, SKTM & PDF QR",
      icon: FileText,
      accent: "bg-[#EFF6FF] text-[#1D4ED8]",
      stage: "Aktif",
    },
    {
      href: "/info",
      title: "Info & Agenda",
      desc: "Mading & kerja bakti",
      icon: Megaphone,
      accent: "bg-[#FDF2F8] text-[#BE185D]",
      stage: "Aktif",
    },
    {
      href: "/pengaduan",
      title: "Pengaduan",
      desc: "Lapor jalan & lampu",
      icon: MessageSquareWarning,
      accent: "bg-[#FEF2F2] text-[#B91C1C]",
      stage: "Aktif",
    },
    {
      href: "/keamanan",
      title: "Keamanan & Bersih",
      desc: "Satpam Cluster E & Pak Aan",
      icon: ShieldCheck,
      accent: "bg-[#F3E8FF] text-[#7E22CE]",
      stage: "Aktif",
    },
    {
      href: "/pengaturan",
      title: "Akun & PIN",
      desc: "Ganti PIN & kelola akun",
      icon: Settings,
      accent: "bg-[#F5F0EB] text-[#44403C]",
      stage: "Aktif",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Kartu Hero Maskot Si Shoji Interaktif */}
      <InteractiveMascotHero
        roleLabel={ROLE_LABELS[user.role]}
        dateLabel={formatTanggalID(now)}
        initialMessage={mascotMessage}
        initialMood={mascotMood}
        userName={user.fullName}
      />

      {/* Kartu Status Utama (Saldo Kas Transparan & Tagihan Saya / Rekap) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <ShojiCard variant="crimson" watermark watermarkSize="md">
          <p className="text-xs font-bold uppercase tracking-wider text-white/85">
            Saldo Kas RT 27 (Transparan)
          </p>
          <p className="text-3xl font-black mt-1 tracking-tight">
            {formatRupiah(cashBalance)}
          </p>
          <div className="mt-3 flex items-center justify-between text-xs font-bold text-white/90">
            <span>
              {totalHouses} Rumah • {totalResidents} Warga Aktif
            </span>
            <Link
              href="/kas"
              className="inline-flex items-center gap-1 underline underline-offset-4"
            >
              Rincian <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </ShojiCard>

        {myInvoice ? (
          <ShojiCard watermark watermarkSize="md">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#5C534B]">
                Iuran {periodeLabel}
              </p>
              {myInvoice.status === "lunas" ? (
                <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-[#DCFCE7] text-[#166534] px-2.5 py-1 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Lunas
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-[#FEE2E2] text-[#991B1B] px-2.5 py-1 rounded-full">
                  <Clock className="w-3.5 h-3.5" /> Belum Bayar
                </span>
              )}
            </div>
            <p className="text-2xl font-black text-[#1E1B18] mt-1.5">
              {formatRupiah(myInvoice.totalAmount)}
            </p>
            <p className="text-xs font-bold text-[#5C534B] mt-1">
              Alamat: <strong>{user.houseAddress}</strong>
            </p>
            <Link
              href="/iuran"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-[#CE1F26]"
            >
              Lihat Rincian Tagihan <ArrowRight className="w-4 h-4" />
            </Link>
          </ShojiCard>
        ) : (
          <ShojiCard watermark watermarkSize="md">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#5C534B]">
              Pantauan Pengurus ({periodeLabel})
            </p>
            <p className="text-2xl font-black text-[#1E1B18] mt-1.5">
              {pendingInvoicesCount} Tagihan Aktif
            </p>
            <p className="text-xs font-bold text-[#5C534B] mt-1">
              Menunggu pembayaran / verifikasi bendahara
            </p>
            <Link
              href="/pengaturan"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-[#CE1F26]"
            >
              Kelola Akun & Log Aktivitas <ArrowRight className="w-4 h-4" />
            </Link>
          </ShojiCard>
        )}
      </div>

      {/* Pusat Notifikasi Ketua RT 27 / Admin RW 06 */}
      {isRtRw && (
        <AdminNotificationDashboard
          role={user.role as "ketua_rt" | "admin_rw"}
          pendingUsersCount={pendingUsersCount}
          pendingUsers={pendingUsersRaw.map((u) => ({
            id: u.id,
            fullName: u.fullName,
            phone: u.phone,
            houseAddress: u.resident?.household?.house?.fullAddress ?? null,
            createdAt: u.createdAt.toISOString(),
          }))}
          pendingLettersCount={pendingLettersCount}
          pendingLetters={pendingLettersRaw.map((l) => ({
            id: l.id,
            letterType: l.letterType,
            residentName: l.resident.fullName,
            houseAddress: l.resident.household?.house?.fullAddress ?? null,
            purpose: l.purpose,
            createdAt: l.createdAt.toISOString(),
          }))}
          pendingPaymentsCount={pendingPaymentsCount}
          newComplaintsCount={newComplaintsCount}
        />
      )}

      {/* Dashboard Notifikasi & Validasi Cepat Khusus Bendahara RT 27 */}
      {isBendahara && (
        <BendaharaNotificationDashboard
          initialPendingPayments={pendingPaymentsListRaw.map((p) => ({
            id: p.id,
            houseAddress: p.invoice.house.fullAddress,
            submittedByName: p.submittedBy.fullName,
            amountPaid: p.amountPaid,
            paymentMethod: p.paymentMethod,
            periodMonth: p.invoice.periodMonth,
            periodYear: p.invoice.periodYear,
            proofImageUrl: p.proofImageUrl,
            notes: p.notes,
            createdAt: p.createdAt.toISOString(),
          }))}
          unpaidInvoicesCount={pendingInvoicesCount}
          periodeLabel={periodeLabel}
        />
      )}

      {/* Menu Layanan Utama RT 27 (Tombol Besar Ramah Lansia dengan Ruang Lega) */}
      <section aria-labelledby="menu-layanan-heading" className="pt-1">
        <div className="flex items-center justify-between mb-4 px-1">
          <h2
            id="menu-layanan-heading"
            className="text-lg font-black text-[#1E1B18]"
          >
            Menu Layanan RT 27
          </h2>
          <span className="text-xs font-bold text-[#5C534B]">
            Ketuk untuk membuka
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActiveNow = item.stage === "Aktif";
            return (
              <Link key={item.href} href={item.href} className="group block">
                <ShojiCard
                  watermark
                  watermarkSize="sm"
                  className="p-5 h-full min-h-[152px] flex flex-col justify-between transition group-hover:-translate-y-0.5 group-active:scale-[0.98]"
                >
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${item.accent}`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full shrink-0 ${
                        isActiveNow
                          ? "bg-[#DCFCE7] text-[#166534]"
                          : "bg-[#FAF0E8] text-[#7A6252]"
                      }`}
                    >
                      {item.stage}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-black text-[#1E1B18] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs font-semibold text-[#5C534B] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </ShojiCard>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Pengumuman & Agenda Terbaru (Interaktif Klik untuk Fokus Detail Lengkap) */}
      <HomeInfoFeed
        items={latestInfo.map((info) => ({
          id: info.id,
          type: info.type,
          title: info.title,
          content: info.content,
          category: info.category,
          imageUrl: info.imageUrl,
          eventStartAt: info.eventStartAt ? info.eventStartAt.toISOString() : null,
          location: info.location,
          isPinned: info.isPinned,
          createdByName: info.createdBy.fullName,
          createdAt: info.createdAt.toISOString(),
        }))}
      />

      {/* Jadwal Satpam & Kebersihan Cluster E (Paling Bawah agar Dashboard Tetap Bersih) */}
      {!isRtRw && (todayPagi || todayMalam || nextCleaning) && (
        <ClusterEScheduleCard
          todayPagi={
            todayPagi
              ? { guardName: todayPagi.guardName, phone: todayPagi.phone }
              : null
          }
          todayMalam={
            todayMalam
              ? { guardName: todayMalam.guardName, phone: todayMalam.phone }
              : null
          }
          nextCleaning={
            nextCleaning
              ? {
                  areaLabel: nextCleaning.areaLabel,
                  officerName: nextCleaning.officerName,
                  dateLabel: formatTanggalID(nextCleaning.scheduleDate),
                  notes: nextCleaning.notes,
                }
              : null
          }
          isNightNow={now.getHours() >= 19 || now.getHours() < 7}
        />
      )}
    </div>
  );
}
