"use client";

import React, { useMemo, useState } from "react";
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
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  UserCircle2,
  Users,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import {
  ConfirmDialog,
  ActionToast,
  type ConfirmDialogConfig,
  type ActionToastState,
} from "@/components/ui/ConfirmDialog";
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
  initialTab?: string | null;
  initialStatusFilter?: string | null;
}

type SettingsTab = "profil" | "akun" | "rt" | "log";
type StatusFilter = "semua" | "aktif" | "pending" | "nonaktif";
type RoleFilter = "semua" | "warga" | "pengurus";

const PAGE_SIZE = 10;
const BLOK_LIST = ["EA", "EB", "EC", "ED", "EE", "EF", "EG", "EH", "EI", "EJ"];

export function SettingsClient({
  user,
  canManageAccounts,
  canEditRtSettings,
  initialRtSettings,
  initialUsers,
  recentLogs,
  initialTab,
  initialStatusFilter,
}: SettingsClientProps) {
  const router = useRouter();
  const { elderlyMode, toggleElderlyMode } = useElderlyMode();

  // Tentukan tab awal berdasarkan query param (?tab=akun)
  const resolveInitialTab = (): SettingsTab => {
    if ((initialTab === "akun" || initialTab === "validasi") && canManageAccounts) {
      return "akun";
    }
    if (initialTab === "rt" && canEditRtSettings) return "rt";
    if (initialTab === "log" && recentLogs.length > 0) return "log";
    return "profil";
  };

  const [activeTab, setActiveTab] = useState<SettingsTab>(resolveInitialTab);
  const [confirmCfg, setConfirmCfg] = useState<ConfirmDialogConfig | null>(null);
  const [toast, setToast] = useState<ActionToastState | null>(null);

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
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAccountPin, setNewAccountPin] = useState("123456");
  const [newRole, setNewRole] = useState<UserRole>("warga");
  const [accountMsg, setAccountMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);

  // Filter & Paginasi Daftar Akun (skalabel untuk ratusan akun warga)
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("semua");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    initialStatusFilter === "pending" ||
      initialStatusFilter === "aktif" ||
      initialStatusFilter === "nonaktif"
      ? initialStatusFilter
      : "semua"
  );
  const [blokFilter, setBlokFilter] = useState<string>("semua");
  const [currentPage, setCurrentPage] = useState(1);

  const isPendingAccount = (u: ManagedUserItem) =>
    u.role === "warga" && !u.isActive && !u.lastLoginAt;

  const pendingRegistrations = useMemo(
    () => users.filter(isPendingAccount),
    [users]
  );

  const accountStats = useMemo(() => {
    let active = 0;
    let pending = 0;
    let inactive = 0;
    for (const u of users) {
      if (u.isActive) active += 1;
      else if (isPendingAccount(u)) pending += 1;
      else inactive += 1;
    }
    return { total: users.length, active, pending, inactive };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === "warga" && u.role !== "warga") return false;
      if (roleFilter === "pengurus" && u.role === "warga") return false;

      if (statusFilter === "aktif" && !u.isActive) return false;
      if (statusFilter === "pending" && !isPendingAccount(u)) return false;
      if (statusFilter === "nonaktif" && (u.isActive || isPendingAccount(u))) {
        return false;
      }

      if (blokFilter !== "semua") {
        const addr = (u.houseAddress ?? "").toUpperCase();
        if (!addr.includes(`BLOK ${blokFilter}`)) return false;
      }

      if (q) {
        const hay = `${u.fullName} ${u.phone} ${u.houseAddress ?? ""} ${
          ROLE_LABELS[u.role]
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [users, searchQuery, roleFilter, statusFilter, blokFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredUsers.slice(start, start + PAGE_SIZE);
  }, [filteredUsers, safePage]);

  const resetPage = () => setCurrentPage(1);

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
        setRtMsg({
          type: "err",
          text: data.error ?? "Gagal menyimpan pengaturan.",
        });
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
        setAccountMsg({
          type: "err",
          text: data.error ?? "Gagal membuat akun.",
        });
      } else {
        setUsers((prev) => [
          {
            id: data.user.id,
            fullName: data.user.fullName,
            phone: data.user.phone,
            role: data.user.role,
            isActive: data.user.isActive,
            lastLoginAt: null,
            houseAddress: null,
          },
          ...prev,
        ]);
        setNewName("");
        setNewPhone("");
        setNewAccountPin("123456");
        setAccountMsg({
          type: "ok",
          text: `Akun ${data.user.fullName} berhasil dibuat!`,
        });
        resetPage();
      }
    } catch {
      setAccountMsg({ type: "err", text: "Terjadi gangguan jaringan." });
    } finally {
      setAccountLoading(false);
    }
  };

  const handleResetPin = (target: ManagedUserItem) => {
    setConfirmCfg({
      title: "Reset PIN Akun Warga",
      description:
        "Masukkan PIN baru (6 angka) untuk mengganti PIN login akun ini.",
      detail: `${target.fullName} • ${target.phone}${
        target.houseAddress ? ` • ${target.houseAddress}` : ""
      }`,
      confirmLabel: "Simpan PIN Baru",
      variant: "warning",
      input: {
        label: "PIN Baru (6 Angka)",
        placeholder: "Contoh: 123456",
        defaultValue: "123456",
        inputMode: "numeric",
        maxLength: 6,
        required: true,
      },
      onConfirm: async (nextPin) => {
        const res = await fetch("/api/auth/users", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: target.id, resetPin: nextPin }),
        });
        const data = await res.json();
        if (!res.ok) {
          setToast({
            type: "error",
            title: "Gagal Reset PIN",
            message: data.error ?? "Terjadi kesalahan saat mereset PIN.",
          });
        } else {
          setToast({
            type: "success",
            title: "PIN Berhasil Direset",
            message: `PIN untuk ${target.fullName} telah diperbarui ke ${nextPin}.`,
          });
        }
      },
    });
  };

  const handleToggleActive = (target: ManagedUserItem) => {
    const isPending = isPendingAccount(target);
    const willActivate = !target.isActive;

    setConfirmCfg({
      title: isPending
        ? "Setujui & Aktifkan Akun Warga?"
        : willActivate
        ? "Aktifkan Kembali Akun?"
        : "Nonaktifkan Akun Ini?",
      description: isPending
        ? "Pastikan nama dan blok rumah sesuai dengan warga RT 27 sebelum mengaktifkan akun."
        : willActivate
        ? "Akun ini akan dapat kembali login dan menggunakan layanan RT 27."
        : "Akun yang dinonaktifkan tidak dapat login hingga diaktifkan kembali oleh pengurus.",
      detail: `${target.fullName} (${ROLE_LABELS[target.role]}) • ${target.phone}${
        target.houseAddress ? ` • ${target.houseAddress}` : ""
      }`,
      confirmLabel: isPending
        ? "Ya, Setujui & Aktifkan"
        : willActivate
        ? "Ya, Aktifkan"
        : "Ya, Nonaktifkan",
      variant: willActivate ? "approve" : "danger",
      onConfirm: async () => {
        const res = await fetch("/api/auth/users", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: target.id, isActive: willActivate }),
        });
        const data = await res.json();
        if (!res.ok) {
          setToast({
            type: "error",
            title: "Gagal Mengubah Status Akun",
            message: data.error ?? "Terjadi kesalahan saat memperbarui akun.",
          });
        } else {
          setUsers((prev) =>
            prev.map((u) =>
              u.id === target.id ? { ...u, isActive: data.user.isActive } : u
            )
          );
          setToast({
            type: willActivate ? "success" : "rejected",
            title: isPending
              ? "Akun Warga Berhasil Disetujui!"
              : willActivate
              ? "Akun Berhasil Diaktifkan"
              : "Akun Berhasil Dinonaktifkan",
            message: `${target.fullName}${
              target.houseAddress ? ` (${target.houseAddress})` : ""
            } ${
              willActivate
                ? "sekarang sudah dapat login ke aplikasi RT 27."
                : "telah dinonaktifkan."
            }`,
          });
          router.refresh();
        }
      },
    });
  };

  const handleRejectPending = (target: ManagedUserItem) => {
    setConfirmCfg({
      title: "Tolak Pendaftaran Warga?",
      description:
        "Data pendaftaran akun ini akan ditolak dan dihapus dari antrean aktivasi RT 27.",
      detail: `${target.fullName} • ${
        target.houseAddress ?? "Alamat belum ditautkan"
      } • ${target.phone}`,
      confirmLabel: "Ya, Tolak & Hapus",
      variant: "danger",
      onConfirm: async () => {
        const res = await fetch(`/api/auth/users?userId=${target.id}`, {
          method: "DELETE",
        });
        if (res.ok) {
          setUsers((prev) => prev.filter((u) => u.id !== target.id));
          setToast({
            type: "rejected",
            title: "Pendaftaran Berhasil Ditolak",
            message: `Pengajuan akun atas nama ${target.fullName} telah dihapus dari antrean.`,
          });
          router.refresh();
        } else {
          const data = await res.json();
          setToast({
            type: "error",
            title: "Gagal Menolak Pendaftaran",
            message: data.error ?? "Terjadi kesalahan saat menghapus antrean.",
          });
        }
      },
    });
  };

  // Susun daftar tab secara dinamis & simetris
  const tabs: Array<{
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [{ id: "profil", label: "Profil & PIN", icon: UserCircle2 }];

  if (canManageAccounts) {
    tabs.push({
      id: "akun",
      label: "Kelola Akun",
      icon: Users,
      badge: pendingRegistrations.length > 0 ? pendingRegistrations.length : undefined,
    });
  }
  if (canEditRtSettings) {
    tabs.push({
      id: "rt",
      label: "Profil RT 27",
      icon: Building2,
    });
  }
  if (recentLogs.length > 0) {
    tabs.push({
      id: "log",
      label: "Log Keamanan",
      icon: ClipboardList,
    });
  }

  const tabGridClass =
    tabs.length === 4
      ? "grid-cols-2 sm:grid-cols-4"
      : tabs.length === 3
      ? "grid-cols-3"
      : "grid-cols-2";

  return (
    <div className="space-y-5">
      <ActionToast toast={toast} onClose={() => setToast(null)} />
      <ConfirmDialog config={confirmCfg} onClose={() => setConfirmCfg(null)} />
      {/* Header Ringkas Profil Akun Aktif */}
      <ShojiCard watermark watermarkSize="md" className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-wider text-[#CE1F26]">
              Pengaturan Akun & Sistem
            </p>
            <h1 className="text-xl sm:text-2xl font-black text-[#1E1B18] mt-0.5 truncate">
              {user.fullName}
            </h1>
            <p className="text-xs sm:text-sm font-bold text-[#5C534B] mt-1">
              {user.phone} • {ROLE_LABELS[user.role]}
              {user.houseAddress ? ` • ${user.houseAddress}` : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full sm:w-auto min-h-[46px] px-5 rounded-2xl bg-[#FFF0F0] hover:bg-[#FEE2E2] border-2 border-[#F5C2C7] text-[#A6141B] text-sm font-black inline-flex items-center justify-center gap-2 transition shrink-0"
          >
            <LogOut className="w-4 h-4" />
            Keluar Akun
          </button>
        </div>
      </ShojiCard>

      {/* Navigasi Tab Simetris (Curves Pill Tabs) */}
      {tabs.length > 1 && (
        <div className={`grid ${tabGridClass} gap-2.5`}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-black border-2 transition flex items-center justify-center gap-2 ${
                  isActive
                    ? "bg-[#CE1F26] text-white border-[#991319] shadow-md"
                    : "bg-white text-[#1E1B18] border-[#E8D8CC] hover:border-[#CE1F26]/50"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`text-[11px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                      isActive
                        ? "bg-white text-[#CE1F26]"
                        : "bg-[#FEF3C7] text-[#B45309]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 1: PROFIL, MODE LANSIA & UBAH PIN                        */}
      {/* ============================================================ */}
      {activeTab === "profil" && (
        <div className="space-y-5">
          {/* Kartu Mode Lansia */}
          <ShojiCard watermark watermarkSize="sm" className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#FDECEC] text-[#CE1F26] flex items-center justify-center shrink-0">
                  <Eye className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-black text-[#1E1B18]">
                    Mode Lansia (Teks Besar & Kontras Tinggi)
                  </h2>
                  <p className="text-xs font-semibold text-[#5C534B] mt-0.5 leading-relaxed">
                    Memperbesar ukuran tulisan, mempertegas batas kotak, dan
                    mengurangi animasi agar nyaman dibaca.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleElderlyMode}
                aria-pressed={elderlyMode}
                className={`w-full sm:w-auto min-h-[46px] px-5 rounded-2xl text-sm font-black shrink-0 border-2 transition ${
                  elderlyMode
                    ? "bg-[#CE1F26] text-white border-[#991319]"
                    : "bg-[#FFF8F5] text-[#1E1B18] border-[#E6D5C8]"
                }`}
              >
                {elderlyMode ? "AKTIF" : "NONAKTIF"}
              </button>
            </div>
          </ShojiCard>

          {/* Kartu Ubah PIN 6 Digit */}
          <ShojiCard watermark watermarkSize="sm" className="p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#FFF6E5] text-[#B45309] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-[#1E1B18]">
                  Ubah PIN Login (6 Angka)
                </h2>
                <p className="text-xs font-semibold text-[#5C534B]">
                  Ganti PIN default Anda secara berkala agar akun lebih aman
                </p>
              </div>
            </div>

            <form onSubmit={handleChangePin} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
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
                    className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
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
                    className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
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
                    className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white font-bold"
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
                className="w-full sm:w-auto shoji-btn-primary min-h-[48px] px-6 rounded-2xl text-sm font-black disabled:opacity-60"
              >
                {pinLoading ? "Menyimpan..." : "Simpan PIN Baru"}
              </button>
            </form>
          </ShojiCard>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: KELOLA AKUN (SIMETRIS, FILTER, PENCARIAN, PAGINASI)   */}
      {/* ============================================================ */}
      {activeTab === "akun" && canManageAccounts && (
        <div className="space-y-5">
          {/* Ringkasan Statistik Akun 4 Kotak Simetris (Klik untuk Filter) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                key: "semua" as StatusFilter,
                label: "Total Akun",
                value: accountStats.total,
                cls: "bg-white border-[#E6D5C8] text-[#1E1B18]",
              },
              {
                key: "aktif" as StatusFilter,
                label: "Akun Aktif",
                value: accountStats.active,
                cls: "bg-[#ECFDF3] border-[#86EFAC] text-[#166534]",
              },
              {
                key: "pending" as StatusFilter,
                label: "Perlu Aktivasi",
                value: accountStats.pending,
                cls: "bg-[#FFFBEB] border-[#FCD34D] text-[#B45309]",
              },
              {
                key: "nonaktif" as StatusFilter,
                label: "Nonaktif",
                value: accountStats.inactive,
                cls: "bg-[#F5F5F4] border-[#D6D3D1] text-[#57534E]",
              },
            ].map((stat) => {
              const selected = statusFilter === stat.key;
              return (
                <button
                  key={stat.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(stat.key);
                    resetPage();
                  }}
                  className={`p-3.5 rounded-2xl border-2 text-left transition ${
                    stat.cls
                  } ${
                    selected
                      ? "ring-2 ring-[#CE1F26] ring-offset-1 shadow-sm"
                      : "opacity-90 hover:opacity-100"
                  }`}
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-wide opacity-80">
                    {stat.label}
                  </p>
                  <p className="text-2xl font-black mt-1">{stat.value}</p>
                </button>
              );
            })}
          </div>

          {/* Antrean Validasi Pendaftaran Warga Mandiri (Hanya Muncul Jika Ada) */}
          {pendingRegistrations.length > 0 && (
            <ShojiCard
              watermark={false}
              className="p-5 border-[#FCD34D] bg-[#FFFBEB] space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="inline-block text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#CE1F26] text-white">
                    Perlu Validasi RT ({pendingRegistrations.length})
                  </span>
                  <h2 className="text-base sm:text-lg font-black text-[#1E1B18] mt-1">
                    Pendaftaran Warga Mandiri Baru
                  </h2>
                </div>
              </div>

              <div className="space-y-2.5">
                {pendingRegistrations.map((u) => (
                  <div
                    key={u.id}
                    className="p-3.5 rounded-2xl bg-white border-2 border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm sm:text-base font-black text-[#1E1B18] truncate">
                        {u.fullName}
                      </p>
                      <p className="text-xs font-bold text-[#5C534B] truncate">
                        {u.houseAddress ?? "Alamat belum ditautkan"} • {u.phone}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:w-auto shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectPending(u)}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] border border-[#FCA5A5] text-xs font-black inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <XCircle className="w-4 h-4" /> Tolak
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </ShojiCard>
          )}

          {/* Kartu Utama Daftar Akun & Tambah Akun Collapsible */}
          <ShojiCard watermark watermarkSize="md" className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#FDECEC] text-[#CE1F26] flex items-center justify-center shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#1E1B18]">
                    Daftar Akun Warga & Pengurus
                  </h2>
                  <p className="text-xs font-semibold text-[#5C534B]">
                    Cari, filter blok/status, reset PIN, atau tambah akun baru
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="w-full sm:w-auto min-h-[44px] px-4 rounded-xl bg-[#CE1F26] hover:bg-[#B3191F] text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 transition shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                Tambah Akun
                {showAddForm ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Form Tambah Akun (Collapsible agar tidak makan tempat) */}
            {showAddForm && (
              <form
                onSubmit={handleCreateAccount}
                className="p-4 rounded-2xl bg-[#FFF8F5] border-2 border-[#F0E0D6] space-y-3"
              >
                <p className="text-sm font-black text-[#1E1B18] flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-[#CE1F26]" />
                  Buat Akun Manual (Langsung Aktif)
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
                        <option value="admin_rw">Admin RW 06</option>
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

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={accountLoading}
                    className="w-full sm:w-auto shoji-btn-primary min-h-[44px] px-5 rounded-xl text-sm font-black"
                  >
                    {accountLoading ? "Mendaftarkan..." : "Simpan Akun Baru"}
                  </button>
                </div>
              </form>
            )}

            {/* Toolbar Pencarian & Filter Simetris */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#CE1F26] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    resetPage();
                  }}
                  placeholder="Cari nama warga, nomor HP, atau Blok EA–EJ..."
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value as RoleFilter);
                    resetPage();
                  }}
                  className="min-h-[44px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-xs sm:text-sm font-bold"
                >
                  <option value="semua">Semua Peran</option>
                  <option value="warga">Warga RT 27</option>
                  <option value="pengurus">Pengurus RT / RW</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as StatusFilter);
                    resetPage();
                  }}
                  className="min-h-[44px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-xs sm:text-sm font-bold"
                >
                  <option value="semua">Semua Status</option>
                  <option value="aktif">Aktif</option>
                  <option value="pending">Menunggu Aktivasi</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>

                <select
                  value={blokFilter}
                  onChange={(e) => {
                    setBlokFilter(e.target.value);
                    resetPage();
                  }}
                  className="min-h-[44px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-xs sm:text-sm font-bold"
                >
                  <option value="semua">Semua Blok (EA–EJ)</option>
                  {BLOK_LIST.map((b) => (
                    <option key={b} value={b}>
                      Blok {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Info Jumlah Hasil */}
            <div className="flex items-center justify-between text-xs font-bold text-[#5C534B] pt-1">
              <span>
                Menampilkan{" "}
                <strong className="text-[#1E1B18]">
                  {filteredUsers.length === 0
                    ? 0
                    : (safePage - 1) * PAGE_SIZE + 1}
                  –{Math.min(safePage * PAGE_SIZE, filteredUsers.length)}
                </strong>{" "}
                dari <strong className="text-[#1E1B18]">{filteredUsers.length}</strong>{" "}
                akun
              </span>
              {(searchQuery ||
                roleFilter !== "semua" ||
                statusFilter !== "semua" ||
                blokFilter !== "semua") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setRoleFilter("semua");
                    setStatusFilter("semua");
                    setBlokFilter("semua");
                    resetPage();
                  }}
                  className="text-[#CE1F26] font-extrabold hover:underline"
                >
                  Reset Filter
                </button>
              )}
            </div>

            {/* Daftar Akun Terpaginasi (Maks 10 per Halaman) */}
            {paginatedUsers.length === 0 ? (
              <div className="p-8 rounded-2xl border-2 border-dashed border-[#E6D5C8] text-center text-sm font-bold text-[#5C534B]">
                Tidak ada akun yang cocok dengan filter pencarian.
              </div>
            ) : (
              <div className="space-y-2.5">
                {paginatedUsers.map((u) => {
                  const pending = isPendingAccount(u);
                  return (
                    <div
                      key={u.id}
                      className="p-3.5 rounded-2xl border-2 border-[#F0E4DB] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-sm text-[#1E1B18]">
                            {u.fullName}
                          </span>
                          <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#FDECEC] text-[#CE1F26]">
                            {ROLE_LABELS[u.role]}
                          </span>
                          {pending ? (
                            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309]">
                              Menunggu Aktivasi
                            </span>
                          ) : !u.isActive ? (
                            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#E7E5E4] text-[#57534E]">
                              Nonaktif
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs font-bold text-[#5C534B] mt-1 truncate">
                          {u.phone}
                          {u.houseAddress ? ` • ${u.houseAddress}` : ""}
                        </p>
                      </div>

                      <div
                        className={`grid ${
                          u.id !== user.id ? "grid-cols-2" : "grid-cols-1"
                        } sm:flex items-center gap-2 shrink-0`}
                      >
                        <button
                          type="button"
                          onClick={() => handleResetPin(u)}
                          className="min-h-[40px] px-3 rounded-xl bg-[#FFF6E5] hover:bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> Reset PIN
                        </button>
                        {u.id !== user.id && (
                          <button
                            type="button"
                            onClick={() => handleToggleActive(u)}
                            className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border transition ${
                              u.isActive
                                ? "bg-[#FFF0F0] hover:bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]"
                                : "bg-[#ECFDF3] hover:bg-[#DCFCE7] text-[#166534] border-[#86EFAC]"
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
                  );
                })}
              </div>
            )}

            {/* Kontrol Paginasi Simetris */}
            {totalPages > 1 && (
              <div className="pt-2 flex items-center justify-between gap-3 border-t-2 border-[#F5EBE3]">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="min-h-[42px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-xs sm:text-sm font-black text-[#1E1B18] inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" /> Sebelumnya
                </button>

                <span className="text-xs sm:text-sm font-black text-[#5C534B]">
                  Halaman {safePage} / {totalPages}
                </span>

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  className="min-h-[42px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-xs sm:text-sm font-black text-[#1E1B18] inline-flex items-center gap-1 disabled:opacity-40"
                >
                  Berikutnya <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </ShojiCard>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: DATA MASTER PROFIL RT 27 & REKENING KAS               */}
      {/* ============================================================ */}
      {activeTab === "rt" && canEditRtSettings && (
        <ShojiCard watermark watermarkSize="md" className="p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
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

          <form onSubmit={handleSaveRtSettings} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                  Nama Perumahan
                </label>
                <input
                  type="text"
                  required
                  value={rtForm.housingName}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, housingName: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                    Nomor RT
                  </label>
                  <input
                    type="text"
                    required
                    value={rtForm.rtNumber}
                    onChange={(e) =>
                      setRtForm({ ...rtForm, rtNumber: e.target.value })
                    }
                    className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                    Nomor RW
                  </label>
                  <input
                    type="text"
                    required
                    value={rtForm.rwNumber}
                    onChange={(e) =>
                      setRtForm({ ...rtForm, rwNumber: e.target.value })
                    }
                    className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                  Nama Ketua RT 27
                </label>
                <input
                  type="text"
                  required
                  value={rtForm.rtHeadName}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, rtHeadName: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                  Nama Ketua RW 06
                </label>
                <input
                  type="text"
                  required
                  value={rtForm.rwHeadName}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, rwHeadName: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                  No. HP Darurat Pos Satpam
                </label>
                <input
                  type="tel"
                  required
                  value={rtForm.securityPhone}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, securityPhone: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                  No. HP Ketua RT
                </label>
                <input
                  type="tel"
                  required
                  value={rtForm.rtPhone}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, rtPhone: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                  Kelurahan / Desa
                </label>
                <input
                  type="text"
                  required
                  value={rtForm.kelurahan}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, kelurahan: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                  Kecamatan & Kota/Kab
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={rtForm.kecamatan}
                    onChange={(e) =>
                      setRtForm({ ...rtForm, kecamatan: e.target.value })
                    }
                    placeholder="Kecamatan"
                    className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                  />
                  <input
                    type="text"
                    required
                    value={rtForm.city}
                    onChange={(e) =>
                      setRtForm({ ...rtForm, city: e.target.value })
                    }
                    placeholder="Kota/Kab"
                    className="w-full min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                  Bank & No. Rekening Kas RT
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    value={rtForm.bankName}
                    onChange={(e) =>
                      setRtForm({ ...rtForm, bankName: e.target.value })
                    }
                    placeholder="Bank"
                    className="min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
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
                    className="col-span-2 min-h-[46px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1E1B18] mb-1.5">
                  Atas Nama Rekening Kas
                </label>
                <input
                  type="text"
                  required
                  value={rtForm.bankAccountHolder}
                  onChange={(e) =>
                    setRtForm({ ...rtForm, bankAccountHolder: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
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
              className="w-full sm:w-auto shoji-btn-primary min-h-[48px] px-6 rounded-2xl text-sm font-black inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {rtSaving ? "Menyimpan..." : "Simpan Master Pengaturan RT"}
            </button>
          </form>
        </ShojiCard>
      )}

      {/* ============================================================ */}
      {/* TAB 4: LOG AKTIVITAS KEAMANAN                                */}
      {/* ============================================================ */}
      {activeTab === "log" && recentLogs.length > 0 && (
        <ShojiCard watermark={false} className="p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FDECEC] text-[#CE1F26] flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#1E1B18]">
                Log Aktivitas Keamanan Terbaru
              </h2>
              <p className="text-xs font-semibold text-[#5C534B]">
                10 aktivitas sistem & perubahan data terakhir
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#F0E4DB]">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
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
