"use client";

import React, { useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Sun,
  Moon,
  UserCheck,
  Users,
  Plus,
  X,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { ShojiMascot } from "@/components/mascot/ShojiMascot";
import { getNamaBulanID } from "@/lib/format";

export interface GuardShiftItem {
  id: number;
  clusterName: string;
  guardName: string;
  phone: string;
  periodYear: number;
  periodMonth: number;
  dailyShifts: string[];
}

export interface CleaningScheduleItem {
  id: number;
  scheduleDate: string;
  category:
    | "rumput_blok"
    | "pruning"
    | "musholla"
    | "fasum"
    | "kerja_bakti"
    | "libur";
  officerName: string;
  areaLabel: string;
  notes: string | null;
  status: "terjadwal" | "selesai";
}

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
  canManage: boolean;
  todayDayOfMonth: number;
  periodYear: number;
  periodMonth: number;
  defaultHouseId: number | null;
  houseOptions: Array<{ id: number; fullAddress: string }>;
  initialGuards: GuardShiftItem[];
  initialCleaning: CleaningScheduleItem[];
  initialPatrols: PatrolItem[];
  initialGuests: GuestItem[];
}

const CLEANING_BADGE: Record<string, { label: string; cls: string }> = {
  rumput_blok: {
    label: "Potong Rumput",
    cls: "bg-[#DCFCE7] text-[#166534] border-[#86EFAC]",
  },
  pruning: {
    label: "Pruning",
    cls: "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]",
  },
  musholla: {
    label: "Musholla",
    cls: "bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]",
  },
  fasum: {
    label: "Fasum & Pos",
    cls: "bg-[#F3E8FF] text-[#6B21A8] border-[#D8B4FE]",
  },
  kerja_bakti: {
    label: "Kerja Bakti",
    cls: "bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]",
  },
  libur: {
    label: "Hari Libur",
    cls: "bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]",
  },
};

const SHIFT_CELL_STYLE: Record<string, string> = {
  P: "bg-[#DCFCE7] text-[#166534] border-[#86EFAC]",
  M: "bg-[#DBEAFE] text-[#1E3A8A] border-[#93C5FD]",
  O: "bg-[#CE1F26] text-white border-[#991319]",
};

export function KeamananClient({
  canManage,
  todayDayOfMonth,
  periodYear,
  periodMonth,
  defaultHouseId,
  houseOptions,
  initialGuards,
  initialCleaning,
  initialPatrols,
  initialGuests,
}: KeamananClientProps) {
  const [tab, setTab] = useState<"satpam" | "kebersihan" | "ronda" | "tamu">(
    "satpam"
  );
  const [guards, setGuards] = useState<GuardShiftItem[]>(initialGuards);
  const [cleaning, setCleaning] =
    useState<CleaningScheduleItem[]>(initialCleaning);
  const [patrols, setPatrols] = useState<PatrolItem[]>(initialPatrols);
  const [guests, setGuests] = useState<GuestItem[]>(initialGuests);
  const [banner, setBanner] = useState<string | null>(null);

  // Filter kebersihan
  const [cleanFilter, setCleanFilter] = useState<string>("semua");
  const [showCleanForm, setShowCleanForm] = useState(false);
  const [cleanDate, setCleanDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [cleanCat, setCleanCat] =
    useState<CleaningScheduleItem["category"]>("rumput_blok");
  const [cleanOfficer, setCleanOfficer] = useState("Pak Aan");
  const [cleanArea, setCleanArea] = useState("Blok EA – EB");
  const [cleanNotes, setCleanNotes] = useState("");

  // Form tambah satpam Cluster E
  const [showGuardForm, setShowGuardForm] = useState(false);
  const [guardName, setGuardName] = useState("");
  const [guardPhone, setGuardPhone] = useState("");
  const [guardPattern, setGuardPattern] = useState<"P" | "M" | "O">("P");

  // Form Jadwal Ronda
  const [showPatrolForm, setShowPatrolForm] = useState(false);
  const [patrolDate, setPatrolDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [shiftLabel, setShiftLabel] = useState("22:00 - 04:00");
  const [blokArea, setBlokArea] = useState("Blok EH – EJ");
  const [membersText, setMembersText] = useState("");
  const [patrolNotes, setPatrolNotes] = useState("");

  // Form Lapor Tamu 1x24 Jam
  const [showGuestForm, setShowGuestForm] = useState(false);
  const [hostHouseId, setHostHouseId] = useState<string>(
    String(defaultHouseId ?? houseOptions[0]?.id ?? "")
  );
  const [guestName, setGuestName] = useState("");
  const [guestIdLast4, setGuestIdLast4] = useState("");
  const [originAddress, setOriginAddress] = useState("");
  const [arrivalDate, setArrivalDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [departureDate, setDepartureDate] = useState("");
  const [purpose, setPurpose] = useState("");
  const [guestErr, setGuestErr] = useState<string | null>(null);

  const periodLabel = `${getNamaBulanID(periodMonth)} ${periodYear}`;
  const daysInMonth = new Date(periodYear, periodMonth, 0).getDate();
  const todayIdx = Math.min(todayDayOfMonth - 1, daysInMonth - 1);

  // Cari petugas jaga hari ini (Shift Pagi & Malam)
  const morningGuards = guards.filter((g) => g.dailyShifts[todayIdx] === "P");
  const nightGuards = guards.filter((g) => g.dailyShifts[todayIdx] === "M");
  const offGuards = guards.filter((g) => g.dailyShifts[todayIdx] === "O");

  // Klik sel shift di kalender (khusus pengurus: cycle P -> M -> O)
  const handleCycleShift = async (guard: GuardShiftItem, dayIndex: number) => {
    if (!canManage) return;
    const current = guard.dailyShifts[dayIndex] ?? "O";
    const next: "P" | "M" | "O" =
      current === "P" ? "M" : current === "M" ? "O" : "P";

    const res = await fetch("/api/security/guards", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: guard.id, dayIndex, shiftCode: next }),
    });
    if (res.ok) {
      setGuards((prev) =>
        prev.map((g) => {
          if (g.id !== guard.id) return g;
          const copy = [...g.dailyShifts];
          copy[dayIndex] = next;
          return { ...g, dailyShifts: copy };
        })
      );
    }
  };

  const handleAddGuard = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/security/guards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guardName,
        phone: guardPhone,
        periodYear,
        periodMonth,
        patternStart: guardPattern,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setGuards((prev) => {
        const filtered = prev.filter((x) => x.id !== data.guard.id);
        return [...filtered, data.guard];
      });
      setGuardName("");
      setGuardPhone("");
      setShowGuardForm(false);
      setBanner(`Jadwal Satpam ${data.guard.guardName} berhasil disimpan!`);
    }
  };

  const handleAddCleaning = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/security/cleaning", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scheduleDate: cleanDate,
        category: cleanCat,
        officerName: cleanOfficer,
        areaLabel: cleanArea,
        notes: cleanNotes,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setCleaning((prev) =>
        [...prev, data.schedule].sort((a, b) =>
          a.scheduleDate.localeCompare(b.scheduleDate)
        )
      );
      setCleanArea("");
      setCleanNotes("");
      setShowCleanForm(false);
      setBanner("Jadwal kebersihan Cluster E berhasil ditambahkan!");
    }
  };

  const handleToggleCleaningStatus = async (item: CleaningScheduleItem) => {
    const next = item.status === "selesai" ? "terjadwal" : "selesai";
    const res = await fetch("/api/security/cleaning", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, status: next }),
    });
    if (res.ok) {
      setCleaning((prev) =>
        prev.map((c) => (c.id === item.id ? { ...c, status: next } : c))
      );
    }
  };

  const handleCreatePatrol = async (e: React.FormEvent) => {
    e.preventDefault();
    const members = membersText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (members.length === 0) return;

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
    const res = await fetch("/api/security/guests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hostHouseId: Number(hostHouseId),
        guestName,
        guestIdLast4,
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
    setOriginAddress("");
    setDepartureDate("");
    setPurpose("");
    setShowGuestForm(false);
    setBanner(data.message);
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

  const visibleCleaning = cleaning.filter((c) =>
    cleanFilter === "semua" ? true : c.category === cleanFilter
  );

  return (
    <div className="space-y-6">
      {/* Hero Header Keamanan & Kebersihan Cluster E */}
      <ShojiCard watermark watermarkSize="lg" className="p-5 sm:p-6">
        <span className="inline-block text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FDECEC] text-[#CE1F26]">
          Cluster E • RT 27 Perumahan Shojiland
        </span>
        <h1 className="text-2xl font-black text-[#1E1B18] mt-1.5 mb-4">
          Keamanan, Kebersihan & Fasum
        </h1>

        <ShojiMascot
          pose="night-patrol"
          size={82}
          mood="happy"
          message={`Jadwal Satpam Cluster E (Shift Pagi & Malam), jadwal potong rumput Pak Aan, pembersihan Musholla, ronda warga, dan lapor tamu 1×24 jam terpadu untuk ${periodLabel}!`}
        />
      </ShojiCard>

      {banner && (
        <div className="rounded-2xl bg-[#ECFDF3] border-2 border-[#86EFAC] px-4 py-3 text-sm font-extrabold text-[#166534] flex items-center justify-between gap-2">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4 Tab Simetris (2x2 di HP, 1x4 di Desktop) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {(
          [
            { id: "satpam", label: "Satpam Cluster E", icon: ShieldCheck },
            { id: "kebersihan", label: "Kebersihan & Fasum", icon: Sparkles },
            { id: "ronda", label: "Jadwal Ronda", icon: Users },
            { id: "tamu", label: "Tamu 1×24 Jam", icon: UserCheck },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[50px] px-3 py-2.5 rounded-2xl border-2 text-xs font-black inline-flex items-center justify-center gap-1.5 text-center transition ${
                active
                  ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
                  : "bg-white text-[#5C534B] border-[#EFE2D8] hover:border-[#CE1F26]/40"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="leading-tight">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ======================================================
          TAB 1: SATPAM CLUSTER E (SIAGA HARI INI + MATRIKS 1-31)
         ====================================================== */}
      {tab === "satpam" && (
        <div className="space-y-5">
          {/* Sorotan Petugas Bertugas Hari Ini */}
          <ShojiCard watermark watermarkSize="md" className="p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <p className="text-xs font-extrabold uppercase text-[#CE1F26]">
                  Petugas Siaga Hari Ini
                </p>
                <h2 className="text-lg font-black text-[#1E1B18]">
                  Tanggal {todayDayOfMonth} {periodLabel} • Cluster E
                </h2>
              </div>
              <span className="text-[11px] font-black px-3 py-1 rounded-full bg-[#ECFDF3] text-[#166534] border border-[#86EFAC]">
                Siaga 24 Jam
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Shift Pagi */}
              <div className="rounded-2xl bg-[#F0FDF4] border-2 border-[#BBF7D0] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-black text-[#166534]">
                  <Sun className="w-4 h-4" />
                  <span>SHIFT PAGI (07.00 – 19.00)</span>
                </div>
                {morningGuards.length > 0 ? (
                  morningGuards.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-base font-black text-[#14532D]">
                          {g.guardName}
                        </p>
                        <p className="text-xs font-bold text-[#166534]">
                          {g.phone}
                        </p>
                      </div>
                      <a
                        href={`tel:${g.phone.replace(/\D/g, "")}`}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#16A34A] text-white text-xs font-black inline-flex items-center gap-1.5 shrink-0"
                      >
                        <PhoneCall className="w-3.5 h-3.5" /> Hubungi
                      </a>
                    </div>
                  ))
                ) : (
                  <p className="text-xs font-bold text-[#5C534B]">
                    Belum dijadwalkan
                  </p>
                )}
              </div>

              {/* Shift Malam */}
              <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#BFDBFE] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-black text-[#1E40AF]">
                  <Moon className="w-4 h-4" />
                  <span>SHIFT MALAM (19.00 – 07.00)</span>
                </div>
                {nightGuards.length > 0 ? (
                  nightGuards.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-base font-black text-[#1E3A8A]">
                          {g.guardName}
                        </p>
                        <p className="text-xs font-bold text-[#1E40AF]">
                          {g.phone}
                        </p>
                      </div>
                      <a
                        href={`tel:${g.phone.replace(/\D/g, "")}`}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#2563EB] text-white text-xs font-black inline-flex items-center gap-1.5 shrink-0"
                      >
                        <PhoneCall className="w-3.5 h-3.5" /> Hubungi
                      </a>
                    </div>
                  ))
                ) : (
                  <p className="text-xs font-bold text-[#5C534B]">
                    Belum dijadwalkan
                  </p>
                )}
              </div>
            </div>

            {offGuards.length > 0 && (
              <p className="text-xs font-bold text-[#5C534B]">
                Sedang Libur (Off) hari ini:{" "}
                <strong className="text-[#1E1B18]">
                  {offGuards.map((g) => g.guardName).join(", ")}
                </strong>
              </p>
            )}

            {/* Kontak Pelaporan Resmi Estate Management Shojiland */}
            <div className="rounded-2xl bg-[#FFF4F2] border-2 border-[#F5D0CE] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-bold">
              <div>
                <p className="text-[#CE1F26] font-black">
                  Kontak Pelaporan Security & Estate Management
                </p>
                <p className="text-[#1E1B18] mt-0.5">
                  Security: 0815-1101-4498 / 0815-1506-4498 • Estate: 0812-3577-7740
                </p>
              </div>
              <a
                href="tel:081511014498"
                className="min-h-[38px] px-3.5 rounded-xl bg-[#CE1F26] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <PhoneCall className="w-3.5 h-3.5" /> Lapor Cepat
              </a>
            </div>
          </ShojiCard>

          {/* Matriks Kalender Shift 1–31 */}
          <ShojiCard watermark={false} className="p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-base font-black text-[#1E1B18]">
                  Matriks Jadwal Satpam Cluster E ({periodLabel})
                </h3>
                <p className="text-xs font-semibold text-[#5C534B]">
                  P = Pagi (07–19) • M = Malam (19–07) • O = Off
                  {canManage ? " • Ketuk kotak untuk ubah shift" : ""}
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setShowGuardForm((v) => !v)}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#FDECEC] text-[#CE1F26] text-xs font-black inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Petugas
                </button>
              )}
            </div>

            {canManage && showGuardForm && (
              <form
                onSubmit={handleAddGuard}
                className="p-4 rounded-2xl bg-[#FFF8F5] border-2 border-[#EFE0D7] grid grid-cols-1 sm:grid-cols-4 gap-2.5"
              >
                <input
                  type="text"
                  required
                  placeholder="Nama Petugas"
                  value={guardName}
                  onChange={(e) => setGuardName(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-xs font-bold"
                />
                <input
                  type="tel"
                  required
                  placeholder="No. HP (08...)"
                  value={guardPhone}
                  onChange={(e) => setGuardPhone(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-xs font-bold"
                />
                <select
                  value={guardPattern}
                  onChange={(e) =>
                    setGuardPattern(e.target.value as "P" | "M" | "O")
                  }
                  className="min-h-[42px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-xs font-bold"
                >
                  <option value="P">Mulai Tgl 1: Pagi (P,P,M,M,O,O)</option>
                  <option value="M">Mulai Tgl 1: Malam (M,M,O,O,P,P)</option>
                  <option value="O">Mulai Tgl 1: Off (O,O,P,P,M,M)</option>
                </select>
                <button
                  type="submit"
                  className="shoji-btn-primary min-h-[42px] rounded-xl text-xs font-black"
                >
                  Simpan
                </button>
              </form>
            )}

            <div className="overflow-x-auto pb-2">
              <table className="w-full text-xs border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b-2 border-[#EFE2D8]">
                    <th className="text-left py-2 pr-3 font-black text-[#1E1B18] sticky left-0 bg-white z-10 min-w-[140px]">
                      Petugas Cluster E
                    </th>
                    {Array.from({ length: daysInMonth }, (_, idx) => (
                      <th
                        key={idx}
                        className={`py-2 px-1 text-center font-black ${
                          idx === todayIdx
                            ? "bg-[#FDECEC] text-[#CE1F26] rounded-t-lg"
                            : "text-[#5C534B]"
                        }`}
                      >
                        {idx + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E8E0]">
                  {guards.map((g) => (
                    <tr key={g.id}>
                      <td className="py-2.5 pr-3 sticky left-0 bg-white z-10">
                        <p className="font-black text-[#1E1B18]">
                          {g.guardName}
                        </p>
                        <p className="text-[10px] font-bold text-[#5C534B]">
                          {g.phone}
                        </p>
                      </td>
                      {Array.from({ length: daysInMonth }, (_, idx) => {
                        const code = g.dailyShifts[idx] ?? "O";
                        return (
                          <td
                            key={idx}
                            className={`p-0.5 text-center ${
                              idx === todayIdx ? "bg-[#FDECEC]/60" : ""
                            }`}
                          >
                            <button
                              type="button"
                              disabled={!canManage}
                              onClick={() => handleCycleShift(g, idx)}
                              title={`Tgl ${idx + 1}: ${code}`}
                              className={`w-6 h-6 rounded-md border text-[10px] font-black inline-flex items-center justify-center ${
                                SHIFT_CELL_STYLE[code] ?? ""
                              } ${canManage ? "cursor-pointer hover:scale-110" : "cursor-default"}`}
                            >
                              {code}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ShojiCard>
        </div>
      )}

      {/* ======================================================
          TAB 2: KEBERSIHAN, POTONG RUMPUT PAK AAN, MUSHOLLA & FASUM
         ====================================================== */}
      {tab === "kebersihan" && (
        <div className="space-y-4">
          {canManage && (
            <button
              type="button"
              onClick={() => setShowCleanForm((v) => !v)}
              className="shoji-btn-primary w-full min-h-[48px] px-5 rounded-2xl text-sm font-black inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {showCleanForm
                ? "Tutup Form Jadwal Kebersihan"
                : "Tambah Jadwal Kebersihan / Fasum Cluster E"}
            </button>
          )}

          {canManage && showCleanForm && (
            <ShojiCard watermark watermarkSize="sm" className="p-5">
              <form onSubmit={handleAddCleaning} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="date"
                    required
                    value={cleanDate}
                    onChange={(e) => setCleanDate(e.target.value)}
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                  <select
                    value={cleanCat}
                    onChange={(e) =>
                      setCleanCat(
                        e.target.value as CleaningScheduleItem["category"]
                      )
                    }
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                  >
                    <option value="rumput_blok">Potong Rumput Blok</option>
                    <option value="pruning">Pruning / Pemangkasan</option>
                    <option value="musholla">Pembersihan Musholla</option>
                    <option value="fasum">Maintenance Fasum / Pos</option>
                    <option value="kerja_bakti">Kerja Bakti</option>
                    <option value="libur">Hari Libur</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={cleanOfficer}
                    onChange={(e) => setCleanOfficer(e.target.value)}
                    placeholder="Petugas (mis. Pak Aan / Tim Cluster E)"
                    className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                  <input
                    type="text"
                    required
                    value={cleanArea}
                    onChange={(e) => setCleanArea(e.target.value)}
                    placeholder="Blok / Area (mis. Blok EI – EJ)"
                    className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
                <input
                  type="text"
                  value={cleanNotes}
                  onChange={(e) => setCleanNotes(e.target.value)}
                  placeholder="Catatan tambahan (opsional)"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
                <button
                  type="submit"
                  className="shoji-btn-primary min-h-[46px] px-6 rounded-xl text-sm font-black"
                >
                  Simpan Jadwal
                </button>
              </form>
            </ShojiCard>
          )}

          {/* Filter Kategori Kebersihan */}
          <div className="flex flex-wrap gap-2">
            {[
              ["semua", "Semua"],
              ["rumput_blok", "Potong Rumput"],
              ["pruning", "Pruning"],
              ["musholla", "Musholla"],
              ["fasum", "Fasum & Pos"],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setCleanFilter(val)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold border transition ${
                  cleanFilter === val
                    ? "bg-[#1E1B18] text-white border-[#1E1B18]"
                    : "bg-white text-[#5C534B] border-[#E6D5C8]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-3.5">
            {visibleCleaning.map((item) => {
              const badge =
                CLEANING_BADGE[item.category] ?? CLEANING_BADGE.rumput_blok;
              return (
                <ShojiCard
                  key={item.id}
                  watermark
                  watermarkSize="sm"
                  className="p-5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span
                          className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-xs font-extrabold text-[#CE1F26]">
                          {new Date(item.scheduleDate).toLocaleDateString(
                            "id-ID",
                            {
                              weekday: "long",
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                            }
                          )}
                        </span>
                      </div>
                      <h3 className="text-base font-black text-[#1E1B18]">
                        {item.areaLabel}
                      </h3>
                      <p className="text-xs font-bold text-[#5C534B] mt-0.5">
                        Petugas:{" "}
                        <strong className="text-[#1E1B18]">
                          {item.officerName}
                        </strong>
                      </p>
                    </div>

                    {canManage ? (
                      <button
                        type="button"
                        onClick={() => handleToggleCleaningStatus(item)}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-black border inline-flex items-center gap-1 ${
                          item.status === "selesai"
                            ? "bg-[#DCFCE7] text-[#166534] border-[#86EFAC]"
                            : "bg-[#FFF8F5] text-[#5C534B] border-[#E6D5C8]"
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {item.status === "selesai" ? "Selesai ✓" : "Tandai Selesai"}
                      </button>
                    ) : (
                      item.status === "selesai" && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-[#DCFCE7] text-[#166534]">
                          Selesai ✓
                        </span>
                      )
                    )}
                  </div>

                  {item.notes && (
                    <p className="text-xs font-semibold text-[#5C534B]">
                      {item.notes}
                    </p>
                  )}
                </ShojiCard>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================================================
          TAB 3: JADWAL RONDA WARGA RT 27
         ====================================================== */}
      {tab === "ronda" && (
        <div className="space-y-4">
          {canManage && (
            <button
              type="button"
              onClick={() => setShowPatrolForm((v) => !v)}
              className="shoji-btn-primary w-full min-h-[48px] px-5 rounded-2xl text-sm font-black inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {showPatrolForm ? "Tutup Form Jadwal" : "Tambah Jadwal Ronda Warga"}
            </button>
          )}

          {canManage && showPatrolForm && (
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
                  placeholder="Daftar petugas ronda (1 nama per baris)"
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
                  className="shoji-btn-primary min-h-[46px] px-6 rounded-xl text-sm font-black"
                >
                  Simpan Jadwal Ronda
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

                {canManage && p.status === "terjadwal" && (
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
          TAB 4: LAPOR TAMU MENGINAP 1x24 JAM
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
                  <select
                    required
                    value={hostHouseId}
                    onChange={(e) => setHostHouseId(e.target.value)}
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                  >
                    {houseOptions.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.fullAddress}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Nama Lengkap Tamu"
                    className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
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
                    placeholder="4 Digit Akhir KTP (Opsional)"
                    className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                  <input
                    type="text"
                    required
                    value={originAddress}
                    onChange={(e) => setOriginAddress(e.target.value)}
                    placeholder="Asal Kota / Alamat Tamu"
                    className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                  <input
                    type="date"
                    required
                    value={arrivalDate}
                    onChange={(e) => setArrivalDate(e.target.value)}
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                  <input
                    type="date"
                    value={departureDate}
                    onChange={(e) => setDepartureDate(e.target.value)}
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Keperluan menginap"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
                {guestErr && (
                  <div className="rounded-xl bg-[#FFF0F0] border-2 border-[#FCA5A5] px-4 py-2.5 text-sm font-bold text-[#991B1B]">
                    {guestErr}
                  </div>
                )}
                <button
                  type="submit"
                  className="shoji-btn-primary w-full min-h-[50px] rounded-2xl text-sm font-black"
                >
                  Kirim Laporan Tamu
                </button>
              </form>
            </ShojiCard>
          )}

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
                    {g.status === "menginap" ? "Sedang Menginap" : "Sudah Pulang"}
                  </span>
                </div>
                <p className="text-xs font-bold text-[#5C534B]">
                  Asal: <strong className="text-[#1E1B18]">{g.originAddress}</strong> •
                  Keperluan: <strong className="text-[#1E1B18]">{g.purpose}</strong>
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
        </div>
      )}
    </div>
  );
}
