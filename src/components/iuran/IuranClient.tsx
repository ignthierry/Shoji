"use client";

import React, { useCallback, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Flame,
  CheckCircle2,
  Clock,
  AlertCircle,
  Upload,
  Copy,
  Check,
  Banknote,
  Search,
  Sparkles,
  SlidersHorizontal,
  X,
  Plus,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { ShojiMascot } from "@/components/mascot/ShojiMascot";
import {
  ConfirmDialog,
  ActionToast,
  type ConfirmDialogConfig,
  type ActionToastState,
} from "@/components/ui/ConfirmDialog";
import { formatRupiah, getNamaBulanID } from "@/lib/format";
import type { SessionUser } from "@/lib/roles";

export interface DuesCategoryItem {
  id: number;
  name: string;
  amountNormal: number;
  amountKontrak: number;
  amountKos: number;
  amountKosong: number;
  isActive: boolean;
}

export interface DuesPaymentItem {
  id: number;
  paymentMethod: "transfer" | "qris" | "tunai";
  amountPaid: number;
  proofImageUrl: string | null;
  notes: string | null;
  verificationStatus: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  submittedByName: string;
  verifiedByName: string | null;
  createdAt: string;
}

export interface DuesInvoiceItemRow {
  id: number;
  categoryNameSnapshot: string;
  amount: number;
}

export interface DuesInvoiceRow {
  id: number;
  houseId: number;
  fullAddress: string;
  blok: string;
  occupancyStatus: string;
  headOfFamilyName: string;
  periodYear: number;
  periodMonth: number;
  totalAmount: number;
  status: "belum_bayar" | "menunggu_verifikasi" | "lunas" | "ditolak";
  dueDate: string;
  paidAt: string | null;
  isOnTime: boolean;
  items: DuesInvoiceItemRow[];
  payments: DuesPaymentItem[];
}

export interface DuesSummary {
  totalInvoices: number;
  lunasCount: number;
  menungguCount: number;
  belumBayarCount: number;
  totalExpected: number;
  totalCollected: number;
  collectionRate: number;
}

interface IuranClientProps {
  user: SessionUser;
  canManage: boolean;
  isStaff: boolean;
  initialYear: number;
  initialMonth: number;
  myStreak: number;
  myInvoice: DuesInvoiceRow | null;
  myHistory: Array<{
    id: number;
    periodYear: number;
    periodMonth: number;
    totalAmount: number;
    status: string;
    paidAt: string | null;
  }>;
  bankInfo: {
    bankName: string;
    bankAccountNumber: string;
    bankAccountHolder: string;
  };
  initialInvoices: DuesInvoiceRow[];
  initialSummary: DuesSummary;
  initialCategories: DuesCategoryItem[];
  blocks: string[];
  initialTab?: string | null;
  initialStatusFilter?: string | null;
}

const STATUS_BADGE: Record<
  string,
  { label: string; cls: string }
> = {
  lunas: { label: "LUNAS", cls: "bg-[#DCFCE7] text-[#166534] border-[#86EFAC]" },
  menunggu_verifikasi: {
    label: "Menunggu Verifikasi",
    cls: "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]",
  },
  belum_bayar: {
    label: "Belum Bayar",
    cls: "bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]",
  },
  ditolak: {
    label: "Perlu Upload Ulang",
    cls: "bg-[#FEE2E2] text-[#991B1B] border-[#F87171]",
  },
};

export function IuranClient({
  user,
  canManage,
  isStaff,
  initialYear,
  initialMonth,
  myStreak,
  myInvoice: initialMyInvoice,
  myHistory,
  bankInfo,
  initialInvoices,
  initialSummary,
  initialCategories,
  blocks,
  initialTab,
  initialStatusFilter,
}: IuranClientProps) {
  const resolveTab = (): "saya" | "rekap" | "verifikasi" | "tarif" => {
    if (initialTab === "verifikasi" && isStaff) return "verifikasi";
    if (initialTab === "rekap" && isStaff) return "rekap";
    if (initialTab === "tarif" && canManage) return "tarif";
    if (initialTab === "saya" && user.houseId) return "saya";
    return isStaff ? "rekap" : "saya";
  };

  const [tab, setTab] = useState<"saya" | "rekap" | "verifikasi" | "tarif">(
    resolveTab
  );

  // Periode & filter admin
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [blokFilter, setBlokFilter] = useState("SEMUA");
  const [statusFilter, setStatusFilter] = useState(
    initialStatusFilter &&
      ["belum_bayar", "lunas", "menunggu_verifikasi", "ditolak"].includes(
        initialStatusFilter
      )
      ? initialStatusFilter
      : "semua"
  );
  const [searchQ, setSearchQ] = useState("");
  const [invoices, setInvoices] = useState<DuesInvoiceRow[]>(initialInvoices);
  const [summary, setSummary] = useState<DuesSummary>(initialSummary);
  const [myInvoice, setMyInvoice] = useState<DuesInvoiceRow | null>(
    initialMyInvoice
  );
  const [loadingList, setLoadingList] = useState(false);

  // Salin nomor rekening
  const [copied, setCopied] = useState(false);

  // Modal upload bukti bayar warga (mendukung bayar 1, 3, 6, 12, atau bebas N bulan)
  const [payModalInvoice, setPayModalInvoice] = useState<DuesInvoiceRow | null>(
    null
  );
  const [payMethod, setPayMethod] = useState<"transfer" | "qris">("transfer");
  const [payMonthsCount, setPayMonthsCount] = useState<number>(1);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [payNotes, setPayNotes] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);
  const [payMsg, setPayMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const formatMonthRange = (
    startYear: number,
    startMonth: number,
    count: number
  ) => {
    if (count <= 1) return `${getNamaBulanID(startMonth)} ${startYear}`;
    const endZero = startMonth - 1 + (count - 1);
    const endYear = startYear + Math.floor(endZero / 12);
    const endMonth = (endZero % 12) + 1;
    return `${getNamaBulanID(startMonth)} ${startYear} – ${getNamaBulanID(
      endMonth
    )} ${endYear}`;
  };

  // Preview foto bukti transfer
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Generate tagihan bulanan
  const [generating, setGenerating] = useState(false);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [confirmCfg, setConfirmCfg] = useState<ConfirmDialogConfig | null>(null);
  const [toast, setToast] = useState<ActionToastState | null>(null);

  // Master tarif iuran
  const [categories, setCategories] =
    useState<DuesCategoryItem[]>(initialCategories);
  const [newCat, setNewCat] = useState({
    name: "",
    amountNormal: 20000,
    amountKontrak: 20000,
    amountKos: 15000,
    amountKosong: 10000,
  });
  const [catMsg, setCatMsg] = useState<string | null>(null);

  const periodLabel = `${getNamaBulanID(month)} ${year}`;

  const fetchInvoices = useCallback(
    async (
      y: number,
      m: number,
      blok: string,
      st: string,
      q: string
    ) => {
      setLoadingList(true);
      try {
        const params = new URLSearchParams({
          year: String(y),
          month: String(m),
          blok,
          status: st,
        });
        if (q.trim()) params.set("q", q.trim());
        const res = await fetch(`/api/dues/invoices?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setInvoices(data.invoices);
          if (data.summary) setSummary(data.summary);
          if (user.houseId) {
            const mine = data.invoices.find(
              (inv: DuesInvoiceRow) => inv.houseId === user.houseId
            );
            if (mine) setMyInvoice(mine);
          }
        }
      } finally {
        setLoadingList(false);
      }
    },
    [user.houseId]
  );

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(bankInfo.bankAccountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleGenerateInvoices = async () => {
    setGenerating(true);
    setActionBanner(null);
    try {
      const res = await fetch("/api/dues/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, month }),
      });
      const data = await res.json();
      setActionBanner(data.message ?? data.error);
      await fetchInvoices(year, month, blokFilter, statusFilter, searchQ);
    } finally {
      setGenerating(false);
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setProofFile(file);
    setPayMsg(null);
    if (file) {
      setProofPreview(URL.createObjectURL(file));
    } else {
      setProofPreview(null);
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalInvoice) return;
    if (!proofFile) {
      setPayMsg({ type: "err", text: "Pilih foto bukti transfer terlebih dahulu." });
      return;
    }

    setSubmittingPay(true);
    setPayMsg(null);
    try {
      // 1. Upload foto bukti bayar ke /api/uploads
      const fd = new FormData();
      fd.append("file", proofFile);
      fd.append("folder", "payments");
      const uploadRes = await fetch("/api/uploads", {
        method: "POST",
        body: fd,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        setPayMsg({ type: "err", text: uploadData.error ?? "Gagal unggah foto." });
        return;
      }

      // 2. Kirim konfirmasi pembayaran ke /api/dues/payments (mendukung 1..24 bulan)
      const safeMonths = Math.max(1, Math.min(24, payMonthsCount || 1));
      const payRes = await fetch("/api/dues/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: payModalInvoice.id,
          paymentMethod: payMethod,
          monthsCount: safeMonths,
          amountPaid: payModalInvoice.totalAmount * safeMonths,
          proofImageUrl: uploadData.url,
          notes: payNotes,
        }),
      });
      const payData = await payRes.json();
      if (!payRes.ok) {
        setPayMsg({ type: "err", text: payData.error ?? "Gagal mengirim bukti." });
        return;
      }

      setPayMsg({ type: "ok", text: payData.message });
      setProofFile(null);
      setProofPreview(null);
      setPayNotes("");
      setPayMonthsCount(1);
      await fetchInvoices(year, month, blokFilter, statusFilter, searchQ);
      setTimeout(() => {
        setPayModalInvoice(null);
        setPayMsg(null);
      }, 1200);
    } finally {
      setSubmittingPay(false);
    }
  };

  // Bendahara catat bayar tunai langsung (mendukung bayar 1, 3, 6, 12 bulan sekaligus)
  const handleRecordCash = async (inv: DuesInvoiceRow) => {
    const rawMonths = window.prompt(
      `Catat bayar TUNAI untuk ${inv.fullAddress} (${inv.headOfFamilyName}).\nBayar berapa bulan sekaligus? (misal: 1, 3, 6, atau 12)\nTarif: ${formatRupiah(inv.totalAmount)}/bulan`,
      "1"
    );
    if (rawMonths === null) return;
    const monthsCount = Math.max(1, Math.min(24, Number(rawMonths.replace(/\D/g, "")) || 1));
    const totalPay = inv.totalAmount * monthsCount;
    const ok = window.confirm(
      `Konfirmasi bayar TUNAI ${monthsCount} bulan (${formatMonthRange(
        inv.periodYear,
        inv.periodMonth,
        monthsCount
      )}) sebesar ${formatRupiah(totalPay)} untuk ${inv.fullAddress}?`
    );
    if (!ok) return;

    const res = await fetch("/api/dues/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        invoiceId: inv.id,
        paymentMethod: "tunai",
        monthsCount,
        amountPaid: totalPay,
        notes: `Dibayar tunai ${monthsCount} bulan ke Bendahara RT 27`,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error ?? "Gagal mencatat pembayaran tunai.");
    } else {
      setActionBanner(data.message);
      await fetchInvoices(year, month, blokFilter, statusFilter, searchQ);
    }
  };

  // Bendahara / Ketua RT / RW verifikasi bukti transfer (dengan dialog konfirmasi & toast)
  const handleVerifyPayment = (
    paymentId: number,
    decision: "approved" | "rejected"
  ) => {
    const matched = invoices
      .flatMap((inv) => inv.payments.map((p) => ({ inv, p })))
      .find((x) => x.p.id === paymentId);
    const detailText = matched
      ? `${matched.inv.fullAddress} (${matched.inv.headOfFamilyName}) • ${formatRupiah(
          matched.p.amountPaid
        )} via ${matched.p.paymentMethod.toUpperCase()}`
      : `ID Pembayaran #${paymentId}`;

    if (decision === "approved") {
      setConfirmCfg({
        title: "Setujui & Tandai Lunas?",
        description:
          "Pastikan dana transfer sudah masuk ke rekening Kas RT 27. Saldo Buku Kas akan otomatis bertambah.",
        detail: detailText,
        confirmLabel: "Ya, Setujui Lunas",
        variant: "approve",
        onConfirm: async () => {
          const res = await fetch(`/api/dues/payments/${paymentId}/verify`, {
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
            setActionBanner(data.message);
            setToast({
              type: "success",
              title: "Pembayaran Berhasil Disetujui!",
              message:
                data.message ??
                `${detailText} telah ditandai LUNAS dan masuk Buku Kas.`,
            });
            await fetchInvoices(year, month, blokFilter, statusFilter, searchQ);
          }
        },
      });
      return;
    }

    setConfirmCfg({
      title: "Tolak Bukti Pembayaran?",
      description:
        "Masukkan alasan penolakan yang jelas agar warga dapat mengunggah ulang bukti yang benar.",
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
        const res = await fetch(`/api/dues/payments/${paymentId}/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision: "rejected", rejectionReason }),
        });
        const data = await res.json();
        if (!res.ok) {
          setToast({
            type: "error",
            title: "Gagal Menolak Bukti",
            message: data.error ?? "Terjadi kesalahan saat menolak pembayaran.",
          });
        } else {
          setActionBanner(data.message);
          setToast({
            type: "rejected",
            title: "Bukti Pembayaran Berhasil Ditolak",
            message: `Bukti untuk ${detailText} telah ditolak dengan catatan.`,
          });
          await fetchInvoices(year, month, blokFilter, statusFilter, searchQ);
        }
      },
    });
  };

  // Simpan perubahan tarif kategori
  const handleUpdateCategory = async (cat: DuesCategoryItem) => {
    setCatMsg(null);
    const res = await fetch("/api/dues/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cat),
    });
    if (res.ok) {
      setCatMsg(`Tarif "${cat.name}" berhasil diperbarui!`);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatMsg(null);
    const res = await fetch("/api/dues/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newCat),
    });
    const data = await res.json();
    if (res.ok) {
      setCategories((prev) => [...prev, data.category]);
      setNewCat({
        name: "",
        amountNormal: 20000,
        amountKontrak: 20000,
        amountKos: 15000,
        amountKosong: 10000,
      });
      setCatMsg(`Kategori "${data.category.name}" berhasil ditambahkan!`);
    }
  };

  const pendingPayments = invoices.flatMap((inv) =>
    inv.payments
      .filter((p) => p.verificationStatus === "pending")
      .map((p) => ({ invoice: inv, payment: p }))
  );

  const visibleTabs: Array<{
    id: "saya" | "rekap" | "verifikasi" | "tarif";
    label: string;
    badge?: number;
    icon?: "tarif";
  }> = [
    ...(user.houseId
      ? [{ id: "saya" as const, label: `Tagihan ${user.houseAddress ?? "Saya"}` }]
      : []),
    ...(isStaff
      ? [
          { id: "rekap" as const, label: "Rekap Blok" },
          {
            id: "verifikasi" as const,
            label: "Verifikasi",
            badge: pendingPayments.length,
          },
        ]
      : []),
    ...(canManage
      ? [{ id: "tarif" as const, label: "Master Tarif", icon: "tarif" as const }]
      : []),
  ];

  const tabGridClass =
    visibleTabs.length === 4
      ? "grid-cols-2 sm:grid-cols-4"
      : visibleTabs.length === 3
      ? "grid-cols-1 sm:grid-cols-3"
      : "grid-cols-2";

  return (
    <div className="space-y-6">
      <ActionToast toast={toast} onClose={() => setToast(null)} />
      <ConfirmDialog config={confirmCfg} onClose={() => setConfirmCfg(null)} />
      {/* Header + Progress Kolektibilitas */}
      <ShojiCard watermark watermarkSize="lg" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <span className="inline-block text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FDECEC] text-[#CE1F26]">
              Iuran Bulanan RT 27
            </span>
            <h1 className="text-2xl font-black text-[#1E1B18] mt-1.5">
              Periode {periodLabel}
            </h1>
          </div>

          {myStreak > 0 && (
            <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#FFF6E5] border-2 border-[#FCD34D] text-[#92400E] font-black text-sm">
              <Flame className="w-5 h-5 text-[#EA580C] fill-[#F97316]" />
              Streak {myStreak} Bulan!
            </div>
          )}
        </div>

        {/* Visual Progress Bar Kolektibilitas RT 27 */}
        <div className="rounded-2xl bg-[#FFF8F5] border-2 border-[#F2DFD6] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="text-[#5C534B]">
              Partisipasi Lunas RT 27 ({summary.lunasCount} /{" "}
              {summary.totalInvoices} Rumah)
            </span>
            <span className="text-[#CE1F26] text-sm">
              {summary.collectionRate}%
            </span>
          </div>
          <div className="w-full h-4 rounded-full bg-[#F0E2DA] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#E02D35] to-[#16A34A] transition-all duration-500"
              style={{ width: `${summary.collectionRate}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs font-bold text-[#5C534B] flex-wrap gap-2 pt-0.5">
            <span>
              Terkumpul:{" "}
              <strong className="text-[#15803D]">
                {formatRupiah(summary.totalCollected)}
              </strong>
            </span>
            <span>
              Target: <strong>{formatRupiah(summary.totalExpected)}</strong>
            </span>
          </div>
        </div>
      </ShojiCard>

      {actionBanner && (
        <div className="rounded-2xl bg-[#ECFDF3] border-2 border-[#86EFAC] px-4 py-3.5 text-sm font-extrabold text-[#166534] flex items-center justify-between gap-3">
          <span>{actionBanner}</span>
          <button type="button" onClick={() => setActionBanner(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Curves Pill Tabs Simetris (hanya tampil jika ada > 1 tab agar tidak ada tombol ganjil) */}
      {visibleTabs.length > 1 && (
        <div className={`grid ${tabGridClass} gap-3`}>
          {visibleTabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[50px] px-4 py-3 rounded-2xl border-2 text-sm font-black inline-flex items-center justify-center gap-2 text-center transition ${
                  active
                    ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
                    : "bg-white text-[#5C534B] border-[#EFE2D8] hover:border-[#CE1F26]/40"
                }`}
              >
                {item.icon === "tarif" && (
                  <SlidersHorizontal className="w-4 h-4 shrink-0" />
                )}
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-xs font-black shrink-0">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {/* ======================================================
          TAB 1: TAGIHAN SAYA (WARGA / RAMAH LANSIA)
         ====================================================== */}
      {tab === "saya" && (
        <div className="space-y-4">
          {!myInvoice ? (
            <ShojiCard watermark watermarkSize="md">
              <ShojiMascot
                pose="welcome"
                size={90}
                mood="neutral"
                message="Belum ada tagihan iuran untuk rumah Anda pada periode ini."
              />
            </ShojiCard>
          ) : (
            <ShojiCard watermark watermarkSize="lg" className="p-5 sm:p-6 space-y-5">
              <ShojiMascot
                pose={myInvoice.status === "lunas" ? "welcome" : "guard"}
                size={76}
                mood={
                  myInvoice.status === "lunas"
                    ? "happy"
                    : myInvoice.status === "menunggu_verifikasi"
                    ? "neutral"
                    : "alert"
                }
                message={
                  myInvoice.status === "lunas"
                    ? `Hore! Iuran ${periodLabel} untuk ${myInvoice.fullAddress} sudah LUNAS. Terima kasih atas kepedulian Bapak/Ibu!`
                    : myInvoice.status === "menunggu_verifikasi"
                    ? "Bukti bayar Anda sudah diterima dan sedang dicek oleh Bendahara RT 27. Mohon ditunggu ya!"
                    : `Halo Bapak/Ibu, tagihan iuran ${periodLabel} sebesar ${formatRupiah(myInvoice.totalAmount)} jatuh tempo tgl 10. Bisa transfer atau bayar tunai ke Bendahara.`
                }
              />

              <div className="flex items-center justify-between flex-wrap gap-3 pt-4 border-t-2 border-[#F3E8E0]">
                <div>
                  <p className="text-xs font-extrabold text-[#5C534B]">
                    Total Iuran {myInvoice.fullAddress}
                  </p>
                  <p className="text-3xl font-black text-[#1E1B18] mt-0.5">
                    {formatRupiah(myInvoice.totalAmount)}
                  </p>
                </div>
                <span
                  className={`px-3.5 py-1.5 rounded-full text-xs font-black border-2 ${
                    STATUS_BADGE[myInvoice.status].cls
                  }`}
                >
                  {STATUS_BADGE[myInvoice.status].label}
                </span>
              </div>

              {/* Rincian Komponen */}
              {myInvoice.items.length > 0 && (
                <div className="rounded-2xl bg-[#FFFBF7] border-2 border-[#EFE2D8] p-4 space-y-2.5">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#5C534B]">
                    Rincian Komponen
                  </p>
                  <div className="space-y-2">
                    {myInvoice.items.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 text-sm font-bold text-[#1E1B18]"
                      >
                        <span>{it.categoryNameSnapshot}</span>
                        <span className="shrink-0">
                          {formatRupiah(it.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Info Rekening Kas RT 27 */}
              <div className="rounded-2xl bg-[#FFF4F2] border-2 border-[#F5D0CE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold text-[#CE1F26]">
                    Rekening Resmi Kas RT 27
                  </p>
                  <p className="text-lg font-black text-[#1E1B18]">
                    {bankInfo.bankName} • {bankInfo.bankAccountNumber}
                  </p>
                  <p className="text-xs font-bold text-[#5C534B]">
                    a.n. {bankInfo.bankAccountHolder}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="w-full sm:w-auto min-h-[46px] px-4 rounded-xl bg-white border-2 border-[#EEDBD2] text-xs font-black text-[#CE1F26] inline-flex items-center justify-center gap-2 shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" /> Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> Salin Nomor Rekening
                    </>
                  )}
                </button>
              </div>

              {/* Alasan jika sebelumnya ditolak */}
              {myInvoice.status === "ditolak" &&
                myInvoice.payments[0]?.rejectionReason && (
                  <div className="rounded-2xl bg-[#FFF0F0] border-2 border-[#F87171] p-4 text-sm font-bold text-[#991B1B]">
                    Catatan Bendahara: {myInvoice.payments[0].rejectionReason}
                  </div>
                )}

              {(myInvoice.status === "belum_bayar" ||
                myInvoice.status === "ditolak") && (
                <button
                  type="button"
                  onClick={() => {
                    setPayMonthsCount(1);
                    setPayModalInvoice(myInvoice);
                  }}
                  className="shoji-btn-primary w-full min-h-[56px] px-5 py-3.5 rounded-2xl text-sm sm:text-base font-black inline-flex items-center justify-center gap-2.5 text-center"
                >
                  <Upload className="w-5 h-5 shrink-0" />
                  <span>Bayar 1 atau Beberapa Bulan • Upload Bukti</span>
                </button>
              )}

              {myInvoice.status === "lunas" && (
                <button
                  type="button"
                  onClick={() => {
                    setPayMonthsCount(6);
                    setPayModalInvoice(myInvoice);
                  }}
                  className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#FFF8F5] border-2 border-[#EEDBD2] text-sm font-black text-[#CE1F26] inline-flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>Bayar di Muka untuk Bulan Berikutnya (3 / 6 / 12 Bln)</span>
                </button>
              )}
            </ShojiCard>
          )}

          {/* Riwayat Iuran Saya */}
          {myHistory.length > 0 && (
            <ShojiCard watermark={false} className="p-4">
              <h2 className="text-base font-black text-[#1E1B18] mb-3">
                Riwayat Tagihan Rumah Anda
              </h2>
              <div className="divide-y divide-[#F0E4DB]">
                {myHistory.map((h) => (
                  <div
                    key={h.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <p className="font-black text-[#1E1B18]">
                        {getNamaBulanID(h.periodMonth)} {h.periodYear}
                      </p>
                      <p className="text-xs font-bold text-[#5C534B]">
                        {formatRupiah(h.totalAmount)}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-black border ${
                        STATUS_BADGE[h.status]?.cls ?? ""
                      }`}
                    >
                      {STATUS_BADGE[h.status]?.label ?? h.status}
                    </span>
                  </div>
                ))}
              </div>
            </ShojiCard>
          )}
        </div>
      )}

      {/* ======================================================
          TAB 2: REKAP TAGIHAN BLOK EA–EJ (PENGURUS / BENDAHARA)
         ====================================================== */}
      {tab === "rekap" && isStaff && (
        <div className="space-y-5">
          <ShojiCard watermark={false} className="p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <select
                value={month}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setMonth(m);
                  fetchInvoices(year, m, blokFilter, statusFilter, searchQ);
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {getNamaBulanID(m)}
                  </option>
                ))}
              </select>
              <select
                value={year}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  setYear(y);
                  fetchInvoices(y, month, blokFilter, statusFilter, searchQ);
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
              >
                {[2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              {canManage && (
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerateInvoices}
                  className="col-span-2 shoji-btn-primary w-full min-h-[46px] px-4 rounded-xl text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {generating
                      ? "Menerbitkan..."
                      : `Terbitkan Tagihan ${periodLabel}`}
                  </span>
                </button>
              )}
            </div>

            {/* Filter Blok & Status */}
            <div className="pt-4 border-t-2 border-[#F3E8E0] grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#CE1F26] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      fetchInvoices(year, month, blokFilter, statusFilter, searchQ);
                    }
                  }}
                  placeholder="Cari Blok EJ No 02 / nama..."
                  className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>

              <select
                value={blokFilter}
                onChange={(e) => {
                  setBlokFilter(e.target.value);
                  fetchInvoices(year, month, e.target.value, statusFilter, searchQ);
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
              >
                <option value="SEMUA">Semua Blok (EA–EJ)</option>
                {blocks.map((b) => (
                  <option key={b} value={b}>
                    Blok {b}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  fetchInvoices(year, month, blokFilter, e.target.value, searchQ);
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
              >
                <option value="semua">Semua Status ({summary.totalInvoices})</option>
                <option value="belum_bayar">
                  Belum Bayar ({summary.belumBayarCount})
                </option>
                <option value="menunggu_verifikasi">
                  Menunggu Verifikasi ({summary.menungguCount})
                </option>
                <option value="lunas">Lunas ({summary.lunasCount})</option>
              </select>
            </div>
          </ShojiCard>

          {loadingList ? (
            <div className="space-y-3.5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-24 rounded-2xl bg-white border-2 border-[#F0E4DB] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="space-y-3.5">
              {invoices.slice(0, 80).map((inv) => {
                const isUnpaid =
                  inv.status === "belum_bayar" || inv.status === "ditolak";
                return (
                  <div
                    key={inv.id}
                    className={`rounded-2xl p-4 sm:p-5 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${
                      isUnpaid
                        ? "bg-[#FFF5F5] border-[#FECACA]"
                        : inv.status === "menunggu_verifikasi"
                        ? "bg-[#FFFBEB] border-[#FDE68A]"
                        : "bg-white border-[#EFE2D8]"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-black text-[#1E1B18]">
                          {inv.fullAddress}
                        </span>
                        <span
                          className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border ${
                            STATUS_BADGE[inv.status].cls
                          }`}
                        >
                          {STATUS_BADGE[inv.status].label}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#5C534B]">
                        {inv.headOfFamilyName} •{" "}
                        <strong className="text-[#1E1B18]">
                          {formatRupiah(inv.totalAmount)}
                        </strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {canManage && isUnpaid && (
                        <button
                          type="button"
                          onClick={() => handleRecordCash(inv)}
                          className="w-full sm:w-auto min-h-[44px] px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-black inline-flex items-center justify-center gap-2 shrink-0"
                        >
                          <Banknote className="w-4 h-4 shrink-0" />
                          <span>Catat Tunai (Lunas)</span>
                        </button>
                      )}
                      {inv.status === "lunas" && (
                        <span className="text-xs font-extrabold text-[#15803D] inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          {inv.paidAt
                            ? new Date(inv.paidAt).toLocaleDateString("id-ID")
                            : "Lunas"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              {invoices.length > 80 && (
                <p className="text-center text-xs font-bold text-[#5C534B] py-2">
                  Menampilkan 80 dari {invoices.length} tagihan — gunakan filter
                  Blok EA–EJ untuk tampilan lebih fokus.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* ======================================================
          TAB 3: ANTREAN VERIFIKASI BUKTI BAYAR (BENDAHARA)
         ====================================================== */}
      {tab === "verifikasi" && isStaff && (
        <div className="space-y-4">
          {pendingPayments.length === 0 ? (
            <ShojiCard watermark watermarkSize="md" className="p-5">
              <ShojiMascot
                pose="guard"
                size={84}
                mood="happy"
                message="Mantap! Tidak ada antrean bukti transfer yang menunggu verifikasi saat ini."
              />
            </ShojiCard>
          ) : (
            pendingPayments.map(({ invoice, payment }) => (
              <ShojiCard key={payment.id} watermark={false} className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-base font-black text-[#1E1B18]">
                      {invoice.fullAddress} — {invoice.headOfFamilyName}
                    </p>
                    <p className="text-xs font-bold text-[#5C534B]">
                      Dikirim oleh {payment.submittedByName} •{" "}
                      <strong className="text-[#CE1F26]">
                        {formatRupiah(payment.amountPaid)}
                      </strong>{" "}
                      ({payment.paymentMethod.toUpperCase()})
                    </p>
                    {payment.notes && (
                      <p className="text-xs font-semibold text-[#5C534B] mt-1">
                        Catatan: {payment.notes}
                      </p>
                    )}
                  </div>

                  {payment.proofImageUrl && (
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(payment.proofImageUrl)}
                      className="rounded-xl overflow-hidden border-2 border-[#E6D5C8] w-20 h-20 shrink-0"
                    >
                      <img
                        src={payment.proofImageUrl}
                        alt="Bukti Transfer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}
                </div>

                {canManage && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleVerifyPayment(payment.id, "approved")
                      }
                      className="sm:col-span-2 min-h-[48px] px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-black inline-flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" /> Setujui &
                      Masuk Kas
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleVerifyPayment(payment.id, "rejected")
                      }
                      className="min-h-[48px] px-4 rounded-xl bg-[#FEE2E2] text-[#991B1B] border-2 border-[#FCA5A5] text-sm font-black inline-flex items-center justify-center gap-1.5"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" /> Tolak
                    </button>
                  </div>
                )}
              </ShojiCard>
            ))
          )}
        </div>
      )}

      {/* ======================================================
          TAB 4: MASTER KATEGORI & TARIF IURAN
         ====================================================== */}
      {tab === "tarif" && canManage && (
        <div className="space-y-4">
          {catMsg && (
            <div className="rounded-xl bg-[#ECFDF3] border-2 border-[#86EFAC] px-4 py-2.5 text-sm font-bold text-[#166534]">
              {catMsg}
            </div>
          )}

          {categories.map((cat) => (
            <ShojiCard key={cat.id} watermark={false} className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-[#1E1B18]">
                  {cat.name}
                </h3>
                <button
                  type="button"
                  onClick={() => handleUpdateCategory(cat)}
                  className="min-h-[38px] px-4 rounded-xl bg-[#CE1F26] text-white text-xs font-black"
                >
                  Simpan Tarif
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    ["amountNormal", "Tetap"],
                    ["amountKontrak", "Kontrak"],
                    ["amountKos", "Kos"],
                    ["amountKosong", "Kosong"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="block text-[11px] font-extrabold text-[#5C534B] mb-1">
                      Tarif {label} (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={cat[field]}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setCategories((prev) =>
                          prev.map((c) =>
                            c.id === cat.id ? { ...c, [field]: val } : c
                          )
                        );
                      }}
                      className="w-full min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                ))}
              </div>
            </ShojiCard>
          ))}

          <ShojiCard watermark={false} className="p-4">
            <h3 className="text-base font-black text-[#1E1B18] mb-3 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#CE1F26]" /> Tambah Kategori Iuran
              Baru
            </h3>
            <form onSubmit={handleAddCategory} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Nama kategori (mis. Dana Pemeliharaan Taman)"
                value={newCat.name}
                onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                className="w-full min-h-[44px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input
                  type="number"
                  value={newCat.amountNormal}
                  onChange={(e) =>
                    setNewCat({
                      ...newCat,
                      amountNormal: Number(e.target.value) || 0,
                    })
                  }
                  placeholder="Tetap"
                  className="min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
                <input
                  type="number"
                  value={newCat.amountKontrak}
                  onChange={(e) =>
                    setNewCat({
                      ...newCat,
                      amountKontrak: Number(e.target.value) || 0,
                    })
                  }
                  placeholder="Kontrak"
                  className="min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
                <input
                  type="number"
                  value={newCat.amountKos}
                  onChange={(e) =>
                    setNewCat({
                      ...newCat,
                      amountKos: Number(e.target.value) || 0,
                    })
                  }
                  placeholder="Kos"
                  className="min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
                <input
                  type="number"
                  value={newCat.amountKosong}
                  onChange={(e) =>
                    setNewCat({
                      ...newCat,
                      amountKosong: Number(e.target.value) || 0,
                    })
                  }
                  placeholder="Kosong"
                  className="min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <button
                type="submit"
                className="shoji-btn-primary min-h-[44px] px-5 rounded-xl text-sm font-black"
              >
                Tambah Kategori
              </button>
            </form>
          </ShojiCard>
        </div>
      )}

      {/* ======================================================
          BOTTOM SHEET UPLOAD BUKTI BAYAR WARGA
         ====================================================== */}
      <AnimatePresence>
        {payModalInvoice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPayModalInvoice(null)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3"
          >
            <motion.div
              initial={{ y: 70, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 70, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white rounded-[2rem] border-2 border-[#F0E4DB] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-black text-[#1E1B18]">
                    Upload Bukti Bayar
                  </h2>
                  <p className="text-xs font-bold text-[#5C534B]">
                    {payModalInvoice.fullAddress} •{" "}
                    {formatRupiah(payModalInvoice.totalAmount)} / bln
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayModalInvoice(null)}
                  className="w-10 h-10 rounded-full bg-[#FFF5F0] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitProof} className="space-y-4">
                {/* Pilih Jumlah Bulan Bayar Sekaligus (1, 3, 6, 12, atau bebas) */}
                <div className="rounded-2xl bg-[#FFF8F5] border-2 border-[#F0E0D6] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-[#1E1B18]">
                      Bayar Berapa Bulan Sekaligus?
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={payMonthsCount}
                      onChange={(e) =>
                        setPayMonthsCount(
                          Math.max(1, Math.min(24, Number(e.target.value) || 1))
                        )
                      }
                      className="w-16 min-h-[38px] px-2 rounded-xl border-2 border-[#CE1F26] bg-white text-center text-sm font-black text-[#CE1F26]"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-2.5">
                    {[1, 3, 6, 12].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPayMonthsCount(n)}
                        className={`min-h-[42px] rounded-xl border-2 text-xs font-black transition ${
                          payMonthsCount === n
                            ? "bg-[#CE1F26] text-white border-[#991319]"
                            : "bg-white text-[#1E1B18] border-[#E6D5C8]"
                        }`}
                      >
                        {n} Bln
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#EFE0D7] text-xs font-bold gap-2">
                    <span className="text-[#5C534B]">
                      {formatMonthRange(
                        payModalInvoice.periodYear,
                        payModalInvoice.periodMonth,
                        payMonthsCount
                      )}
                    </span>
                    <span className="text-base font-black text-[#CE1F26] shrink-0">
                      {formatRupiah(payModalInvoice.totalAmount * payMonthsCount)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {(["transfer", "qris"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`min-h-[46px] rounded-xl border-2 text-sm font-black uppercase ${
                        payMethod === m
                          ? "bg-[#FDECEC] border-[#CE1F26] text-[#CE1F26]"
                          : "bg-white border-[#E6D5C8] text-[#5C534B]"
                      }`}
                    >
                      {m === "transfer" ? "Transfer Bank" : "QRIS"}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1.5">
                    Foto Bukti Transfer / Screenshot Resi
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    required
                    onChange={handleFilePick}
                    className="w-full text-sm font-bold file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:bg-[#FDECEC] file:text-[#CE1F26] file:font-black"
                  />
                  {proofPreview && (
                    <img
                      src={proofPreview}
                      alt="Pratinjau bukti transfer"
                      className="mt-2.5 w-full max-h-48 object-contain rounded-2xl border-2 border-[#EFE2D8]"
                    />
                  )}
                </div>

                <input
                  type="text"
                  placeholder="Catatan (opsional, mis. Transfer dari BCA a.n. Budi)"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />

                {payMsg && (
                  <div
                    className={`rounded-xl px-3.5 py-2.5 text-xs font-bold border-2 ${
                      payMsg.type === "ok"
                        ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                        : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
                    }`}
                  >
                    {payMsg.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingPay}
                  className="shoji-btn-primary w-full min-h-[52px] rounded-2xl text-base font-black disabled:opacity-60"
                >
                  {submittingPay ? "Mengirim Bukti..." : "Kirim ke Bendahara"}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lightbox Foto Bukti Bayar */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <img
            src={lightboxUrl}
            alt="Foto Bukti Pembayaran"
            className="max-w-full max-h-[85dvh] rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
