import React from "react";
import Link from "next/link";
import { CheckCircle2, ShieldAlert, FileCheck2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { LETTER_TYPE_LABELS } from "@/lib/pdf-letter";
import { formatTanggalID } from "@/lib/format";
import { ShojiCard } from "@/components/ui/ShojiCard";

export default async function PublicVerifyLetterPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  const [letter, rtSetting] = await Promise.all([
    prisma.letterRequest.findUnique({
      where: { verificationCode: code },
      include: {
        resident: {
          select: {
            fullName: true,
            nikMasked: true,
            household: {
              select: { house: { select: { fullAddress: true } } },
            },
          },
        },
      },
    }),
    prisma.rtSetting.findFirst(),
  ]);

  const isValid =
    letter !== null &&
    (letter.status === "disetujui_rw" || letter.status === "disetujui_rt");

  return (
    <div className="min-h-dvh bg-[#FFFBF7] py-8 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        {/* Header Resmi Shojiland */}
        <div className="text-center space-y-2">
          <img
            src="/images/brand/shojiland-logo.png"
            alt="Logo Perumahan Shojiland"
            className="h-16 mx-auto object-contain"
          />
          <p className="text-xs font-black uppercase tracking-widest text-[#CE1F26]">
            Verifikasi Keaslian Surat Digital • RT {rtSetting?.rtNumber ?? "27"}{" "}
            / RW {rtSetting?.rwNumber ?? "06"}
          </p>
        </div>

        {isValid && letter ? (
          <ShojiCard watermark watermarkSize="lg" className="p-6 space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#ECFDF3] border-2 border-[#86EFAC]">
              <CheckCircle2 className="w-8 h-8 text-[#16A34A] shrink-0" />
              <div>
                <h1 className="text-base font-black text-[#14532D]">
                  SURAT RESMI & TERVERIFIKASI
                </h1>
                <p className="text-xs font-bold text-[#166534]">
                  {letter.status === "disetujui_rw"
                    ? "Telah disahkan secara digital oleh RT 27 & RW 06"
                    : "Telah disetujui RT 27 (menunggu pengesahan RW 06)"}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3 py-2 border-b border-[#F0E4DB]">
                <span className="font-bold text-[#5C534B]">Nomor Surat</span>
                <span className="font-black text-[#CE1F26] text-right">
                  {letter.letterNumber ?? "-"}
                </span>
              </div>
              <div className="flex justify-between gap-3 py-2 border-b border-[#F0E4DB]">
                <span className="font-bold text-[#5C534B]">Jenis Surat</span>
                <span className="font-black text-[#1E1B18] text-right">
                  {LETTER_TYPE_LABELS[letter.letterType]}
                </span>
              </div>
              <div className="flex justify-between gap-3 py-2 border-b border-[#F0E4DB]">
                <span className="font-bold text-[#5C534B]">Nama Warga</span>
                <span className="font-black text-[#1E1B18] text-right">
                  {letter.resident.fullName}
                </span>
              </div>
              <div className="flex justify-between gap-3 py-2 border-b border-[#F0E4DB]">
                <span className="font-bold text-[#5C534B]">NIK (Tersamar)</span>
                <span className="font-bold text-[#1E1B18] text-right">
                  {letter.resident.nikMasked}
                </span>
              </div>
              <div className="flex justify-between gap-3 py-2 border-b border-[#F0E4DB]">
                <span className="font-bold text-[#5C534B]">Alamat</span>
                <span className="font-black text-[#1E1B18] text-right">
                  {letter.resident.household.house.fullAddress}, RT{" "}
                  {rtSetting?.rtNumber ?? "27"} Shojiland
                </span>
              </div>
              <div className="py-2 border-b border-[#F0E4DB]">
                <span className="block font-bold text-[#5C534B] mb-1">
                  Keperluan
                </span>
                <span className="font-bold text-[#1E1B18]">{letter.purpose}</span>
              </div>
              <div className="flex justify-between gap-3 py-2 border-b border-[#F0E4DB]">
                <span className="font-bold text-[#5C534B]">Disetujui RT 27</span>
                <span className="font-bold text-[#1E1B18] text-right">
                  {letter.rtApprovedAt
                    ? formatTanggalID(letter.rtApprovedAt)
                    : "-"}{" "}
                  ({rtSetting?.rtHeadName ?? "Ketua RT 27"})
                </span>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <span className="font-bold text-[#5C534B]">Disetujui RW 06</span>
                <span className="font-bold text-[#1E1B18] text-right">
                  {letter.rwApprovedAt
                    ? formatTanggalID(letter.rwApprovedAt)
                    : "Menunggu"}{" "}
                  {letter.rwApprovedAt
                    ? `(${rtSetting?.rwHeadName ?? "Ketua RW 06"})`
                    : ""}
                </span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-center gap-2 text-xs font-bold text-[#5C534B]">
              <FileCheck2 className="w-4 h-4 text-[#16A34A]" />
              Kode Verifikasi: <code>{letter.verificationCode}</code>
            </div>
          </ShojiCard>
        ) : (
          <ShojiCard watermark={false} className="p-6 text-center space-y-3">
            <ShieldAlert className="w-12 h-12 text-[#CE1F26] mx-auto" />
            <h1 className="text-xl font-black text-[#1E1B18]">
              Surat Tidak Ditemukan atau Belum Sah
            </h1>
            <p className="text-sm font-semibold text-[#5C534B]">
              Kode QR yang Anda pindai tidak cocok dengan surat resmi yang
              terdaftar di sistem RT 27 Perumahan Shojiland.
            </p>
          </ShojiCard>
        )}

        <div className="text-center">
          <Link
            href="/login"
            className="text-xs font-extrabold text-[#CE1F26] underline"
          >
            Masuk ke Aplikasi Warga RT 27 Perumahan Shojiland
          </Link>
        </div>
      </div>
    </div>
  );
}
