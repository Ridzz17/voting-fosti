import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSession, safeCompareSecret } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const DEV_FALLBACK_ADMIN_PASSWORD = "fosti2026-admin";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(200),
});

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`admin-login:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan login panitia. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Email dan password wajib diisi." }, { status: 400 });
    }

    const adminEmail = (process.env.ADMIN_EMAIL || "panitia@fosti.ums.ac.id").toLowerCase().trim();

    // Rate limit tambahan per akun admin (tidak bisa dilewati dengan ganti IP/header)
    const accountRl = await checkRateLimit(`admin-login:account:${adminEmail}`, 10, 10 * 60 * 1000);
    if (!accountRl.allowed) {
      return NextResponse.json(
        {
          error: `Akun panitia sementara dikunci karena terlalu banyak percobaan. Coba lagi dalam ${accountRl.retryAfterSec} detik.`,
        },
        { status: 429 }
      );
    }

    const envPassword = process.env.ADMIN_PASSWORD?.trim();

    if (process.env.NODE_ENV === "production") {
      if (!envPassword || envPassword.length < 12 || envPassword === DEV_FALLBACK_ADMIN_PASSWORD) {
        return NextResponse.json(
          { error: "Konfigurasi ADMIN_PASSWORD production belum aman. Hubungi administrator server." },
          { status: 500 }
        );
      }
    }

    const adminPassword = envPassword || DEV_FALLBACK_ADMIN_PASSWORD;
    const emailMatch = safeCompareSecret(parsed.data.email.toLowerCase().trim(), adminEmail);
    const passwordMatch = safeCompareSecret(parsed.data.password, adminPassword);

    if (!emailMatch || !passwordMatch) {
      return NextResponse.json({ error: "Kredensial panitia tidak sesuai." }, { status: 401 });
    }

    await createAdminSession(adminEmail);

    await prisma.adminLog.create({
      data: {
        action: "ADMIN_LOGIN",
        detail: "Panitia masuk ke dashboard manajemen pemilihan.",
        actorEmail: adminEmail,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Terjadi kesalahan saat login admin." }, { status: 500 });
  }
}
