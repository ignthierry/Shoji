import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ShojiCard } from "@/components/ui/ShojiCard";
import { ShojiMascot, type MascotPose } from "@/components/mascot/ShojiMascot";

export function ModulePlaceholder({
  title,
  stage,
  pose,
  description,
}: {
  title: string;
  stage: string;
  pose: MascotPose;
  description: string;
}) {
  return (
    <div className="space-y-4">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#CE1F26]"
      >
        <ArrowLeft className="w-4 h-4" /> Kembali ke Beranda
      </Link>

      <ShojiCard watermark watermarkSize="lg" className="p-6">
        <span className="inline-block text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FDECEC] text-[#CE1F26] mb-3">
          {stage} • Siap Dibangun Berikutnya
        </span>
        <h1 className="text-2xl font-black text-[#1E1B18] mb-4">{title}</h1>
        <ShojiMascot pose={pose} size={112} mood="neutral" message={description} />
      </ShojiCard>
    </div>
  );
}
