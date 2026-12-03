"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  FileText,
  FilePlus2,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  QrCode,
  ShieldCheck,
  X,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import {
  ConfirmDialog,
  ActionToast,
  type ConfirmDialogConfig,
  type ActionToastState,
} from "@/components/ui/ConfirmDialog";
import { ShojiMascot } from "@/components/mascot/ShojiMascot";

export type LetterTypeValue =
  | "domisili"
  | "sktm"
  | "pengantar_ktp_kk"
  | "pengantar_nikah"
  | "keterangan_usaha"
  | "lainnya";

export interface LetterRow {
  id: number;
  letterNumber: string | null;
  verificationCode: string;
  letterType: LetterTypeValue;
  purpose: string;
  status: "diajukan" | "disetujui_rt" | "disetujui_rw" | "ditolak";
  rejectionReason: string | null;
  residentId: number;
  residentName: string;
  residentNikMasked: string;
  houseAddress: string;
  requestedByName: string;
  rtApprovedByName: string | null;
  rtApprovedAt: string | null;
  rwApprovedByName: string | null;
  rwApprovedAt: string | null;
  createdAt: string;
}

export interface ResidentOption {
  id: number;
  fullName: string;
  houseAddress: string;
}

interface SuratClientProps {
  canApproveRt: boolean;
  canApproveRw: boolean;
  canRequest: boolean;
  initialLetters: LetterRow[];
  residentOptions: ResidentOption[];
}

const LETTER_OPTIONS: Array<{
  value: LetterTypeValue;
  label: string;
  desc: string;
}> = [
  { value: "domisili", label: "Surat Domisili", desc: "Keterangan tempat tinggal" },
  { value: "pengantar_ktp_kk", label: "Pengantar KTP / KK", desc: "Buat / perpanjang KTP & KK" },
  { value: "sktm", label: "SKTM", desc: "Keterangan tidak mampu" },
  { value: "keterangan_usaha", label: "Keterangan Usaha", desc: "Untuk UMKM / perbankan" },
  { value: "pengantar_nikah", label: "Pengantar Nikah", desc: "Kelengkapan KUA / Catpil" },
  { value: "lainnya", label: "Pengantar Lainnya", desc: "Keperluan administrasi lain" },
];

const LETTER_LABEL_MAP: Record<LetterTypeValue, string> = {
  domisili: "Surat Keterangan Domisili",
  sktm: "Surat Keterangan Tidak Mampu (SKTM)",
  pengantar_ktp_kk: "Surat Pengantar KTP / KK",
  pengantar_nikah: "Surat Pengantar Nikah",
  keterangan_usaha: "Surat Keterangan Usaha (SKU)",
  lainnya: "Surat Pengantar Lainnya",
};

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  diajukan: {
    label: "Menunggu RT 27",
    cls: "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]",
  },
  disetujui_rt: {
    label: "Disetujui RT • Menunggu RW",
    cls: "bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]",
  },
  disetujui_rw: {
    label: "Selesai • Siap Cetak PDF",
    cls: "bg-[#DCFCE7] text-[#166534] border-[#86EFAC]",
  },
  ditolak: {
    label: "Ditolak",
    cls: "bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]",
  },
};

export function SuratClient({
  canApproveRt,
  canApproveRw,
  canRequest,
  initialLetters,
  residentOptions,
}: SuratClientProps) {
  const isApprover = canApproveRt || canApproveRw;
  const [tab, setTab] = useState<"daftar" | "ajukan" | "persetujuan">(
    isApprover ? "persetujuan" : "daftar"
  );
  const [letters, setLetters] = useState<LetterRow[]>(initialLetters);
  const [banner, setBanner] = useState<string | null>(null);
  const [confirmCfg, setConfirmCfg] = useState<ConfirmDialogConfig | null>(null);
  const [toast, setToast] = useState<ActionToastState | null>(null);

  // Form pengajuan surat baru
  const [selectedResidentId, setSelectedResidentId] = useState<string>(
    String(residentOptions[0]?.id ?? "")
  );
  const [letterType, setLetterType] = useState<LetterTypeValue>("domisili");
  const [purpose, setPurpose] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const reloadLetters = async () => {
    const res = await fetch("/api/letters");
    if (res.ok) {
      const data = await res.json();
      setLetters(data.letters);
    }
  };

  const handleSubmitLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setBanner(null);

    if (!selectedResidentId) {
      setFormError("Data warga belum tersedia pada akun Anda. Hubungi pengurus RT.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          residentId: Number(selectedResidentId),
          letterType,
          purpose,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Gagal mengajukan surat.");
        return;
      }

      setPurpose("");
      setBanner(data.message);
      await reloadLetters();
      setTab("daftar");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = (
    letter: LetterRow,
    decision: "approve" | "reject"
  ) => {
    const typeLabel = LETTER_LABEL_MAP[letter.letterType] ?? letter.letterType;
    const isRwStage = letter.status === "disetujui_rt";

    if (decision === "approve") {
      setConfirmCfg({
        title: isRwStage
          ? "Sahkan Surat Pengantar (RW 06)?"
          : "Setujui Surat Pengantar (RT 27)?",
        description: isRwStage
          ? "Setelah disahkan RW 06, surat PDF berstempel digital & QR Code langsung dapat dicetak oleh warga."
          : "Setelah disetujui RT 27, nomor surat resmi akan diterbitkan otomatis dan diteruskan ke RW 06.",
        detail: `${typeLabel} • ${letter.residentName} (${letter.houseAddress}) — Keperluan: ${letter.purpose}`,
        confirmLabel: isRwStage ? "Ya, Sahkan RW 06" : "Ya, Setujui RT 27",
        variant: "approve",
        onConfirm: async () => {
          const res = await fetch(`/api/letters/${letter.id}/approve`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ decision: "approve" }),
          });
          const data = await res.json();
          if (!res.ok) {
            setToast({
              type: "error",
              title: "Gagal Menyetujui Surat",
              message: data.error ?? "Terjadi kesalahan saat memproses surat.",
            });
          } else {
            setBanner(data.message);
            setToast({
              type: "success",
              title: isRwStage
                ? "Surat Berhasil Disahkan RW 06!"
                : "Surat Berhasil Disetujui RT 27!",
              message:
                data.message ??
                `${typeLabel} untuk ${letter.residentName} telah diproses.`,
            });
            await reloadLetters();
          }
        },
      });
      return;
    }

    setConfirmCfg({
      title: "Tolak Pengajuan Surat?",
      description:
        "Tuliskan alasan penolakan yang jelas agar warga dapat memperbaiki pengajuannya.",
      detail: `${typeLabel} • ${letter.residentName} (${letter.houseAddress})`,
      confirmLabel: "Ya, Tolak Surat",
      variant: "danger",
      input: {
        label: "Alasan Penolakan",
        placeholder: "Contoh: Keperluan surat kurang jelas, mohon dilengkapi.",
        defaultValue: "Keperluan surat kurang jelas, mohon dilengkapi.",
        required: true,
      },
      onConfirm: async (rejectionReason) => {
        const res = await fetch(`/api/letters/${letter.id}/approve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision: "reject", rejectionReason }),
        });
        const data = await res.json();
        if (!res.ok) {
          setToast({
            type: "error",
            title: "Gagal Menolak Surat",
            message: data.error ?? "Terjadi kesalahan saat memproses surat.",
          });
        } else {
          setBanner(data.message);
          setToast({
            type: "rejected",
            title: "Pengajuan Surat Berhasil Ditolak",
            message: `${typeLabel} atas nama ${letter.residentName} telah ditolak.`,
          });
          await reloadLetters();
        }
      },
    });
  };

  // Antrean surat sesuai peran peninjau
  const approvalQueue = letters.filter((l) => {
    if (canApproveRt && l.status === "diajukan") return true;
    if (canApproveRw && l.status === "disetujui_rt") return true;
    return false;
  });

  const stats = {
    pendingRt: letters.filter((l) => l.status === "diajukan").length,
    pendingRw: letters.filter((l) => l.status === "disetujui_rt").length,
    done: letters.filter((l) => l.status === "disetujui_rw").length,
  };

  return (
    <div className="space-y-6">
      <ActionToast toast={toast} onClose={() => setToast(null)} />
      <ConfirmDialog config={confirmCfg} onClose={() => setConfirmCfg(null)} />
      {/* Hero Header */}
      <ShojiCard watermark watermarkSize="lg" className="p-5 sm:p-6 space-y-5">
        <div>
          <span className="inline-block text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FDECEC] text-[#CE1F26]">
            Layanan Administrasi Online
          </span>
          <h1 className="text-2xl font-black text-[#1E1B18] mt-1.5">
            Surat Pengantar RT 27 → RW
          </h1>
        </div>

        <ShojiMascot
          pose="guard"
          size={84}
          mood="happy"
          message="Ajukan surat Domisili, SKTM, atau Pengantar KTP dari rumah! Setelah disetujui RT 27 & RW, surat PDF bertanda tangan digital + QR Code siap langsung dicetak."
        />

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#FDE68A] p-3.5 min-h-[84px] flex flex-col justify-between text-center">
            <p className="text-[11px] font-extrabold text-[#92400E] leading-tight">
              Menunggu RT
            </p>
            <p className="text-2xl font-black text-[#78350F] mt-1">
              {stats.pendingRt}
            </p>
          </div>
          <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#BFDBFE] p-3.5 min-h-[84px] flex flex-col justify-between text-center">
            <p className="text-[11px] font-extrabold text-[#1E40AF] leading-tight">
              Menunggu RW
            </p>
            <p className="text-2xl font-black text-[#1E3A8A] mt-1">
              {stats.pendingRw}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F0FDF4] border-2 border-[#BBF7D0] p-3.5 min-h-[84px] flex flex-col justify-between text-center">
            <p className="text-[11px] font-extrabold text-[#166534] leading-tight">
              Siap Cetak PDF
            </p>
            <p className="text-2xl font-black text-[#14532D] mt-1">
              {stats.done}
            </p>
          </div>
        </div>
      </ShojiCard>

      {banner && (
        <div className="rounded-2xl bg-[#ECFDF3] border-2 border-[#86EFAC] px-4 py-3.5 text-sm font-extrabold text-[#166534] flex items-center justify-between gap-3">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs Simetris & Lega */}
      <div className="grid grid-cols-1 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
        {isApprover && (
          <button
            type="button"
            onClick={() => setTab("persetujuan")}
            className={`min-h-[50px] px-4 py-2.5 rounded-2xl border-2 text-sm font-black inline-flex items-center justify-center gap-2 transition ${
              tab === "persetujuan"
                ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
                : "bg-white text-[#5C534B] border-[#EFE2D8] hover:border-[#CE1F26]/40"
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Antrean Persetujuan</span>
            {approvalQueue.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-xs font-black">
                {approvalQueue.length}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => setTab("daftar")}
          className={`min-h-[50px] px-4 py-2.5 rounded-2xl border-2 text-sm font-black inline-flex items-center justify-center gap-2 transition ${
            tab === "daftar"
              ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
              : "bg-white text-[#5C534B] border-[#EFE2D8] hover:border-[#CE1F26]/40"
          }`}
        >
          <FileText className="w-4 h-4 shrink-0" />
          <span>Riwayat & PDF ({letters.length})</span>
        </button>

        {canRequest && (
          <button
            type="button"
            onClick={() => setTab("ajukan")}
            className={`min-h-[50px] px-4 py-2.5 rounded-2xl border-2 text-sm font-black inline-flex items-center justify-center gap-2 transition ${
              tab === "ajukan"
                ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
                : "bg-white text-[#5C534B] border-[#EFE2D8] hover:border-[#CE1F26]/40"
            }`}
          >
            <FilePlus2 className="w-4 h-4 shrink-0" />
            <span>Ajukan Surat Baru</span>
          </button>
        )}
      </div>

      {/* ======================================================
          TAB 1: ANTREAN PERSETUJUAN (RT 27 / ADMIN RW)
         ====================================================== */}
      {tab === "persetujuan" && isApprover && (
        <div className="space-y-4">
          {approvalQueue.length === 0 ? (
            <ShojiCard watermark watermarkSize="md" className="p-5">
              <ShojiMascot
                pose="welcome"
                size={84}
                mood="happy"
                message="Semua pengajuan surat yang menjadi tugas Anda sudah selesai diproses!"
              />
            </ShojiCard>
          ) : (
            approvalQueue.map((l) => (
              <ShojiCard key={l.id} watermark watermarkSize="sm" className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="inline-block text-xs font-black uppercase text-[#CE1F26]">
                      {LETTER_LABEL_MAP[l.letterType]}
                    </span>
                    <h3 className="text-lg font-black text-[#1E1B18] leading-snug">
                      {l.residentName}{" "}
                      <span className="text-sm font-extrabold text-[#5C534B]">
                        ({l.houseAddress})
                      </span>
                    </h3>
                    {l.letterNumber && (
                      <p className="text-xs font-extrabold text-[#1E40AF]">
                        Nomor Surat: {l.letterNumber}
                      </p>
                    )}
                  </div>
                  <span
                    className={`self-start px-3 py-1.5 rounded-full text-xs font-black border shrink-0 ${
                      STATUS_STYLE[l.status].cls
                    }`}
                  >
                    {STATUS_STYLE[l.status].label}
                  </span>
                </div>

                <div className="rounded-2xl bg-[#FFF8F5] border border-[#EFE0D7] p-3.5 text-sm font-bold text-[#1E1B18] leading-relaxed">
                  Keperluan: {l.purpose}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleDecision(l, "approve")}
                    className="sm:col-span-2 min-h-[48px] px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-black inline-flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {l.status === "diajukan"
                      ? "Setujui RT 27 & Terbitkan Nomor"
                      : "Setujui RW & Sahkan PDF"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(l, "reject")}
                    className="min-h-[48px] px-4 rounded-xl bg-[#FEE2E2] text-[#991B1B] border-2 border-[#FCA5A5] text-sm font-black inline-flex items-center justify-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4 shrink-0" /> Tolak
                  </button>
                </div>
              </ShojiCard>
            ))
          )}
        </div>
      )}

      {/* ======================================================
          TAB 2: RIWAYAT SURAT, STEPPER STATUS & UNDUH PDF
         ====================================================== */}
      {tab === "daftar" && (
        <div className="space-y-4">
          {letters.length === 0 ? (
            <ShojiCard watermark={false} className="text-center py-10">
              <p className="text-base font-black text-[#1E1B18]">
                Belum ada pengajuan surat pengantar.
              </p>
            </ShojiCard>
          ) : (
            letters.map((l) => {
              const canPrint =
                l.status === "disetujui_rw" || l.status === "disetujui_rt";
              return (
                <ShojiCard key={l.id} watermark watermarkSize="sm" className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-extrabold uppercase text-[#CE1F26]">
                        {LETTER_LABEL_MAP[l.letterType]}
                      </p>
                      <h3 className="text-base font-black text-[#1E1B18] leading-snug">
                        {l.residentName} • {l.houseAddress}
                      </h3>
                      {l.letterNumber && (
                        <p className="text-xs font-extrabold text-[#1E40AF]">
                          No. Surat: {l.letterNumber}
                        </p>
                      )}
                    </div>
                    <span
                      className={`self-start px-3 py-1.5 rounded-full text-[11px] font-black border shrink-0 ${
                        STATUS_STYLE[l.status].cls
                      }`}
                    >
                      {STATUS_STYLE[l.status].label}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-[#5C534B] leading-relaxed">
                    Keperluan:{" "}
                    <strong className="text-[#1E1B18]">{l.purpose}</strong>
                  </p>

                  {/* Stepper Visual 3 Tahap Simetris */}
                  {l.status !== "ditolak" ? (
                    <div className="grid grid-cols-3 gap-2.5 pt-1">
                      <div className="rounded-xl px-2 py-2.5 min-h-[44px] bg-[#ECFDF3] border border-[#86EFAC] flex items-center justify-center text-center">
                        <p className="text-[11px] font-black text-[#166534]">
                          1. Diajukan ✓
                        </p>
                      </div>
                      <div
                        className={`rounded-xl px-2 py-2.5 min-h-[44px] border flex items-center justify-center text-center ${
                          l.status === "disetujui_rt" ||
                          l.status === "disetujui_rw"
                            ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                            : "bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]"
                        }`}
                      >
                        <p className="text-[11px] font-black">
                          2. RT 27{" "}
                          {l.status === "disetujui_rt" ||
                          l.status === "disetujui_rw"
                            ? "✓"
                            : "⏳"}
                        </p>
                      </div>
                      <div
                        className={`rounded-xl px-2 py-2.5 min-h-[44px] border flex items-center justify-center text-center ${
                          l.status === "disetujui_rw"
                            ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                            : "bg-[#F9FAFB] border-[#E5E7EB] text-[#6B7280]"
                        }`}
                      >
                        <p className="text-[11px] font-black">
                          3. RW 06 {l.status === "disetujui_rw" ? "✓" : "⏳"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[#FFF0F0] border border-[#FCA5A5] p-3.5 text-xs font-bold text-[#991B1B]">
                      Alasan penolakan: {l.rejectionReason}
                    </div>
                  )}

                  {/* Aksi Unduh PDF & Cek Verifikasi QR Simetris */}
                  <div className="pt-1">
                    {canPrint ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <a
                          href={`/api/letters/${l.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shoji-btn-primary min-h-[46px] px-4 rounded-xl text-xs font-black inline-flex items-center justify-center gap-2"
                        >
                          <Download className="w-4 h-4 shrink-0" />
                          <span>
                            {l.status === "disetujui_rw"
                              ? "Unduh PDF Resmi (RT + RW)"
                              : "Pratinjau PDF (Baru RT 27)"}
                          </span>
                        </a>
                        <Link
                          href={`/verifikasi-surat/${l.verificationCode}`}
                          target="_blank"
                          className="min-h-[46px] px-4 rounded-xl bg-[#FFF8F5] border-2 border-[#EEDBD2] text-xs font-black text-[#1E1B18] inline-flex items-center justify-center gap-2 hover:border-[#CE1F26]/50 transition"
                        >
                          <QrCode className="w-4 h-4 text-[#CE1F26] shrink-0" />
                          <span>Halaman Verifikasi QR</span>
                        </Link>
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-[#5C534B] inline-flex items-center gap-1.5">
                        <Clock className="w-4 h-4" /> PDF otomatis aktif setelah
                        disetujui RT 27
                      </span>
                    )}
                  </div>
                </ShojiCard>
              );
            })
          )}
        </div>
      )}

      {/* ======================================================
          TAB 3: FORM AJUKAN SURAT BARU (RAMAH LANSIA)
         ====================================================== */}
      {tab === "ajukan" && canRequest && (
        <ShojiCard watermark watermarkSize="md" className="p-5 sm:p-6">
          <h2 className="text-lg font-black text-[#1E1B18] mb-5">
            Formulir Pengajuan Surat Pengantar
          </h2>

          <form onSubmit={handleSubmitLetter} className="space-y-5">
            {/* Pilih Nama Warga */}
            <div>
              <label className="block text-sm font-extrabold text-[#1E1B18] mb-2">
                1. Nama Warga yang Mengajukan
              </label>
              <select
                required
                value={selectedResidentId}
                onChange={(e) => setSelectedResidentId(e.target.value)}
                className="w-full min-h-[52px] px-4 rounded-2xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
              >
                {residentOptions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fullName} — {r.houseAddress}
                  </option>
                ))}
              </select>
            </div>

            {/* Pilih Jenis Surat (Grid 2x3 Simetris & Lega) */}
            <div>
              <label className="block text-sm font-extrabold text-[#1E1B18] mb-2.5">
                2. Pilih Jenis Surat
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {LETTER_OPTIONS.map((opt) => {
                  const selected = letterType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setLetterType(opt.value)}
                      className={`text-left p-4 min-h-[84px] rounded-2xl border-2 flex flex-col justify-center gap-1 transition ${
                        selected
                          ? "bg-[#FFF4F2] border-[#CE1F26] ring-2 ring-[#CE1F26]/20 shadow-sm"
                          : "bg-white border-[#EFE2D8] hover:border-[#CE1F26]/40"
                      }`}
                    >
                      <p className="text-sm font-black text-[#1E1B18] leading-snug">
                        {opt.label}
                      </p>
                      <p className="text-xs font-semibold text-[#5C534B] leading-snug">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Keperluan Surat */}
            <div>
              <label className="block text-sm font-extrabold text-[#1E1B18] mb-2">
                3. Keperluan Surat
              </label>
              <textarea
                rows={3}
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Contoh: Persyaratan perpanjangan KTP elektronik di Kecamatan Candi"
                className="w-full p-4 rounded-2xl border-2 border-[#E6D5C8] bg-white text-sm font-bold focus:outline-none focus:border-[#CE1F26]"
              />
            </div>

            {formError && (
              <div className="rounded-xl bg-[#FFF0F0] border-2 border-[#FCA5A5] px-4 py-3 text-sm font-bold text-[#991B1B]">
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="shoji-btn-primary w-full min-h-[54px] rounded-2xl text-base font-black disabled:opacity-60"
            >
              {submitting ? "Mengirim Pengajuan..." : "Kirim Pengajuan ke RT 27"}
            </button>
          </form>
        </ShojiCard>
      )}
    </div>
  );
}
