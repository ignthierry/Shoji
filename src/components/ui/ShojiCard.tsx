import React from "react";

interface ShojiCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Tampilkan tanda air logo Shojiland di sudut kanan bawah kartu */
  watermark?: boolean;
  /** Posisi watermark opsional */
  watermarkSize?: "sm" | "md" | "lg";
  /** Varian warna permukaan kartu */
  variant?: "default" | "crimson" | "soft";
}

/**
 * Kartu khas RT 27 Shojiland bergaya Curves Soft-Lifted
 * dengan tanda air (watermark) halus logo kamon Perumahan Shojiland.
 * Tanpa wrapper ekstra agar class layout (space-y-*, flex, grid, gap-*)
 * bekerja langsung dan presisi pada elemen anak.
 */
export function ShojiCard({
  children,
  className = "",
  watermark = true,
  watermarkSize = "md",
  variant = "default",
  ...props
}: ShojiCardProps) {
  const sizeClass =
    watermarkSize === "sm"
      ? "w-24 h-24 -right-4 -bottom-4"
      : watermarkSize === "lg"
      ? "w-44 h-44 -right-8 -bottom-8"
      : "w-32 h-32 -right-5 -bottom-5";

  const variantClass =
    variant === "crimson"
      ? "bg-gradient-to-br from-[#D9252D] via-[#CE1F26] to-[#A6141B] text-white border-2 border-[#991319] shadow-lg"
      : variant === "soft"
      ? "bg-[#FFF4F2] border-2 border-[#F5D0CE] text-[#1E1B18]"
      : "shoji-card";

  return (
    <div
      className={`relative overflow-hidden rounded-[1.75rem] p-5 [&>*:not([data-shoji-watermark])]:relative [&>*:not([data-shoji-watermark])]:z-10 ${variantClass} ${className}`}
      {...props}
    >
      {children}
      {watermark && (
        <img
          data-shoji-watermark="true"
          src="/images/brand/shojiland-crest.png"
          alt=""
          aria-hidden="true"
          className={`pointer-events-none select-none absolute z-0 !mt-0 ${sizeClass} object-contain ${
            variant === "crimson"
              ? "opacity-[0.14] brightness-0 invert"
              : "opacity-[0.065]"
          }`}
        />
      )}
    </div>
  );
}
