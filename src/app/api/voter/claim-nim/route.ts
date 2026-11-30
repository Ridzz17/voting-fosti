import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createVoterSession, getVoterSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { evaluateNameMatch } from "@/lib/name-match";
import { checkRateLimit } from "@/lib/rate-limit";

const claimSchema = z.object({
  nim: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z0-9]{5,20}$/.test(v), {
      message: "NIM hanya boleh berisi huruf dan angka (5-20 karakter).",
    }),
});

export async function POST(request: NextRequest) {
  const session = await getVoterSession();
  if (!session) {
    return NextResponse.json(
      { error: "Silakan login dengan email kampus terlebih dahulu." },
      { status: 401 }
    );
  }

  // Batasi percobaan klaim per akun email untuk mencegah enumerasi NIM DPT
  const rl = await checkRateLimit(`claim-nim:${session.email}`, 15, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan verifikasi NIM. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = claimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Format NIM tidak valid." },
        { status: 400 }
      );
    }

    const { nim } = parsed.data;

    // Transaksi atomik untuk mencegah race condition (TOCTOU) saat klaim NIM bersamaan
    const result = await prisma.$transaction(async (tx) => {
      const alreadyClaimedByEmail = await tx.voter.findUnique({
        where: { email: session.email },
      });
      if (alreadyClaimedByEmail && alreadyClaimedByEmail.nim !== nim) {
        return {
          error: `Email ${session.email} sudah terhubung dengan NIM ${alreadyClaimedByEmail.nim}.`,
          status: 409 as const,
        };
      }

      const voter = await tx.voter.findUnique({ where: { nim } });
      if (!voter) {
        return {
          error: `NIM ${nim} tidak ditemukan dalam Daftar Pemilih Tetap (DPT) FOSTI 2026. Hubungi panitia jika Anda anggota aktif.`,
          status: 404 as const,
        };
      }

      if (voter.email && voter.email !== session.email) {
        return {
          error: `NIM ${nim} sudah diklaim oleh akun email kampus lain. Jika ini adalah kesalahan, hubungi panitia.`,
          status: 409 as const,
        };
      }

      if (voter.verificationStatus === "REJECTED") {
        return {
          error: "Verifikasi NIM Anda sebelumnya ditolak panitia. Hubungi panitia untuk peninjauan ulang.",
          status: 403 as const,
        };
      }

      const { matched, score } = evaluateNameMatch(session.googleName, voter.fullName);
      const nextStatus =
        voter.verificationStatus === "APPROVED"
          ? "APPROVED"
          : matched
            ? "AUTO_VERIFIED"
            : "PENDING_REVIEW";

      const claimed = await tx.voter.updateMany({
        where: {
          id: voter.id,
          OR: [{ email: null }, { email: session.email }],
        },
        data: {
          email: session.email,
          googleName: session.googleName,
          verificationStatus: nextStatus,
          rejectionReason: null,
        },
      });

      if (claimed.count !== 1) {
        return {
          error: `NIM ${nim} baru saja diklaim oleh akun email kampus lain.`,
          status: 409 as const,
        };
      }

      return {
        ok: true as const,
        score,
        voter: {
          id: voter.id,
          nim: voter.nim,
          fullName: voter.fullName,
          batch: voter.batch,
          verificationStatus: nextStatus,
        },
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await createVoterSession({
      email: session.email,
      googleName: session.googleName,
      voterId: result.voter.id,
      nim: result.voter.nim,
    });

    return NextResponse.json({
      ok: true,
      status: result.voter.verificationStatus,
      matchScore: result.score,
      voter: {
        nim: result.voter.nim,
        fullName: result.voter.fullName,
        batch: result.voter.batch,
        verificationStatus: result.voter.verificationStatus,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses verifikasi NIM. Coba beberapa saat lagi." },
      { status: 500 }
    );
  }
}
