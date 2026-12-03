"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { formatRupiah } from "@/lib/format";

interface BendaharaNotificationDashboardProps {
  pendingVerifyCount: number;
  pendingVerifyAmount: number;
  unpaidCount: number;
  paidCount: number;
  periodeLabel: string;
}

export function BendaharaNotificationDashboard({
  pendingVerifyCount,
  pendingVerifyAmount,
  unpaidCount,
  paidCount,
  periodeLabel,
}: BendaharaNotificationDashboardProps) {
  return (
    <ShojiCard watermark={false} className="p-4 sm:p-5 space-y-3">
      {/* Baris judul ringkas tanpa header besar */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black uppercase tracking-wider text-[#5C534B]">
          Rekap Iuran • {periodeLabel}
        </p>
        <Link
          href={
            pendingVerifyCount > 0 ? "/iuran?tab=verifikasi" : "/iuran?tab=rekap"
          }
          className="text-xs font-black text-[#CE1F26] inline-flex items-center gap-1 hover:underline"
        >
          Verifikasi <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 3 Kotak Rekap Simetris yang Langsung Klik ke Halaman Iuran/Verifikasi */}
      <div className="grid grid-cols-3 gap-2.5">
        <Link
          href="/iuran?tab=verifikasi"
          className={`p-3 rounded-2xl border-2 text-center transition hover:shadow-sm ${
            pendingVerifyCount > 0
              ? "bg-[#FFFBEB] border-[#F59E0B] text-[#B45309]"
              : "bg-[#FFFDFB] border-[#EFE3DA] text-[#5C534B]"
          }`}
        >
          <p className="text-[11px] font-extrabold leading-tight">
            Perlu Verifikasi
          </p>
          <p className="text-2xl font-black mt-1">{pendingVerifyCount}</p>
          <p className="text-[10px] font-bold opacity-85 mt-0.5 truncate">
            {pendingVerifyCount > 0
              ? formatRupiah(pendingVerifyAmount)
              : "Semua beres"}
          </p>
        </Link>

        <Link
          href="/iuran?tab=rekap&status=belum_bayar"
          className="p-3 rounded-2xl border-2 bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] text-center transition hover:shadow-sm"
        >
          <p className="text-[11px] font-extrabold leading-tight">
            Belum Bayar
          </p>
          <p className="text-2xl font-black mt-1">{unpaidCount}</p>
          <p className="text-[10px] font-bold opacity-80 mt-0.5">Rumah</p>
        </Link>

        <Link
          href="/iuran?tab=rekap&status=lunas"
          className="p-3 rounded-2xl border-2 bg-[#ECFDF3] border-[#BBF7D0] text-[#15803D] text-center transition hover:shadow-sm"
        >
          <p className="text-[11px] font-extrabold leading-tight">
            Sudah Lunas
          </p>
          <p className="text-2xl font-black mt-1">{paidCount}</p>
          <p className="text-[10px] font-bold opacity-80 mt-0.5">Rumah</p>
        </Link>
      </div>
    </ShojiCard>
  );
}
