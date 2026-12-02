"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  MessageCircle,
  Moon,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Sun,
  Trees,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { useElderlyMode } from "@/context/ElderlyModeContext";

interface GuardInfo {
  guardName: string;
  phone: string;
}

interface CleaningInfo {
  areaLabel: string;
  officerName: string;
  dateLabel: string;
  notes: string | null;
}

interface ClusterEScheduleCardProps {
  todayPagi: GuardInfo | null;
  todayMalam: GuardInfo | null;
  nextCleaning: CleaningInfo | null;
  isNightNow: boolean;
}

function toWaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  return digits;
}

export function ClusterEScheduleCard({
  todayPagi,
  todayMalam,
  nextCleaning,
  isNightNow,
}: ClusterEScheduleCardProps) {
  const { elderlyMode } = useElderlyMode();
  const [expanded, setExpanded] = useState<"pagi" | "malam" | "bersih" | null>(
    isNightNow ? "malam" : "pagi"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const toggle = (key: "pagi" | "malam" | "bersih") => {
    setExpanded((prev) => (prev === key ? null : key));
  };

  return (
    <ShojiCard watermark watermarkSize="md" className="p-5 sm:p-6 space-y-4">
      {/* Header Kartu */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FDECEC] text-[#CE1F26] flex items-center justify-center shrink-0 shadow-sm">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#CE1F26]">
              Schedule Cluster E • Hari Ini
            </p>
            <h2 className="text-base sm:text-lg font-black text-[#1E1B18] leading-snug">
              Satpam Siaga & Kebersihan
            </h2>
          </div>
        </div>

        <Link
          href="/keamanan"
          className="min-h-[36px] px-3 rounded-xl bg-[#FFF4F2] border border-[#F5D0CE] text-xs font-extrabold text-[#CE1F26] inline-flex items-center gap-1 shrink-0 hover:bg-[#FDECEC] transition"
        >
          Lengkap <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 3 Sub-Card Interaktif Bertema Visual Khas */}
      <div className="space-y-3">
        {/* 1. SHIFT PAGI — Tema Matahari Pagi Hangat */}
        {todayPagi && (
          <motion.div
            whileHover={elderlyMode ? undefined : { y: -2 }}
            className="relative overflow-hidden rounded-2xl border-2 border-[#FDE68A] bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7]/70 to-[#ECFDF5] p-4 shadow-sm cursor-pointer transition"
            onClick={() => toggle("pagi")}
          >
            {/* Dekorasi matahari halus di latar kanan */}
            <motion.div
              aria-hidden="true"
              animate={elderlyMode ? undefined : { rotate: 360 }}
              transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
              className="pointer-events-none absolute -right-5 -top-5 text-[#F59E0B]/20"
            >
              <Sun className="w-24 h-24" />
            </motion.div>

            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#EA580C] text-white flex items-center justify-center shrink-0 shadow-md">
                  <Sun className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-black uppercase tracking-wide text-[#92400E]">
                      Shift Pagi • 07.00–19.00
                    </span>
                    {!isNightNow && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-[#16A34A] text-white">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        SIAGA
                      </span>
                    )}
                  </div>
                  <p className="text-base font-black text-[#1E1B18] truncate mt-0.5">
                    {todayPagi.guardName}
                  </p>
                  <p className="text-xs font-bold text-[#78350F]">
                    {todayPagi.phone}
                  </p>
                </div>
              </div>

              <a
                href={`tel:${todayPagi.phone.replace(/\D/g, "")}`}
                onClick={(e) => e.stopPropagation()}
                aria-label={`Telepon ${todayPagi.guardName}`}
                className="w-11 h-11 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white flex items-center justify-center shrink-0 shadow-md active:scale-95 transition"
              >
                <PhoneCall className="w-5 h-5" />
              </a>
            </div>

            <AnimatePresence>
              {expanded === "pagi" && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="relative z-10 overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mt-3 pt-3 border-t border-[#FCD34D]/60 grid grid-cols-3 gap-2">
                    <a
                      href={`tel:${todayPagi.phone.replace(/\D/g, "")}`}
                      className="min-h-[38px] rounded-xl bg-[#16A34A] text-white text-xs font-black inline-flex items-center justify-center gap-1"
                    >
                      <PhoneCall className="w-3.5 h-3.5" /> Telepon
                    </a>
                    <a
                      href={`https://wa.me/${toWaPhone(todayPagi.phone)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] rounded-xl bg-white border border-[#86EFAC] text-[#15803D] text-xs font-black inline-flex items-center justify-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WA
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy("pagi", todayPagi.phone)}
                      className="min-h-[38px] rounded-xl bg-white border border-[#FCD34D] text-[#92400E] text-xs font-black inline-flex items-center justify-center gap-1"
                    >
                      {copiedKey === "pagi" ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Disalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Salin
                        </>
                      )}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* 2. SHIFT MALAM — Tema Malam Berbintang Elegan */}
        {todayMalam && (
          <motion.div
            whileHover={elderlyMode ? undefined : { y: -2 }}
            className="relative overflow-hidden rounded-2xl border-2 border-[#334155] bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#1E293B] text-white p-4 shadow-md cursor-pointer transition"
            onClick={() => toggle("malam")}
          >
            {/* Dekorasi bulan & bintang halus */}
            <motion.div
              aria-hidden="true"
              animate={elderlyMode ? undefined : { opacity: [0.18, 0.35, 0.18] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className="pointer-events-none absolute -right-4 -top-4 text-[#93C5FD]"
            >
              <Moon className="w-24 h-24" />
            </motion.div>
            <Sparkles
              aria-hidden="true"
              className="pointer-events-none absolute right-20 top-3 w-5 h-5 text-[#FDE047]/40"
            />

            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 text-[#FDE047] flex items-center justify-center shrink-0">
                  <Moon className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-black uppercase tracking-wide text-[#BFDBFE]">
                      Shift Malam • 19.00–07.00
                    </span>
                    {isNightNow && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-[#22C55E] text-white">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        SIAGA
                      </span>
                    )}
                  </div>
                  <p className="text-base font-black text-white truncate mt-0.5">
                    {todayMalam.guardName}
                  </p>
                  <p className="text-xs font-bold text-[#CBD5E1]">
                    {todayMalam.phone}
                  </p>
                </div>
              </div>

              <a
                href={`tel:${todayMalam.phone.replace(/\D/g, "")}`}
                onClick={(e) => e.stopPropagation()}
                aria-label={`Telepon ${todayMalam.guardName}`}
                className="w-11 h-11 rounded-2xl bg-[#3B82F6] hover:bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-md active:scale-95 transition"
              >
                <PhoneCall className="w-5 h-5" />
              </a>
            </div>

            <AnimatePresence>
              {expanded === "malam" && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="relative z-10 overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mt-3 pt-3 border-t border-white/15 grid grid-cols-3 gap-2">
                    <a
                      href={`tel:${todayMalam.phone.replace(/\D/g, "")}`}
                      className="min-h-[38px] rounded-xl bg-[#3B82F6] text-white text-xs font-black inline-flex items-center justify-center gap-1"
                    >
                      <PhoneCall className="w-3.5 h-3.5" /> Telepon
                    </a>
                    <a
                      href={`https://wa.me/${toWaPhone(todayMalam.phone)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] rounded-xl bg-white/15 border border-white/25 text-white text-xs font-black inline-flex items-center justify-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WA
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy("malam", todayMalam.phone)}
                      className="min-h-[38px] rounded-xl bg-white/15 border border-white/25 text-white text-xs font-black inline-flex items-center justify-center gap-1"
                    >
                      {copiedKey === "malam" ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Disalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Salin
                        </>
                      )}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* 3. KEBERSIHAN TERDEKAT — Tema Taman Hijau Segar */}
        {nextCleaning && (
          <motion.div
            whileHover={elderlyMode ? undefined : { y: -2 }}
            className="relative overflow-hidden rounded-2xl border-2 border-[#BBF7D0] bg-gradient-to-br from-[#F0FDF4] via-[#ECFDF5] to-[#FFF7ED] p-4 shadow-sm cursor-pointer transition"
            onClick={() => toggle("bersih")}
          >
            {/* Dekorasi taman di latar */}
            <Trees
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 -bottom-3 w-24 h-24 text-[#16A34A]/12"
            />

            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#16A34A] to-[#059669] text-white flex items-center justify-center shrink-0 shadow-md">
                  <Trees className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-wide text-[#15803D]">
                    Kebersihan Cluster E Terdekat
                  </span>
                  <p className="text-base font-black text-[#1E1B18] truncate mt-0.5">
                    {nextCleaning.areaLabel}
                  </p>
                  <p className="text-xs font-bold text-[#166534] inline-flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {nextCleaning.dateLabel} • {nextCleaning.officerName}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <AnimatePresence>
              {expanded === "bersih" && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="relative z-10 overflow-hidden"
                >
                  <div className="mt-3 pt-3 border-t border-[#BBF7D0] space-y-2.5">
                    {nextCleaning.notes && (
                      <p className="text-xs font-semibold text-[#14532D] leading-relaxed">
                        {nextCleaning.notes}
                      </p>
                    )}
                    <Link
                      href="/keamanan"
                      onClick={(e) => e.stopPropagation()}
                      className="min-h-[38px] px-4 rounded-xl bg-[#16A34A] text-white text-xs font-black inline-flex items-center gap-1.5"
                    >
                      Lihat Semua Jadwal Kebersihan{" "}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </ShojiCard>
  );
}
