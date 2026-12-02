"use client";

import React, { useCallback, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  LayoutList,
  Pencil,
  Plus,
  Table2,
  Trash2,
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
  runningBalance: number;
  receiptImageUrl: string | null;
  isAutoFromDues: boolean;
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
  const [viewMode, setViewMode] = useState<"tabel" | "kartu">("tabel");
  const [summary, setSummary] = useState<CashSummary>(initialSummary);
  const [entries, setEntries] = useState<CashEntryItem[]>(initialEntries);
  const [year, setYear] = useState<string>("all");
  const [month, setMonth] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [loading, setLoading] = useState(false);

  // Form tambah / edit transaksi kas (Bendahara / Ketua RT)
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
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

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fetchCash = useCallback(async (y: string, m: string, t: string) => {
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
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setFormType("pengeluaran");
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormCategory("Perbaikan Fasilitas");
    setFormAmount("");
    setFormDesc("");
    setReceiptFile(null);
    setFormMsg(null);
  };

  const openCreateForm = () => {
    if (showForm && editingId === null) {
      setShowForm(false);
    } else {
      resetForm();
      setShowForm(true);
    }
  };

  const openEditForm = (entry: CashEntryItem) => {
    setEditingId(entry.id);
    setFormType(entry.type);
    setFormDate(entry.transactionDate.slice(0, 10));
    setFormCategory(entry.category);
    setFormAmount(String(entry.amount));
    setFormDesc(entry.description);
    setReceiptFile(null);
    setFormMsg(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    const amountNum = Number(formAmount.replace(/\D/g, ""));
    if (!amountNum || amountNum <= 0) {
      setFormMsg({ type: "err", text: "Masukkan nominal yang valid." });
      return;
    }

    setSaving(true);
    try {
      let receiptImageUrl: string | undefined = undefined;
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

      const isEdit = editingId !== null;
      const res = await fetch("/api/cash", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editingId } : {}),
          transactionDate: formDate,
          type: formType,
          category: formCategory,
          description: formDesc,
          amount: amountNum,
          ...(receiptImageUrl !== undefined ? { receiptImageUrl } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormMsg({ type: "err", text: data.error ?? "Gagal menyimpan kas." });
        return;
      }

      resetForm();
      setShowForm(false);
      await fetchCash(year, month, typeFilter);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (entry: CashEntryItem) => {
    const ok = window.confirm(
      `Hapus transaksi "${entry.description}" (${formatRupiah(entry.amount)}) dari Buku Kas?`
    );
    if (!ok) return;

    const res = await fetch(`/api/cash?id=${entry.id}`, { method: "DELETE" });
    if (res.ok) {
      await fetchCash(year, month, typeFilter);
    } else {
      const data = await res.json();
      alert(data.error ?? "Gagal menghapus transaksi.");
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
    <div className="space-y-6">
      {/* Hero Saldo Kas Transparan */}
      <ShojiCard variant="crimson" watermark watermarkSize="lg" className="p-5 sm:p-6 space-y-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-white/85">
            Buku Kas Transparan RT 27 Shojiland
          </p>
          <p className="text-4xl font-black mt-1 tracking-tight">
            {formatRupiah(summary.overallBalance)}
          </p>
          <p className="text-xs font-bold text-white/85 mt-1">
            Saldo akhir real-time — Debet (Kas Masuk) & Kredit (Biaya/Keluar)
          </p>
        </div>

        {/* Rasio Debet vs Kredit */}
        <div className="bg-black/15 rounded-2xl p-4 space-y-2.5">
          <div className="grid grid-cols-2 gap-3 text-xs font-extrabold">
            <div>
              <p className="text-white/75">Total Debet (Masuk)</p>
              <p className="text-sm sm:text-base font-black text-[#BBF7D0]">
                {formatRupiah(summary.overallIncome)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-white/75">Total Kredit (Keluar)</p>
              <p className="text-sm sm:text-base font-black text-[#FDE047]">
                {formatRupiah(summary.overallExpense)}
              </p>
            </div>
          </div>
          <div className="w-full h-3 rounded-full bg-white/25 overflow-hidden">
            <div
              className="h-full bg-[#86EFAC] rounded-full transition-all"
              style={{ width: `${100 - expenseRatio}%` }}
            />
          </div>
        </div>

        {/* Tombol Ekspor PDF, Excel & Catat Kas Simetris */}
        <div
          className={`grid grid-cols-1 gap-3 ${
            canManage ? "sm:grid-cols-3" : "sm:grid-cols-2"
          }`}
        >
          <a
            href={`/api/cash/export?format=pdf&${exportParams}`}
            className="min-h-[46px] px-4 rounded-xl bg-white text-[#A6141B] text-xs font-black inline-flex items-center justify-center gap-2 shadow"
          >
            <FileText className="w-4 h-4 shrink-0" /> Unduh PDF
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
              onClick={openCreateForm}
              className="min-h-[46px] px-4 rounded-xl bg-[#1E1B18] text-white text-xs font-black inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4 shrink-0" />
              {showForm && editingId === null
                ? "Tutup Form"
                : "Catat Debet / Kredit"}
            </button>
          )}
        </div>
      </ShojiCard>

      {/* Form Input / Edit Transaksi Kas (Bendahara / Ketua RT) */}
      {canManage && showForm && (
        <ShojiCard watermark watermarkSize="sm" className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-black text-[#1E1B18]">
              {editingId !== null
                ? "Edit Transaksi Buku Kas"
                : "Catat Debet (Masuk) / Kredit (Biaya) Kas RT 27"}
            </h2>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="w-9 h-9 rounded-full bg-[#FFF5F0] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveEntry} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setFormType("pengeluaran");
                  if (!editingId) setFormCategory("Perbaikan Fasilitas");
                }}
                className={`min-h-[48px] px-3 rounded-xl border-2 text-xs sm:text-sm font-black transition ${
                  formType === "pengeluaran"
                    ? "bg-[#FEE2E2] border-[#CE1F26] text-[#991B1B]"
                    : "bg-white border-[#E6D5C8] text-[#5C534B]"
                }`}
              >
                Kredit • Pengeluaran / Biaya
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormType("pemasukan");
                  if (!editingId) setFormCategory("Sumbangan / Kas Masuk");
                }}
                className={`min-h-[48px] px-3 rounded-xl border-2 text-xs sm:text-sm font-black transition ${
                  formType === "pemasukan"
                    ? "bg-[#DCFCE7] border-[#16A34A] text-[#166534]"
                    : "bg-white border-[#E6D5C8] text-[#5C534B]"
                }`}
              >
                Debet • Pemasukan Kas
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-extrabold mb-1.5">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1.5">
                  Kategori
                </label>
                <input
                  type="text"
                  required
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  placeholder="Mis. Listrik PJU, Kerja Bakti"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1.5">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={500}
                  step={500}
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  placeholder="Mis. 150000"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1.5">
                Keterangan Lengkap
              </label>
              <input
                type="text"
                required
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="Mis. Pembelian konsumsi kerja bakti Blok EA–EJ"
                className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1.5">
                Foto Nota / Kwitansi Asli (Opsional)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                className="w-full text-xs font-bold file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:bg-[#FDECEC] file:text-[#CE1F26] file:font-black"
              />
            </div>

            {formMsg && (
              <div
                className={`rounded-xl px-4 py-3 text-sm font-bold border-2 ${
                  formMsg.type === "ok"
                    ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                    : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
                }`}
              >
                {formMsg.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="shoji-btn-primary min-h-[48px] px-6 rounded-2xl text-sm font-black disabled:opacity-60"
              >
                {saving
                  ? "Menyimpan..."
                  : editingId !== null
                  ? "Simpan Perubahan"
                  : "Simpan ke Buku Kas"}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(false);
                }}
                className="min-h-[48px] px-6 rounded-2xl border-2 border-[#E6D5C8] bg-white text-sm font-black text-[#5C534B]"
              >
                Batal
              </button>
            </div>
          </form>
        </ShojiCard>
      )}

      {/* Maskot Transparansi */}
      <ShojiCard watermark={false} className="p-4">
        <ShojiMascot
          pose="guard"
          size={76}
          mood="happy"
          message="Pilih tampilan Buku Kas (Debet / Kredit / Saldo) atau Kartu Ramah Lansia di bawah. Semua mutasi kas tercatat transparan beserta foto nota asli!"
        />
      </ShojiCard>

      {/* Switcher Tampilan + Filter Periode */}
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setViewMode("tabel")}
            className={`min-h-[48px] px-3 rounded-2xl border-2 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 transition ${
              viewMode === "tabel"
                ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
                : "bg-white text-[#5C534B] border-[#EFE2D8]"
            }`}
          >
            <Table2 className="w-4 h-4 shrink-0" />
            <span>Buku Kas (Debet/Kredit)</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("kartu")}
            className={`min-h-[48px] px-3 rounded-2xl border-2 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 transition ${
              viewMode === "kartu"
                ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
                : "bg-white text-[#5C534B] border-[#EFE2D8]"
            }`}
          >
            <LayoutList className="w-4 h-4 shrink-0" />
            <span>Tampilan Kartu</span>
          </button>
        </div>

        <ShojiCard watermark={false} className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={year}
              onChange={(e) => {
                const y = e.target.value;
                setYear(y);
                const nextMonth = y === "all" ? "all" : month;
                setMonth(nextMonth);
                fetchCash(y, nextMonth, typeFilter);
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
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
              className="w-full min-h-[44px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white disabled:opacity-50"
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
              className="w-full min-h-[44px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
            >
              <option value="all">Semua Mutasi</option>
              <option value="pemasukan">Hanya Debet (Masuk)</option>
              <option value="pengeluaran">Hanya Kredit (Keluar)</option>
            </select>
          </div>
        </ShojiCard>
      </div>

      {/* Konten Mutasi Kas */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 rounded-2xl bg-white border-2 border-[#F0E4DB] animate-pulse"
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <ShojiCard watermark={false} className="text-center py-10">
          <p className="text-base font-black text-[#1E1B18]">
            Belum ada catatan kas pada periode ini.
          </p>
        </ShojiCard>
      ) : viewMode === "tabel" ? (
        /* ======================================================
           TAMPILAN TABEL BUKU KAS (DEBET / KREDIT / SALDO BERJALAN)
           ====================================================== */
        <ShojiCard watermark={false} className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse min-w-[660px]">
              <thead>
                <tr className="bg-[#FFF4F2] border-b-2 border-[#F0D5CE] text-[#1E1B18]">
                  <th className="text-left py-3.5 px-4 font-black">Tanggal</th>
                  <th className="text-left py-3.5 px-3 font-black">
                    Uraian / Kategori
                  </th>
                  <th className="text-right py-3.5 px-3 font-black text-[#15803D]">
                    Debet (Masuk)
                  </th>
                  <th className="text-right py-3.5 px-3 font-black text-[#CE1F26]">
                    Kredit (Keluar)
                  </th>
                  <th className="text-right py-3.5 px-4 font-black">Saldo</th>
                  {canManage && (
                    <th className="text-center py-3.5 px-3 font-black">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E8E0]">
                {entries.map((e) => {
                  const isDebet = e.type === "pemasukan";
                  return (
                    <tr
                      key={e.id}
                      className="hover:bg-[#FFFBF7] transition align-top"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap font-bold text-[#5C534B]">
                        {new Date(e.transactionDate).toLocaleDateString(
                          "id-ID",
                          { day: "2-digit", month: "short", year: "2-digit" }
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-black text-[#1E1B18] leading-snug">
                          {e.description}
                        </p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-[11px] font-bold text-[#5C534B] bg-[#FAF3EE] px-2 py-0.5 rounded-md">
                            {e.category}
                          </span>
                          {e.receiptImageUrl && (
                            <button
                              type="button"
                              onClick={() => setLightboxUrl(e.receiptImageUrl)}
                              className="text-[11px] font-extrabold text-[#CE1F26] inline-flex items-center gap-1 underline"
                            >
                              <ImageIcon className="w-3 h-3" /> Nota
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap font-black text-[#15803D]">
                        {isDebet ? formatRupiah(e.amount) : "—"}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap font-black text-[#CE1F26]">
                        {!isDebet ? formatRupiah(e.amount) : "—"}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-black text-[#1E1B18]">
                        {formatRupiah(e.runningBalance)}
                      </td>
                      {canManage && (
                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditForm(e)}
                              title="Edit transaksi"
                              className="p-2 rounded-lg bg-[#FFF6E5] text-[#92400E] hover:bg-[#FDE68A]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(e)}
                              title="Hapus transaksi"
                              className="p-2 rounded-lg bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FCA5A5]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ShojiCard>
      ) : (
        /* ======================================================
           TAMPILAN KARTU (RAMAH LANSIA)
           ====================================================== */
        <div className="space-y-4">
          {entries.map((e) => {
            const isIncome = e.type === "pemasukan";
            return (
              <ShojiCard key={e.id} watermark watermarkSize="sm" className="p-5 space-y-3">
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
                          {isIncome ? "Debet" : "Kredit"} • {e.category}
                        </span>
                        <span className="text-xs font-semibold text-[#8A7D72]">
                          •{" "}
                          {new Date(e.transactionDate).toLocaleDateString(
                            "id-ID",
                            { day: "numeric", month: "short", year: "numeric" }
                          )}
                        </span>
                      </div>
                      <p className="text-sm font-black text-[#1E1B18] mt-1 leading-snug">
                        {e.description}
                      </p>
                      <p className="text-[11px] font-bold text-[#5C534B] mt-1">
                        Saldo setelah transaksi:{" "}
                        <strong className="text-[#1E1B18]">
                          {formatRupiah(e.runningBalance)}
                        </strong>{" "}
                        • {e.createdByName}
                      </p>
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

                {(e.receiptImageUrl || canManage) && (
                  <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#F3E8E0]">
                    {e.receiptImageUrl && (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(e.receiptImageUrl)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#FFF8F5] border border-[#EEDBD2] text-xs font-extrabold text-[#CE1F26] inline-flex items-center gap-1.5"
                      >
                        <ImageIcon className="w-3.5 h-3.5" /> Lihat Nota Asli
                      </button>
                    )}
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditForm(e)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#FFF6E5] border border-[#FCD34D] text-xs font-extrabold text-[#92400E] inline-flex items-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(e)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-xs font-extrabold text-[#991B1B] inline-flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Hapus
                        </button>
                      </>
                    )}
                  </div>
                )}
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
