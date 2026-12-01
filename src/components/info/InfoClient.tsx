"use client";

import React, { useState } from "react";
import {
  CalendarDays,
  MapPin,
  Pin,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { ShojiMascot } from "@/components/mascot/ShojiMascot";

export interface AnnouncementItem {
  id: number;
  type: "pengumuman" | "agenda";
  title: string;
  content: string;
  category: string;
  imageUrl: string | null;
  eventStartAt: string | null;
  location: string | null;
  isPinned: boolean;
  createdByName: string;
  createdAt: string;
}

const CATEGORY_BADGE: Record<string, { label: string; cls: string }> = {
  umum: { label: "Umum", cls: "bg-[#F3F4F6] text-[#374151]" },
  penting: { label: "Penting", cls: "bg-[#FEF3C7] text-[#92400E]" },
  darurat: { label: "Darurat", cls: "bg-[#FEE2E2] text-[#991B1B]" },
  kerja_bakti: { label: "Kerja Bakti", cls: "bg-[#DCFCE7] text-[#166534]" },
  rapat: { label: "Rapat RT", cls: "bg-[#DBEAFE] text-[#1E40AF]" },
  posyandu: { label: "Posyandu", cls: "bg-[#FCE7F3] text-[#9D174D]" },
  agustusan: { label: "17 Agustus", cls: "bg-[#FDECEC] text-[#CE1F26]" },
};

export function InfoClient({
  canManage,
  initialItems,
}: {
  canManage: boolean;
  initialItems: AnnouncementItem[];
}) {
  const [items, setItems] = useState<AnnouncementItem[]>(initialItems);
  const [filter, setFilter] = useState<"semua" | "pengumuman" | "agenda">(
    "semua"
  );
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [type, setType] = useState<"pengumuman" | "agenda">("pengumuman");
  const [category, setCategory] = useState("penting");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [eventStartAt, setEventStartAt] = useState("");
  const [location, setLocation] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSaving(true);
    try {
      let imageUrl: string | null = null;
      if (imageFile) {
        const fd = new FormData();
        fd.append("file", imageFile);
        fd.append("folder", "announcements");
        const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
        const upData = await upRes.json();
        if (!upRes.ok) {
          setMsg({ type: "err", text: upData.error ?? "Gagal unggah gambar." });
          return;
        }
        imageUrl = upData.url;
      }

      const res = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          category,
          title,
          content,
          eventStartAt: type === "agenda" && eventStartAt ? eventStartAt : null,
          location: type === "agenda" ? location : null,
          isPinned,
          imageUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Gagal menyimpan info." });
        return;
      }

      setItems((prev) => [data.item, ...prev]);
      setTitle("");
      setContent("");
      setLocation("");
      setEventStartAt("");
      setImageFile(null);
      setIsPinned(false);
      setShowForm(false);
      setMsg({ type: "ok", text: "Pengumuman/agenda berhasil diterbitkan!" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Hapus pengumuman/agenda ini?")) return;
    const res = await fetch(`/api/announcements?id=${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== id));
    }
  };

  const visibleItems = items.filter((i) =>
    filter === "semua" ? true : i.type === filter
  );

  return (
    <div className="space-y-6">
      {/* Header Mading Digital */}
      <ShojiCard watermark watermarkSize="lg" className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <span className="inline-block text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FDECEC] text-[#CE1F26]">
              Mading Digital RT 27
            </span>
            <h1 className="text-2xl font-black text-[#1E1B18] mt-1.5">
              Pengumuman & Agenda Warga
            </h1>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="shoji-btn-primary min-h-[46px] px-5 rounded-2xl text-sm font-black inline-flex items-center justify-center gap-2 shrink-0"
            >
              <Plus className="w-4 h-4" />
              {showForm ? "Tutup Form" : "Buat Info / Agenda"}
            </button>
          )}
        </div>

        <ShojiMascot
          pose="announcement"
          size={80}
          mood="happy"
          message="Halo Bapak/Ibu! Semua info resmi pengurus, jadwal kerja bakti, rapat RT, posyandu, dan acara 17 Agustus tersedia di sini."
        />
      </ShojiCard>

      {msg && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-extrabold border-2 flex items-center justify-between ${
            msg.type === "ok"
              ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
              : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Form Pengurus */}
      {canManage && showForm && (
        <ShojiCard watermark watermarkSize="sm" className="p-5 sm:p-6">
          <h2 className="text-lg font-black text-[#1E1B18] mb-4">
            Terbitkan Pengumuman / Agenda Baru
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {(["pengumuman", "agenda"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setType(t);
                    setCategory(t === "agenda" ? "kerja_bakti" : "penting");
                  }}
                  className={`min-h-[46px] rounded-xl border-2 text-sm font-black capitalize ${
                    type === t
                      ? "bg-[#FDECEC] border-[#CE1F26] text-[#CE1F26]"
                      : "bg-white border-[#E6D5C8] text-[#5C534B]"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Judul pengumuman / kegiatan..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
              >
                <option value="umum">Umum</option>
                <option value="penting">Penting</option>
                <option value="darurat">Darurat</option>
                <option value="kerja_bakti">Kerja Bakti</option>
                <option value="rapat">Rapat RT</option>
                <option value="posyandu">Posyandu</option>
                <option value="agustusan">Kegiatan 17 Agustus</option>
              </select>
            </div>

            {type === "agenda" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Tanggal & Jam Kegiatan
                  </label>
                  <input
                    type="datetime-local"
                    value={eventStartAt}
                    onChange={(e) => setEventStartAt(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Lokasi Kegiatan
                  </label>
                  <input
                    type="text"
                    placeholder="Mis. Balai Warga RT 27 Shojiland"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
              </div>
            )}

            <textarea
              rows={4}
              required
              placeholder="Tuliskan detail informasi dengan bahasa yang jelas untuk seluruh warga..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full p-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                className="text-xs font-bold file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:bg-[#FDECEC] file:text-[#CE1F26] file:font-black"
              />
              <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="w-4 h-4 accent-[#CE1F26]"
                />
                Sematkan di paling atas (Pin)
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="shoji-btn-primary w-full sm:w-auto min-h-[48px] px-6 rounded-2xl text-sm font-black disabled:opacity-60"
            >
              {saving ? "Menerbitkan..." : "Terbitkan Sekarang"}
            </button>
          </form>
        </ShojiCard>
      )}

      {/* Filter 3 Tab Simetris */}
      <div className="grid grid-cols-3 gap-2.5">
        {(
          [
            ["semua", `Semua (${items.length})`],
            [
              "pengumuman",
              `Info (${items.filter((i) => i.type === "pengumuman").length})`,
            ],
            [
              "agenda",
              `Agenda (${items.filter((i) => i.type === "agenda").length})`,
            ],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setFilter(val)}
            className={`min-h-[46px] px-2 rounded-2xl border-2 text-xs sm:text-sm font-black transition ${
              filter === val
                ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
                : "bg-white text-[#5C534B] border-[#EFE2D8]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Daftar Pengumuman & Agenda */}
      <div className="space-y-4">
        {visibleItems.map((item) => {
          const cat = CATEGORY_BADGE[item.category] ?? CATEGORY_BADGE.umum;
          return (
            <ShojiCard key={item.id} watermark watermarkSize="sm" className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {item.isPinned && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#CE1F26] text-white">
                      <Pin className="w-3 h-3" /> Penting
                    </span>
                  )}
                  <span
                    className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full ${cat.cls}`}
                  >
                    {cat.label}
                  </span>
                  <span className="text-xs font-bold text-[#5C534B]">
                    {new Date(item.createdAt).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>

                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Hapus pengumuman"
                    className="p-2 rounded-xl text-[#991B1B] hover:bg-[#FEE2E2]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <h2 className="text-lg font-black text-[#1E1B18] leading-snug">
                {item.title}
              </h2>

              {item.imageUrl && (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full max-h-64 object-cover rounded-2xl border border-[#EFE2D8]"
                />
              )}

              <p className="text-sm font-medium text-[#3B332E] leading-relaxed whitespace-pre-line">
                {item.content}
              </p>

              {(item.eventStartAt || item.location) && (
                <div className="rounded-2xl bg-[#FFF8F5] border border-[#EFE0D7] p-3.5 space-y-1.5 text-xs font-bold text-[#1E1B18]">
                  {item.eventStartAt && (
                    <p className="flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-[#CE1F26] shrink-0" />
                      {new Date(item.eventStartAt).toLocaleString("id-ID", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      WIB
                    </p>
                  )}
                  {item.location && (
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#CE1F26] shrink-0" />
                      {item.location}
                    </p>
                  )}
                </div>
              )}

              <p className="text-[11px] font-bold text-[#5C534B]">
                Diterbitkan oleh: {item.createdByName}
              </p>
            </ShojiCard>
          );
        })}
      </div>
    </div>
  );
}
