import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createVoterSession,
  isGoogleOAuthConfigured,
  normalizeAndValidateCampusEmail,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const demoLoginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
  googleName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(100),
});

export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Mode demo dinonaktifkan secara permanen di lingkungan production." },
      { status: 403 }
    );
  }

  if (isGoogleOAuthConfigured()) {
    return NextResponse.json(
      { error: "Mode demo nonaktif karena Google OAuth sudah dikonfigurasi." },
      { status: 403 }
    );
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`demo-login:${ip}`, 25, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan login. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = demoLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data tidak valid" },
        { status: 400 }
      );
    }

    const emailCheck = normalizeAndValidateCampusEmail(parsed.data.email);
    if (!emailCheck.valid) {
      return NextResponse.json({ error: emailCheck.reason }, { status: 400 });
    }

    const email = emailCheck.email;
    const googleName = parsed.data.googleName.trim();

    const existingVoter = await prisma.voter.findUnique({ where: { email } });

    await createVoterSession({
      email,
      googleName,
      voterId: existingVoter?.id,
      nim: existingVoter?.nim,
    });

    let nextRoute = "/verify";
    if (existingVoter?.hasVoted) {
      nextRoute = "/receipt";
    } else if (
      existingVoter &&
      (existingVoter.verificationStatus === "AUTO_VERIFIED" ||
        existingVoter.verificationStatus === "APPROVED")
    ) {
      nextRoute = "/vote";
    }

    return NextResponse.json({ ok: true, nextRoute });
  } catch {
    return NextResponse.json({ error: "Terjadi kesalahan saat memproses login." }, { status: 500 });
  }
}
