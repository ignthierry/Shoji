"use client";

import React, { useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  ShieldCheck,
  UserCheck,
  Users,
  Plus,
  X,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { ShojiMascot } from "@/components/mascot/ShojiMascot";

export interface PatrolItem {
  id: number;
  patrolDate: string;
  shiftLabel: string;
  blokArea: string;
  assignedMembers: string[];
  status: "terjadwal" | "selesai" | "dibatalkan";
  notes: string | null;
}

export interface GuestItem {
  id: number;
  hostHouseId: number;
  hostHouseAddress: string;
  guestName: string;
  guestIdLast4: string | null;
  guestPhone: string | null;
  originAddress: string;
  arrivalDate: string;
  expectedDepartureDate: string | null;
  purpose: string;
  status: "menginap" | "sudah_pulang";
  reportedByName: string;
}

interface KeamananClientProps {
  canManagePatrol: boolean;
  defaultHouseId: number | null;
  houseOptions: Array<{ id: number; fullAddress: string }>;
  initialPatrols: PatrolItem[];
  initialGuests: GuestItem[];
}

export function KeamananClient({
  canManagePatrol,
  defaultHouseId,
  houseOptions,
  initialPatrols,
  initialGuests,
}: KeamananClientProps) {
  const [tab, setTab] = useState<"ronda" | "tamu">("ronda");
  const [patrols, setPatrols] = useState<PatrolItem[]>(initialPatrols);
  const [guests, setGuests] = useState<GuestItem[]>(initialGuests);
  const [banner, setBanner] = useState<string | null>(null);

  // Form Jadwal Ronda (Ketua RT / Sekretaris)
  const [showPatrolForm, setShowPatrolForm] = useState(false);
  const [patrolDate, setPatrolDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [shiftLabel, setShiftLabel] = useState("22:00 - 04:00");
  const [blokArea, setBlokArea] = useState("Blok EH – EJ");
  const [membersText, setMembersText] = useState("");
  const [patrolNotes, setPatrolNotes] = useState("");
  const [savingPatrol, setSavingPatrol] = useState(false);

  // Form Lapor Tamu 1x24 Jam
  const [showGuestForm, setShowGuestForm] = useState(false);
  const [hostHouseId, setHostHouseId] = useState<string>(
    String(defaultHouseId ?? houseOptions[0]?.id ?? "")
  );
  const [guestName, setGuestName] = useState("");
  const [guestIdLast4, setGuestIdLast4] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [originAddress, setOriginAddress] = useState("");
  const [arrivalDate, setArrivalDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [departureDate, setDepartureDate] = useState("");
  const [purpose, setPurpose] = useState("");
  const [savingGuest, setSavingGuest] = useState(false);
  const [guestErr, setGuestErr] = useState<string | null>(null);

  const handleCreatePatrol = async (e: React.FormEvent) => {
    e.preventDefault();
    const members = membersText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (members.length === 0) return;

    setSavingPatrol(true);
    try {
      const res = await fetch("/api/security/patrols", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patrolDate,
          shiftLabel,
          blokArea,
          assignedMembers: members,
          notes: patrolNotes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPatrols((prev) => [data.patrol, ...prev]);
        setMembersText("");
        setPatrolNotes("");
        setShowPatrolForm(false);
        setBanner("Jadwal ronda baru berhasil diterbitkan!");
      }
    } finally {
      setSavingPatrol(false);
    }
  };

  const handleMarkPatrolDone = async (id: number) => {
    const res = await fetch("/api/security/patrols", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "selesai" }),
    });
    if (res.ok) {
      setPatrols((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status: "selesai" } : p))
      );
    }
  };

  const handleCreateGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuestErr(null);
    if (!hostHouseId) {
      setGuestErr("Alamat rumah tuan rumah belum dipilih.");
      return;
    }
    setSavingGuest(true);
    try {
      const res = await fetch("/api/security/guests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hostHouseId: Number(hostHouseId),
          guestName,
          guestIdLast4,
          guestPhone,
          originAddress,
          arrivalDate,
          expectedDepartureDate: departureDate || null,
          purpose,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGuestErr(data.error ?? "Gagal mencatat tamu.");
        return;
      }
      setGuests((prev) => [data.guest, ...prev]);
      setGuestName("");
      setGuestIdLast4("");
      setGuestPhone("");
      setOriginAddress("");
      setDepartureDate("");
      setPurpose("");
      setShowGuestForm(false);
      setBanner(data.message);
    } finally {
      setSavingGuest(false);
    }
  };

  const handleMarkGuestLeft = async (id: number) => {
    const res = await fetch("/api/security/guests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "sudah_pulang" }),
    });
    if (res.ok) {
      setGuests((prev) =>
        prev.map((g) => (g.id === id ? { ...g, status: "sudah_pulang" } : g))
      );
      setBanner("Status tamu diperbarui menjadi Sudah Pulang.");
    }
  };

  const activeGuestsCount = guests.filter((g) => g.status === "menginap").length;

  return (
    <div className="space-y-6">
      {/* Hero Header Keamanan */}
      <ShojiCard watermark watermarkSize="lg" className="p-5 sm:p-6">
        <span className="inline-block text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FDECEC] text-[#CE1F26]">
          Keamanan Lingkungan RT 27
        </span>
        <h1 className="text-2xl font-black text-[#1E1B18] mt-1.5 mb-4">
          Jadwal Ronda & Lapor Tamu 1×24 Jam
        </h1>

        <ShojiMascot
          pose="night-patrol"
          size={84}
          mood="happy"
          message="Jaga keamanan Perumahan Shojiland bersama! Cek jadwal ronda mingguan dan laporkan tamu yang menginap lebih dari 1×24 jam."
        />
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
          onClick={() => setTab("ronda")}
          className={`min-h-[48px] px-3 rounded-2xl border-2 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 transition ${
            tab === "ronda"
              ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
              : "bg-white text-[#5C534B] border-[#EFE2D8]"
          }`}
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Jadwal Ronda ({patrols.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("tamu")}
          className={`min-h-[48px] px-3 rounded-2xl border-2 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 transition ${
            tab === "tamu"
              ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
              : "bg-white text-[#5C534B] border-[#EFE2D8]"
          }`}
        >
          <UserCheck className="w-4 h-4 shrink-0" />
          <span>Tamu 1×24 Jam ({activeGuestsCount})</span>
        </button>
      </div>

      {/* ======================================================
          TAB 1: JADWAL RONDA
         ====================================================== */}
      {tab === "ronda" && (
        <div className="space-y-4">
          {canManagePatrol && (
            <button
              type="button"
              onClick={() => setShowPatrolForm((v) => !v)}
              className="shoji-btn-primary w-full min-h-[48px] px-5 rounded-2xl text-sm font-black inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {showPatrolForm ? "Tutup Form Jadwal" : "Tambah Jadwal Ronda Baru"}
            </button>
          )}

          {canManagePatrol && showPatrolForm && (
            <ShojiCard watermark watermarkSize="sm" className="p-5">
              <form onSubmit={handleCreatePatrol} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="date"
                    required
                    value={patrolDate}
                    onChange={(e) => setPatrolDate(e.target.value)}
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                  <input
                    type="text"
                    required
                    value={shiftLabel}
                    onChange={(e) => setShiftLabel(e.target.value)}
                    placeholder="Jam shift (22:00 - 04:00)"
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                  <input
                    type="text"
                    required
                    value={blokArea}
                    onChange={(e) => setBlokArea(e.target.value)}
                    placeholder="Area Blok (Blok EA - EC)"
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  value={membersText}
                  onChange={(e) => setMembersText(e.target.value)}
                  placeholder="Daftar petugas ronda (1 nama per baris), contoh:&#10;Bpk. Agus (Blok EA No 01)&#10;Bpk. Dedi (Blok EB No 04)"
                  className="w-full p-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
                <input
                  type="text"
                  value={patrolNotes}
                  onChange={(e) => setPatrolNotes(e.target.value)}
                  placeholder="Catatan pos ronda (opsional)"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
                <button
                  type="submit"
                  disabled={savingPatrol}
                  className="shoji-btn-primary min-h-[46px] px-6 rounded-xl text-sm font-black"
                >
                  {savingPatrol ? "Menyimpan..." : "Simpan Jadwal Ronda"}
                </button>
              </form>
            </ShojiCard>
          )}

          <div className="space-y-4">
            {patrols.map((p) => (
              <ShojiCard key={p.id} watermark watermarkSize="sm" className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <p className="text-base font-black text-[#1E1B18]">
                      {p.blokArea}
                    </p>
                    <div className="flex items-center gap-3 text-xs font-bold text-[#5C534B] mt-1">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5 text-[#CE1F26]" />
                        {new Date(p.patrolDate).toLocaleDateString("id-ID", {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#CE1F26]" />
                        {p.shiftLabel}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-black border ${
                      p.status === "selesai"
                        ? "bg-[#DCFCE7] text-[#166534] border-[#86EFAC]"
                        : "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]"
                    }`}
                  >
                    {p.status === "selesai" ? "Selesai" : "Terjadwal"}
                  </span>
                </div>

                <div className="rounded-2xl bg-[#FFF8F5] border border-[#EFE0D7] p-3.5">
                  <p className="text-xs font-extrabold text-[#5C534B] mb-2 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#CE1F26]" /> Petugas
                    Ronda:
                  </p>
                  <ul className="space-y-1 text-sm font-bold text-[#1E1B18]">
                    {p.assignedMembers.map((m, idx) => (
                      <li key={idx}>• {m}</li>
                    ))}
                  </ul>
                </div>

                {canManagePatrol && p.status === "terjadwal" && (
                  <button
                    type="button"
                    onClick={() => handleMarkPatrolDone(p.id)}
                    className="min-h-[42px] px-4 rounded-xl bg-[#16A34A] text-white text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Tandai Ronda Selesai
                  </button>
                )}
              </ShojiCard>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================
          TAB 2: LAPOR TAMU MENGINAP 1x24 JAM
         ====================================================== */}
      {tab === "tamu" && (
        <div className="space-y-4">
          {houseOptions.length > 0 && (
            <button
              type="button"
              onClick={() => setShowGuestForm((v) => !v)}
              className="shoji-btn-primary w-full min-h-[48px] px-5 rounded-2xl text-sm font-black inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {showGuestForm
                ? "Tutup Form Lapor Tamu"
                : "Lapor Tamu Menginap (1×24 Jam)"}
            </button>
          )}

          {showGuestForm && (
            <ShojiCard watermark watermarkSize="sm" className="p-5">
              <h2 className="text-base font-black text-[#1E1B18] mb-3.5">
                Formulir Lapor Tamu 1×24 Jam
              </h2>
              <form onSubmit={handleCreateGuest} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Alamat Tuan Rumah
                    </label>
                    <select
                      required
                      value={hostHouseId}
                      onChange={(e) => setHostHouseId(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                    >
                      {houseOptions.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.fullAddress}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Nama Lengkap Tamu
                    </label>
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Mis. Bpk. Slamet Riyadi"
                      className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      4 Digit Terakhir KTP Tamu (Opsional)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={guestIdLast4}
                      onChange={(e) =>
                        setGuestIdLast4(
                          e.target.value.replace(/\D/g, "").slice(0, 4)
                        )
                      }
                      placeholder="Mis. 0012"
                      className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Asal Kota / Alamat Tamu
                    </label>
                    <input
                      type="text"
                      required
                      value={originAddress}
                      onChange={(e) => setOriginAddress(e.target.value)}
                      placeholder="Mis. Malang, Jawa Timur"
                      className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Tanggal Datang
                    </label>
                    <input
                      type="date"
                      required
                      value={arrivalDate}
                      onChange={(e) => setArrivalDate(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Perkiraan Pulang (Opsional)
                    </label>
                    <input
                      type="date"
                      value={departureDate}
                      onChange={(e) => setDepartureDate(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Keperluan menginap (mis. Silaturahmi keluarga / kerabat)"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />

                {guestErr && (
                  <div className="rounded-xl bg-[#FFF0F0] border-2 border-[#FCA5A5] px-4 py-2.5 text-sm font-bold text-[#991B1B]">
                    {guestErr}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingGuest}
                  className="shoji-btn-primary w-full min-h-[50px] rounded-2xl text-sm font-black disabled:opacity-60"
                >
                  {savingGuest ? "Menyimpan..." : "Kirim Laporan Tamu"}
                </button>
              </form>
            </ShojiCard>
          )}

          {guests.length === 0 ? (
            <ShojiCard watermark={false} className="text-center py-8">
              <p className="text-sm font-black text-[#1E1B18]">
                Belum ada catatan tamu menginap saat ini.
              </p>
            </ShojiCard>
          ) : (
            <div className="space-y-3.5">
              {guests.map((g) => (
                <ShojiCard key={g.id} watermark watermarkSize="sm" className="p-5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <span className="text-xs font-black text-[#CE1F26]">
                        Tamu di {g.hostHouseAddress}
                      </span>
                      <h3 className="text-base font-black text-[#1E1B18]">
                        {g.guestName}{" "}
                        {g.guestIdLast4 && (
                          <span className="text-xs font-bold text-[#5C534B]">
                            (KTP ••••{g.guestIdLast4})
                          </span>
                        )}
                      </h3>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-black border ${
                        g.status === "menginap"
                          ? "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]"
                          : "bg-[#DCFCE7] text-[#166534] border-[#86EFAC]"
                      }`}
                    >
                      {g.status === "menginap"
                        ? "Sedang Menginap"
                        : "Sudah Pulang"}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-[#5C534B]">
                    Asal: <strong className="text-[#1E1B18]">{g.originAddress}</strong> •
                    Keperluan: <strong className="text-[#1E1B18]">{g.purpose}</strong>
                  </p>
                  <p className="text-xs font-bold text-[#5C534B]">
                    Datang:{" "}
                    {new Date(g.arrivalDate).toLocaleDateString("id-ID")}
                    {g.expectedDepartureDate
                      ? ` • Rencana Pulang: ${new Date(
                          g.expectedDepartureDate
                        ).toLocaleDateString("id-ID")}`
                      : ""}
                  </p>

                  {g.status === "menginap" && (
                    <button
                      type="button"
                      onClick={() => handleMarkGuestLeft(g.id)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#ECFDF3] text-[#166534] border-2 border-[#86EFAC] text-xs font-black inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Tandai Sudah Pulang
                    </button>
                  )}
                </ShojiCard>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
