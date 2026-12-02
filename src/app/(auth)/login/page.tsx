"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { useElderlyMode } from "@/context/ElderlyModeContext";

const LOGIN_GREETINGS = [
  "Halo Bapak/Ibu! Masukkan Nomor HP terdaftar dan PIN 6 angka Anda untuk masuk.",
  "Selamat datang kembali di RT 27 / RW 06 Perumahan Shojiland! Si Shoji siap membantu.",
  "Cek iuran, kas transparan, dan ajukan surat pengantar kini cukup dari HP Anda!",
];

const WAVE_BURST = [
  { id: 1, x: -58, y: -42, symbol: "✨" },
  { id: 2, x: 60, y: -38, symbol: "🌸" },
  { id: 3, x: -66, y: 12, symbol: "❤️" },
  { id: 4, x: 64, y: 14, symbol: "⭐" },
];

const DEMO_ACCOUNTS = [
  { label: "Warga (Blok EJ No 02)", phone: "081100000005", pin: "123456" },
  { label: "Ketua RT 27", phone: "081100000002", pin: "123456" },
  { label: "Bendahara RT", phone: "081100000004", pin: "123456" },
  { label: "Sekretaris RT", phone: "081100000003", pin: "123456" },
  { label: "Admin RW 06", phone: "081100000001", pin: "123456" },
];

export default function LoginPage() {
  const router = useRouter();
  const { elderlyMode, toggleElderlyMode } = useElderlyMode();

  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [pinFocused, setPinFocused] = useState(false);
  const pinInputRef = useRef<HTMLInputElement | null>(null);
  const [showPin, setShowPin] = useState(false);
  const [showDemoList, setShowDemoList] = useState(false);
  const [greetingIdx, setGreetingIdx] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleMascotTap = () => {
    setGreetingIdx((i) => (i + 1) % LOGIN_GREETINGS.length);
    if (!elderlyMode) {
      setBurstKey((k) => k + 1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (phone.replace(/\D/g, "").length < 8) {
      setError("Mohon masukkan nomor HP yang terdaftar.");
      return;
    }
    if (pin.length !== 6) {
      pinInputRef.current?.focus();
      setError("PIN harus terdiri dari 6 angka.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal masuk. Periksa nomor HP dan PIN Anda.");
        setLoading(false);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FFFBF7] flex flex-col">
      {/* Curved Hero Header ala DNN Curves */}
      <div className="relative bg-gradient-to-br from-[#D9252D] via-[#CE1F26] to-[#9E1219] text-white rounded-b-[2.75rem] pb-12 pt-5 px-4 shadow-[0_16px_36px_-14px_rgba(166,20,27,0.5)] overflow-hidden">
        <img
          src="/images/brand/shojiland-crest.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -right-10 -top-10 w-52 h-52 opacity-[0.12] brightness-0 invert"
        />

        <div className="relative z-10 max-w-md mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5 bg-white/95 text-[#1E1B18] px-3 py-1.5 rounded-2xl shadow-sm">
              <img
                src="/images/brand/shojiland-logo.png"
                alt="Logo Perumahan Shojiland"
                className="h-8 w-auto object-contain"
              />
            </div>

            <button
              type="button"
              onClick={toggleElderlyMode}
              className={`min-h-[42px] px-3.5 rounded-2xl border text-xs font-extrabold flex items-center gap-1.5 transition ${
                elderlyMode
                  ? "bg-white text-[#A6141B] border-white shadow"
                  : "bg-white/15 text-white border-white/35"
              }`}
            >
              <Eye className="w-4 h-4" />
              {elderlyMode ? "Mode Lansia: ON" : "Teks Besar"}
            </button>
          </div>

          <h1 className="text-2xl font-black leading-tight">
            Aplikasi Warga RT 27
          </h1>
          <p className="text-sm font-semibold text-white/90 mt-1">
            Perumahan Shojiland • Mudah, Transparan & Ramah Semua Usia
          </p>
        </div>
      </div>

      {/* Kartu Login Melengkung */}
      <div className="flex-1 w-full max-w-md mx-auto px-4 -mt-8 pb-10">
        <motion.div
          initial={elderlyMode ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <ShojiCard watermark watermarkSize="lg" className="p-6">
            {/* Karakter 3D Si Shoji Utuh di Tengah dengan Animasi Menyapa */}
            <div className="flex flex-col items-center text-center mb-5">
              <div
                onClick={handleMascotTap}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleMascotTap();
                  }
                }}
                aria-label="Ketuk Maskot Si Shoji untuk menyapa"
                className="relative w-full flex flex-col items-center justify-center pt-2 pb-1 cursor-pointer select-none [perspective:900px]"
              >
                {/* Aura cahaya hangat di belakang karakter 3D */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-4 w-44 h-44 rounded-full bg-gradient-to-b from-[#FFE6DE] via-[#FFF4EE] to-transparent blur-xl opacity-90"
                />

                {/* Partikel ceria saat karakter diketuk */}
                <AnimatePresence>
                  {burstKey > 0 &&
                    !elderlyMode &&
                    WAVE_BURST.map((p) => (
                      <motion.span
                        key={`${burstKey}-${p.id}`}
                        initial={{ opacity: 1, x: 0, y: 0, scale: 0.5 }}
                        animate={{
                          opacity: 0,
                          x: p.x,
                          y: p.y,
                          scale: 1.25,
                        }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.75, ease: "easeOut" }}
                        className="pointer-events-none absolute top-1/2 left-1/2 z-20 text-lg"
                      >
                        {p.symbol}
                      </motion.span>
                    ))}
                </AnimatePresence>

                {/* Badge Sapaan Melambai di Kanan Atas Karakter */}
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
                    duration: 2.6,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="absolute right-4 sm:right-8 top-1 z-20 px-3 py-1 rounded-full bg-white border-2 border-[#F5D5D0] shadow-md text-xs font-black text-[#CE1F26] flex items-center gap-1"
                >
                  <span aria-hidden="true">👋</span> Halo Warga!
                </motion.div>

                {/* Karakter Maskot 3D Utuh Bergerak Menyapa */}
                <motion.div
                  animate={
                    elderlyMode
                      ? undefined
                      : {
                          y: [0, -9, 0, -5, 0],
                          rotate: [-2, 2.5, -1.5, 2, -2],
                          rotateY: [-7, 7, -7],
                          scale: [1, 1.025, 1],
                        }
                  }
                  transition={{
                    duration: 4.2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  whileHover={elderlyMode ? undefined : { scale: 1.05 }}
                  whileTap={elderlyMode ? undefined : { scale: 0.94, y: -12 }}
                  className="relative z-10 w-48 h-48 sm:w-52 sm:h-52 flex items-center justify-center"
                >
                  <img
                    src="/images/mascot/welcome.webp"
                    alt="Maskot 3D Si Shoji menyapa warga RT 27 Perumahan Shojiland"
                    className="w-full h-full object-contain rounded-[2rem] drop-shadow-[0_16px_18px_rgba(166,20,27,0.18)]"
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
                          opacity: [0.32, 0.18, 0.32, 0.22, 0.32],
                        }
                  }
                  transition={{
                    duration: 4.2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="w-32 h-3.5 rounded-full bg-[#7A3E36] blur-[5px] -mt-2"
                />
              </div>

              {/* Balon Sapaan Terpusat di Bawah Maskot */}
              <div className="relative mt-3 w-full rounded-2xl border-2 border-[#BBE5C8] bg-[#F2FBF5] px-4 py-3 shadow-sm">
                <div
                  aria-hidden="true"
                  className="w-3 h-3 bg-[#F2FBF5] border-t-2 border-l-2 border-[#BBE5C8] rotate-45 absolute -top-[7px] left-1/2 -translate-x-1/2"
                />
                <AnimatePresence mode="wait">
                  <motion.p
                    key={greetingIdx}
                    initial={elderlyMode ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={elderlyMode ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                    className="text-sm font-bold text-[#14532D] leading-snug"
                  >
                    {LOGIN_GREETINGS[greetingIdx]}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Input Nomor HP */}
              <div>
                <label
                  htmlFor="phone"
                  className="text-sm font-extrabold text-[#1E1B18] flex items-center gap-1.5 mb-1.5"
                >
                  <Phone className="w-4 h-4 text-[#CE1F26]" />
                  Nomor HP (WhatsApp)
                </label>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  required
                  placeholder="Contoh: 081100000005"
                  value={phone}
                  onChange={(e) => {
                    setError(null);
                    setPhone(
                      e.target.value.replace(/[^\d+\-\s]/g, "").slice(0, 16)
                    );
                  }}
                  className="w-full min-h-[52px] px-4 rounded-2xl border-2 border-[#E6D5C8] bg-white text-lg font-black tracking-wide text-[#1E1B18] focus:outline-none focus:border-[#CE1F26] focus:ring-2 focus:ring-[#CE1F26]/20"
                />
              </div>

              {/* Input PIN 6 Digit (Langsung Keyboard Bawaan) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="pin-input"
                    className="text-sm font-extrabold text-[#1E1B18] flex items-center gap-1.5"
                  >
                    <Lock className="w-4 h-4 text-[#CE1F26]" />
                    PIN 6 Angka
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="text-xs font-extrabold text-[#CE1F26] flex items-center gap-1 py-1 px-2 rounded-lg hover:bg-[#FDECEC]"
                  >
                    {showPin ? (
                      <>
                        <EyeOff className="w-4 h-4" /> Sembunyikan
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" /> Lihat PIN
                      </>
                    )}
                  </button>
                </div>

                {/* 6 Kotak Visual PIN + Overlay Input Native agar Keyboard HP Langsung Muncul */}
                <div
                  onClick={() => pinInputRef.current?.focus()}
                  className={`relative rounded-2xl p-2 border-2 transition cursor-text ${
                    pinFocused
                      ? "border-[#CE1F26] bg-[#FFF6F5] ring-2 ring-[#CE1F26]/20"
                      : "border-[#E6D5C8] bg-white"
                  }`}
                >
                  <div className="grid grid-cols-6 gap-2 pointer-events-none">
                    {[0, 1, 2, 3, 4, 5].map((idx) => {
                      const char = pin[idx];
                      const isFilled = Boolean(char);
                      const isNext = pinFocused && idx === pin.length;
                      return (
                        <div
                          key={idx}
                          className={`h-12 rounded-xl border-2 flex items-center justify-center text-xl font-black transition ${
                            isFilled
                              ? "border-[#CE1F26] bg-white text-[#CE1F26]"
                              : isNext
                              ? "border-[#CE1F26]/60 bg-white text-[#CE1F26]"
                              : "border-[#EFE2D8] bg-[#FFFBF7] text-[#B8A99D]"
                          }`}
                        >
                          {isFilled ? (showPin ? char : "●") : "•"}
                        </div>
                      );
                    })}
                  </div>

                  <input
                    ref={pinInputRef}
                    id="pin-input"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    aria-label="PIN 6 Angka"
                    value={pin}
                    onFocus={() => setPinFocused(true)}
                    onBlur={() => setPinFocused(false)}
                    onChange={(e) => {
                      setError(null);
                      setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-text"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-2xl bg-[#FFF0F0] border-2 border-[#E04F5F] px-4 py-3 text-sm font-bold text-[#8F1118]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="shoji-btn-primary w-full min-h-[54px] rounded-2xl text-lg font-black flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <LogIn className="w-5 h-5" />
                {loading ? "Sedang Masuk..." : "Masuk ke RT 27"}
              </button>

              {/* Tautan Daftar Mandiri Warga RT 27 */}
              <div className="pt-1 text-center">
                <Link
                  href="/daftar"
                  className="w-full min-h-[50px] px-4 rounded-2xl border-2 border-[#EEDBD2] bg-[#FFF8F5] hover:bg-[#FDECEC] text-sm font-black text-[#CE1F26] inline-flex items-center justify-center transition"
                >
                  Belum punya akun? Daftar Warga RT 27
                </Link>
              </div>
            </form>

            {/* Bantuan Akun Uji Coba (5 Peran) */}
            <div className="mt-5 pt-4 border-t-2 border-dashed border-[#EFE2D8]">
              <button
                type="button"
                onClick={() => setShowDemoList((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-extrabold text-[#5C534B]"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#CE1F26]" />
                  Isi Cepat Akun Uji Coba (5 Peran)
                </span>
                {showDemoList ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showDemoList && (
                <div className="mt-3 grid grid-cols-1 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.phone}
                      type="button"
                      onClick={() => {
                        setPhone(acc.phone);
                        setPin(acc.pin);
                        setError(null);
                      }}
                      className="text-left px-3.5 py-2.5 rounded-xl bg-[#FFF8F5] hover:bg-[#FDECEC] border border-[#EEDBD2] flex items-center justify-between transition"
                    >
                      <span className="text-xs font-extrabold text-[#1E1B18]">
                        {acc.label}
                      </span>
                      <span className="text-xs font-bold text-[#CE1F26]">
                        {acc.phone}
                      </span>
                    </button>
                  ))}
                  <p className="text-[11px] font-semibold text-[#5C534B] mt-1">
                    PIN default uji coba: <strong>123456</strong>. Lupa PIN?
                    Hubungi Ketua RT atau Sekretaris RT 27.
                  </p>
                </div>
              )}
            </div>
          </ShojiCard>
        </motion.div>
      </div>
    </div>
  );
}
