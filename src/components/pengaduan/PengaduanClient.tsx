"use client";

import React, { useState } from "react";
import {
  Camera,
  CheckCircle2,
  MapPin,
  MessageSquarePlus,
  Wrench,
  X,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { ShojiMascot } from "@/components/mascot/ShojiMascot";

export interface ComplaintItem {
  id: number;
  category: "jalan" | "lampu" | "sampah" | "keamanan" | "fasilitas" | "lainnya";
  title: string;
  description: string;
  locationDetail: string | null;
  photoUrl: string | null;
  status: "baru" | "diproses" | "selesai" | "ditolak";
  handlerNotes: string | null;
  resolvedPhotoUrl: string | null;
  reporterName: string;
  houseAddress: string | null;
  handledByName: string | null;
  createdAt: string;
}

const CATEGORIES = [
  { value: "lampu", label: "Lampu Padam", emoji: "💡" },
  { value: "jalan", label: "Jalan / Paving", emoji: "🛣️" },
  { value: "sampah", label: "Sampah / Got", emoji: "🗑️" },
  { value: "keamanan", label: "Keamanan", emoji: "🚨" },
  { value: "fasilitas", label: "Fasilitas Umum", emoji: "🏞️" },
  { value: "lainnya", label: "Lainnya", emoji: "📝" },
] as const;

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  baru: { label: "Laporan Baru", cls: "bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]" },
  diproses: {
    label: "Sedang Ditangani",
    cls: "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]",
  },
  selesai: {
    label: "Selesai Diperbaiki",
    cls: "bg-[#DCFCE7] text-[#166534] border-[#86EFAC]",
  },
  ditolak: {
    label: "Ditutup",
    cls: "bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]",
  },
};

export function PengaduanClient({
  canHandle,
  defaultLocation,
  initialComplaints,
}: {
  canHandle: boolean;
  defaultLocation: string;
  initialComplaints: ComplaintItem[];
}) {
  const [tab, setTab] = useState<"daftar" | "lapor">("daftar");
  const [complaints, setComplaints] =
    useState<ComplaintItem[]>(initialComplaints);
  const [banner, setBanner] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Form buat laporan baru
  const [category, setCategory] = useState<ComplaintItem["category"]>("lampu");
  const [title, setTitle] = useState("");
  const [locationDetail, setLocationDetail] = useState(defaultLocation);
  const [description, setDescription] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setSubmitting(true);
    try {
      let photoUrl: string | null = null;
      if (photoFile) {
        const fd = new FormData();
        fd.append("file", photoFile);
        fd.append("folder", "complaints");
        const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
        const upData = await upRes.json();
        if (!upRes.ok) {
          setFormErr(upData.error ?? "Gagal unggah foto.");
          return;
        }
        photoUrl = upData.url;
      }

      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          title,
          locationDetail,
          description,
          photoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormErr(data.error ?? "Gagal mengirim laporan.");
        return;
      }

      setComplaints((prev) => [data.complaint, ...prev]);
      setTitle("");
      setDescription("");
      setPhotoFile(null);
      setPhotoPreview(null);
      setBanner(data.message);
      setTab("daftar");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (
    item: ComplaintItem,
    nextStatus: "diproses" | "selesai" | "ditolak"
  ) => {
    const notes = window.prompt(
      `Catatan tindak lanjut untuk "${item.title}":`,
      item.handlerNotes ??
        (nextStatus === "selesai"
          ? "Sudah diperbaiki oleh teknisi RT 27."
          : "Sedang dijadwalkan perbaikan oleh pengurus RT 27.")
    );
    if (notes === null) return;

    const res = await fetch("/api/complaints", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: item.id,
        status: nextStatus,
        handlerNotes: notes,
      }),
    });
    if (res.ok) {
      setComplaints((prev) =>
        prev.map((c) =>
          c.id === item.id ? { ...c, status: nextStatus, handlerNotes: notes } : c
        )
      );
      setBanner(`Status laporan "${item.title}" diperbarui menjadi ${nextStatus}.`);
    }
  };

  const counts = {
    baru: complaints.filter((c) => c.status === "baru").length,
    diproses: complaints.filter((c) => c.status === "diproses").length,
    selesai: complaints.filter((c) => c.status === "selesai").length,
  };

  return (
    <div className="space-y-6">
      {/* Header + 3 KPI Simetris */}
      <ShojiCard watermark watermarkSize="lg" className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <span className="inline-block text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FDECEC] text-[#CE1F26]">
              Layanan Cepat Tanggap RT 27
            </span>
            <h1 className="text-2xl font-black text-[#1E1B18] mt-1.5">
              Pengaduan & Laporan Warga
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setTab("lapor")}
            className="shoji-btn-primary min-h-[46px] px-5 rounded-2xl text-sm font-black inline-flex items-center justify-center gap-2 shrink-0"
          >
            <MessageSquarePlus className="w-4 h-4" /> Buat Laporan
          </button>
        </div>

        <ShojiMascot
          pose="mobile-patrol"
          size={82}
          mood="happy"
          message="Lihat lampu jalan padam, paving rusak, atau sampah menumpuk? Foto dan laporkan di sini agar pengurus RT 27 segera meluncur!"
          className="mb-5"
        />

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#FFF0F0] border-2 border-[#FCA5A5] p-3.5 min-h-[82px] flex flex-col justify-between text-center">
            <p className="text-[11px] font-extrabold text-[#991B1B]">Baru</p>
            <p className="text-2xl font-black text-[#7F1D1D]">{counts.baru}</p>
          </div>
          <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-3.5 min-h-[82px] flex flex-col justify-between text-center">
            <p className="text-[11px] font-extrabold text-[#92400E]">Diproses</p>
            <p className="text-2xl font-black text-[#78350F]">
              {counts.diproses}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F0FDF4] border-2 border-[#86EFAC] p-3.5 min-h-[82px] flex flex-col justify-between text-center">
            <p className="text-[11px] font-extrabold text-[#166534]">Selesai</p>
            <p className="text-2xl font-black text-[#14532D]">
              {counts.selesai}
            </p>
          </div>
        </div>
      </ShojiCard>

      {banner && (
        <div className="rounded-2xl bg-[#ECFDF3] border-2 border-[#86EFAC] px-4 py-3 text-sm font-extrabold text-[#166534] flex items-center justify-between">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2 Tab Simetris */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setTab("daftar")}
          className={`min-h-[48px] px-4 rounded-2xl border-2 text-sm font-black transition ${
            tab === "daftar"
              ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
              : "bg-white text-[#5C534B] border-[#EFE2D8]"
          }`}
        >
          Daftar Laporan ({complaints.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("lapor")}
          className={`min-h-[48px] px-4 rounded-2xl border-2 text-sm font-black transition ${
            tab === "lapor"
              ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
              : "bg-white text-[#5C534B] border-[#EFE2D8]"
          }`}
        >
          Buat Laporan Baru
        </button>
      </div>

      {/* TAB 1: DAFTAR LAPORAN */}
      {tab === "daftar" && (
        <div className="space-y-4">
          {complaints.map((c) => {
            const cat = CATEGORIES.find((x) => x.value === c.category);
            return (
              <ShojiCard key={c.id} watermark watermarkSize="sm" className="p-5 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                  <div>
                    <span className="text-xs font-black text-[#CE1F26]">
                      {cat?.emoji} {cat?.label ?? c.category}
                    </span>
                    <h2 className="text-base font-black text-[#1E1B18] mt-0.5">
                      {c.title}
                    </h2>
                    {c.locationDetail && (
                      <p className="text-xs font-bold text-[#5C534B] mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#CE1F26]" />
                        {c.locationDetail}
                      </p>
                    )}
                  </div>
                  <span
                    className={`self-start px-3 py-1 rounded-full text-[11px] font-black border shrink-0 ${
                      STATUS_BADGE[c.status].cls
                    }`}
                  >
                    {STATUS_BADGE[c.status].label}
                  </span>
                </div>

                <p className="text-sm font-medium text-[#3B332E] leading-relaxed">
                  {c.description}
                </p>

                {c.photoUrl && (
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(c.photoUrl)}
                    className="block w-full overflow-hidden rounded-2xl border-2 border-[#EFE2D8]"
                  >
                    <img
                      src={c.photoUrl}
                      alt={c.title}
                      className="w-full max-h-56 object-cover"
                    />
                  </button>
                )}

                {c.handlerNotes && (
                  <div className="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-3.5 text-xs font-bold text-[#14532D]">
                    Tindak Lanjut Pengurus: {c.handlerNotes}
                  </div>
                )}

                {canHandle && c.status !== "selesai" && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    {c.status === "baru" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(c, "diproses")}
                        className="min-h-[44px] px-3 rounded-xl bg-[#FEF3C7] text-[#92400E] border-2 border-[#FCD34D] text-xs font-black inline-flex items-center justify-center gap-1.5"
                      >
                        <Wrench className="w-4 h-4" /> Tandai Diproses
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUpdateStatus(c, "selesai")}
                      className={`${
                        c.status === "baru" ? "" : "col-span-2"
                      } min-h-[44px] px-3 rounded-xl bg-[#16A34A] text-white text-xs font-black inline-flex items-center justify-center gap-1.5`}
                    >
                      <CheckCircle2 className="w-4 h-4" /> Tandai Selesai
                    </button>
                  </div>
                )}
              </ShojiCard>
            );
          })}
        </div>
      )}

      {/* TAB 2: FORM LAPORAN BARU */}
      {tab === "lapor" && (
        <ShojiCard watermark watermarkSize="md" className="p-5 sm:p-6">
          <h2 className="text-lg font-black text-[#1E1B18] mb-4">
            Formulir Laporan Masalah Lingkungan
          </h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-extrabold mb-2">
                1. Pilih Kategori Masalah
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategory(cat.value)}
                    className={`min-h-[54px] p-3 rounded-2xl border-2 text-xs font-black flex items-center justify-center gap-1.5 transition ${
                      category === cat.value
                        ? "bg-[#FFF4F2] border-[#CE1F26] text-[#CE1F26]"
                        : "bg-white border-[#EFE2D8] text-[#1E1B18]"
                    }`}
                  >
                    <span>{cat.emoji}</span>
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold mb-1">
                  2. Judul Singkat Laporan
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Mis. Lampu taman depan Blok ED mati"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1">
                  3. Lokasi Kejadian
                </label>
                <input
                  type="text"
                  required
                  value={locationDetail}
                  onChange={(e) => setLocationDetail(e.target.value)}
                  placeholder="Mis. Depan Blok ED No 10"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">
                4. Uraian Detail
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ceritakan kondisi masalah agar pengurus mudah menindaklanjuti..."
                className="w-full p-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1.5 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#CE1F26]" /> 5. Unggah Foto
                Lokasi (Opsional)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setPhotoFile(f);
                  setPhotoPreview(f ? URL.createObjectURL(f) : null);
                }}
                className="w-full text-xs font-bold file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:bg-[#FDECEC] file:text-[#CE1F26] file:font-black"
              />
              {photoPreview && (
                <img
                  src={photoPreview}
                  alt="Pratinjau foto laporan"
                  className="mt-3 w-full max-h-48 object-cover rounded-2xl border-2 border-[#EFE2D8]"
                />
              )}
            </div>

            {formErr && (
              <div className="rounded-xl bg-[#FFF0F0] border-2 border-[#FCA5A5] px-4 py-2.5 text-sm font-bold text-[#991B1B]">
                {formErr}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="shoji-btn-primary w-full min-h-[54px] rounded-2xl text-base font-black disabled:opacity-60"
            >
              {submitting ? "Mengirim Laporan..." : "Kirim Pengaduan ke RT 27"}
            </button>
          </form>
        </ShojiCard>
      )}

      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <img
            src={lightboxUrl}
            alt="Foto Pengaduan"
            className="max-w-full max-h-[85dvh] rounded-2xl"
          />
        </div>
      )}
    </div>
  );
}
