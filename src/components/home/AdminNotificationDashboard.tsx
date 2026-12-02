"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BellRing,
  UserCheck,
  FileSignature,
  Wallet,
  MessageSquareWarning,
  ArrowRight,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { useElderlyMode } from "@/context/ElderlyModeContext";

export interface PendingUserPreview {
  id: number;
  fullName: string;
  phone: string;
  houseAddress: string | null;
  createdAt: string;
}

export interface PendingLetterPreview {
  id: number;
  letterType: string;
  residentName: string;
  houseAddress: string | null;
  purpose: string;
  createdAt: string;
}

interface AdminNotificationDashboardProps {
  role: "ketua_rt" | "admin_rw";
  pendingUsersCount: number;
  pendingUsers: PendingUserPreview[];
  pendingLettersCount: number;
  pendingLetters: PendingLetterPreview[];
  pendingPaymentsCount: number;
  newComplaintsCount: number;
}

const LETTER_TYPE_LABELS: Record<string, string> = {
  domisili: "Surat Domisili",
  pengantar_ktp_kk: "Pengantar KTP / KK",
  sktm: "Surat Keterangan Tidak Mampu",
  usaha: "Surat Keterangan Usaha",
  kematian: "Surat Keterangan Kematian",
  lainnya: "Surat Pengantar Umum",
};

export function AdminNotificationDashboard({
  role,
  pendingUsersCount,
  pendingUsers,
  pendingLettersCount,
  pendingLetters,
  pendingPaymentsCount,
  newComplaintsCount,
}: AdminNotificationDashboardProps) {
  const { elderlyMode } = useElderlyMode();

  const totalAlerts =
    pendingUsersCount +
    pendingLettersCount +
    pendingPaymentsCount +
    newComplaintsCount;

  const isRw = role === "admin_rw";
  const letterStageLabel = isRw ? "Menunggu RW 06" : "Menunggu RT 27";

  const summaryTiles = [
    {
      key: "users",
      label: "Aktivasi Akun Baru",
      sub: "Warga daftar mandiri",
      count: pendingUsersCount,
      href: "/pengaturan?tab=akun&status=pending",
      icon: UserCheck,
      activeBg: "bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7] border-[#F59E0B]",
      idleBg: "bg-[#FFFDFB] border-[#EFE3DA]",
      iconActive: "bg-[#D97706] text-white",
      iconIdle: "bg-[#FEF3C7] text-[#B45309]",
      badgeColor: "text-[#B45309]",
    },
    {
      key: "letters",
      label: "Pengajuan Surat",
      sub: letterStageLabel,
      count: pendingLettersCount,
      href: "/surat",
      icon: FileSignature,
      activeBg: "bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE] border-[#3B82F6]",
      idleBg: "bg-[#FFFDFB] border-[#EFE3DA]",
      iconActive: "bg-[#1D4ED8] text-white",
      iconIdle: "bg-[#DBEAFE] text-[#1D4ED8]",
      badgeColor: "text-[#1D4ED8]",
    },
    {
      key: "payments",
      label: "Verifikasi Iuran",
      sub: "Bukti bayar pending",
      count: pendingPaymentsCount,
      href: "/iuran",
      icon: Wallet,
      activeBg: "bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5] border-[#10B981]",
      idleBg: "bg-[#FFFDFB] border-[#EFE3DA]",
      iconActive: "bg-[#059669] text-white",
      iconIdle: "bg-[#D1FAE5] text-[#047857]",
      badgeColor: "text-[#047857]",
    },
    {
      key: "complaints",
      label: "Pengaduan Baru",
      sub: "Laporan warga masuk",
      count: newComplaintsCount,
      href: "/pengaduan",
      icon: MessageSquareWarning,
      activeBg: "bg-gradient-to-br from-[#FEF2F2] to-[#FEE2E2] border-[#EF4444]",
      idleBg: "bg-[#FFFDFB] border-[#EFE3DA]",
      iconActive: "bg-[#DC2626] text-white",
      iconIdle: "bg-[#FEE2E2] text-[#B91C1C]",
      badgeColor: "text-[#B91C1C]",
    },
  ];

  const formatShortDate = (iso: string) =>
    new Date(iso).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <ShojiCard watermark watermarkSize="md" className="p-5 sm:p-6 space-y-5">
      {/* Header Pusat Notifikasi */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-[#CE1F26] to-[#991319] text-white flex items-center justify-center shadow-md shrink-0">
            <BellRing className="w-6 h-6" />
            {totalAlerts > 0 && !elderlyMode && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#F59E0B] ring-2 ring-white animate-pulse" />
            )}
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-[#CE1F26]">
              Pusat Notifikasi {isRw ? "Admin RW 06" : "Ketua RT 27"}
            </p>
            <h2 className="text-lg sm:text-xl font-black text-[#1E1B18] leading-tight">
              Tindakan & Persetujuan
            </h2>
          </div>
        </div>

        <span
          className={`text-xs font-black px-3 py-1.5 rounded-full shrink-0 border ${
            totalAlerts > 0
              ? "bg-[#FEF2F2] text-[#CE1F26] border-[#FCA5A5]"
              : "bg-[#ECFDF3] text-[#15803D] border-[#86EFAC]"
          }`}
        >
          {totalAlerts > 0 ? `${totalAlerts} Perlu Aksi` : "Semua Beres"}
        </span>
      </div>

      {/* Grid 2x2 Simetris Ringkasan Notifikasi */}
      <div className="grid grid-cols-2 gap-3">
        {summaryTiles.map((tile) => {
          const Icon = tile.icon;
          const hasItems = tile.count > 0;
          return (
            <Link key={tile.key} href={tile.href} className="block group">
              <motion.div
                whileTap={elderlyMode ? undefined : { scale: 0.98 }}
                className={`h-full p-3.5 sm:p-4 rounded-2xl border-2 transition flex flex-col justify-between gap-3 ${
                  hasItems ? tile.activeBg : tile.idleBg
                } group-hover:shadow-md`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      hasItems ? tile.iconActive : tile.iconIdle
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span
                    className={`text-2xl sm:text-3xl font-black tracking-tight ${
                      hasItems ? tile.badgeColor : "text-[#9A8B80]"
                    }`}
                  >
                    {tile.count}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-black text-[#1E1B18] leading-snug">
                    {tile.label}
                  </p>
                  <p className="text-[11px] font-bold text-[#5C534B] mt-0.5">
                    {tile.sub}
                  </p>
                </div>
              </motion.div>
            </Link>
          );
        })}
      </div>

      {/* Daftar Antrean Prioritas: Aktivasi Akun & Pengajuan Surat */}
      {pendingUsers.length === 0 && pendingLetters.length === 0 ? (
        <div className="p-4 rounded-2xl bg-[#ECFDF3] border-2 border-[#BBF7D0] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#16A34A] text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="text-xs sm:text-sm font-bold text-[#166534]">
            Tidak ada antrean aktivasi akun warga baru maupun pengajuan surat
            yang tertunda saat ini.
          </div>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {/* Pratinjau User Baru Perlu Aktivasi */}
          {pendingUsers.length > 0 && (
            <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#FDE68A] p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black uppercase tracking-wider text-[#B45309] flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4" />
                  Menunggu Aktivasi Akun ({pendingUsersCount})
                </p>
                <Link
                  href="/pengaturan?tab=akun&status=pending"
                  className="text-xs font-black text-[#CE1F26] inline-flex items-center gap-1 hover:underline"
                >
                  Validasi <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="space-y-2">
                {pendingUsers.map((u) => (
                  <Link
                    key={u.id}
                    href="/pengaturan?tab=akun&status=pending"
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-[#FDE68A] hover:border-[#F59E0B] transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-black text-[#1E1B18] truncate">
                        {u.fullName}
                      </p>
                      <p className="text-xs font-bold text-[#5C534B] truncate">
                        {u.houseAddress ?? "Blok belum ditautkan"} • {u.phone}
                      </p>
                    </div>
                    <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] shrink-0">
                      Aktivasi
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Pratinjau Pengajuan Surat */}
          {pendingLetters.length > 0 && (
            <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#BFDBFE] p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
                  <FileSignature className="w-4 h-4" />
                  Surat {letterStageLabel} ({pendingLettersCount})
                </p>
                <Link
                  href="/surat"
                  className="text-xs font-black text-[#1D4ED8] inline-flex items-center gap-1 hover:underline"
                >
                  Proses Surat <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="space-y-2">
                {pendingLetters.map((l) => (
                  <Link
                    key={l.id}
                    href="/surat"
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-[#BFDBFE] hover:border-[#3B82F6] transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-black text-[#1E1B18] truncate">
                        {LETTER_TYPE_LABELS[l.letterType] ?? l.letterType} —{" "}
                        {l.residentName}
                      </p>
                      <p className="text-xs font-bold text-[#5C534B] truncate">
                        {l.houseAddress ?? "RT 27"} • {l.purpose}
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-[#1D4ED8] inline-flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3" />
                      {formatShortDate(l.createdAt)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </ShojiCard>
  );
}
