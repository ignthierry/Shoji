"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useElderlyMode } from "@/context/ElderlyModeContext";

interface WavingShojiMascotProps {
  onTap?: () => void;
  className?: string;
}

const WAVE_BURST = [
  { id: 1, x: -64, y: -46, symbol: "✨" },
  { id: 2, x: 68, y: -42, symbol: "🌸" },
  { id: 3, x: -72, y: 14, symbol: "❤️" },
  { id: 4, x: 74, y: 12, symbol: "⭐" },
];

/**
 * Maskot 3D "Si Shoji" utuh dengan animasi tangan kanan melambai terpisah
 * (multi-layer WebP transparan + poros bahu presisi + motion arc SVG).
 */
export function WavingShojiMascot({
  onTap,
  className = "",
}: WavingShojiMascotProps) {
  const { elderlyMode } = useElderlyMode();
  const [burstKey, setBurstKey] = useState(0);

  const handleClick = () => {
    if (!elderlyMode) {
      setBurstKey((k) => k + 1);
    }
    onTap?.();
  };

  return (
    <div
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
      aria-label="Maskot 3D Si Shoji melambaikan tangan, ketuk untuk menyapa"
      className={`relative w-full flex flex-col items-center justify-center pt-2 pb-1 cursor-pointer select-none [perspective:950px] ${className}`}
    >
      {/* Aura cahaya hangat di belakang karakter 3D */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-4 w-48 h-48 rounded-full bg-gradient-to-b from-[#FFE4DC] via-[#FFF4EE] to-transparent blur-2xl opacity-90"
      />

      {/* Partikel ceria saat karakter diketuk */}
      <AnimatePresence>
        {burstKey > 0 &&
          !elderlyMode &&
          WAVE_BURST.map((p) => (
            <motion.span
              key={`${burstKey}-${p.id}`}
              initial={{ opacity: 1, x: 0, y: 0, scale: 0.5 }}
              animate={{ opacity: 0, x: p.x, y: p.y, scale: 1.25 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.75, ease: "easeOut" }}
              className="pointer-events-none absolute top-1/2 left-1/2 z-30 text-lg"
            >
              {p.symbol}
            </motion.span>
          ))}
      </AnimatePresence>

      {/* Badge Sapaan Melambai */}
      <motion.div
        animate={
          elderlyMode
            ? undefined
            : {
                rotate: [0, 8, -5, 8, 0],
                y: [0, -3, 0],
              }
        }
        transition={{
          duration: 2.4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute right-2 sm:right-6 top-1 z-30 px-3 py-1 rounded-full bg-white border-2 border-[#F5D5D0] shadow-md text-xs font-black text-[#CE1F26] flex items-center gap-1"
      >
        <span aria-hidden="true">👋</span> Halo Warga!
      </motion.div>

      {/* Container Karakter 3D Utuh (Badan + Lengan Kanan Melambai) */}
      <motion.div
        animate={
          elderlyMode
            ? undefined
            : {
                y: [0, -8, 0, -4, 0],
                rotate: [-1.5, 1.8, -1, 1.5, -1.5],
                rotateY: [-6, 6, -6],
              }
        }
        transition={{
          duration: 4.2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        whileHover={elderlyMode ? undefined : { scale: 1.04 }}
        whileTap={elderlyMode ? undefined : { scale: 0.95, y: -10 }}
        className="relative z-10 w-56 h-[232px] sm:w-60 sm:h-[248px] drop-shadow-[0_14px_18px_rgba(166,20,27,0.16)]"
      >
        {/* LAYER 1 (Belakang): Tangan Kanan 3D Berayun di Poros Bahu */}
        <motion.img
          src="/images/mascot/waving-arm.webp"
          alt=""
          aria-hidden="true"
          style={{ transformOrigin: "80.55% 61.35%" }}
          animate={
            elderlyMode
              ? undefined
              : {
                  rotate: [0, -17, 13, -15, 11, -8, 0],
                }
          }
          transition={{
            duration: 2.1,
            repeat: Infinity,
            repeatDelay: 0.6,
            ease: "easeInOut",
          }}
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />

        {/* Garis Gerak Melambai Dinamis (SVG) di Sisi Tangan Kanan */}
        {!elderlyMode && (
          <motion.svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            animate={{
              opacity: [0.15, 0.9, 0.25, 0.85, 0.15],
              scale: [0.92, 1.06, 0.95, 1.05, 0.92],
            }}
            transition={{
              duration: 2.1,
              repeat: Infinity,
              repeatDelay: 0.6,
              ease: "easeInOut",
            }}
            className="pointer-events-none absolute -right-2 top-[34%] w-12 h-12 text-[#CE1F26]/70"
            fill="none"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
          >
            <path d="M 32 20 Q 52 34 48 56" />
            <path d="M 48 12 Q 74 32 68 62" strokeOpacity="0.6" />
          </motion.svg>
        )}

        {/* LAYER 2 (Depan): Badan Utuh 3D Si Shoji */}
        <img
          src="/images/mascot/waving-body.webp"
          alt="Maskot 3D Si Shoji RT 27 Perumahan Shojiland melambaikan tangan"
          className="relative z-10 w-full h-full object-contain pointer-events-none"
        />
      </motion.div>

      {/* Bayangan lantai dinamis di bawah kaki maskot */}
      <motion.div
        aria-hidden="true"
        animate={
          elderlyMode
            ? undefined
            : {
                scaleX: [1, 0.82, 1, 0.88, 1],
                opacity: [0.3, 0.16, 0.3, 0.2, 0.3],
              }
        }
        transition={{
          duration: 4.2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="w-36 h-3.5 rounded-full bg-[#7A3E36] blur-[5px] -mt-3"
      />
    </div>
  );
}
