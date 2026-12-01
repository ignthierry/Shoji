"use client";

import React from "react";
import { motion } from "framer-motion";
import { useElderlyMode } from "@/context/ElderlyModeContext";

export type MascotPose =
  | "welcome"
  | "night-patrol"
  | "mobile-patrol"
  | "announcement"
  | "guard";

const POSE_SRC: Record<MascotPose, string> = {
  welcome: "/images/mascot/welcome.webp",
  "night-patrol": "/images/mascot/night-patrol.webp",
  "mobile-patrol": "/images/mascot/mobile-patrol.webp",
  announcement: "/images/mascot/announcement.webp",
  guard: "/images/mascot/guard.webp",
};

interface ShojiMascotProps {
  pose?: MascotPose;
  size?: number;
  message?: string;
  mood?: "happy" | "neutral" | "alert";
  className?: string;
}

/**
 * Maskot interaktif "Si Shoji" dengan animasi memantul lembut (Framer Motion).
 * Saat Mode Lansia aktif, animasi mengambang otomatis berhenti agar nyaman dibaca.
 */
export function ShojiMascot({
  pose = "welcome",
  size = 104,
  message,
  mood = "happy",
  className = "",
}: ShojiMascotProps) {
  const { elderlyMode } = useElderlyMode();

  const moodAccent =
    mood === "alert"
      ? "border-[#E04F5F] bg-[#FFF2F2] text-[#8F1118]"
      : mood === "neutral"
      ? "border-[#E6C9B0] bg-[#FFF9F2] text-[#3B2E26]"
      : "border-[#BBE5C8] bg-[#F2FBF5] text-[#14532D]";

  return (
    <div className={`flex items-center gap-3.5 ${className}`}>
      <motion.div
        animate={
          elderlyMode
            ? undefined
            : {
                y: [0, -5, 0],
              }
        }
        transition={{
          duration: 3.4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        whileTap={elderlyMode ? undefined : { scale: 0.92, rotate: -3 }}
        className="relative shrink-0 cursor-pointer"
        style={{ width: size, height: size }}
      >
        <div className="w-full h-full rounded-[1.5rem] overflow-hidden border-2 border-[#F5D5D0] bg-white shadow-md">
          <img
            src={POSE_SRC[pose]}
            alt="Maskot Si Shoji RT 27"
            width={size}
            height={size}
            className="w-full h-full object-cover"
          />
        </div>
      </motion.div>

      {message && (
        <motion.div
          initial={elderlyMode ? false : { opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          className={`flex-1 rounded-2xl rounded-tl-sm border-2 px-4 py-3 text-sm font-semibold leading-snug shadow-sm ${moodAccent}`}
        >
          {message}
        </motion.div>
      )}
    </div>
  );
}
