"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Home,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { ShojiMascot } from "@/components/mascot/ShojiMascot";
import { useElderlyMode } from "@/context/ElderlyModeContext";

interface HouseOption {
  id: number;
  blok: string;
  noRumah: string;
  fullAddress: string;
}

export default function DaftarWargaPage() {
  const { elderlyMode, toggleElderlyMode } = useElderlyMode();

  const [houses, setHouses] = useState<HouseOption[]>([]);
  const [selectedBlok, setSelectedBlok] = useState("EA");
  const [houseId, setHouseId] = useState("");
  const [occupancyStatus, setOccupancyStatus] = useState<
    "tetap" | "kontrak" | "kos"
  >("tetap");
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<"L" | "P">("L");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [noKk, setNoKk] = useState("");
  const [nik, setNik] = useState("");
  const [occupation, setOccupation] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/register")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.houses)) {
          setHouses(d.houses);
          const firstInBlok = d.houses.find(
            (h: HouseOption) => h.blok === "EA"
          );
          if (firstInBlok) setHouseId(String(firstInBlok.id));
        }
      })
      .catch(() => undefined);
  }, []);

  const uniqueBlocks = Array.from(new Set(houses.map((h) => h.blok)));
  const housesInBlock = houses.filter((h) => h.blok === selectedBlok);

  const handleSelectBlock = (blok: string) => {
    setSelectedBlok(blok);
    const first = houses.find((h) => h.blok === blok);
    setHouseId(first ? String(first.id) : "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!houseId) {
      setError("Pilih alamat rumah Anda terlebih dahulu.");
      return;
    }
    if (pin.length !== 6) {
      setError("PIN harus terdiri dari tepat 6 angka.");
      return;
    }
    if (pin !== confirmPin) {
      setError("Ulangi PIN tidak sama dengan PIN yang Anda buat.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          houseId: Number(houseId),
          occupancyStatus,
          fullName,
          gender,
          phone,
          pin,
          noKk,
          nik,
          occupation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal mengirim pendaftaran.");
        return;
      }
      setSuccessMsg(data.message);
    } catch {
      setError("Gagal terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FFFBF7] flex flex-col">
      {/* Curved Header */}
      <div className="relative bg-gradient-to-br from-[#D9252D] via-[#CE1F26] to-[#9E1219] text-white rounded-b-[2.5rem] pb-12 pt-5 px-4 shadow-[0_14px_32px_-12px_rgba(166,20,27,0.5)] overflow-hidden">
        <img
          src="/images/brand/shojiland-crest.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -right-10 -top-10 w-48 h-48 opacity-[0.12] brightness-0 invert"
        />

        <div className="relative z-10 max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-4">
            <Link
              href="/login"
              className="min-h-[40px] px-3.5 rounded-xl bg-white/15 border border-white/30 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" /> Kembali Login
            </Link>

            <button
              type="button"
              onClick={toggleElderlyMode}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 ${
                elderlyMode
                  ? "bg-white text-[#A6141B] border-white"
                  : "bg-white/15 text-white border-white/30"
              }`}
            >
              <Eye className="w-4 h-4" />
              {elderlyMode ? "Lansia: ON" : "Teks Besar"}
            </button>
          </div>

          <h1 className="text-2xl font-black leading-tight">
            Daftar Mandiri Warga RT 27
          </h1>
          <p className="text-sm font-semibold text-white/90 mt-1">
            Cluster E • Perumahan Shojiland (RT 27 / RW 06)
          </p>
        </div>
      </div>

      {/* Form Card */}
      <div className="flex-1 w-full max-w-lg mx-auto px-4 -mt-8 pb-12">
        <ShojiCard watermark watermarkSize="lg" className="p-5 sm:p-6 space-y-5">
          {successMsg ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-16 h-16 rounded-full bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h2 className="text-xl font-black text-[#1E1B18]">
                Pendaftaran Berhasil Dikirim!
              </h2>
              <p className="text-sm font-semibold text-[#5C534B] leading-relaxed">
                {successMsg}
              </p>
              <Link
                href="/login"
                className="shoji-btn-primary w-full min-h-[52px] rounded-2xl text-base font-black inline-flex items-center justify-center"
              >
                Kembali ke Halaman Masuk
              </Link>
            </div>
          ) : (
            <>
              <ShojiMascot
                pose="welcome"
                size={80}
                mood="happy"
                message="Selamat datang warga Cluster E! Isi data diri Anda di bawah ini. Demi keamanan, akun akan aktif setelah disetujui Ketua RT 27 / Sekretaris."
              />

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* 1. Alamat Rumah Blok EA-EJ */}
                <div className="rounded-2xl bg-[#FFF8F5] border-2 border-[#F0E0D6] p-4 space-y-3">
                  <p className="text-xs font-black uppercase text-[#CE1F26] flex items-center gap-1.5">
                    <Home className="w-4 h-4" /> 1. Alamat Rumah di Cluster E
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-extrabold mb-1">
                        Pilih Blok
                      </label>
                      <select
                        value={selectedBlok}
                        onChange={(e) => handleSelectBlock(e.target.value)}
                        className="w-full min-h-[48px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-black"
                      >
                        {uniqueBlocks.map((b) => (
                          <option key={b} value={b}>
                            Blok {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold mb-1">
                        Nomor Rumah
                      </label>
                      <select
                        required
                        value={houseId}
                        onChange={(e) => setHouseId(e.target.value)}
                        className="w-full min-h-[48px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-black"
                      >
                        {housesInBlock.map((h) => (
                          <option key={h.id} value={h.id}>
                            No {h.noRumah} ({h.fullAddress})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold mb-1.5">
                      Status Tinggal
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ["tetap", "Tetap"],
                          ["kontrak", "Kontrak"],
                          ["kos", "Kos"],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setOccupancyStatus(val)}
                          className={`min-h-[42px] rounded-xl border-2 text-xs font-black ${
                            occupancyStatus === val
                              ? "bg-[#CE1F26] text-white border-[#991319]"
                              : "bg-white text-[#1E1B18] border-[#E6D5C8]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 2. Identitas Kepala Keluarga / Penghuni */}
                <div className="space-y-3">
                  <p className="text-xs font-black uppercase text-[#CE1F26] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> 2. Data Diri (NIK & KK
                    Terenkripsi)
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-extrabold mb-1">
                        Nama Lengkap Sesuai KTP
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Agus Setiawan"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold mb-1">
                        Nomor KK (16 Angka)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={16}
                        placeholder="3515xxxxxxxxxxxx"
                        value={noKk}
                        onChange={(e) =>
                          setNoKk(e.target.value.replace(/\D/g, "").slice(0, 16))
                        }
                        className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold mb-1">
                        NIK KTP (16 Angka)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={16}
                        placeholder="3515xxxxxxxxxxxx"
                        value={nik}
                        onChange={(e) =>
                          setNik(e.target.value.replace(/\D/g, "").slice(0, 16))
                        }
                        className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold mb-1">
                        Jenis Kelamin
                      </label>
                      <select
                        value={gender}
                        onChange={(e) =>
                          setGender(e.target.value as "L" | "P")
                        }
                        className="w-full min-h-[48px] px-3 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                      >
                        <option value="L">Laki-laki</option>
                        <option value="P">Perempuan</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold mb-1">
                        Pekerjaan (Opsional)
                      </label>
                      <input
                        type="text"
                        placeholder="Mis. Karyawan / Wiraswasta"
                        value={occupation}
                        onChange={(e) => setOccupation(e.target.value)}
                        className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Akun Login (No HP + PIN 6 Angka) */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black uppercase text-[#CE1F26]">
                      3. Nomor HP & Buat PIN Login
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      className="text-xs font-extrabold text-[#CE1F26] inline-flex items-center gap-1"
                    >
                      {showPin ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" /> Sembunyikan
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" /> Lihat PIN
                        </>
                      )}
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold mb-1">
                      Nomor HP (WhatsApp)
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      required
                      placeholder="0812xxxxxxxx"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-base font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-extrabold mb-1">
                        Buat PIN (6 Angka)
                      </label>
                      <input
                        type={showPin ? "text" : "password"}
                        inputMode="numeric"
                        required
                        maxLength={6}
                        placeholder="6 angka"
                        value={pin}
                        onChange={(e) =>
                          setPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                        }
                        className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-base font-black tracking-widest"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold mb-1">
                        Ulangi PIN
                      </label>
                      <input
                        type={showPin ? "text" : "password"}
                        inputMode="numeric"
                        required
                        maxLength={6}
                        placeholder="Ketik ulang"
                        value={confirmPin}
                        onChange={(e) =>
                          setConfirmPin(
                            e.target.value.replace(/\D/g, "").slice(0, 6)
                          )
                        }
                        className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-base font-black tracking-widest"
                      />
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="rounded-2xl bg-[#FFF0F0] border-2 border-[#E04F5F] px-4 py-3 text-sm font-bold text-[#8F1118]">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="shoji-btn-primary w-full min-h-[54px] rounded-2xl text-base font-black inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <UserPlus className="w-5 h-5" />
                  {submitting ? "Mengirim Pendaftaran..." : "Daftar Sekarang"}
                </button>
              </form>
            </>
          )}
        </ShojiCard>
      </div>
    </div>
  );
}
