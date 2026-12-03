"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Wallet,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Image as ImageIcon,
  X,
  Banknote,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import {
  ConfirmDialog,
  ActionToast,
  type ConfirmDialogConfig,
  type ActionToastState,
} from "@/components/ui/ConfirmDialog";
import { useElderlyMode } from "@/context/ElderlyModeContext";
import { formatRupiah, getNamaBulanID } from "@/lib/format";

export interface PendingPaymentDashboardItem {
  id: number;
  houseAddress: string;
  submittedByName: string;
  amountPaid: number;
  paymentMethod: string;
  periodMonth: number;
  periodYear: number;
  proofImageUrl: string | null;
  notes: string | null;
  createdAt: string;
}

interface BendaharaNotificationDashboardProps {
  initialPendingPayments: PendingPaymentDashboardItem[];
  unpaidInvoicesCount: number;
  periodeLabel: string;
}

export function BendaharaNotificationDashboard({
  initialPendingPayments,
  unpaidInvoicesCount,
  periodeLabel,
}: BendaharaNotificationDashboardProps) {
  const router = useRouter();
  const { elderlyMode } = useElderlyMode();

  const [items, setItems] = useState<PendingPaymentDashboardItem[]>(
    initialPendingPayments
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [confirmCfg, setConfirmCfg] = useState<ConfirmDialogConfig | null>(null);
  const [toast, setToast] = useState<ActionToastState | null>(null);

  const totalPendingAmount = items.reduce((acc, p) => acc + p.amountPaid, 0);

  const formatShortTime = (iso: string) =>
    new Date(iso).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const handleVerify = (
    item: PendingPaymentDashboardItem,
    decision: "approved" | "rejected"
  ) => {
    const periodText = `${getNamaBulanID(item.periodMonth)} ${item.periodYear}`;
    const detailText = `${item.houseAddress} (${item.submittedByName}) • ${formatRupiah(
      item.amountPaid
    )} via ${item.paymentMethod.toUpperCase()} • Mulai ${periodText}`;

    if (decision === "approved") {
      setConfirmCfg({
        title: "Setujui & Tandai Lunas?",
        description:
          "Pastikan dana transfer sudah masuk ke rekening Kas RT 27. Saldo Buku Kas akan langsung bertambah otomatis.",
        detail: detailText,
        confirmLabel: "Ya, Setujui Lunas",
        variant: "approve",
        onConfirm: async () => {
          const res = await fetch(`/api/dues/payments/${item.id}/verify`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ decision: "approved" }),
          });
          const data = await res.json();
          if (!res.ok) {
            setToast({
              type: "error",
              title: "Gagal Memverifikasi Pembayaran",
              message: data.error ?? "Terjadi kesalahan saat verifikasi.",
            });
          } else {
            setItems((prev) => prev.filter((p) => p.id !== item.id));
            setToast({
              type: "success",
              title: "Pembayaran Berhasil Diverifikasi Lunas!",
              message:
                data.message ??
                `${item.houseAddress} (${formatRupiah(
                  item.amountPaid
                )}) telah masuk Buku Kas RT 27.`,
            });
            router.refresh();
          }
        },
      });
      return;
    }

    setConfirmCfg({
      title: "Tolak Bukti Pembayaran?",
      description:
        "Tuliskan alasan penolakan agar warga mengetahui apa yang perlu diperbaiki.",
      detail: detailText,
      confirmLabel: "Ya, Tolak Bukti",
      variant: "danger",
      input: {
        label: "Alasan Penolakan",
        placeholder: "Contoh: Nominal transfer belum sesuai / foto buram",
        defaultValue: "Nominal transfer belum sesuai / foto buram",
        required: true,
      },
      onConfirm: async (rejectionReason) => {
        const res = await fetch(`/api/dues/payments/${item.id}/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision: "rejected", rejectionReason }),
        });
        const data = await res.json();
        if (!res.ok) {
          setToast({
            type: "error",
            title: "Gagal Menolak Pembayaran",
            message: data.error ?? "Terjadi kesalahan saat menolak bukti.",
          });
        } else {
          setItems((prev) => prev.filter((p) => p.id !== item.id));
          setToast({
            type: "rejected",
            title: "Bukti Pembayaran Berhasil Ditolak",
            message: `Bukti bayar ${item.houseAddress} telah ditolak dengan alasan yang dicatat.`,
          });
          router.refresh();
        }
      },
    });
  };

  return (
    <>
      <ActionToast toast={toast} onClose={() => setToast(null)} />
      <ConfirmDialog config={confirmCfg} onClose={() => setConfirmCfg(null)} />

      {/* Lightbox Preview Foto Bukti Transfer */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-[65] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <div
            className="relative max-w-lg w-full bg-white rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFE2D8]">
              <p className="text-sm font-black text-[#1E1B18]">
                Bukti Pembayaran Warga
              </p>
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                className="w-9 h-9 rounded-xl bg-[#FFF0F0] text-[#CE1F26] flex items-center justify-center"
                aria-label="Tutup foto bukti"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 bg-[#1E1B18] flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={previewUrl}
                alt="Bukti transfer warga"
                className="max-h-[68vh] w-auto rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}

      <ShojiCard watermark watermarkSize="md" className="p-5 sm:p-6 space-y-5">
        {/* Header Pusat Notifikasi Bendahara */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-[#D97706] to-[#B45309] text-white flex items-center justify-center shadow-md shrink-0">
              <Wallet className="w-6 h-6" />
              {items.length > 0 && !elderlyMode && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#CE1F26] ring-2 ring-white animate-pulse" />
              )}
            </div>
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-[#B45309]">
                Dashboard Bendahara RT 27
              </p>
              <h2 className="text-lg sm:text-xl font-black text-[#1E1B18] leading-tight">
                Verifikasi Pembayaran Warga
              </h2>
            </div>
          </div>

          <span
            className={`text-xs font-black px-3 py-1.5 rounded-full shrink-0 border ${
              items.length > 0
                ? "bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]"
                : "bg-[#ECFDF3] text-[#15803D] border-[#86EFAC]"
            }`}
          >
            {items.length > 0
              ? `${items.length} Perlu Verifikasi`
              : "Semua Terverifikasi"}
          </span>
        </div>

        {/* 2 Kartu Ringkasan Simetris */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className={`p-3.5 sm:p-4 rounded-2xl border-2 ${
              items.length > 0
                ? "bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7] border-[#F59E0B]"
                : "bg-[#FFFDFB] border-[#EFE3DA]"
            }`}
          >
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#92400E]">
              Menunggu Verifikasi
            </p>
            <p className="text-2xl sm:text-3xl font-black text-[#B45309] mt-1">
              {items.length}
            </p>
            <p className="text-xs font-bold text-[#78350F] mt-0.5">
              Total: {formatRupiah(totalPendingAmount)}
            </p>
          </div>

          <Link
            href="/iuran"
            className="p-3.5 sm:p-4 rounded-2xl border-2 bg-[#FFFDFB] border-[#EFE3DA] hover:border-[#CE1F26]/50 transition block"
          >
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5C534B]">
              Belum Lunas ({periodeLabel})
            </p>
            <p className="text-2xl sm:text-3xl font-black text-[#1E1B18] mt-1">
              {unpaidInvoicesCount}
            </p>
            <p className="text-xs font-extrabold text-[#CE1F26] mt-0.5 inline-flex items-center gap-1">
              Buka Rekap Iuran <ArrowRight className="w-3.5 h-3.5" />
            </p>
          </Link>
        </div>

        {/* Antrean Warga Sudah Membayar */}
        {items.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#ECFDF3] border-2 border-[#BBF7D0] flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#16A34A] text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="text-xs sm:text-sm font-bold text-[#166534]">
              Semua bukti pembayaran warga sudah diverifikasi. Tidak ada antrean
              validasi saat ini.
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black uppercase tracking-wider text-[#B45309] flex items-center gap-1.5">
                <Banknote className="w-4 h-4" />
                Warga Sudah Membayar ({items.length})
              </p>
              <Link
                href="/iuran"
                className="text-xs font-black text-[#CE1F26] inline-flex items-center gap-1 hover:underline"
              >
                Lihat Semua <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-3">
              {items.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-[#FFFDFB] border-2 border-[#FDE68A] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm sm:text-base font-black text-[#1E1B18]">
                          {item.houseAddress}
                        </span>
                        <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] uppercase">
                          {item.paymentMethod}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#5C534B] mt-0.5">
                        Pengirim: {item.submittedByName} • Mulai{" "}
                        {getNamaBulanID(item.periodMonth)} {item.periodYear}
                      </p>
                      {item.notes && (
                        <p className="text-xs font-semibold text-[#73685E] mt-1">
                          Catatan: {item.notes}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-base sm:text-lg font-black text-[#15803D]">
                        {formatRupiah(item.amountPaid)}
                      </p>
                      <p className="text-[11px] font-bold text-[#73685E] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatShortTime(item.createdAt)}
                      </p>
                    </div>
                  </div>

                  {/* Tombol Preview Bukti + Validasi Simetris */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    {item.proofImageUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewUrl(item.proofImageUrl)}
                        className="min-h-[42px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white hover:bg-[#FAF2EC] text-xs font-black text-[#1E1B18] inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <ImageIcon className="w-4 h-4 text-[#B45309]" />
                        Lihat Bukti
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2 flex-1">
                      <button
                        type="button"
                        onClick={() => handleVerify(item, "approved")}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Setujui Lunas
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerify(item, "rejected")}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] border border-[#FCA5A5] text-xs font-black inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <XCircle className="w-4 h-4" /> Tolak
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </ShojiCard>
    </>
  );
}
