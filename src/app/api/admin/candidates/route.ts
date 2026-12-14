import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const DATA_IMAGE_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_DATA_IMAGE_LENGTH = 400_000; // ~300KB max compressed image

const safePhotoUrlSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith("data:")) {
        return val.length <= MAX_DATA_IMAGE_LENGTH && DATA_IMAGE_REGEX.test(val);
      }
      if (val.startsWith("/") && !val.startsWith("//")) {
        return val.length <= 500;
      }
      if (val.length > 1000) return false;
      try {
        const u = new URL(val);
        return u.protocol === "https:";
      } catch {
        return false;
      }
    },
    {
      message:
        "Foto kandidat harus berupa upload JPG/PNG/WebP (maks ~300KB), URL https://, atau path lokal (/...).",
    }
  );

const candidateSchema = z.object({
  orderNumber: z.coerce.number().int().min(1).max(20),
  name: z.string().trim().min(2).max(120),
  nim: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z0-9]{5,20}$/.test(v), {
      message: "NIM kandidat hanya boleh berisi huruf dan angka (5-20 karakter).",
    }),
  batch: z
    .string()
    .trim()
    .refine((v) => /^\d{4}$/.test(v), { message: "Angkatan kandidat harus 4 digit angka." }),
  tagline: z.string().trim().min(5).max(200),
  vision: z.string().trim().min(10).max(2000),
  missions: z.array(z.string().trim().min(3).max(500)).min(1).max(15),
  photoUrl: safePhotoUrlSchema,
});

export async function POST(request: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const config = await prisma.electionConfig.findUnique({ where: { id: "default" } });
  if (config && config.status !== "DRAFT") {
    return NextResponse.json(
      { error: "Data kandidat hanya dapat diubah saat status pemilihan DRAFT." },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const parsed = candidateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data kandidat tidak valid." },
        { status: 400 }
      );
    }

    // Cegah NIM kandidat ganda pada nomor urut berbeda
    const duplicateNim = await prisma.candidate.findFirst({
      where: {
        nim: parsed.data.nim,
        NOT: { orderNumber: parsed.data.orderNumber },
      },
    });
    if (duplicateNim) {
      return NextResponse.json(
        {
          error: `NIM ${parsed.data.nim} sudah terdaftar sebagai kandidat No. ${duplicateNim.orderNumber}.`,
        },
        { status: 409 }
      );
    }

    const candidate = await prisma.candidate.upsert({
      where: { orderNumber: parsed.data.orderNumber },
      update: {
        name: parsed.data.name,
        nim: parsed.data.nim,
        batch: parsed.data.batch,
        tagline: parsed.data.tagline,
        vision: parsed.data.vision,
        missions: JSON.stringify(parsed.data.missions),
        photoUrl: parsed.data.photoUrl || null,
      },
      create: {
        orderNumber: parsed.data.orderNumber,
        name: parsed.data.name,
        nim: parsed.data.nim,
        batch: parsed.data.batch,
        tagline: parsed.data.tagline,
        vision: parsed.data.vision,
        missions: JSON.stringify(parsed.data.missions),
        photoUrl: parsed.data.photoUrl || null,
      },
    });

    await prisma.adminLog.create({
      data: {
        action: "UPSERT_CANDIDATE",
        detail: `Menyimpan kandidat No. ${candidate.orderNumber}: ${candidate.name}.`,
        actorEmail: admin.email,
      },
    });

    return NextResponse.json({ ok: true, candidate });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan kandidat." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const config = await prisma.electionConfig.findUnique({ where: { id: "default" } });
  if (config && config.status !== "DRAFT") {
    return NextResponse.json(
      { error: "Kandidat hanya dapat dihapus saat status pemilihan DRAFT." },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID kandidat wajib diisi." }, { status: 400 });
  }

  const target = await prisma.candidate.findUnique({
    where: { id },
    include: { _count: { select: { votes: true } } },
  });
  if (!target) {
    return NextResponse.json({ error: "Kandidat tidak ditemukan." }, { status: 404 });
  }

  if (target._count.votes > 0) {
    return NextResponse.json(
      { error: "Tidak dapat menghapus kandidat yang sudah memiliki suara tercatat." },
      { status: 400 }
    );
  }

  await prisma.candidate.delete({ where: { id } });
  await prisma.adminLog.create({
    data: {
      action: "DELETE_CANDIDATE",
      detail: `Menghapus kandidat No. ${target.orderNumber}: ${target.name}.`,
      actorEmail: admin.email,
    },
  });

  return NextResponse.json({ ok: true });
}
