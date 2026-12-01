"use client";

import React, { useCallback, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Plus,
  X,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { ShojiMascot } from "@/components/mascot/ShojiMascot";
import { formatRupiah, getNamaBulanID } from "@/lib/format";

export interface CashEntryItem {
  id: number;
  transactionDate: string;
  type: "pemasukan" | "pengeluaran";
  category: string;
  description: string;
  amount: number;
  receiptImageUrl: string | null;
  createdByName: string;
}

export interface CashSummary {
  overallBalance: number;
  overallIncome: number;
  overallExpense: number;
  periodIncome: number;
  periodExpense: number;
  periodNet: number;
}

interface KasClientProps {
  canManage: boolean;
  initialSummary: CashSummary;
  initialEntries: CashEntryItem[];
}

export function KasClient({
  canManage,
  initialSummary,
  initialEntries,
}: KasClientProps) {
  const [summary, setSummary] = useState<CashSummary>(initialSummary);
  const [entries, setEntries] = useState<CashEntryItem[]>(initialEntries);
  const [year, setYear] = useState<string>("all");
  const [month, setMonth] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [loading, setLoading] = useState(false);

  // Form transaksi kas baru (Bendahara / Ketua RT)
  const [showForm, setShowForm] = useState(false);
  const [formType, setFormType] = useState<"pemasukan" | "pengeluaran">(
    "pengeluaran"
  );
  const [formDate, setFormDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [formCategory, setFormCategory] = useState("Perbaikan Fasilitas");
  const [formAmount, setFormAmount] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [formMsg, setFormMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Lightbox foto nota
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fetchCash = useCallback(
    async (y: string, m: string, t: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ year: y, month: m, type: t });
        const res = await fetch(`/api/cash?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setSummary(data.summary);
          setEntries(data.entries);
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    const amountNum = Number(formAmount.replace(/\D/g, ""));
    if (!amountNum || amountNum <= 0) {
      setFormMsg({ type: "err", text: "Masukkan nominal yang valid." });
      return;
    }

    setSaving(true);
    try {
      let receiptImageUrl: string | null = null;
      if (receiptFile) {
        const fd = new FormData();
        fd.append("file", receiptFile);
        fd.append("folder", "receipts");
        const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
        const upData = await upRes.json();
        if (!upRes.ok) {
          setFormMsg({
            type: "err",
            text: upData.error ?? "Gagal mengunggah foto nota.",
          });
          return;
        }
        receiptImageUrl = upData.url;
      }

      const res = await fetch("/api/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionDate: formDate,
          type: formType,
          category: formCategory,
          description: formDesc,
          amount: amountNum,
          receiptImageUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormMsg({ type: "err", text: data.error ?? "Gagal menyimpan kas." });
        return;
      }

      setFormAmount("");
      setFormDesc("");
      setReceiptFile(null);
      setFormMsg({
        type: "ok",
        text: "Transaksi kas berhasil dicatat dan langsung tampil transparan untuk warga!",
      });
      await fetchCash(year, month, typeFilter);
    } finally {
      setSaving(false);
    }
  };

  const exportParams = `year=${year}&month=${month}`;
  const expenseRatio =
    summary.overallIncome > 0
      ? Math.min(
          100,
          Math.round((summary.overallExpense / summary.overallIncome) * 100)
        )
      : 0;

  return (
    <div className="space-y-5">
      {/* Hero Saldo Kas Transparan */}
      <ShojiCard variant="crimson" watermark watermarkSize="lg" className="p-6">
        <p className="text-xs font-extrabold uppercase tracking-wider text-white/85">
          Laporan Kas Transparan RT 27 Shojiland
        </p>
        <p className="text-4xl font-black mt-1 tracking-tight">
          {formatRupiah(summary.overallBalance)}
        </p>
        <p className="text-xs font-bold text-white/85 mt-1">
          Saldo aktif real-time — dapat dipantau oleh seluruh warga kapan saja
        </p>

        {/* Rasio Pemasukan vs Pengeluaran */}
        <div className="mt-4 bg-black/15 rounded-2xl p-3.5 space-y-2">
          <div className="flex justify-between text-xs font-extrabold">
            <span>Total Masuk: {formatRupiah(summary.overallIncome)}</span>
            <span>Total Keluar: {formatRupiah(summary.overallExpense)}</span>
          </div>
          <div className="w-full h-3 rounded-full bg-white/25 overflow-hidden">
            <div
              className="h-full bg-[#FDE047] rounded-full transition-all"
              style={{ width: `${100 - expenseRatio}%` }}
            />
          </div>
        </div>

        {/* Tombol Ekspor PDF & Excel Simetris */}
        <div
          className={`mt-5 grid grid-cols-1 gap-3 ${
            canManage ? "sm:grid-cols-3" : "sm:grid-cols-2"
          }`}
        >
          <a
            href={`/api/cash/export?format=pdf&${exportParams}`}
            className="min-h-[46px] px-4 rounded-xl bg-white text-[#A6141B] text-xs font-black inline-flex items-center justify-center gap-2 shadow"
          >
            <FileText className="w-4 h-4 shrink-0" /> Unduh Laporan PDF
          </a>
          <a
            href={`/api/cash/export?format=xlsx&${exportParams}`}
            className="min-h-[46px] px-4 rounded-xl bg-white/18 hover:bg-white/28 border border-white/35 text-white text-xs font-black inline-flex items-center justify-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" /> Unduh Excel (.xlsx)
          </a>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="min-h-[46px] px-4 rounded-xl bg-[#1E1B18] text-white text-xs font-black inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4 shrink-0" />
              {showForm ? "Tutup Form" : "Catat Transaksi Kas"}
            </button>
          )}
        </div>
      </ShojiCard>

      {/* Maskot Transparansi */}
      <ShojiCard watermark={false} className="p-4">
        <ShojiMascot
          pose="guard"
          size={78}
          mood="happy"
          message="Setiap pemasukan iuran dan pengeluaran RT 27 tercatat rapi beserta foto nota asli. Bapak/Ibu juga bisa mengunduh laporan PDF atau Excel langsung di atas!"
        />
      </ShojiCard>

      {/* Form Input Kas (Bendahara / Ketua RT) */}
      {canManage && showForm && (
        <ShojiCard watermark watermarkSize="sm" className="p-5">
          <h2 className="text-lg font-black text-[#1E1B18] mb-3">
            Catat Pemasukan / Pengeluaran Kas RT 27
          </h2>
          <form onSubmit={handleCreateEntry} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormType("pengeluaran");
                  setFormCategory("Perbaikan Fasilitas");
                }}
                className={`min-h-[44px] rounded-xl border-2 text-sm font-black ${
                  formType === "pengeluaran"
                    ? "bg-[#FEE2E2] border-[#CE1F26] text-[#991B1B]"
                    : "bg-white border-[#E6D5C8] text-[#5C534B]"
                }`}
              >
                Pengeluaran Kas
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormType("pemasukan");
                  setFormCategory("Sumbangan / Lainnya");
                }}
                className={`min-h-[44px] rounded-xl border-2 text-sm font-black ${
                  formType === "pemasukan"
                    ? "bg-[#DCFCE7] border-[#16A34A] text-[#166534]"
                    : "bg-white border-[#E6D5C8] text-[#5C534B]"
                }`}
              >
                Pemasukan Lain
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-extrabold mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1">
                  Kategori
                </label>
                <input
                  type="text"
                  required
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  placeholder="Mis. Listrik PJU, Gaji Satpam"
                  className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  step={500}
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  placeholder="Mis. 350000"
                  className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">
                Keterangan Lengkap
              </label>
              <input
                type="text"
                required
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="Mis. Pembelian 3 lampu LED jalan Blok ED"
                className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">
                Foto Nota / Kwitansi Asli (Opsional tapi sangat dianjurkan)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                className="w-full text-sm font-bold file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#FDECEC] file:text-[#CE1F26] file:font-black"
              />
            </div>

            {formMsg && (
              <div
                className={`rounded-xl px-4 py-2.5 text-sm font-bold border-2 ${
                  formMsg.type === "ok"
                    ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                    : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
                }`}
              >
                {formMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="shoji-btn-primary min-h-[48px] px-6 rounded-2xl text-sm font-black disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan ke Buku Kas"}
            </button>
          </form>
        </ShojiCard>
      )}

      {/* Filter Periode & Jenis Transaksi */}
      <ShojiCard watermark={false} className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={year}
            onChange={(e) => {
              const y = e.target.value;
              setYear(y);
              const nextMonth = y === "all" ? "all" : month;
              setMonth(nextMonth);
              fetchCash(y, nextMonth, typeFilter);
            }}
            className="min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
          >
            <option value="all">Semua Tahun</option>
            <option value="2025">Tahun 2025</option>
            <option value="2026">Tahun 2026</option>
            <option value="2027">Tahun 2027</option>
          </select>

          <select
            disabled={year === "all"}
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              fetchCash(year, e.target.value, typeFilter);
            }}
            className="min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white disabled:opacity-50"
          >
            <option value="all">Semua Bulan</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={String(m)}>
                {getNamaBulanID(m)}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              fetchCash(year, month, e.target.value);
            }}
            className="min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
          >
            <option value="all">Semua Mutasi</option>
            <option value="pemasukan">Hanya Pemasukan</option>
            <option value="pengeluaran">Hanya Pengeluaran</option>
          </select>
        </div>
      </ShojiCard>

      {/* Daftar Mutasi Buku Kas */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 rounded-2xl bg-white border-2 border-[#F0E4DB] animate-pulse"
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <ShojiCard watermark={false} className="text-center py-8">
          <p className="text-base font-black text-[#1E1B18]">
            Belum ada catatan kas pada periode ini.
          </p>
        </ShojiCard>
      ) : (
        <div className="space-y-3">
          {entries.map((e) => {
            const isIncome = e.type === "pemasukan";
            return (
              <ShojiCard key={e.id} watermark watermarkSize="sm" className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        isIncome
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : "bg-[#FEE2E2] text-[#CE1F26]"
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="w-6 h-6" />
                      ) : (
                        <ArrowUpRight className="w-6 h-6" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold uppercase text-[#5C534B]">
                          {e.category}
                        </span>
                        <span className="text-xs font-semibold text-[#8A7D72]">
                          •{" "}
                          {new Date(e.transactionDate).toLocaleDateString(
                            "id-ID",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            }
                          )}
                        </span>
                      </div>
                      <p className="text-sm font-black text-[#1E1B18] mt-0.5 leading-snug">
                        {e.description}
                      </p>
                      <p className="text-[11px] font-bold text-[#5C534B] mt-1">
                        Dicatat oleh: {e.createdByName}
                      </p>

                      {e.receiptImageUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(e.receiptImageUrl)}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-[#CE1F26] underline"
                        >
                          <ImageIcon className="w-3.5 h-3.5" /> Lihat Foto Nota
                          Asli
                        </button>
                      )}
                    </div>
                  </div>

                  <p
                    className={`text-base sm:text-lg font-black shrink-0 ${
                      isIncome ? "text-[#15803D]" : "text-[#CE1F26]"
                    }`}
                  >
                    {isIncome ? "+" : "-"}
                    {formatRupiah(e.amount)}
                  </p>
                </div>
              </ShojiCard>
            );
          })}
        </div>
      )}

      {/* Lightbox Nota */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white text-[#1E1B18] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Foto Nota Kas RT 27"
            className="max-w-full max-h-[85dvh] rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
