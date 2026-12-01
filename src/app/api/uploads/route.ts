import { NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { getSessionUser } from "@/lib/auth";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_FOLDERS = new Set(["payments", "receipts", "complaints", "announcements"]);

/**
 * POST /api/uploads
 * Menerima file gambar (multipart/form-data), memvalidasi ukuran & format,
 * lalu mengompresi ke WebP ringan agar hemat kuota di HP warga.
 */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") ?? "payments").trim();
    const folder = ALLOWED_FOLDERS.has(folderRaw) ? folderRaw : "payments";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Hanya file gambar (JPG, PNG, WebP) yang diperbolehkan." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Ukuran foto maksimal 5 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const inputBuffer = Buffer.from(arrayBuffer);

    // Kompresi & ubah ke WebP max lebar 1280px
    const webpBuffer = await sharp(inputBuffer)
      .rotate()
      .resize({ width: 1280, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    const uploadDir = path.join(
      process.cwd(),
      "public",
      "images",
      "uploads",
      folder
    );
    fs.mkdirSync(uploadDir, { recursive: true });

    const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.webp`;
    const filePath = path.join(uploadDir, filename);
    fs.writeFileSync(filePath, webpBuffer);

    return NextResponse.json(
      { url: `/images/uploads/${folder}/${filename}` },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /uploads POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal mengunggah foto. Pastikan file adalah gambar yang valid." },
      { status: 500 }
    );
  }
}
