import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

export const VOTER_COOKIE = "fosti_voter_session";
export const ADMIN_COOKIE = "fosti_admin_session";

const DEV_FALLBACK_SECRET = "fosti-ums-2026-dev-secret-change-in-production-32chars";

// Cache lokal tambahan di memori; sumber kebenaran utama ada di tabel RevokedToken (PostgreSQL)
const localRevokedJtis = new Map<string, number>();

export async function revokeJti(jti: string, expSeconds?: number) {
  const expMs = expSeconds ? expSeconds * 1000 : Date.now() + 12 * 60 * 60 * 1000;
  localRevokedJtis.set(jti, expMs);
  try {
    await prisma.revokedToken.upsert({
      where: { jti },
      update: { expiresAt: new Date(expMs) },
      create: { jti, expiresAt: new Date(expMs) },
    });
    // Bersihkan token kadaluarsa secara ringan
    await prisma.revokedToken.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
  } catch {
    // Tetap terblokir di cache lokal jika DB sementara tidak terjangkau
  }
}

export async function isJtiRevoked(jti?: string): Promise<boolean> {
  if (!jti) return false;
  const localExp = localRevokedJtis.get(jti);
  if (localExp) {
    if (localExp > Date.now()) return true;
    localRevokedJtis.delete(jti);
  }
  try {
    const row = await prisma.revokedToken.findUnique({ where: { jti } });
    if (!row) return false;
    if (row.expiresAt <= new Date()) {
      await prisma.revokedToken.delete({ where: { jti } }).catch(() => {});
      return false;
    }
    localRevokedJtis.set(jti, row.expiresAt.getTime());
    return true;
  } catch {
    return false;
  }
}

function getSecret() {
  const envSecret = process.env.AUTH_SECRET?.trim();
  if (process.env.NODE_ENV === "production") {
    if (!envSecret || envSecret.length < 32 || envSecret === DEV_FALLBACK_SECRET) {
      throw new Error(
        "Konfigurasi keamanan tidak valid: AUTH_SECRET wajib diisi minimal 32 karakter acak di production."
      );
    }
    return new TextEncoder().encode(envSecret);
  }
  return new TextEncoder().encode(envSecret || DEV_FALLBACK_SECRET);
}

/**
 * Perbandingan secret constant-time menggunakan digest SHA-256 agar kebal timing attack.
 */
export function safeCompareSecret(input: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export interface VoterSession {
  email: string;
  googleName: string;
  voterId?: string;
  nim?: string;
}

export interface AdminSession {
  email: string;
  role: "ADMIN";
}

export async function createVoterSession(payload: VoterSession) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getSecret());

  const cookieStore = await cookies();
  cookieStore.set(VOTER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export async function getVoterSession(): Promise<VoterSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(VOTER_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (await isJtiRevoked(payload.jti)) return null;
    if (typeof payload.email !== "string" || typeof payload.googleName !== "string") {
      return null;
    }
    return {
      email: payload.email,
      googleName: payload.googleName,
      voterId: typeof payload.voterId === "string" ? payload.voterId : undefined,
      nim: typeof payload.nim === "string" ? payload.nim : undefined,
    };
  } catch {
    return null;
  }
}

export async function clearVoterSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(VOTER_COOKIE)?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, getSecret());
      if (payload.jti) await revokeJti(payload.jti, payload.exp);
    } catch {
      // Token invalid/expired, no need to revoke
    }
  }
  cookieStore.delete(VOTER_COOKIE);
}

export async function createAdminSession(email: string) {
  const token = await new SignJWT({ email, role: "ADMIN" })
    .setProtectedHeader({ alg: "HS256" })
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getSecret());

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (await isJtiRevoked(payload.jti)) return null;
    if (payload.role !== "ADMIN" || typeof payload.email !== "string") {
      return null;
    }
    return { email: payload.email, role: "ADMIN" };
  } catch {
    return null;
  }
}

export async function clearAdminSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE)?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, getSecret());
      if (payload.jti) await revokeJti(payload.jti, payload.exp);
    } catch {
      // Token invalid/expired, no need to revoke
    }
  }
  cookieStore.delete(ADMIN_COOKIE);
}

export function getAllowedDomain(): string {
  return (process.env.ALLOWED_EMAIL_DOMAIN || "student.ums.ac.id").toLowerCase().trim();
}

/**
 * Validasi & normalisasi ketat email kampus:
 * - Tepat satu '@'
 * - Domain harus persis sama dengan ALLOWED_EMAIL_DOMAIN
 * - Menolak plus-addressing ('+tag') agar 1 akun tidak bisa membuat alias ganda
 * - Hanya izinkan karakter local-part standar (a-z, 0-9, '.', '_', '-')
 */
export function normalizeAndValidateCampusEmail(
  rawEmail: string
): { valid: true; email: string } | { valid: false; reason: string } {
  const cleaned = rawEmail.toLowerCase().trim();
  const parts = cleaned.split("@");
  const domain = getAllowedDomain();

  if (parts.length !== 2) {
    return { valid: false, reason: "Format email tidak valid." };
  }

  const [localPart, emailDomain] = parts;
  if (emailDomain !== domain) {
    return { valid: false, reason: `Wajib menggunakan email kampus berakhiran @${domain}.` };
  }

  if (localPart.includes("+")) {
    return {
      valid: false,
      reason: "Email alias dengan tanda '+' tidak diperbolehkan. Gunakan email kampus utama.",
    };
  }

  if (!/^[a-z0-9._-]{2,64}$/.test(localPart) || localPart.startsWith(".") || localPart.endsWith(".") || localPart.includes("..")) {
    return { valid: false, reason: "Format nama pengguna email kampus tidak valid." };
  }

  return { valid: true, email: `${localPart}@${emailDomain}` };
}

export function isCampusEmail(email: string): boolean {
  return normalizeAndValidateCampusEmail(email).valid;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}
