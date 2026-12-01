"use client";

import React, { useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from "framer-motion";
import { Sparkles, Hand } from "lucide-react";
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
      `Halo ${name}! Ketuk kartu ini untuk berganti gaya Si Shoji, atau pilih menu layanan RT 27 di bawah.`,
  },
  {
    id: "announcement",
    label: "Info",
    src: "/images/mascot/announcement.webp",
    emoji: "📢",
    tip: () =>
      "Cek Mading Digital & Agenda Kerja Bakti RT 27 Perumahan Shojiland agar tidak ketinggalan info!",
  },
  {
    id: "mobile-patrol",
    label: "Patroli",
    src: "/images/mascot/mobile-patrol.webp",
    emoji: "🛵",
    tip: () =>
      "Ada lampu jalan padam atau paving rusak? Laporkan di menu Pengaduan, Si Shoji siap meluncur!",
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
  { id: 1, x: -70, y: -55, symbol: "✨" },
  { id: 2, x: 75, y: -50, symbol: "🌸" },
  { id: 3, x: -85, y: 10, symbol: "❤️" },
  { id: 4, x: 85, y: 15, symbol: "⭐" },
  { id: 5, x: 0, y: -75, symbol: "🎉" },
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

  // Parallax halus saat kursor/sentuhan bergerak di atas kartu
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const parallaxX = useSpring(rawX, { stiffness: 120, damping: 18 });
  const parallaxY = useSpring(rawY, { stiffness: 120, damping: 18 });

  const activePose = POSES[poseIndex];
  const displayMessage = hasInteracted
    ? activePose.tip(userName)
    : initialMessage;

  const isAlert = !hasInteracted && initialMood === "alert";

  const switchToPose = (nextIdx: number) => {
    setPoseIndex(nextIdx);
    setHasInteracted(true);
    if (!elderlyMode) {
      setBurstKey((k) => k + 1);
    }
  };

  const handleCardTap = () => {
    switchToPose((poseIndex + 1) % POSES.length);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (elderlyMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawX.set(nx * -18);
    rawY.set(ny * -12);
  };

  const handlePointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.div
      role="button"
      tabIndex={0}
      aria-label="Kartu Maskot Si Shoji Interaktif, ketuk untuk ganti pose"
      onClick={handleCardTap}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleCardTap();
        }
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      whileTap={elderlyMode ? undefined : { scale: 0.985 }}
      className="relative overflow-hidden rounded-[2rem] min-h-[265px] sm:min-h-[290px] border-2 border-[#F0D5CE] shadow-[0_14px_32px_-12px_rgba(166,20,27,0.3)] cursor-pointer select-none flex flex-col justify-between bg-[#FFF4F2]"
    >
      {/* ======================================================
          BACKGROUND MASKOT FULL-BLEED BERGERAK & INTERAKTIF
         ====================================================== */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activePose.id}
          initial={elderlyMode ? false : { opacity: 0, scale: 1.14 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={elderlyMode ? undefined : { opacity: 0, scale: 1.06 }}
          transition={{ duration: 0.38, ease: "easeOut" }}
          style={elderlyMode ? undefined : { x: parallaxX, y: parallaxY }}
          className="absolute -inset-4 z-0"
        >
          <motion.img
            src={activePose.src}
            alt={`Maskot Si Shoji - ${activePose.label}`}
            animate={
              elderlyMode
                ? undefined
                : {
                    scale: [1.04, 1.1, 1.04],
                    y: [0, -8, 0],
                    rotate: [-1.2, 1.2, -1.2],
                  }
            }
            transition={{
              duration: 5.5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="w-full h-full object-cover object-center"
          />
        </motion.div>
      </AnimatePresence>

      {/* Watermark halus logo kamon Shojiland */}
      <img
        src="/images/brand/shojiland-crest.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute -right-6 top-8 w-36 h-36 opacity-[0.12] z-[1]"
      />

      {/* Lapisan gradasi agar teks tetap super kontras & ramah lansia */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-black/35 via-black/10 to-[#1E1B18]/88"
      />

      {/* Partikel letupan interaktif saat kartu diketuk */}
      <AnimatePresence>
        {!elderlyMode && burstKey > 0 && (
          <div
            key={burstKey}
            className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
          >
            {BURST_PARTICLES.map((p) => (
              <motion.span
                key={p.id}
                initial={{ opacity: 1, x: 0, y: 0, scale: 0.5 }}
                animate={{ opacity: 0, x: p.x, y: p.y, scale: 1.35 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.75, ease: "easeOut" }}
                className="absolute text-2xl drop-shadow"
              >
                {p.symbol}
              </motion.span>
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Baris Atas: Peran, Tanggal & Petunjuk Interaksi */}
      <div className="relative z-10 p-4 flex items-center justify-between gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-white bg-[#CE1F26]/90 backdrop-blur-md px-3 py-1.5 rounded-full shadow">
          <Sparkles className="w-3.5 h-3.5" />
          {roleLabel}
        </span>

        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-white bg-black/40 backdrop-blur-md px-3 py-1 rounded-full">
            {dateLabel}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-black text-[#1E1B18] bg-white/90 px-2.5 py-1 rounded-full shadow-sm">
            <Hand className="w-3 h-3 text-[#CE1F26]" /> Ketuk!
          </span>
        </div>
      </div>

      {/* Baris Bawah: Balon Pesan Kontras Tinggi + 5 Tombol Pilih Pose */}
      <div className="relative z-10 p-4 pt-12 space-y-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${poseIndex}-${hasInteracted}`}
            initial={elderlyMode ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={elderlyMode ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.22 }}
            className={`rounded-2xl border-2 px-4 py-3 text-sm font-bold leading-snug backdrop-blur-md shadow-lg ${
              isAlert
                ? "bg-[#991B1B]/90 border-[#FCA5A5] text-white"
                : "bg-white/92 border-white/80 text-[#1E1B18]"
            }`}
          >
            {displayMessage}
          </motion.div>
        </AnimatePresence>

        {/* Pemilih 5 Gaya Maskot */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {POSES.map((p, idx) => {
            const isCurrent = idx === poseIndex;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => switchToPose(idx)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-black border transition active:scale-95 inline-flex items-center gap-1 shadow-sm ${
                  isCurrent
                    ? "bg-[#CE1F26] text-white border-white/80"
                    : "bg-white/88 backdrop-blur-sm text-[#1E1B18] border-white/60 hover:bg-white"
                }`}
              >
                <span>{p.emoji}</span>
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
