"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, Hand } from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { useElderlyMode } from "@/context/ElderlyModeContext";
import type { MascotPose } from "./ShojiMascot";

interface InteractiveMascotHeroProps {
  roleLabel: string;
  dateLabel: string;
  initialMessage: string;
  initialMood: "happy" | "neutral" | "alert";
  userName: string;
}

const POSES: Array<{
  id: MascotPose;
  label: string;
  src: string;
  emoji: string;
  tip: (name: string) => string;
}> = [
  {
    id: "welcome",
    label: "Sapa",
    src: "/images/mascot/welcome.webp",
    emoji: "👋",
    tip: (name) =>
      `Halo ${name}! Ketuk aku untuk berganti gaya, atau pilih layanan RT 27 di bawah ya!`,
  },
  {
    id: "announcement",
    label: "Info",
    src: "/images/mascot/announcement.webp",
    emoji: "📢",
    tip: () =>
      "Jangan lupa cek Mading Digital & Agenda Kerja Bakti RT 27 Perumahan Shojiland!",
  },
  {
    id: "mobile-patrol",
    label: "Patroli",
    src: "/images/mascot/mobile-patrol.webp",
    emoji: "🛵",
    tip: () =>
      "Ada lampu jalan mati atau paving rusak? Laporkan di menu Pengaduan, kami siap meluncur!",
  },
  {
    id: "night-patrol",
    label: "Ronda",
    src: "/images/mascot/night-patrol.webp",
    emoji: "🔦",
    tip: () =>
      "Keamanan Blok EA–EJ selalu terjaga! Cek jadwal ronda & tombol Darurat Satpam kapan saja.",
  },
  {
    id: "guard",
    label: "Jaga",
    src: "/images/mascot/guard.webp",
    emoji: "🛡️",
    tip: () =>
      "Iuran transparan & surat pengantar RT–RW kini beres dari HP. Terima kasih sudah tertib!",
  },
];

const BURST_PARTICLES = [
  { id: 1, x: -46, y: -38, symbol: "✨" },
  { id: 2, x: 48, y: -42, symbol: "🌸" },
  { id: 3, x: -52, y: 12, symbol: "❤️" },
  { id: 4, x: 54, y: 10, symbol: "⭐" },
  { id: 5, x: 0, y: -56, symbol: "🎉" },
];

export function InteractiveMascotHero({
  roleLabel,
  dateLabel,
  initialMessage,
  initialMood,
  userName,
}: InteractiveMascotHeroProps) {
  const { elderlyMode } = useElderlyMode();
  const [poseIndex, setPoseIndex] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [jumpKey, setJumpKey] = useState(0);

  const activePose = POSES[poseIndex];
  const displayMessage = hasInteracted
    ? activePose.tip(userName)
    : initialMessage;

  const bubbleAccent =
    !hasInteracted && initialMood === "alert"
      ? "border-[#E04F5F] bg-[#FFF2F2] text-[#8F1118]"
      : "border-[#BBE5C8] bg-[#F2FBF5] text-[#14532D]";

  const triggerBounceToPose = (nextIdx: number) => {
    setPoseIndex(nextIdx);
    setHasInteracted(true);
    setJumpKey((k) => k + 1);
    if (!elderlyMode) {
      setBurstKey((k) => k + 1);
    }
  };

  const handleMascotTap = () => {
    triggerBounceToPose((poseIndex + 1) % POSES.length);
  };

  return (
    <ShojiCard watermark watermarkSize="lg" className="p-5 overflow-hidden">
      {/* Awan & kelopak sakura dekoratif lembut bergerak di latar belakang */}
      {!elderlyMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden"
        >
          <motion.span
            animate={{ x: [0, 18, 0], y: [0, -6, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-12 left-6 text-xl opacity-35"
          >
            ☁️
          </motion.span>
          <motion.span
            animate={{ x: [0, -14, 0], y: [0, 7, 0] }}
            transition={{ duration: 8.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-14 right-10 text-lg opacity-30"
          >
            🌸
          </motion.span>
        </div>
      )}

      {/* Baris atas: Peran & Tanggal */}
      <div className="relative z-10 flex items-center justify-between gap-2 mb-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#CE1F26] bg-[#FDECEC] px-3 py-1 rounded-full">
          <Sparkles className="w-3.5 h-3.5" />
          {roleLabel}
        </span>
        <span className="text-xs font-bold text-[#5C534B]">{dateLabel}</span>
      </div>

      {/* Panggung Utama Maskot Interaktif + Balon Bicara */}
      <div className="relative z-10 flex flex-col sm:flex-row items-center gap-4">
        {/* Karakter Si Shoji yang memantul & bereaksi saat disentuh */}
        <div className="relative flex flex-col items-center shrink-0">
          {/* Partikel letupan saat maskot diketuk */}
          <AnimatePresence>
            {!elderlyMode && burstKey > 0 && (
              <div
                key={burstKey}
                className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
              >
                {BURST_PARTICLES.map((p) => (
                  <motion.span
                    key={p.id}
                    initial={{ opacity: 1, x: 0, y: 0, scale: 0.4 }}
                    animate={{ opacity: 0, x: p.x, y: p.y, scale: 1.25 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.75, ease: "easeOut" }}
                    className="absolute text-lg"
                  >
                    {p.symbol}
                  </motion.span>
                ))}
              </div>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            onClick={handleMascotTap}
            aria-label="Ketuk Maskot Si Shoji untuk interaksi"
            whileHover={elderlyMode ? undefined : { scale: 1.07, rotate: 2 }}
            whileTap={elderlyMode ? undefined : { scale: 0.88, rotate: -6 }}
            className="relative focus:outline-none group cursor-pointer"
          >
            <motion.div
              key={jumpKey}
              initial={
                elderlyMode ? false : { y: -16, scale: 0.88, rotate: -6 }
              }
              animate={
                elderlyMode
                  ? { y: 0, scale: 1, rotate: 0 }
                  : {
                      y: [0, -9, 0],
                      rotate: [-2.5, 2.5, -2.5],
                      scale: [1, 1.03, 1],
                    }
              }
              transition={
                elderlyMode
                  ? { duration: 0.2 }
                  : {
                      y: { duration: 2.6, repeat: Infinity, ease: "easeInOut" },
                      rotate: {
                        duration: 3.4,
                        repeat: Infinity,
                        ease: "easeInOut",
                      },
                      scale: {
                        duration: 2.6,
                        repeat: Infinity,
                        ease: "easeInOut",
                      },
                    }
              }
              className="w-28 h-28 sm:w-32 sm:h-32 rounded-[1.85rem] overflow-hidden border-[3px] border-[#F5C7C2] bg-white shadow-[0_12px_24px_-10px_rgba(206,31,38,0.35)]"
            >
              <img
                src={activePose.src}
                alt={`Maskot Si Shoji - ${activePose.label}`}
                className="w-full h-full object-cover"
              />
            </motion.div>

            {/* Badge kecil "Ketuk!" */}
            <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-[#CE1F26] text-white text-[10px] font-black shadow flex items-center gap-0.5">
              <Hand className="w-3 h-3" /> Ketuk!
            </span>
          </motion.button>

          {/* Bayangan lantai elastis yang mengikuti pantulan maskot */}
          <motion.div
            aria-hidden="true"
            animate={
              elderlyMode
                ? undefined
                : { scaleX: [1, 0.78, 1], opacity: [0.32, 0.16, 0.32] }
            }
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
            className="mt-2.5 w-20 h-2.5 rounded-full bg-[#CE1F26]/30 blur-[2px]"
          />
        </div>

        {/* Balon Sapaan + Pemilih 5 Gaya Maskot */}
        <div className="flex-1 w-full space-y-3">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${poseIndex}-${hasInteracted}`}
              initial={elderlyMode ? false : { opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={elderlyMode ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.22 }}
              className={`rounded-2xl sm:rounded-tl-sm border-2 px-4 py-3.5 text-sm font-bold leading-relaxed shadow-sm ${bubbleAccent}`}
            >
              {displayMessage}
            </motion.div>
          </AnimatePresence>

          {/* Tombol Pilih Gaya Maskot Si Shoji */}
          <div className="flex flex-wrap items-center gap-1.5">
            {POSES.map((p, idx) => {
              const isCurrent = idx === poseIndex;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => triggerBounceToPose(idx)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-extrabold border transition active:scale-95 inline-flex items-center gap-1 ${
                    isCurrent
                      ? "bg-[#CE1F26] text-white border-[#991319] shadow-sm"
                      : "bg-[#FFF8F5] text-[#5C534B] border-[#EFE0D7] hover:border-[#CE1F26]/50"
                  }`}
                >
                  <span>{p.emoji}</span>
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </ShojiCard>
  );
}
