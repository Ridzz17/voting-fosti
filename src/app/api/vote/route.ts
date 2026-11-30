import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getVoterSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateReceiptCode } from "@/lib/utils";

const voteSchema = z.object({
  candidateId: z.string().min(1, "Kandidat wajib dipilih"),
});

export async function POST(request: NextRequest) {
  const session = await getVoterSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi login berakhir. Silakan masuk kembali." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = voteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Pilihan tidak valid." },
        { status: 400 }
      );
    }

    const config = await prisma.electionConfig.findUnique({
      where: { id: "default" },
    });

    const now = new Date();
    if (!config || config.status !== "OPEN") {
      return NextResponse.json(
        { error: "Pemilihan saat ini tidak sedang dibuka." },
        { status: 403 }
      );
    }
    if (now < config.startAt || now > config.endAt) {
      return NextResponse.json(
        { error: "Waktu pemilihan berada di luar jadwal yang ditentukan." },
        { status: 403 }
      );
    }

    const voter = await prisma.voter.findUnique({
      where: { email: session.email },
    });

    if (!voter) {
      return NextResponse.json(
        { error: "Data DPT Anda belum terverifikasi." },
        { status: 403 }
      );
    }

    if (
      voter.verificationStatus !== "AUTO_VERIFIED" &&
      voter.verificationStatus !== "APPROVED"
    ) {
      return NextResponse.json(
        { error: "Akun Anda masih menunggu verifikasi panitia." },
        { status: 403 }
      );
    }

    if (voter.hasVoted) {
      return NextResponse.json(
        { error: "Anda sudah menggunakan hak suara sebelumnya." },
        { status: 409 }
      );
    }

    const candidate = await prisma.candidate.findUnique({
      where: { id: parsed.data.candidateId },
    });
    if (!candidate) {
      return NextResponse.json({ error: "Kandidat tidak ditemukan." }, { status: 404 });
    }

    const receiptCode = generateReceiptCode();
    const votedAt = new Date();

    // Transaksi atomik: mencegah double-vote (race condition) dan memisahkan suara dari identitas pemilih
    await prisma.$transaction(async (tx) => {
      const updated = await tx.voter.updateMany({
        where: {
          id: voter.id,
          hasVoted: false,
        },
        data: {
          hasVoted: true,
          votedAt,
          receiptCode,
        },
      });

      if (updated.count !== 1) {
        throw new Error("ALREADY_VOTED");
      }

      // Disimpan TANPA voterId agar rahasia (LUBER JURDIL)
      await tx.vote.create({
        data: {
          candidateId: candidate.id,
        },
      });
    });

    return NextResponse.json({
      ok: true,
      receiptCode,
      votedAt: votedAt.toISOString(),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "ALREADY_VOTED") {
      return NextResponse.json(
        { error: "Suara Anda sudah tercatat sebelumnya." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Gagal menyimpan suara. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
