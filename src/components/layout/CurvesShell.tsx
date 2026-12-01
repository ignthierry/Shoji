"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Home,
  Wallet,
  FileText,
  Megaphone,
  Settings,
  Eye,
  PhoneCall,
  ShieldAlert,
  LogOut,
  X,
} from "lucide-react";
import { useElderlyMode } from "@/context/ElderlyModeContext";
import { ROLE_LABELS, type SessionUser } from "@/lib/roles";

interface CurvesShellProps {
  user: SessionUser;
  emergencyContacts: {
    securityPhone: string;
    rtPhone: string;
    rtHeadName: string;
  };
  children: React.ReactNode;
}

const EMERGENCY_STORAGE_KEY = "shoji_emergency_contacts_offline";

const NAV_ITEMS = [
  { href: "/", label: "Beranda", icon: Home },
  { href: "/iuran", label: "Iuran", icon: Wallet },
  { href: "/surat", label: "Surat", icon: FileText, featured: true },
  { href: "/info", label: "Info", icon: Megaphone },
  { href: "/pengaturan", label: "Akun", icon: Settings },
];

export function CurvesShell({
  user,
  emergencyContacts,
  children,
}: CurvesShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { elderlyMode, toggleElderlyMode, setElderlyModeLocal } =
    useElderlyMode();
  const [showEmergencySheet, setShowEmergencySheet] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [cachedEmergency, setCachedEmergency] = useState(emergencyContacts);

  const handleQuickLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  // Sinkronkan preferensi Mode Lansia dari database saat pertama masuk
  useEffect(() => {
    const localSaved = window.localStorage.getItem("shoji_elderly_mode");
    if (localSaved === null && user.elderlyMode) {
      setElderlyModeLocal(true);
    }
  }, [user.elderlyMode, setElderlyModeLocal]);

  // Simpan kontak darurat ke localStorage agar tetap tersedia secara offline (PWA)
  useEffect(() => {
    try {
      window.localStorage.setItem(
        EMERGENCY_STORAGE_KEY,
        JSON.stringify(emergencyContacts)
      );
      setCachedEmergency(emergencyContacts);
    } catch {
      const saved = window.localStorage.getItem(EMERGENCY_STORAGE_KEY);
      if (saved) setCachedEmergency(JSON.parse(saved));
    }
  }, [emergencyContacts]);

  return (
    <div className="min-h-dvh flex flex-col bg-[#FFFBF7] pb-32">
      {/* ======================================================
          CURVED TOP HEADER (Referensi Curves Mobile App Kit)
         ====================================================== */}
      <header className="sticky top-0 z-30">
        <div className="relative bg-gradient-to-br from-[#D9252D] via-[#CE1F26] to-[#A6141B] text-white rounded-b-[2.25rem] shadow-[0_12px_28px_-10px_rgba(166,20,27,0.45)] overflow-hidden">
          {/* Watermark kamon Shojiland lembut di latar header */}
          <img
            src="/images/brand/shojiland-crest.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute -right-8 -top-8 w-40 h-40 opacity-[0.12] brightness-0 invert"
          />

          <div className="relative z-10 max-w-3xl mx-auto px-5 pt-4 pb-5 flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white p-1.5 shadow-md shrink-0 flex items-center justify-center">
                <img
                  src="/images/brand/shojiland-crest.png"
                  alt="Logo Perumahan Shojiland"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-white/85 truncate">
                  RT 27 • Perumahan Shojiland
                </p>
                <p className="text-base font-extrabold leading-tight truncate">
                  {user.fullName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  <span className="inline-block text-[11px] font-bold bg-white/20 backdrop-blur-sm px-2 py-0.5 rounded-full">
                    {ROLE_LABELS[user.role]}
                  </span>
                  {user.houseAddress && (
                    <span className="inline-block text-[11px] font-bold bg-[#FFFBF7] text-[#A6141B] px-2 py-0.5 rounded-full">
                      {user.houseAddress}
                    </span>
                  )}
                </div>
              </div>
            </Link>

            <div className="flex items-center gap-2 shrink-0">
              {/* Tombol Darurat Satpam (Offline-First) */}
              <button
                type="button"
                onClick={() => setShowEmergencySheet(true)}
                aria-label="Kontak Darurat Satpam dan RT"
                className="min-h-[44px] min-w-[44px] px-3 rounded-2xl bg-white/18 hover:bg-white/28 border border-white/30 flex items-center justify-center gap-1.5 text-xs font-extrabold transition active:scale-95"
              >
                <ShieldAlert className="w-5 h-5" />
                <span className="hidden sm:inline">Darurat</span>
              </button>

              {/* Tombol Cepat Mode Lansia */}
              <button
                type="button"
                onClick={toggleElderlyMode}
                aria-pressed={elderlyMode}
                title="Perbesar teks & sederhanakan tampilan untuk lansia"
                className={`min-h-[44px] px-3 rounded-2xl border flex items-center gap-1.5 text-xs font-extrabold transition active:scale-95 ${
                  elderlyMode
                    ? "bg-[#FFFBF7] text-[#A6141B] border-white shadow-md"
                    : "bg-white/15 text-white border-white/30 hover:bg-white/25"
                }`}
              >
                <Eye className="w-4 h-4 shrink-0" />
                <span className="hidden xs:inline sm:inline">
                  {elderlyMode ? "Lansia: ON" : "Teks Besar"}
                </span>
              </button>

              {/* Tombol Keluar Cepat */}
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                aria-label="Keluar dari akun"
                title="Keluar akun"
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-2xl bg-black/18 hover:bg-black/28 border border-white/25 flex items-center justify-center gap-1 text-xs font-extrabold transition active:scale-95"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ======================================================
          KONTEN UTAMA
         ====================================================== */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-6">
        {children}
      </main>

      {/* ======================================================
          CURVED BOTTOM NAVIGATION BAR (Lifted Style ala Curves)
         ====================================================== */}
      <nav
        aria-label="Navigasi Utama"
        className="fixed bottom-0 inset-x-0 z-30 pointer-events-none"
      >
        <div className="max-w-3xl mx-auto px-4 pb-3.5">
          <div className="pointer-events-auto relative bg-white/96 backdrop-blur-md border-2 border-[#F0E4DB] rounded-[2.25rem] curves-bottom-bar px-3 py-2 grid grid-cols-5 items-end gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              if (item.featured) {
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="relative -mt-8 flex flex-col items-center justify-end pb-1 group"
                  >
                    <span
                      className={`w-14 h-14 rounded-full flex items-center justify-center border-4 border-[#FFFBF7] shadow-lg transition ${
                        isActive
                          ? "bg-[#A6141B] text-white scale-105"
                          : "bg-[#CE1F26] text-white group-hover:bg-[#B81920]"
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                    </span>
                    <span
                      className={`mt-1.5 text-xs font-extrabold leading-none ${
                        isActive ? "text-[#CE1F26]" : "text-[#5C534B]"
                      }`}
                    >
                      {item.label}
                    </span>
                  </Link>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`min-h-[54px] px-1.5 py-2 rounded-2xl flex flex-col items-center justify-center gap-1 transition ${
                    isActive
                      ? "bg-[#FDECEC] text-[#CE1F26]"
                      : "text-[#5C534B] hover:bg-[#FFF5F0]"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.6 : 2.1} />
                  <span className="text-xs font-extrabold leading-none">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      {/* ======================================================
          BOTTOM SHEET KONTAK DARURAT (Tersedia Offline)
         ====================================================== */}
      <AnimatePresence>
        {showEmergencySheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end justify-center p-3"
            onClick={() => setShowEmergencySheet(false)}
          >
            <motion.div
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: "spring", damping: 24, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-[2rem] border-2 border-[#F5D0CE] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#FDECEC] text-[#CE1F26] flex items-center justify-center">
                    <ShieldAlert className="w-7 h-7" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-[#1E1B18]">
                      Kontak Darurat RT 27
                    </h2>
                    <p className="text-xs font-semibold text-[#5C534B]">
                      Tersimpan di HP — bisa diakses walau sinyal lemah
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEmergencySheet(false)}
                  aria-label="Tutup"
                  className="w-10 h-10 rounded-full bg-[#FFF5F0] text-[#5C534B] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <a
                  href={`tel:${cachedEmergency.securityPhone}`}
                  className="shoji-btn-primary w-full min-h-[60px] rounded-2xl px-4 py-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-bold text-white/90">
                      Pos Satpam Perumahan Shojiland (24 Jam)
                    </p>
                    <p className="text-lg font-black tracking-wide">
                      {cachedEmergency.securityPhone}
                    </p>
                  </div>
                  <PhoneCall className="w-7 h-7 shrink-0" />
                </a>

                <a
                  href={`tel:${cachedEmergency.rtPhone}`}
                  className="w-full min-h-[58px] rounded-2xl px-4 py-3 bg-[#FFF4F2] border-2 border-[#F5D0CE] text-[#1E1B18] flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-bold text-[#5C534B]">
                      Ketua RT 27 ({cachedEmergency.rtHeadName})
                    </p>
                    <p className="text-base font-black">
                      {cachedEmergency.rtPhone}
                    </p>
                  </div>
                  <PhoneCall className="w-6 h-6 text-[#CE1F26] shrink-0" />
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ======================================================
          BOTTOM SHEET KONFIRMASI KELUAR (RAMAH LANSIA)
         ====================================================== */}
      <AnimatePresence>
        {showLogoutConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3"
            onClick={() => setShowLogoutConfirm(false)}
          >
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white rounded-[2rem] border-2 border-[#F0E4DB] p-6 shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-2xl bg-[#FDECEC] text-[#CE1F26] flex items-center justify-center shrink-0">
                  <LogOut className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#1E1B18]">
                    Keluar dari Akun?
                  </h2>
                  <p className="text-xs font-semibold text-[#5C534B]">
                    Anda sedang masuk sebagai {user.fullName}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-5">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(false)}
                  className="min-h-[50px] rounded-2xl border-2 border-[#E6D5C8] bg-[#FFFBF7] text-sm font-black text-[#1E1B18]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleQuickLogout}
                  className="shoji-btn-primary min-h-[50px] rounded-2xl text-sm font-black disabled:opacity-60"
                >
                  {loggingOut ? "Keluar..." : "Ya, Keluar"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
