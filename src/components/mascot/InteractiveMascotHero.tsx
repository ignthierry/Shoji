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
      className="relative overflow-hidden rounded-[2rem] min-h-[350px] sm:min-h-[380px] border-2 border-[#F0D5CE] shadow-[0_14px_32px_-12px_rgba(166,20,27,0.3)] cursor-pointer select-none flex flex-col justify-between bg-[#FFF4F2]"
    >
      {/* ======================================================
          BACKGROUND MASKOT FULL-BLEED BERGERAK & INTERAKTIF
         ====================================================== */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activePose.id}
          initial={elderlyMode ? false : { opacity: 0, scale: 1.1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={elderlyMode ? undefined : { opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.38, ease: "easeOut" }}
          style={elderlyMode ? undefined : { x: parallaxX, y: parallaxY }}
          className="absolute -inset-3 z-0"
        >
          <motion.img
            src={activePose.src}
            alt={`Maskot Si Shoji - ${activePose.label}`}
            animate={
              elderlyMode
                ? undefined
                : {
                    scale: [1.02, 1.07, 1.02],
                    y: [0, -6, 0],
                    rotate: [-1, 1, -1],
                  }
            }
            transition={{
              duration: 5.5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="w-full h-full object-cover object-[50%_20%]"
          />
        </motion.div>
      </AnimatePresence>

      {/* Watermark halus logo kamon Shojiland */}
      <img
        src="/images/brand/shojiland-crest.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute -right-6 top-8 w-36 h-36 opacity-[0.1] z-[1]"
      />

      {/* Gradasi transparan halus hanya di bagian bawah agar wajah maskot 100% terlihat */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-black/20 via-transparent via-45% to-[#1A1210]/90"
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

      {/* Baris Bawah: Teks Menyatu Transparan + 5 Tombol Pilih Pose Rapi */}
      <div className="relative z-10 px-4 pb-4 pt-24 space-y-2.5">
        <AnimatePresence mode="wait">
          <motion.p
            key={`${poseIndex}-${hasInteracted}`}
            initial={elderlyMode ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={elderlyMode ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.22 }}
            className={`text-sm sm:text-base font-extrabold leading-snug drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] ${
              isAlert ? "text-[#FECACA]" : "text-white"
            }`}
          >
            {displayMessage}
          </motion.p>
        </AnimatePresence>

        {/* Pemilih 5 Gaya Maskot (1 baris rapi transparan kaca) */}
        <div
          className="grid grid-cols-5 gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {POSES.map((p, idx) => {
            const isCurrent = idx === poseIndex;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => switchToPose(idx)}
                className={`min-h-[34px] px-1.5 py-1 rounded-xl text-[11px] font-black border backdrop-blur-md transition active:scale-95 flex items-center justify-center gap-1 ${
                  isCurrent
                    ? "bg-[#CE1F26]/90 text-white border-white/70 shadow"
                    : "bg-black/30 text-white/95 border-white/25 hover:bg-black/45"
                }`}
              >
                <span>{p.emoji}</span>
                <span className="truncate">{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
