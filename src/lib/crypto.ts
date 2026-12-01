import crypto from "crypto";

/**
 * Modul Enkripsi Data Sensitif (NIK & Nomor KK)
 * - Enkripsi: AES-256-GCM (terautentikasi, aman dari manipulasi ciphertext)
 * - Blind Index: HMAC-SHA256 agar pencarian exact & cek duplikasi bekerja tanpa dekripsi massal
 * - Masking: menampilkan 4 digit awal & 4 digit akhir untuk tampilan harian
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // Standar NIST untuk GCM

function getEncryptionKey(): Buffer {
  const hexKey = process.env.DATA_ENCRYPTION_KEY;
  if (!hexKey || hexKey.length !== 64) {
    throw new Error(
      "DATA_ENCRYPTION_KEY tidak valid. Harus berupa 64 karakter hex (32 byte) di file .env."
    );
  }
  return Buffer.from(hexKey, "hex");
}

function getBlindIndexSecret(): string {
  const secret = process.env.BLIND_INDEX_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "BLIND_INDEX_SECRET tidak valid. Minimal 32 karakter di file .env."
    );
  }
  return secret;
}

/** Bersihkan input NIK/KK agar hanya berisi digit angka */
export function sanitizeNumericId(value: string): string {
  return value.replace(/\D/g, "").trim();
}

/** Enkripsi teks sensitif -> format "ivHex:authTagHex:cipherHex" */
export function encryptSensitive(plainText: string): string {
  const clean = plainText.trim();
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(clean, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/** Dekripsi ciphertext "ivHex:authTagHex:cipherHex" kembali ke teks asli */
export function decryptSensitive(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Format data terenkripsi tidak valid.");
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/** Hash deterministik HMAC-SHA256 untuk pencarian & indeks unik di MySQL */
export function createBlindIndex(value: string): string {
  const normalized = sanitizeNumericId(value);
  return crypto
    .createHmac("sha256", getBlindIndexSecret())
    .update(normalized)
    .digest("hex");
}

/** Masking NIK/KK: contoh "3515081205850004" -> "3515********0004" */
export function maskIdentityNumber(value: string): string {
  const clean = sanitizeNumericId(value);
  if (clean.length <= 8) {
    return "*".repeat(clean.length);
  }
  const start = clean.slice(0, 4);
  const end = clean.slice(-4);
  return `${start}${"*".repeat(clean.length - 8)}${end}`;
}
