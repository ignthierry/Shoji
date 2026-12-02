"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { UserRole } from "@prisma/client";
import {
  Eye,
  KeyRound,
  LogOut,
  Shield,
  UserPlus,
  RefreshCw,
  CheckCircle2,
  XCircle,
  ClipboardList,
  Building2,
  Save,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { useElderlyMode } from "@/context/ElderlyModeContext";
import { ROLE_LABELS, type SessionUser } from "@/lib/roles";

interface ManagedUserItem {
  id: number;
  fullName: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  houseAddress: string | null;
}

interface AuditLogItem {
  id: number;
  action: string;
  entityType: string;
  createdAt: string;
  userName: string;
}

interface RtSettingsData {
  rtNumber: string;
  rwNumber: string;
  housingName: string;
  kelurahan: string;
  kecamatan: string;
  city: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  securityPhone: string;
  rtPhone: string;
  rtHeadName: string;
  rwHeadName: string;
}

interface SettingsClientProps {
  user: SessionUser;
  canManageAccounts: boolean;
  canEditRtSettings: boolean;
  initialRtSettings: RtSettingsData | null;
  initialUsers: ManagedUserItem[];
  recentLogs: AuditLogItem[];
}

export function SettingsClient({
  user,
  canManageAccounts,
  canEditRtSettings,
  initialRtSettings,
  initialUsers,
  recentLogs,
}: SettingsClientProps) {
  const router = useRouter();
  const { elderlyMode, toggleElderlyMode } = useElderlyMode();

  // State Master Pengaturan RT 27
  const [rtForm, setRtForm] = useState<RtSettingsData>(
    initialRtSettings ?? {
      rtNumber: "27",
      rwNumber: "06",
      housingName: "Perumahan Shojiland",
      kelurahan: "Karangtanjung",
      kecamatan: "Candi",
      city: "Kabupaten Sidoarjo",
      bankName: "BCA",
      bankAccountNumber: "018-2727-0027",
      bankAccountHolder: "Kas RT 27 Shojiland",
      securityPhone: "081127002727",
      rtPhone: "081100000002",
      rtHeadName: "Bpk. Hendra Wijaya",
      rwHeadName: "Bpk. Bambang Sutrisno",
    }
  );
  const [rtSaving, setRtSaving] = useState(false);
  const [rtMsg, setRtMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const handleSaveRtSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setRtMsg(null);
    setRtSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rtForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setRtMsg({ type: "err", text: data.error ?? "Gagal menyimpan pengaturan." });
      } else {
        setRtMsg({
          type: "ok",
          text: "Data Master Pengaturan RT 27 berhasil disimpan!",
        });
        router.refresh();
      }
    } catch {
      setRtMsg({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setRtSaving(false);
    }
  };

  // State Ubah PIN
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinMsg, setPinMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [pinLoading, setPinLoading] = useState(false);

  // State Kelola Akun (Admin RW / Ketua RT / Sekretaris)
  const [users, setUsers] = useState<ManagedUserItem[]>(initialUsers);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAccountPin, setNewAccountPin] = useState("123456");
  const [newRole, setNewRole] = useState<UserRole>("warga");
  const [accountMsg, setAccountMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (newPin !== confirmPin) {
      setPinMsg({ type: "err", text: "Konfirmasi PIN baru tidak cocok." });
      return;
    }
    setPinLoading(true);
    try {
      const res = await fetch("/api/auth/change-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinMsg({ type: "err", text: data.error ?? "Gagal mengubah PIN." });
      } else {
        setPinMsg({ type: "ok", text: "PIN 6 digit Anda berhasil diperbarui!" });
        setCurrentPin("");
        setNewPin("");
        setConfirmPin("");
      }
    } catch {
      setPinMsg({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setPinLoading(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountMsg(null);
    setAccountLoading(true);
    try {
      const res = await fetch("/api/auth/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newName,
          phone: newPhone,
          pin: newAccountPin,
          role: newRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccountMsg({ type: "err", text: data.error ?? "Gagal membuat akun." });
      } else {
        setUsers((prev) => [
          ...prev,
          {
            id: data.user.id,
            fullName: data.user.fullName,
            phone: data.user.phone,
            role: data.user.role,
            isActive: data.user.isActive,
            lastLoginAt: null,
            houseAddress: null,
          },
        ]);
        setNewName("");
        setNewPhone("");
        setNewAccountPin("123456");
        setAccountMsg({
          type: "ok",
          text: `Akun ${data.user.fullName} berhasil dibuat!`,
        });
      }
    } catch {
      setAccountMsg({ type: "err", text: "Terjadi gangguan jaringan." });
    } finally {
      setAccountLoading(false);
    }
  };

  const handleResetPin = async (target: ManagedUserItem) => {
    const nextPin = window.prompt(
      `Masukkan PIN baru (6 angka) untuk ${target.fullName}:`,
      "123456"
    );
    if (!nextPin) return;
    if (!/^\d{6}$/.test(nextPin)) {
      alert("PIN harus terdiri dari tepat 6 angka.");
      return;
    }

    const res = await fetch("/api/auth/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: target.id, resetPin: nextPin }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error ?? "Gagal reset PIN.");
    } else {
      alert(`PIN ${target.fullName} berhasil direset ke ${nextPin}.`);
    }
  };

  const handleToggleActive = async (target: ManagedUserItem) => {
    const res = await fetch("/api/auth/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: target.id, isActive: !target.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error ?? "Gagal mengubah status akun.");
    } else {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id ? { ...u, isActive: data.user.isActive } : u
        )
      );
    }
  };

  const handleRejectPending = async (target: ManagedUserItem) => {
    const ok = window.confirm(
      `Tolak dan hapus pendaftaran atas nama ${target.fullName} (${target.houseAddress ?? target.phone})?`
    );
    if (!ok) return;
    const res = await fetch(`/api/auth/users?userId=${target.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
    } else {
      const data = await res.json();
      alert(data.error ?? "Gagal menolak pendaftaran.");
    }
  };

  const pendingRegistrations = users.filter(
    (u) => u.role === "warga" && !u.isActive && !u.lastLoginAt
  );

  return (
    <div className="space-y-5">
      {/* 1. Profil Saya & Mode Lansia */}
      <ShojiCard watermark watermarkSize="md">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#CE1F26]">
              Profil Pengguna
            </p>
            <h1 className="text-2xl font-black text-[#1E1B18] mt-0.5">
              {user.fullName}
            </h1>
            <p className="text-sm font-bold text-[#5C534B] mt-1">
              {user.phone} • {ROLE_LABELS[user.role]}
              {user.houseAddress ? ` • ${user.houseAddress}` : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[46px] px-4 rounded-2xl bg-[#FFF0F0] hover:bg-[#FEE2E2] border-2 border-[#F5C2C7] text-[#A6141B] text-sm font-extrabold flex items-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>

        <div className="mt-5 pt-4 border-t-2 border-[#F3E8E0] flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FDECEC] text-[#CE1F26] flex items-center justify-center shrink-0">
              <Eye className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black text-[#1E1B18]">
                Mode Lansia (Teks Besar & Kontras Tinggi)
              </h2>
              <p className="text-xs font-semibold text-[#5C534B]">
                Memperbesar ukuran tulisan, mempertegas kotak, dan mengurangi
                animasi agar nyaman dibaca.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleElderlyMode}
            aria-pressed={elderlyMode}
            className={`min-h-[46px] px-4 rounded-2xl text-sm font-black shrink-0 border-2 transition ${
              elderlyMode
                ? "bg-[#CE1F26] text-white border-[#991319]"
                : "bg-[#FFF8F5] text-[#1E1B18] border-[#E6D5C8]"
            }`}
          >
            {elderlyMode ? "AKTIF" : "NONAKTIF"}
          </button>
        </div>
      </ShojiCard>

      {/* 2. Ubah PIN 6 Digit */}
      <ShojiCard watermark watermarkSize="sm">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-[#FFF6E5] text-[#B45309] flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-[#1E1B18]">
              Ubah PIN Login (6 Angka)
            </h2>
            <p className="text-xs font-semibold text-[#5C534B]">
              Ganti PIN default Anda agar akun lebih aman
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePin} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                PIN Lama
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={currentPin}
                onChange={(e) =>
                  setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="6 angka"
                className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                PIN Baru
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={newPin}
                onChange={(e) =>
                  setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="6 angka baru"
                className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                Ulangi PIN Baru
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={confirmPin}
                onChange={(e) =>
                  setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="Ketik ulang"
                className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] font-bold"
              />
            </div>
          </div>

          {pinMsg && (
            <div
              className={`rounded-xl px-4 py-2.5 text-sm font-bold border-2 ${
                pinMsg.type === "ok"
                  ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                  : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
              }`}
            >
              {pinMsg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={pinLoading}
            className="shoji-btn-primary min-h-[48px] px-6 rounded-2xl text-sm font-black disabled:opacity-60"
          >
            {pinLoading ? "Menyimpan..." : "Simpan PIN Baru"}
          </button>
        </form>
      </ShojiCard>

      {/* 2.5 Master Pengaturan RT 27 (Khusus Ketua RT / Admin RW) */}
      {canEditRtSettings && (
        <ShojiCard watermark watermarkSize="md">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#1E1B18]">
                Data Master Profil RT 27 & Rekening Kas
              </h2>
              <p className="text-xs font-semibold text-[#5C534B]">
                Digunakan untuk kop surat pengantar, info pembayaran iuran, dan
                tombol darurat satpam
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveRtSettings} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                  Nama Perumahan
                </label>
                <input
                  type="text"
                  required
                  value={rtForm.housingName}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, housingName: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                    Nomor RT
                  </label>
                  <input
                    type="text"
                    required
                    value={rtForm.rtNumber}
                    onChange={(e) =>
                      setRtForm({ ...rtForm, rtNumber: e.target.value })
                    }
                    className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                    Nomor RW
                  </label>
                  <input
                    type="text"
                    required
                    value={rtForm.rwNumber}
                    onChange={(e) =>
                      setRtForm({ ...rtForm, rwNumber: e.target.value })
                    }
                    className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                  Nama Ketua RT 27
                </label>
                <input
                  type="text"
                  required
                  value={rtForm.rtHeadName}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, rtHeadName: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                  Nama Ketua RW
                </label>
                <input
                  type="text"
                  required
                  value={rtForm.rwHeadName}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, rwHeadName: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                  No. HP Darurat Pos Satpam
                </label>
                <input
                  type="tel"
                  required
                  value={rtForm.securityPhone}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, securityPhone: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                  No. HP Ketua RT
                </label>
                <input
                  type="tel"
                  required
                  value={rtForm.rtPhone}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, rtPhone: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                  Kelurahan / Desa
                </label>
                <input
                  type="text"
                  required
                  value={rtForm.kelurahan}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, kelurahan: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                  Kecamatan & Kota/Kab
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={rtForm.kecamatan}
                    onChange={(e) =>
                      setRtForm({ ...rtForm, kecamatan: e.target.value })
                    }
                    placeholder="Kecamatan"
                    className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                  <input
                    type="text"
                    required
                    value={rtForm.city}
                    onChange={(e) =>
                      setRtForm({ ...rtForm, city: e.target.value })
                    }
                    placeholder="Kota/Kab"
                    className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                  Bank & No. Rekening Kas RT
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={rtForm.bankName}
                    onChange={(e) =>
                      setRtForm({ ...rtForm, bankName: e.target.value })
                    }
                    placeholder="Bank"
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                  <input
                    type="text"
                    required
                    value={rtForm.bankAccountNumber}
                    onChange={(e) =>
                      setRtForm({
                        ...rtForm,
                        bankAccountNumber: e.target.value,
                      })
                    }
                    placeholder="No. Rekening"
                    className="col-span-2 min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1">
                  Atas Nama Rekening Kas
                </label>
                <input
                  type="text"
                  required
                  value={rtForm.bankAccountHolder}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, bankAccountHolder: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] text-sm font-bold"
                />
              </div>
            </div>

            {rtMsg && (
              <div
                className={`rounded-xl px-4 py-2.5 text-sm font-bold border-2 ${
                  rtMsg.type === "ok"
                    ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                    : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
                }`}
              >
                {rtMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={rtSaving}
              className="shoji-btn-primary min-h-[48px] px-6 rounded-2xl text-sm font-black inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {rtSaving ? "Menyimpan..." : "Simpan Master Pengaturan RT"}
            </button>
          </form>
        </ShojiCard>
      )}

      {/* 2.8 Antrean Validasi Pendaftaran Warga Mandiri */}
      {canManageAccounts && pendingRegistrations.length > 0 && (
        <ShojiCard watermark watermarkSize="sm" className="p-5 border-[#FCD34D] bg-[#FFFBEB] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="inline-block text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#CE1F26] text-white">
                Perlu Validasi RT ({pendingRegistrations.length})
              </span>
              <h2 className="text-lg font-black text-[#1E1B18] mt-1">
                Pendaftaran Warga Mandiri Baru
              </h2>
            </div>
          </div>

          <div className="space-y-3">
            {pendingRegistrations.map((u) => (
              <div
                key={u.id}
                className="p-4 rounded-2xl bg-white border-2 border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-base font-black text-[#1E1B18]">
                    {u.fullName}
                  </p>
                  <p className="text-xs font-bold text-[#5C534B]">
                    {u.houseAddress ?? "Alamat belum ditautkan"} • {u.phone}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(u)}
                    className="min-h-[42px] px-4 rounded-xl bg-[#16A34A] text-white text-xs font-black inline-flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Setujui & Aktifkan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectPending(u)}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5] text-xs font-black inline-flex items-center justify-center gap-1"
                  >
                    <XCircle className="w-4 h-4" /> Tolak
                  </button>
                </div>
              </div>
            ))}
          </div>
        </ShojiCard>
      )}

      {/* 3. Kelola Akun Pengguna (Khusus Admin RW, Ketua RT, Sekretaris) */}
      {canManageAccounts && (
        <ShojiCard watermark watermarkSize="md">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-10 h-10 rounded-2xl bg-[#FDECEC] text-[#CE1F26] flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#1E1B18]">
                Kelola Akun Warga & Pengurus
              </h2>
              <p className="text-xs font-semibold text-[#5C534B]">
                Daftarkan akun baru atau bantu reset PIN warga yang lupa
              </p>
            </div>
          </div>

          {/* Form Tambah Akun */}
          <form
            onSubmit={handleCreateAccount}
            className="p-4 rounded-2xl bg-[#FFF8F5] border-2 border-[#F0E0D6] space-y-3 mb-5"
          >
            <p className="text-sm font-black text-[#1E1B18] flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-[#CE1F26]" />
              Tambah Akun Baru
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Nama Lengkap (mis. Ibu Sri Wahyuni)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
              />
              <input
                type="tel"
                required
                placeholder="Nomor HP (08...)"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="PIN Awal (6 angka)"
                value={newAccountPin}
                onChange={(e) =>
                  setNewAccountPin(
                    e.target.value.replace(/\D/g, "").slice(0, 6)
                  )
                }
                className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
              >
                <option value="warga">Warga RT 27</option>
                {user.role !== "sekretaris" && (
                  <>
                    <option value="bendahara">Bendahara RT</option>
                    <option value="sekretaris">Sekretaris RT</option>
                    <option value="ketua_rt">Ketua RT 27</option>
                    <option value="admin_rw">Admin RW</option>
                  </>
                )}
              </select>
            </div>

            {accountMsg && (
              <div
                className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
                  accountMsg.type === "ok"
                    ? "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]"
                    : "bg-[#FFF0F0] border-[#FCA5A5] text-[#991B1B]"
                }`}
              >
                {accountMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={accountLoading}
              className="shoji-btn-primary min-h-[44px] px-5 rounded-xl text-sm font-black"
            >
              {accountLoading ? "Mendaftarkan..." : "Daftarkan Akun"}
            </button>
          </form>

          {/* Daftar Akun Terdaftar */}
          <div className="space-y-2.5">
            {users.map((u) => (
              <div
                key={u.id}
                className="p-3.5 rounded-2xl border-2 border-[#F0E4DB] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-sm text-[#1E1B18]">
                      {u.fullName}
                    </span>
                    <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#FDECEC] text-[#CE1F26]">
                      {ROLE_LABELS[u.role]}
                    </span>
                    {!u.isActive && (
                      <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-gray-200 text-gray-700">
                        Nonaktif
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-[#5C534B] mt-0.5">
                    {u.phone}
                    {u.houseAddress ? ` • ${u.houseAddress}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleResetPin(u)}
                    className="min-h-[38px] px-3 rounded-xl bg-[#FFF6E5] text-[#92400E] border border-[#FCD34D] text-xs font-extrabold flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Reset PIN
                  </button>
                  {u.id !== user.id && (
                    <button
                      type="button"
                      onClick={() => handleToggleActive(u)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-extrabold flex items-center gap-1 border ${
                        u.isActive
                          ? "bg-[#FFF0F0] text-[#991B1B] border-[#FCA5A5]"
                          : "bg-[#ECFDF3] text-[#166534] border-[#86EFAC]"
                      }`}
                    >
                      {u.isActive ? (
                        <>
                          <XCircle className="w-3.5 h-3.5" /> Nonaktifkan
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Aktifkan
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ShojiCard>
      )}

      {/* 4. Log Aktivitas Keamanan Terbaru */}
      {recentLogs.length > 0 && (
        <ShojiCard watermark={false}>
          <div className="flex items-center gap-2 mb-3">
            <ClipboardList className="w-5 h-5 text-[#CE1F26]" />
            <h2 className="text-base font-black text-[#1E1B18]">
              Log Aktivitas Keamanan Terbaru
            </h2>
          </div>
          <div className="divide-y divide-[#F0E4DB]">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-extrabold text-[#1E1B18]">
                    {log.action}
                  </span>
                  <span className="text-[#5C534B] font-semibold">
                    {" "}
                    • {log.userName} ({log.entityType})
                  </span>
                </div>
                <span className="text-[#5C534B] font-semibold shrink-0">
                  {new Date(log.createdAt).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
        </ShojiCard>
      )}
    </div>
  );
}
