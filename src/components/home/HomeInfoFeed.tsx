"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  MapPin,
  Pin,
  User,
  X,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { useElderlyMode } from "@/context/ElderlyModeContext";

export interface HomeInfoItem {
  id: number;
  type: "pengumuman" | "agenda";
  title: string;
  content: string;
  category: string;
  imageUrl: string | null;
  eventStartAt: string | null;
  location: string | null;
  isPinned: boolean;
  createdByName: string;
  createdAt: string;
}

export function HomeInfoFeed({ items }: { items: HomeInfoItem[] }) {
  const { elderlyMode } = useElderlyMode();
  const [focusedItem, setFocusedItem] = useState<HomeInfoItem | null>(null);

  return (
    <section aria-labelledby="info-terbaru-heading">
      <div className="flex items-center justify-between mb-3 px-1">
        <h2
          id="info-terbaru-heading"
          className="text-lg font-black text-[#1E1B18]"
        >
          Info & Agenda Terbaru
        </h2>
        <Link
          href="/info"
          className="text-xs font-extrabold text-[#CE1F26] flex items-center gap-1"
        >
          Lihat Semua <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="space-y-3.5">
        {items.map((info, idx) => (
          <motion.button
            key={info.id}
            type="button"
            onClick={() => setFocusedItem(info)}
            initial={elderlyMode ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: elderlyMode ? 0 : idx * 0.08, duration: 0.28 }}
            whileHover={elderlyMode ? undefined : { y: -2, scale: 1.01 }}
            whileTap={elderlyMode ? undefined : { scale: 0.985 }}
            className="w-full text-left block focus:outline-none group"
          >
            <ShojiCard
              watermark
              watermarkSize="sm"
              className="p-4 sm:p-5 space-y-2 transition group-hover:border-[#CE1F26]/50"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  {info.isPinned && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#CE1F26] text-white">
                      <Pin className="w-3 h-3" /> Penting
                    </span>
                  )}
                  <span
                    className={`text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                      info.type === "agenda"
                        ? "bg-[#EFF6FF] text-[#1D4ED8]"
                        : "bg-[#FDECEC] text-[#CE1F26]"
                    }`}
                  >
                    {info.type === "agenda" ? "Agenda" : "Pengumuman"}
                  </span>
                  {info.eventStartAt && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#5C534B]">
                      <CalendarDays className="w-3.5 h-3.5 text-[#CE1F26]" />
                      {new Date(info.eventStartAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  )}
                </div>

                <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#CE1F26] group-hover:translate-x-0.5 transition">
                  Baca <ChevronRight className="w-4 h-4" />
                </span>
              </div>

              <h3 className="text-base font-black text-[#1E1B18] leading-snug">
                {info.title}
              </h3>
              <p className="text-sm font-medium text-[#5C534B] line-clamp-2 leading-relaxed">
                {info.content}
              </p>
            </ShojiCard>
          </motion.button>
        ))}
      </div>

      {/* Modal Fokus Animasi Informasi Lengkap */}
      <AnimatePresence>
        {focusedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFocusedItem(null)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-5"
          >
            <motion.div
              initial={
                elderlyMode
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.9, y: 36 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                elderlyMode
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.94, y: 24 }
              }
              transition={{ type: "spring", damping: 24, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[88dvh] overflow-y-auto"
            >
              <ShojiCard
                watermark
                watermarkSize="lg"
                className="p-6 space-y-4 bg-white shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {focusedItem.isPinned && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#CE1F26] text-white">
                        <Pin className="w-3 h-3" /> Penting
                      </span>
                    )}
                    <span
                      className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                        focusedItem.type === "agenda"
                          ? "bg-[#EFF6FF] text-[#1D4ED8]"
                          : "bg-[#FDECEC] text-[#CE1F26]"
                      }`}
                    >
                      {focusedItem.type === "agenda" ? "Agenda RT 27" : "Pengumuman"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setFocusedItem(null)}
                    aria-label="Tutup detail"
                    className="w-10 h-10 rounded-full bg-[#FFF5F0] hover:bg-[#FDECEC] text-[#1E1B18] flex items-center justify-center shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <h3 className="text-xl font-black text-[#1E1B18] leading-snug">
                  {focusedItem.title}
                </h3>

                {focusedItem.imageUrl && (
                  <img
                    src={focusedItem.imageUrl}
                    alt={focusedItem.title}
                    className="w-full max-h-64 object-cover rounded-2xl border-2 border-[#EFE2D8]"
                  />
                )}

                {(focusedItem.eventStartAt || focusedItem.location) && (
                  <div className="rounded-2xl bg-[#FFF8F5] border-2 border-[#F0E0D6] p-4 space-y-2 text-xs sm:text-sm font-bold text-[#1E1B18]">
                    {focusedItem.eventStartAt && (
                      <p className="flex items-center gap-2">
                        <CalendarDays className="w-4 h-4 text-[#CE1F26] shrink-0" />
                        {new Date(focusedItem.eventStartAt).toLocaleString(
                          "id-ID",
                          {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )}{" "}
                        WIB
                      </p>
                    )}
                    {focusedItem.location && (
                      <p className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#CE1F26] shrink-0" />
                        {focusedItem.location}
                      </p>
                    )}
                  </div>
                )}

                <p className="text-sm sm:text-base font-semibold text-[#2E2723] leading-relaxed whitespace-pre-line">
                  {focusedItem.content}
                </p>

                <div className="pt-3 border-t-2 border-[#F3E8E0] flex items-center justify-between gap-2 text-xs font-bold text-[#5C534B] flex-wrap">
                  <span className="inline-flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#CE1F26]" />
                    {focusedItem.createdByName}
                  </span>
                  <span>
                    {new Date(focusedItem.createdAt).toLocaleDateString(
                      "id-ID",
                      { day: "numeric", month: "long", year: "numeric" }
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setFocusedItem(null)}
                    className="min-h-[46px] px-4 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-black text-[#1E1B18]"
                  >
                    Tutup
                  </button>
                  <Link
                    href="/info"
                    onClick={() => setFocusedItem(null)}
                    className="shoji-btn-primary min-h-[46px] px-4 rounded-xl text-sm font-black inline-flex items-center justify-center gap-1.5"
                  >
                    Semua Info <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </ShojiCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
