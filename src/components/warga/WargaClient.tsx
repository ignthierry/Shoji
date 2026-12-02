"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Home,
  Users,
  UserPlus,
  Building,
  ArrowLeftRight,
  Lock,
  Unlock,
  Phone,
  X,
  CheckCircle2,
  MapPin,
  Briefcase,
  Calendar,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { ShojiMascot } from "@/components/mascot/ShojiMascot";
import type { SessionUser } from "@/lib/roles";

export interface ResidentSummary {
  id: number;
  fullName: string;
  nikMasked: string;
  gender: "L" | "P";
  birthPlace: string | null;
  birthDate: string | null;
  religion: string | null;
  maritalStatus: string | null;
  education: string | null;
  occupation: string | null;
  familyRelation: string;
  phone: string | null;
  hidePhoneInDirectory: boolean;
  residencyStatus: string;
}

export interface HouseItem {
  id: number;
  rtNumber: string;
  blok: string;
  noRumah: string;
  fullAddress: string;
  occupancyStatus: "tetap" | "kontrak" | "kos" | "kosong";
  duesTier: "normal" | "kontrak" | "kos" | "kosong";
  notes: string | null;
  households: Array<{
    id: number;
    noKkMasked: string;
    headOfFamilyName: string;
    moveInDate: string | null;
    residents: ResidentSummary[];
  }>;
}

export interface MutationItem {
  id: number;
  mutationType: "datang" | "pindah" | "meninggal";
  mutationDate: string;
  originOrDestination: string | null;
  notes: string | null;
  residentName: string;
  houseAddress: string;
  recordedByName: string;
}

interface WargaClientProps {
  user: SessionUser;
  canManage: boolean;
  canDecrypt: boolean;
  stats: {
    totalHouses: number;
    tetapCount: number;
    kontrakCount: number;
    kosCount: number;
    kosongCount: number;
    activeResidents: number;
  };
  blocks: Array<{ blok: string; count: number }>;
  initialBlock: string;
  initialHouses: HouseItem[];
  initialMutations: MutationItem[];
  allHouseOptions: Array<{ id: number; fullAddress: string; blok: string }>;
  ownHouse: HouseItem | null;
}

const OCCUPANCY_STYLE: Record<
  string,
  { label: string; badge: string; cardBorder: string; dot: string }
> = {
  tetap: {
    label: "Tetap",
    badge: "bg-[#DCFCE7] text-[#166534]",
    cardBorder: "border-[#BBF7D0] hover:border-[#22C55E]",
    dot: "bg-[#16A34A]",
  },
  kontrak: {
    label: "Kontrak",
    badge: "bg-[#DBEAFE] text-[#1E40AF]",
    cardBorder: "border-[#BFDBFE] hover:border-[#3B82F6]",
    dot: "bg-[#2563EB]",
  },
  kos: {
    label: "Kos",
    badge: "bg-[#F3E8FF] text-[#6B21A8]",
    cardBorder: "border-[#E9D5FF] hover:border-[#9333EA]",
    dot: "bg-[#9333EA]",
  },
  kosong: {
    label: "Kosong",
    badge: "bg-[#F3F4F6] text-[#4B5563]",
    cardBorder: "border-[#E5E7EB] hover:border-[#9CA3AF]",
    dot: "bg-[#9CA3AF]",
  },
};

const RELATION_LABEL: Record<string, string> = {
  kepala_keluarga: "Kepala Keluarga",
  istri: "Istri",
  anak: "Anak",
  orang_tua: "Orang Tua",
  famili_lain: "Famili Lain",
  penghuni: "Penghuni",
};

export function WargaClient({
  user,
  canManage,
  canDecrypt,
  stats,
  blocks,
  initialBlock,
  initialHouses,
  initialMutations,
  allHouseOptions,
  ownHouse: initialOwnHouse,
}: WargaClientProps) {
  const [activeTab, setActiveTab] = useState<
    "keluarga" | "peta" | "daftar" | "mutasi" | "master"
  >(!canManage && initialOwnHouse ? "keluarga" : "peta");

  // State Data Keluarga Saya (warga mandiri)
  const [ownHouse, setOwnHouse] = useState<HouseItem | null>(initialOwnHouse);
  const [famNik, setFamNik] = useState("");
  const [famName, setFamName] = useState("");
  const [famGender, setFamGender] = useState<"L" | "P">("P");
  const [famRelation, setFamRelation] = useState<
    "istri" | "anak" | "orang_tua" | "famili_lain" | "penghuni"
  >("istri");
  const [famOccupation, setFamOccupation] = useState("");
  const [famPhone, setFamPhone] = useState("");
  const [famMsg, setFamMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [savingFam, setSavingFam] = useState(false);

  const handleAddOwnFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownHouse) return;
    setFamMsg(null);
    setSavingFam(true);
    try {
      const res = await fetch("/api/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          houseId: ownHouse.id,
          householdId: ownHouse.households[0]?.id ?? null,
          nik: famNik,
          fullName: famName,
          gender: famGender,
          familyRelation: famRelation,
          occupation: famOccupation,
          phone: famPhone,
          hidePhoneInDirectory: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFamMsg({ type: "err", text: data.error ?? "Gagal menambah anggota." });
        return;
      }
      setFamNik("");
      setFamName("");
      setFamOccupation("");
      setFamPhone("");
      setFamMsg({
        type: "ok",
        text: `${data.resident.fullName} berhasil ditambahkan ke KK ${ownHouse.fullAddress}!`,
      });
      // Refresh own house
      const hRes = await fetch(`/api/houses?blok=${ownHouse.blok}&q=${ownHouse.fullAddress}`);
      if (hRes.ok) {
        const hData = await hRes.json();
        const fresh = hData.houses?.find((h: HouseItem) => h.id === ownHouse.id);
        if (fresh) setOwnHouse(fresh);
      }
    } finally {
      setSavingFam(false);
    }
  };

  const handleToggleOwnPrivacy = async (member: ResidentSummary) => {
    const next = !member.hidePhoneInDirectory;
    const res = await fetch("/api/residents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: member.id, hidePhoneInDirectory: next }),
    });
    if (res.ok && ownHouse) {
      setOwnHouse({
        ...ownHouse,
        households: ownHouse.households.map((hh) => ({
          ...hh,
          residents: hh.residents.map((r) =>
            r.id === member.id ? { ...r, hidePhoneInDirectory: next } : r
          ),
        })),
      });
    }
  };

  // State Peta Blok
  const [selectedBlock, setSelectedBlock] = useState<string>(initialBlock);
  const [statusFilter, setStatusFilter] = useState<string>("semua");
  const [mapQuery, setMapQuery] = useState<string>("");
  const [houses, setHouses] = useState<HouseItem[]>(initialHouses);
  const [loadingHouses, setLoadingHouses] = useState(false);
  const [selectedHouse, setSelectedHouse] = useState<HouseItem | null>(null);

  // State Dekripsi NIK/KK (per residentId)
  const [decryptedMap, setDecryptedMap] = useState<
    Record<number, { nik: string; noKk: string }>
  >({});
  const [decryptingId, setDecryptingId] = useState<number | null>(null);

  // State Daftar Warga (tab 2)
  const [residentSearch, setResidentSearch] = useState("");
  const [residentBlokFilter, setResidentBlokFilter] = useState("SEMUA");
  const [residentStatusFilter, setResidentStatusFilter] = useState("aktif");
  const [residentList, setResidentList] = useState<
    Array<
      ResidentSummary & {
        household: {
          id: number;
          noKkMasked: string;
          headOfFamilyName: string;
          house: { id: number; fullAddress: string; occupancyStatus: string };
        };
      }
    >
  >([]);
  const [residentTotal, setResidentTotal] = useState(0);
  const [loadingResidents, setLoadingResidents] = useState(false);

  // State Mutasi (tab 3)
  const [mutations, setMutations] = useState<MutationItem[]>(initialMutations);
  const [mutResidentId, setMutResidentId] = useState<string>("");
  const [mutType, setMutType] = useState<"datang" | "pindah" | "meninggal">(
    "pindah"
  );
  const [mutDate, setMutDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [mutOriginDest, setMutOriginDest] = useState("");
  const [mutNotes, setMutNotes] = useState("");
  const [mutMsg, setMutMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // State Form Master Rumah (tab 4)
  const [newHouseBlok, setNewHouseBlok] = useState("EK");
  const [newHouseNo, setNewHouseNo] = useState("01");
  const [newHouseStatus, setNewHouseStatus] = useState<
    "tetap" | "kontrak" | "kos" | "kosong"
  >("tetap");
  const [houseOptions, setHouseOptions] = useState(allHouseOptions);
  const [houseFormMsg, setHouseFormMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // State Form Master KK & Warga Detail (tab 4)
  const [resForm, setResForm] = useState({
    houseId: String(allHouseOptions[0]?.id ?? ""),
    householdId: "",
    noKk: "",
    nik: "",
    fullName: "",
    birthPlace: "Sidoarjo",
    birthDate: "1985-05-15",
    gender: "L" as "L" | "P",
    religion: "Islam",
    maritalStatus: "Kawin",
    education: "S1",
    occupation: "Karyawan Swasta",
    familyRelation: "kepala_keluarga" as
      | "kepala_keluarga"
      | "istri"
      | "anak"
      | "orang_tua"
      | "famili_lain"
      | "penghuni",
    phone: "",
    hidePhoneInDirectory: true,
    createLoginAccount: true,
    loginPin: "123456",
  });
  const [resFormMsg, setResFormMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [savingRes, setSavingRes] = useState(false);

  // Fetch rumah per blok saat blok / filter berubah
  const fetchHouses = useCallback(
    async (blok: string, status: string, q: string) => {
      setLoadingHouses(true);
      try {
        const params = new URLSearchParams();
        if (blok) params.set("blok", blok);
        if (status && status !== "semua") params.set("status", status);
        if (q.trim()) params.set("q", q.trim());
        const res = await fetch(`/api/houses?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setHouses(data.houses);
        }
      } finally {
        setLoadingHouses(false);
      }
    },
    []
  );

  const handleSelectBlock = (blok: string) => {
    setSelectedBlock(blok);
    fetchHouses(blok, statusFilter, mapQuery);
  };

  const handleStatusFilter = (status: string) => {
    setStatusFilter(status);
    fetchHouses(selectedBlock, status, mapQuery);
  };

  const handleMapSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchHouses(selectedBlock, statusFilter, mapQuery);
  };

  // Fetch daftar warga untuk tab Daftar Warga
  const fetchResidentsList = useCallback(async () => {
    setLoadingResidents(true);
    try {
      const params = new URLSearchParams({
        blok: residentBlokFilter,
        residencyStatus: residentStatusFilter,
        take: "80",
      });
      if (residentSearch.trim()) params.set("q", residentSearch.trim());
      const res = await fetch(`/api/residents?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setResidentList(data.residents);
        setResidentTotal(data.totalCount);
      }
    } finally {
      setLoadingResidents(false);
    }
  }, [residentBlokFilter, residentStatusFilter, residentSearch]);

  useEffect(() => {
    if (activeTab === "daftar" || activeTab === "mutasi") {
      fetchResidentsList();
    }
  }, [activeTab, fetchResidentsList]);

  // Dekripsi NIK & No. KK (tercatat di Audit Log)
  const handleDecrypt = async (residentId: number) => {
    if (decryptedMap[residentId]) {
      setDecryptedMap((prev) => {
        const copy = { ...prev };
        delete copy[residentId];
        return copy;
      });
      return;
    }
    setDecryptingId(residentId);
    try {
      const res = await fetch(`/api/residents/${residentId}/decrypt`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error ?? "Tidak dapat membuka NIK/KK.");
      } else {
        setDecryptedMap((prev) => ({
          ...prev,
          [residentId]: { nik: data.nik, noKk: data.noKk },
        }));
      }
    } finally {
      setDecryptingId(null);
    }
  };

  // Update status hunian rumah dari detail sheet
  const handleUpdateHouseStatus = async (
    houseId: number,
    nextStatus: "tetap" | "kontrak" | "kos" | "kosong"
  ) => {
    const res = await fetch("/api/houses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: houseId, occupancyStatus: nextStatus }),
    });
    if (res.ok) {
      setHouses((prev) =>
        prev.map((h) =>
          h.id === houseId ? { ...h, occupancyStatus: nextStatus } : h
        )
      );
      setSelectedHouse((prev) =>
        prev && prev.id === houseId
          ? { ...prev, occupancyStatus: nextStatus }
          : prev
      );
    }
  };

  // Submit Master Rumah baru
  const handleCreateHouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setHouseFormMsg(null);
    const res = await fetch("/api/houses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        blok: newHouseBlok,
        noRumah: newHouseNo,
        occupancyStatus: newHouseStatus,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setHouseFormMsg({ type: "err", text: data.error ?? "Gagal menambah rumah." });
    } else {
      setHouseFormMsg({
        type: "ok",
        text: `Berhasil menambahkan ${data.house.fullAddress}!`,
      });
      setHouseOptions((prev) => [
        ...prev,
        {
          id: data.house.id,
          fullAddress: data.house.fullAddress,
          blok: data.house.blok,
        },
      ]);
      fetchHouses(selectedBlock, statusFilter, mapQuery);
    }
  };

  // Submit Master KK & Warga Detail
  const handleCreateResident = async (e: React.FormEvent) => {
    e.preventDefault();
    setResFormMsg(null);
    setSavingRes(true);
    try {
      const res = await fetch("/api/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...resForm,
          houseId: Number(resForm.houseId),
          householdId: resForm.householdId ? Number(resForm.householdId) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResFormMsg({ type: "err", text: data.error ?? "Gagal menyimpan warga." });
      } else {
        setResFormMsg({
          type: "ok",
          text: `Data warga ${data.resident.fullName} berhasil disimpan dengan NIK terenkripsi!${
            data.loginCreated ? " Akun login warga juga otomatis dibuat." : ""
          }`,
        });
        setResForm((prev) => ({
          ...prev,
          nik: "",
          fullName: "",
          phone: "",
        }));
        fetchHouses(selectedBlock, statusFilter, mapQuery);
      }
    } finally {
      setSavingRes(false);
    }
  };

  // Submit Mutasi
  const handleCreateMutation = async (e: React.FormEvent) => {
    e.preventDefault();
    setMutMsg(null);
    if (!mutResidentId) {
      setMutMsg({ type: "err", text: "Pilih warga terlebih dahulu." });
      return;
    }
    const res = await fetch("/api/residents/mutations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        residentId: Number(mutResidentId),
        mutationType: mutType,
        mutationDate: mutDate,
        originOrDestination: mutOriginDest,
        notes: mutNotes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMutMsg({ type: "err", text: data.error ?? "Gagal mencatat mutasi." });
    } else {
      setMutations((prev) => [data.mutation, ...prev]);
      setMutOriginDest("");
      setMutNotes("");
      setMutMsg({ type: "ok", text: "Riwayat mutasi warga berhasil dicatat!" });
      fetchResidentsList();
    }
  };

  const quickOpenAddMember = (house: HouseItem) => {
    const existingHh = house.households[0];
    setResForm((prev) => ({
      ...prev,
      houseId: String(house.id),
      householdId: existingHh ? String(existingHh.id) : "",
      familyRelation: existingHh ? "anak" : "kepala_keluarga",
    }));
    setSelectedHouse(null);
    setActiveTab("master");
  };

  const visibleHouseSummary = useMemo(() => {
    const occupied = houses.filter((h) => h.occupancyStatus !== "kosong").length;
    return { total: houses.length, occupied };
  }, [houses]);

  return (
    <div className="space-y-5">
      {/* Header Modul + Statistik Ringkas */}
      <ShojiCard watermark watermarkSize="lg" className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <span className="inline-block text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FDECEC] text-[#CE1F26]">
              Buku Saku & Data Master RT 27
            </span>
            <h1 className="text-2xl font-black text-[#1E1B18] mt-1.5">
              Peta Blok EA–EJ & Data Warga
            </h1>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setActiveTab("master")}
              className="shoji-btn-primary min-h-[46px] px-4 rounded-2xl text-sm font-black inline-flex items-center justify-center gap-2 shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              Input Data Master
            </button>
          )}
        </div>

        <ShojiMascot
          pose="welcome"
          size={82}
          mood="happy"
          message={`Total ${stats.totalHouses} rumah (Blok EA–EJ) dengan ${stats.activeResidents} warga aktif tercatat rapi. Ketuk nomor rumah untuk melihat detail KK & penghuni!`}
          className="mb-4"
        />

        {/* 4 Mini KPI Kartu Simetris */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#FFF6F2] border-2 border-[#F3DDD4] p-3.5 min-h-[82px] flex flex-col justify-between text-center">
            <p className="text-[11px] font-extrabold text-[#5C534B]">
              Total Rumah
            </p>
            <p className="text-2xl font-black text-[#1E1B18]">
              {stats.totalHouses}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F0FDF4] border-2 border-[#BBF7D0] p-3.5 min-h-[82px] flex flex-col justify-between text-center">
            <p className="text-[11px] font-extrabold text-[#166534]">
              Warga Tetap
            </p>
            <p className="text-2xl font-black text-[#14532D]">
              {stats.tetapCount}
            </p>
          </div>
          <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#BFDBFE] p-3.5 min-h-[82px] flex flex-col justify-between text-center">
            <p className="text-[11px] font-extrabold text-[#1E40AF]">
              Kontrak / Kos
            </p>
            <p className="text-2xl font-black text-[#1E3A8A]">
              {stats.kontrakCount + stats.kosCount}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F9FAFB] border-2 border-[#E5E7EB] p-3.5 min-h-[82px] flex flex-col justify-between text-center">
            <p className="text-[11px] font-extrabold text-[#4B5563]">
              Rumah Kosong
            </p>
            <p className="text-2xl font-black text-[#374151]">
              {stats.kosongCount}
            </p>
          </div>
        </div>
      </ShojiCard>

      {/* Tab Navigasi Curves Pill Simetris */}
      <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(145px,1fr))] gap-3">
        {[
          ...(ownHouse
            ? [{ id: "keluarga", label: "Keluarga Saya", icon: UserPlus }]
            : []),
          { id: "peta", label: "Peta Blok (EA–EJ)", icon: Home },
          { id: "daftar", label: "Daftar Warga", icon: Users },
          { id: "mutasi", label: "Mutasi", icon: ArrowLeftRight },
          ...(canManage
            ? [{ id: "master", label: "Input Master", icon: Building }]
            : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                setActiveTab(
                  tab.id as "keluarga" | "peta" | "daftar" | "mutasi" | "master"
                )
              }
              className={`min-h-[50px] px-3.5 py-2.5 rounded-2xl border-2 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 transition ${
                active
                  ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
                  : "bg-white text-[#5C534B] border-[#EFE2D8] hover:border-[#CE1F26]/40"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ======================================================
          TAB 0: KELUARGA SAYA (UPDATE MANDIRI OLEH WARGA)
         ====================================================== */}
      {activeTab === "keluarga" && ownHouse && (
        <div className="space-y-5">
          <ShojiCard watermark watermarkSize="md" className="p-5 space-y-4">
            <div>
              <span className="inline-block text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-[#FDECEC] text-[#CE1F26]">
                Kartu Keluarga Saya
              </span>
              <h2 className="text-xl font-black text-[#1E1B18] mt-1">
                {ownHouse.fullAddress}
              </h2>
            </div>

            {ownHouse.households.map((hh) => (
              <div key={hh.id} className="space-y-3">
                <p className="text-xs font-extrabold text-[#5C534B]">
                  No. KK: <strong className="text-[#1E1B18]">{hh.noKkMasked}</strong> • Kepala Keluarga:{" "}
                  <strong className="text-[#1E1B18]">{hh.headOfFamilyName}</strong>
                </p>
                <div className="space-y-2.5">
                  {hh.residents.map((m) => (
                    <div
                      key={m.id}
                      className="p-4 rounded-2xl bg-[#FFFBF7] border-2 border-[#EFE2D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-[#1E1B18]">
                            {m.fullName} ({m.gender})
                          </span>
                          <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#FDECEC] text-[#CE1F26]">
                            {RELATION_LABEL[m.familyRelation] ?? m.familyRelation}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[#5C534B]">
                          NIK: {m.nikMasked} {m.occupation ? `• ${m.occupation}` : ""}{" "}
                          {m.phone ? `• ${m.phone}` : ""}
                        </p>
                      </div>

                      {m.phone && (
                        <button
                          type="button"
                          onClick={() => handleToggleOwnPrivacy(m)}
                          className="min-h-[38px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-xs font-extrabold text-[#5C534B] shrink-0"
                        >
                          {m.hidePhoneInDirectory
                            ? "🔒 HP Disembunyikan"
                            : "👁️ HP Tampil di Buku Saku"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </ShojiCard>

          {/* Form Tambah Anggota Keluarga Mandiri */}
          <ShojiCard watermark watermarkSize="sm" className="p-5 space-y-4">
            <div>
              <h3 className="text-lg font-black text-[#1E1B18]">
                Tambah Anggota Keluarga (KK {ownHouse.fullAddress})
              </h3>
              <p className="text-xs font-semibold text-[#5C534B]">
                Lengkapi data Istri/Suami, Anak, atau Orang Tua yang tinggal
                bersama Anda. NIK otomatis dienkripsi AES-256-GCM.
              </p>
            </div>

            <form onSubmit={handleAddOwnFamilyMember} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Nama Lengkap Anggota Keluarga"
                  value={famName}
                  onChange={(e) => setFamName(e.target.value)}
                  className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={16}
                  placeholder="NIK 16 Digit"
                  value={famNik}
                  onChange={(e) =>
                    setFamNik(e.target.value.replace(/\D/g, "").slice(0, 16))
                  }
                  className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
                <select
                  value={famRelation}
                  onChange={(e) =>
                    setFamRelation(
                      e.target.value as
                        | "istri"
                        | "anak"
                        | "orang_tua"
                        | "famili_lain"
                        | "penghuni"
                    )
                  }
                  className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                >
                  <option value="istri">Istri / Pasangan</option>
                  <option value="anak">Anak</option>
                  <option value="orang_tua">Orang Tua</option>
                  <option value="famili_lain">Famili Lain</option>
                  <option value="penghuni">Penghuni Lain</option>
                </select>
                <select
                  value={famGender}
                  onChange={(e) => setFamGender(e.target.value as "L" | "P")}
                  className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                >
                  <option value="P">Perempuan</option>
                  <option value="L">Laki-laki</option>
                </select>
                <input
                  type="text"
                  placeholder="Pekerjaan / Sekolah (Opsional)"
                  value={famOccupation}
                  onChange={(e) => setFamOccupation(e.target.value)}
                  className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
                <input
                  type="tel"
                  placeholder="No. HP (Opsional)"
                  value={famPhone}
                  onChange={(e) => setFamPhone(e.target.value)}
                  className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>

              {famMsg && (
                <div
                  className={`rounded-xl px-4 py-3 text-sm font-bold border-2 ${
                    famMsg.type === "ok"
                      ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                      : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
                  }`}
                >
                  {famMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={savingFam}
                className="shoji-btn-primary min-h-[48px] px-6 rounded-2xl text-sm font-black disabled:opacity-60"
              >
                {savingFam ? "Menyimpan..." : "Simpan Anggota Keluarga"}
              </button>
            </form>
          </ShojiCard>
        </div>
      )}

      {/* ======================================================
          TAB 1: PETA BLOK EA – EJ (28 RUMAH PER BLOK)
         ====================================================== */}
      {activeTab === "peta" && (
        <div className="space-y-4">
          {/* Pemilih Blok EA – EJ */}
          <ShojiCard watermark={false} className="p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#5C534B]">
                Pilih Blok Perumahan Shojiland
              </p>
              <p className="text-xs font-bold text-[#CE1F26]">
                Menampilkan {visibleHouseSummary.total} rumah (
                {visibleHouseSummary.occupied} dihuni)
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {blocks.map((b) => {
                const isSelected = selectedBlock === b.blok;
                return (
                  <button
                    key={b.blok}
                    type="button"
                    onClick={() => handleSelectBlock(b.blok)}
                    className={`min-h-[44px] px-3 rounded-xl border-2 text-sm font-black flex items-center justify-center gap-1 transition ${
                      isSelected
                        ? "bg-[#CE1F26] text-white border-[#991319] shadow"
                        : "bg-[#FFF8F5] text-[#1E1B18] border-[#EEDBD2] hover:border-[#CE1F26]"
                    }`}
                  >
                    <span>Blok {b.blok}</span>
                    <span
                      className={`text-xs font-bold ${
                        isSelected ? "text-white/85" : "text-[#5C534B]"
                      }`}
                    >
                      ({b.count})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Filter Status & Cari Cepat */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <form onSubmit={handleMapSearchSubmit} className="flex-1 flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#CE1F26] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={mapQuery}
                    onChange={(e) => setMapQuery(e.target.value)}
                    placeholder={`Cari nama warga atau nomor di Blok ${selectedBlock}...`}
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#CE1F26] text-white text-sm font-extrabold"
                >
                  Cari
                </button>
              </form>

              <div className="flex gap-1.5 flex-wrap">
                {["semua", "tetap", "kontrak", "kos", "kosong"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleStatusFilter(st)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold capitalize border transition ${
                      statusFilter === st
                        ? "bg-[#1E1B18] text-white border-[#1E1B18]"
                        : "bg-white text-[#5C534B] border-[#E6D5C8]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </ShojiCard>

          {/* Grid Kartu Rumah */}
          {loadingHouses ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-3xl bg-white border-2 border-[#F0E4DB] animate-pulse"
                />
              ))}
            </div>
          ) : houses.length === 0 ? (
            <ShojiCard watermark={false} className="text-center py-8">
              <p className="text-base font-black text-[#1E1B18]">
                Tidak ada rumah yang cocok dengan filter ini.
              </p>
            </ShojiCard>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {houses.map((house) => {
                const st = OCCUPANCY_STYLE[house.occupancyStatus];
                const primaryKk = house.households[0];
                const memberCount = house.households.reduce(
                  (acc, hh) => acc + hh.residents.length,
                  0
                );
                return (
                  <button
                    key={house.id}
                    type="button"
                    onClick={() => setSelectedHouse(house)}
                    className={`relative overflow-hidden text-left rounded-[1.5rem] bg-white border-2 p-3.5 shadow-sm transition active:scale-[0.98] ${st.cardBorder}`}
                  >
                    <img
                      src="/images/brand/shojiland-crest.png"
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute -right-3 -bottom-3 w-16 h-16 opacity-[0.055]"
                    />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <span className="text-sm font-black text-[#1E1B18]">
                          {house.fullAddress}
                        </span>
                        <span className={`w-2.5 h-2.5 rounded-full ${st.dot}`} />
                      </div>
                      <p className="text-xs font-extrabold text-[#3B332E] truncate">
                        {primaryKk
                          ? primaryKk.headOfFamilyName
                          : "Belum dihuni"}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-1">
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${st.badge}`}
                        >
                          {st.label}
                        </span>
                        <span className="text-[11px] font-bold text-[#5C534B]">
                          {memberCount} org
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================
          TAB 2: DAFTAR WARGA DETAIL & PENCARIAN NIK
         ====================================================== */}
      {activeTab === "daftar" && (
        <div className="space-y-4">
          <ShojiCard watermark={false} className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div className="sm:col-span-2 relative">
                <Search className="w-4 h-4 text-[#CE1F26] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={residentSearch}
                  onChange={(e) => setResidentSearch(e.target.value)}
                  placeholder="Cari nama, Blok EJ No 02, pekerjaan, atau 16 digit NIK..."
                  className="w-full min-h-[46px] pl-10 pr-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <select
                value={residentBlokFilter}
                onChange={(e) => setResidentBlokFilter(e.target.value)}
                className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
              >
                <option value="SEMUA">Semua Blok (EA–EJ)</option>
                {blocks.map((b) => (
                  <option key={b.blok} value={b.blok}>
                    Blok {b.blok}
                  </option>
                ))}
              </select>
              <select
                value={residentStatusFilter}
                onChange={(e) => setResidentStatusFilter(e.target.value)}
                className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
              >
                <option value="aktif">Warga Aktif</option>
                <option value="pindah">Sudah Pindah</option>
                <option value="meninggal">Meninggal Dunia</option>
              </select>
            </div>
            <p className="text-xs font-bold text-[#5C534B]">
              Ditemukan <strong>{residentTotal}</strong> warga (menampilkan
              maksimal 80 teratas agar tetap ringan di HP).
            </p>
          </ShojiCard>

          {loadingResidents ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-3xl bg-white border-2 border-[#F0E4DB] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {residentList.map((r) => {
                const decrypted = decryptedMap[r.id];
                const allowReveal =
                  canDecrypt || user.houseId === r.household.house.id;
                return (
                  <ShojiCard key={r.id} watermark watermarkSize="sm" className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-black text-[#1E1B18]">
                            {r.fullName}
                          </h3>
                          <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#FDECEC] text-[#CE1F26]">
                            {r.household.house.fullAddress}
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FAF0E8] text-[#5C534B]">
                            {RELATION_LABEL[r.familyRelation] ?? r.familyRelation}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-[#5C534B]">
                          <span>
                            NIK:{" "}
                            <strong className="text-[#1E1B18]">
                              {decrypted ? decrypted.nik : r.nikMasked}
                            </strong>
                          </span>
                          <span>
                            KK:{" "}
                            <strong className="text-[#1E1B18]">
                              {decrypted ? decrypted.noKk : r.household.noKkMasked}
                            </strong>
                          </span>
                          {r.occupation && (
                            <span className="inline-flex items-center gap-1">
                              <Briefcase className="w-3.5 h-3.5" />
                              {r.occupation}
                            </span>
                          )}
                          {r.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3.5 h-3.5 text-[#CE1F26]" />
                              {r.phone}
                            </span>
                          )}
                        </div>
                        {decrypted && (
                          <p className="text-[11px] font-extrabold text-[#15803D]">
                            ✓ Dekripsi AES-256-GCM berhasil — akses tercatat di
                            Audit Log
                          </p>
                        )}
                      </div>

                      {allowReveal && (
                        <button
                          type="button"
                          disabled={decryptingId === r.id}
                          onClick={() => handleDecrypt(r.id)}
                          className="min-h-[40px] px-3.5 rounded-xl border-2 border-[#EEDBD2] bg-[#FFF8F5] text-xs font-extrabold text-[#A6141B] inline-flex items-center gap-1.5 shrink-0"
                        >
                          {decrypted ? (
                            <>
                              <Lock className="w-3.5 h-3.5" /> Sembunyikan
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3.5 h-3.5" />
                              {decryptingId === r.id
                                ? "Membuka..."
                                : "Lihat NIK/KK Asli"}
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </ShojiCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================
          TAB 3: RIWAYAT MUTASI (DATANG / PINDAH / MENINGGAL)
         ====================================================== */}
      {activeTab === "mutasi" && (
        <div className="space-y-4">
          {canManage && (
            <ShojiCard watermark watermarkSize="sm" className="p-5">
              <h2 className="text-lg font-black text-[#1E1B18] mb-3">
                Catat Mutasi Warga (Datang / Pindah / Meninggal)
              </h2>
              <form onSubmit={handleCreateMutation} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    required
                    value={mutResidentId}
                    onChange={(e) => setMutResidentId(e.target.value)}
                    className="sm:col-span-2 min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                  >
                    <option value="">-- Pilih Warga --</option>
                    {residentList.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.fullName} — {r.household.house.fullAddress}
                      </option>
                    ))}
                  </select>
                  <select
                    value={mutType}
                    onChange={(e) =>
                      setMutType(
                        e.target.value as "datang" | "pindah" | "meninggal"
                      )
                    }
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                  >
                    <option value="datang">Warga Datang</option>
                    <option value="pindah">Warga Pindah</option>
                    <option value="meninggal">Meninggal Dunia</option>
                  </select>
                  <input
                    type="date"
                    required
                    value={mutDate}
                    onChange={(e) => setMutDate(e.target.value)}
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                  <input
                    type="text"
                    value={mutOriginDest}
                    onChange={(e) => setMutOriginDest(e.target.value)}
                    placeholder="Asal / Tujuan alamat (mis. Surabaya)"
                    className="sm:col-span-2 min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
                <input
                  type="text"
                  value={mutNotes}
                  onChange={(e) => setMutNotes(e.target.value)}
                  placeholder="Catatan tambahan (opsional)"
                  className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />

                {mutMsg && (
                  <div
                    className={`rounded-xl px-4 py-2.5 text-sm font-bold border-2 ${
                      mutMsg.type === "ok"
                        ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                        : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
                    }`}
                  >
                    {mutMsg.text}
                  </div>
                )}

                <button
                  type="submit"
                  className="shoji-btn-primary min-h-[46px] px-6 rounded-2xl text-sm font-black"
                >
                  Simpan Mutasi Warga
                </button>
              </form>
            </ShojiCard>
          )}

          <div className="space-y-3">
            {mutations.map((m) => (
              <ShojiCard key={m.id} watermark={false} className="p-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                        m.mutationType === "datang"
                          ? "bg-[#DCFCE7] text-[#166534]"
                          : m.mutationType === "pindah"
                          ? "bg-[#DBEAFE] text-[#1E40AF]"
                          : "bg-gray-200 text-gray-800"
                      }`}
                    >
                      {m.mutationType}
                    </span>
                    <span className="font-black text-sm text-[#1E1B18]">
                      {m.residentName}
                    </span>
                    <span className="text-xs font-extrabold text-[#CE1F26]">
                      ({m.houseAddress})
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#5C534B]">
                    {new Date(m.mutationDate).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
                {m.originOrDestination && (
                  <p className="text-xs font-bold text-[#5C534B] mt-1.5">
                    Keterangan: {m.originOrDestination}
                  </p>
                )}
              </ShojiCard>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================
          TAB 4: INPUT DATA MASTER (RUMAH + KK & WARGA DETAIL)
         ====================================================== */}
      {activeTab === "master" && canManage && (
        <div className="space-y-5">
          {/* Form A: Tambah Master KK & Warga Detail */}
          <ShojiCard watermark watermarkSize="md" className="p-5">
            <h2 className="text-lg font-black text-[#1E1B18] mb-1">
              1. Tambah Data Master KK & Anggota Warga Detail
            </h2>
            <p className="text-xs font-semibold text-[#5C534B] mb-4">
              NIK dan Nomor KK otomatis dienkripsi AES-256-GCM sebelum disimpan
              ke MySQL <code>shoji_db</code>.
            </p>

            <form onSubmit={handleCreateResident} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Alamat Rumah (Blok EA–EJ)
                  </label>
                  <select
                    required
                    value={resForm.houseId}
                    onChange={(e) =>
                      setResForm({
                        ...resForm,
                        houseId: e.target.value,
                        householdId: "",
                      })
                    }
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
                    Hubungan dalam Keluarga
                  </label>
                  <select
                    value={resForm.familyRelation}
                    onChange={(e) =>
                      setResForm({
                        ...resForm,
                        familyRelation: e.target.value as typeof resForm.familyRelation,
                      })
                    }
                    className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                  >
                    <option value="kepala_keluarga">Kepala Keluarga</option>
                    <option value="istri">Istri</option>
                    <option value="anak">Anak</option>
                    <option value="orang_tua">Orang Tua</option>
                    <option value="famili_lain">Famili Lain</option>
                    <option value="penghuni">Penghuni Kontrak/Kos</option>
                  </select>
                </div>

                {!resForm.householdId && (
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Nomor Kartu Keluarga (16 Angka)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={16}
                      placeholder="3515080101220099"
                      value={resForm.noKk}
                      onChange={(e) =>
                        setResForm({
                          ...resForm,
                          noKk: e.target.value.replace(/\D/g, "").slice(0, 16),
                        })
                      }
                      className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    NIK Warga (16 Angka)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={16}
                    placeholder="3515081505850099"
                    value={resForm.nik}
                    onChange={(e) =>
                      setResForm({
                        ...resForm,
                        nik: e.target.value.replace(/\D/g, "").slice(0, 16),
                      })
                    }
                    className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Nama Lengkap Sesuai KTP
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Agus Setiawan"
                    value={resForm.fullName}
                    onChange={(e) =>
                      setResForm({ ...resForm, fullName: e.target.value })
                    }
                    className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Jenis Kelamin
                    </label>
                    <select
                      value={resForm.gender}
                      onChange={(e) =>
                        setResForm({
                          ...resForm,
                          gender: e.target.value as "L" | "P",
                        })
                      }
                      className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                    >
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Agama
                    </label>
                    <select
                      value={resForm.religion}
                      onChange={(e) =>
                        setResForm({ ...resForm, religion: e.target.value })
                      }
                      className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                    >
                      <option value="Islam">Islam</option>
                      <option value="Kristen">Kristen</option>
                      <option value="Katolik">Katolik</option>
                      <option value="Hindu">Hindu</option>
                      <option value="Buddha">Buddha</option>
                      <option value="Konghucu">Konghucu</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Tempat Lahir
                    </label>
                    <input
                      type="text"
                      value={resForm.birthPlace}
                      onChange={(e) =>
                        setResForm({ ...resForm, birthPlace: e.target.value })
                      }
                      className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Tanggal Lahir
                    </label>
                    <input
                      type="date"
                      value={resForm.birthDate}
                      onChange={(e) =>
                        setResForm({ ...resForm, birthDate: e.target.value })
                      }
                      className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Pekerjaan
                    </label>
                    <input
                      type="text"
                      value={resForm.occupation}
                      onChange={(e) =>
                        setResForm({ ...resForm, occupation: e.target.value })
                      }
                      className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Pendidikan
                    </label>
                    <input
                      type="text"
                      value={resForm.education}
                      onChange={(e) =>
                        setResForm({ ...resForm, education: e.target.value })
                      }
                      className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Nomor HP (WhatsApp)
                  </label>
                  <input
                    type="tel"
                    placeholder="0812xxxxxxxx"
                    value={resForm.phone}
                    onChange={(e) =>
                      setResForm({ ...resForm, phone: e.target.value })
                    }
                    className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>

                <div className="flex flex-col justify-center gap-2 pt-2">
                  <label className="flex items-center gap-2 text-xs font-extrabold text-[#1E1B18] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resForm.hidePhoneInDirectory}
                      onChange={(e) =>
                        setResForm({
                          ...resForm,
                          hidePhoneInDirectory: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[#CE1F26]"
                    />
                    Sembunyikan No. HP di Buku Saku sesama warga
                  </label>

                  <label className="flex items-center gap-2 text-xs font-extrabold text-[#1E1B18] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resForm.createLoginAccount}
                      onChange={(e) =>
                        setResForm({
                          ...resForm,
                          createLoginAccount: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[#CE1F26]"
                    />
                    Sekaligus buatkan akun login warga (PIN: 123456)
                  </label>
                </div>
              </div>

              {resFormMsg && (
                <div
                  className={`rounded-xl px-4 py-2.5 text-sm font-bold border-2 ${
                    resFormMsg.type === "ok"
                      ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                      : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
                  }`}
                >
                  {resFormMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={savingRes}
                className="shoji-btn-primary min-h-[50px] px-6 rounded-2xl text-sm font-black disabled:opacity-60"
              >
                {savingRes ? "Menyimpan..." : "Simpan Data Warga"}
              </button>
            </form>
          </ShojiCard>

          {/* Form B: Tambah Master Rumah Baru */}
          <ShojiCard watermark watermarkSize="sm" className="p-5">
            <h2 className="text-lg font-black text-[#1E1B18] mb-3">
              2. Tambah Master Unit Rumah Baru
            </h2>
            <form onSubmit={handleCreateHouse} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Kode Blok
                  </label>
                  <input
                    type="text"
                    required
                    value={newHouseBlok}
                    onChange={(e) =>
                      setNewHouseBlok(e.target.value.toUpperCase())
                    }
                    placeholder="Mis. EK"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Nomor Rumah
                  </label>
                  <input
                    type="text"
                    required
                    value={newHouseNo}
                    onChange={(e) => setNewHouseNo(e.target.value)}
                    placeholder="Mis. 01"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Status Hunian
                  </label>
                  <select
                    value={newHouseStatus}
                    onChange={(e) =>
                      setNewHouseStatus(
                        e.target.value as "tetap" | "kontrak" | "kos" | "kosong"
                      )
                    }
                    className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold bg-white"
                  >
                    <option value="tetap">Tetap</option>
                    <option value="kontrak">Kontrak</option>
                    <option value="kos">Kos</option>
                    <option value="kosong">Kosong</option>
                  </select>
                </div>
              </div>

              {houseFormMsg && (
                <div
                  className={`rounded-xl px-4 py-2.5 text-sm font-bold border-2 ${
                    houseFormMsg.type === "ok"
                      ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                      : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
                  }`}
                >
                  {houseFormMsg.text}
                </div>
              )}

              <button
                type="submit"
                className="shoji-btn-primary min-h-[46px] px-6 rounded-2xl text-sm font-black"
              >
                Simpan Unit Rumah
              </button>
            </form>
          </ShojiCard>
        </div>
      )}

      {/* ======================================================
          CURVES BOTTOM SHEET: DETAIL RUMAH & ANGGOTA KELUARGA
         ====================================================== */}
      <AnimatePresence>
        {selectedHouse && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedHouse(null)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-2 sm:p-4"
          >
            <motion.div
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: "spring", damping: 26, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl max-h-[85dvh] overflow-y-auto bg-[#FFFBF7] rounded-[2rem] border-2 border-[#F0E4DB] p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-[#CE1F26]" />
                    <h2 className="text-xl font-black text-[#1E1B18]">
                      {selectedHouse.fullAddress}
                    </h2>
                  </div>
                  <p className="text-xs font-bold text-[#5C534B] mt-0.5">
                    RT {selectedHouse.rtNumber} Perumahan Shojiland
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedHouse(null)}
                  className="w-10 h-10 rounded-full bg-white border border-[#E6D5C8] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Status Hunian (bisa diubah langsung oleh Ketua RT / Sekretaris) */}
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border-2 border-[#F0E4DB] mb-4">
                <span className="text-xs font-extrabold text-[#5C534B]">
                  Status Hunian Rumah:
                </span>
                {canManage ? (
                  <select
                    value={selectedHouse.occupancyStatus}
                    onChange={(e) =>
                      handleUpdateHouseStatus(
                        selectedHouse.id,
                        e.target.value as
                          | "tetap"
                          | "kontrak"
                          | "kos"
                          | "kosong"
                      )
                    }
                    className="min-h-[38px] px-3 rounded-xl border-2 border-[#CE1F26] text-xs font-black text-[#CE1F26] bg-[#FFF4F2]"
                  >
                    <option value="tetap">Tetap</option>
                    <option value="kontrak">Kontrak</option>
                    <option value="kos">Kos</option>
                    <option value="kosong">Kosong</option>
                  </select>
                ) : (
                  <span
                    className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                      OCCUPANCY_STYLE[selectedHouse.occupancyStatus].badge
                    }`}
                  >
                    {OCCUPANCY_STYLE[selectedHouse.occupancyStatus].label}
                  </span>
                )}
              </div>

              {/* Daftar KK & Anggota */}
              {selectedHouse.households.length === 0 ? (
                <div className="rounded-2xl bg-white border-2 border-dashed border-[#E6D5C8] p-6 text-center">
                  <p className="text-sm font-black text-[#1E1B18]">
                    Rumah ini belum memiliki data Kartu Keluarga.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedHouse.households.map((hh) => (
                    <div
                      key={hh.id}
                      className="rounded-2xl bg-white border-2 border-[#F0E4DB] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F3E8E0]">
                        <div>
                          <p className="text-xs font-extrabold text-[#CE1F26]">
                            Kartu Keluarga (KK)
                          </p>
                          <p className="text-base font-black text-[#1E1B18]">
                            KK {hh.headOfFamilyName}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-[#5C534B] bg-[#FFF8F5] px-2.5 py-1 rounded-lg border border-[#EEDBD2]">
                          No. KK: {hh.noKkMasked}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {hh.residents.map((m) => {
                          const dec = decryptedMap[m.id];
                          const allowReveal =
                            canDecrypt || user.houseId === selectedHouse.id;
                          return (
                            <div
                              key={m.id}
                              className="p-3 rounded-xl bg-[#FFFBF7] border border-[#EFE2D8] space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-black text-[#1E1B18]">
                                  {m.fullName}{" "}
                                  <span className="text-xs font-bold text-[#5C534B]">
                                    ({m.gender})
                                  </span>
                                </p>
                                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#FDECEC] text-[#CE1F26]">
                                  {RELATION_LABEL[m.familyRelation] ??
                                    m.familyRelation}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs font-semibold text-[#5C534B]">
                                <span>
                                  NIK:{" "}
                                  <strong className="text-[#1E1B18]">
                                    {dec ? dec.nik : m.nikMasked}
                                  </strong>
                                </span>
                                {m.occupation && (
                                  <span>Pekerjaan: {m.occupation}</span>
                                )}
                                {m.birthDate && (
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="w-3.5 h-3.5" />
                                    {m.birthPlace ?? "Sidoarjo"},{" "}
                                    {new Date(m.birthDate).toLocaleDateString(
                                      "id-ID"
                                    )}
                                  </span>
                                )}
                                {m.phone && (
                                  <span className="inline-flex items-center gap-1 text-[#CE1F26] font-bold">
                                    <Phone className="w-3.5 h-3.5" /> {m.phone}
                                  </span>
                                )}
                              </div>

                              {dec && (
                                <p className="text-[11px] font-extrabold text-[#15803D] flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> No.
                                  KK Asli: {dec.noKk} (Tercatat di Audit Log)
                                </p>
                              )}

                              {allowReveal && (
                                <button
                                  type="button"
                                  onClick={() => handleDecrypt(m.id)}
                                  className="text-xs font-extrabold text-[#A6141B] inline-flex items-center gap-1 underline"
                                >
                                  {dec ? (
                                    <>
                                      <Lock className="w-3 h-3" /> Sembunyikan
                                      NIK/KK
                                    </>
                                  ) : (
                                    <>
                                      <Unlock className="w-3 h-3" /> Lihat NIK &
                                      No. KK Asli
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {canManage && (
                <button
                  type="button"
                  onClick={() => quickOpenAddMember(selectedHouse)}
                  className="shoji-btn-primary w-full min-h-[48px] rounded-2xl mt-4 text-sm font-black inline-flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  Tambah Anggota Keluarga di {selectedHouse.fullAddress}
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
