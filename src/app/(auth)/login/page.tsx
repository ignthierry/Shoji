"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Phone,
  Lock,
  Eye,
  EyeOff,
  Delete,
  LogIn,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { ShojiMascot } from "@/components/mascot/ShojiMascot";
import { useElderlyMode } from "@/context/ElderlyModeContext";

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
  const [activeField, setActiveField] = useState<"phone" | "pin">("phone");
  const pinInputRef = useRef<HTMLInputElement | null>(null);
  const [showPin, setShowPin] = useState(false);
  const [showKeypad, setShowKeypad] = useState(true);
  const [showDemoList, setShowDemoList] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Tombol angka besar bekerja untuk Nomor HP maupun PIN sesuai kolom yang aktif
  const handleDigit = (digit: string) => {
    setError(null);
    if (activeField === "phone") {
      setPhone((prev) => (prev.length < 15 ? prev + digit : prev));
    } else {
      setPin((prev) => (prev.length < 6 ? prev + digit : prev));
    }
  };

  const handleBackspace = () => {
    setError(null);
    if (activeField === "phone") {
      setPhone((prev) => prev.slice(0, -1));
    } else {
      setPin((prev) => prev.slice(0, -1));
    }
  };

  const handleClearActive = () => {
    setError(null);
    if (activeField === "phone") {
      setPhone("");
    } else {
      setPin("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (phone.replace(/\D/g, "").length < 8) {
      setActiveField("phone");
      setError("Mohon masukkan nomor HP yang terdaftar.");
      return;
    }
    if (pin.length !== 6) {
      setActiveField("pin");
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
            <ShojiMascot
              pose="welcome"
              size={84}
              mood="happy"
              message={
                activeField === "phone"
                  ? "Halo Bapak/Ibu! Ketuk kotak Nomor HP lalu tekan tombol angka di bawah (atau ketik langsung)."
                  : "Sekarang masukkan 6 angka PIN Anda menggunakan tombol angka di bawah."
              }
              className="mb-5"
            />

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Input Nomor HP */}
              <div
                onClick={() => setActiveField("phone")}
                className={`rounded-2xl p-3 border-2 transition cursor-pointer ${
                  activeField === "phone"
                    ? "border-[#CE1F26] bg-[#FFF6F5] ring-2 ring-[#CE1F26]/20"
                    : "border-[#EFE2D8] bg-white"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="phone"
                    className="text-sm font-extrabold text-[#1E1B18] flex items-center gap-1.5"
                  >
                    <Phone className="w-4 h-4 text-[#CE1F26]" />
                    1. Nomor HP (WhatsApp)
                  </label>
                  {activeField === "phone" && (
                    <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-[#CE1F26] text-white">
                      Aktif
                    </span>
                  )}
                </div>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="Contoh: 081100000005"
                  value={phone}
                  onFocus={() => setActiveField("phone")}
                  onChange={(e) => {
                    setError(null);
                    setPhone(e.target.value.replace(/[^\d+\-\s]/g, "").slice(0, 16));
                  }}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-lg font-black tracking-wide text-[#1E1B18] focus:outline-none focus:border-[#CE1F26]"
                />
              </div>

              {/* Input PIN 6 Digit */}
              <div
                onClick={() => {
                  setActiveField("pin");
                  pinInputRef.current?.focus();
                }}
                className={`rounded-2xl p-3 border-2 transition cursor-pointer ${
                  activeField === "pin"
                    ? "border-[#CE1F26] bg-[#FFF6F5] ring-2 ring-[#CE1F26]/20"
                    : "border-[#EFE2D8] bg-white"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="pin-input"
                    className="text-sm font-extrabold text-[#1E1B18] flex items-center gap-1.5"
                  >
                    <Lock className="w-4 h-4 text-[#CE1F26]" />
                    2. PIN 6 Angka
                  </label>
                  <div className="flex items-center gap-2">
                    {activeField === "pin" && (
                      <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-[#CE1F26] text-white">
                        Aktif
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowPin((v) => !v);
                      }}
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
                </div>

                {/* 6 Kotak Visual PIN (tanpa kotak teks ganda di bawahnya) */}
                <div className="grid grid-cols-6 gap-2">
                  {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const char = pin[idx];
                    const isFilled = Boolean(char);
                    return (
                      <div
                        key={idx}
                        className={`h-13 rounded-xl border-2 flex items-center justify-center text-xl font-black transition ${
                          isFilled
                            ? "border-[#CE1F26] bg-white text-[#CE1F26]"
                            : "border-[#E6D5C8] bg-white text-[#B8A99D]"
                        }`}
                      >
                        {isFilled ? (showPin ? char : "●") : "•"}
                      </div>
                    );
                  })}
                </div>

                {/* Input tersembunyi (sr-only) agar ketik lewat keyboard fisik tetap berfungsi */}
                <input
                  ref={pinInputRef}
                  id="pin-input"
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  maxLength={6}
                  aria-label="PIN 6 Angka"
                  value={pin}
                  onFocus={() => setActiveField("pin")}
                  onChange={(e) => {
                    setError(null);
                    setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                  }}
                  className="sr-only"
                />
              </div>

              {/* Tombol Angka Besar Bersama (untuk Nomor HP & PIN) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveField("phone")}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border transition ${
                        activeField === "phone"
                          ? "bg-[#CE1F26] text-white border-[#991319]"
                          : "bg-white text-[#5C534B] border-[#E6D5C8]"
                      }`}
                    >
                      Isi No. HP
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveField("pin")}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border inline-flex items-center gap-1 transition ${
                        activeField === "pin"
                          ? "bg-[#CE1F26] text-white border-[#991319]"
                          : "bg-white text-[#5C534B] border-[#E6D5C8]"
                      }`}
                    >
                      Isi PIN <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowKeypad((v) => !v)}
                    className="text-xs font-bold text-[#5C534B] underline"
                  >
                    {showKeypad ? "Sembunyikan" : "Tombol Angka"}
                  </button>
                </div>

                {showKeypad && (
                  <div className="grid grid-cols-3 gap-2">
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleDigit(d)}
                        className="min-h-[54px] rounded-2xl bg-[#FFF6F2] hover:bg-[#FDECEC] active:scale-95 border-2 border-[#F0DDD4] text-2xl font-black text-[#1E1B18] transition"
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleClearActive}
                      className="min-h-[54px] rounded-2xl bg-[#FAF3EE] border-2 border-[#EADCD2] text-xs font-extrabold text-[#5C534B]"
                    >
                      Hapus {activeField === "phone" ? "HP" : "PIN"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDigit("0")}
                      className="min-h-[54px] rounded-2xl bg-[#FFF6F2] hover:bg-[#FDECEC] active:scale-95 border-2 border-[#F0DDD4] text-2xl font-black text-[#1E1B18] transition"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={handleBackspace}
                      aria-label="Hapus satu angka"
                      className="min-h-[54px] rounded-2xl bg-[#FAF3EE] hover:bg-[#FDECEC] border-2 border-[#EADCD2] flex items-center justify-center text-[#A6141B]"
                    >
                      <Delete className="w-6 h-6" />
                    </button>
                  </div>
                )}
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
                className="shoji-btn-primary w-full min-h-[56px] rounded-2xl text-lg font-black flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <LogIn className="w-5 h-5" />
                {loading ? "Sedang Masuk..." : "Masuk ke RT 27"}
              </button>

              {/* Tautan Daftar Mandiri Warga RT 27 */}
              <div className="pt-2 text-center">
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
