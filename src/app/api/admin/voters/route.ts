import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MAX_CSV_LINES = 2000;
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

const nimSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => /^[A-Z0-9]{5,20}$/.test(v), {
    message: "NIM hanya boleh berisi huruf dan angka (5-20 karakter).",
  });

const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Nama lengkap minimal 2 karakter")
  .max(120, "Nama lengkap terlalu panjang")
  .refine((v) => !FORMULA_PREFIX.test(v), {
    message: "Nama tidak boleh diawali karakter simbol formula (=, +, -, @).",
  });

const batchSchema = z
  .string()
  .trim()
  .refine((v) => /^\d{4}$/.test(v), {
    message: "Angkatan harus berupa 4 digit angka (contoh: 2025).",
  });

const addSingleSchema = z.object({
  mode: z.literal("single"),
  nim: nimSchema,
  fullName: fullNameSchema,
  batch: batchSchema,
});

const bulkCsvSchema = z.object({
  mode: z.literal("csv"),
  csvText: z.string().min(5).max(500_000, "Ukuran CSV terlalu besar (maksimal 500KB)."),
});

const reviewSchema = z.object({
  voterId: z.string().min(1),
  action: z.enum(["APPROVE", "REJECT", "RESET_CLAIM"]),
  reason: z.string().trim().max(300).optional(),
});

const updateVoterSchema = z.object({
  voterId: z.string().min(1),
  action: z.literal("UPDATE_INFO"),
  nim: nimSchema,
  fullName: fullNameSchema,
  batch: batchSchema,
});

export async function POST(request: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (body.mode === "csv") {
      const parsed = bulkCsvSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Isi CSV tidak valid." },
          { status: 400 }
        );
      }

      const lines = parsed.data.csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length > MAX_CSV_LINES) {
        return NextResponse.json(
          { error: `Maksimal ${MAX_CSV_LINES} baris per import CSV.` },
          { status: 400 }
        );
      }

      let imported = 0;
      let skipped = 0;
      let lockedSkipped = 0;
      const seenNims = new Set<string>();

      for (const line of lines) {
        const parts = line.split(",").map((p) => p.trim());
        if (parts.length < 2) {
          skipped++;
          continue;
        }
        const [rawNim, rawFullName, rawBatch = "2024"] = parts;
        const nimUpper = rawNim.toUpperCase();

        // Skip header row
        if (
          nimUpper === "NIM" ||
          rawFullName.toLowerCase() === "nama" ||
          rawFullName.toLowerCase() === "fullname"
        ) {
          continue;
        }

        const nimValid = nimSchema.safeParse(rawNim);
        const nameValid = fullNameSchema.safeParse(rawFullName);
        const batchValid = batchSchema.safeParse(rawBatch);

        if (!nimValid.success || !nameValid.success || !batchValid.success) {
          skipped++;
          continue;
        }

        const nim = nimValid.data;
        // Deduplikasi NIM ganda dalam 1 file CSV
        if (seenNims.has(nim)) {
          skipped++;
          continue;
        }
        seenNims.add(nim);

        const existing = await prisma.voter.findUnique({ where: { nim } });
        if (existing?.hasVoted) {
          // Jangan pernah menimpa data pemilih yang sudah memberikan suara
          lockedSkipped++;
          continue;
        }

        if (existing) {
          await prisma.voter.update({
            where: { id: existing.id },
            data: { fullName: nameValid.data, batch: batchValid.data },
          });
        } else {
          await prisma.voter.create({
            data: { nim, fullName: nameValid.data, batch: batchValid.data },
          });
        }
        imported++;
      }

      await prisma.adminLog.create({
        data: {
          action: "IMPORT_DPT_CSV",
          detail: `Import DPT CSV: ${imported} berhasil, ${skipped} dilewati, ${lockedSkipped} terkunci (sudah memilih).`,
          actorEmail: admin.email,
        },
      });

      return NextResponse.json({ ok: true, imported, skipped, lockedSkipped });
    }

    const parsed = addSingleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pemilih tidak valid." },
        { status: 400 }
      );
    }

    // Tolak NIM duplikat pada mode tambah baru agar tidak menimpa data lama diam-diam
    const existing = await prisma.voter.findUnique({ where: { nim: parsed.data.nim } });
    if (existing) {
      return NextResponse.json(
        {
          error: `NIM ${parsed.data.nim} sudah terdaftar atas nama ${existing.fullName}. Gunakan tombol Edit di tabel untuk mengubah data.`,
        },
        { status: 409 }
      );
    }

    const voter = await prisma.voter.create({
      data: {
        nim: parsed.data.nim,
        fullName: parsed.data.fullName,
        batch: parsed.data.batch,
      },
    });

    await prisma.adminLog.create({
      data: {
        action: "ADD_DPT",
        detail: `Menambahkan DPT ${voter.nim} (${voter.fullName}).`,
        actorEmail: admin.email,
      },
    });

    return NextResponse.json({ ok: true, voter });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan data DPT." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (body.action === "UPDATE_INFO") {
      const parsedUpdate = updateVoterSchema.safeParse(body);
      if (!parsedUpdate.success) {
        return NextResponse.json(
          { error: parsedUpdate.error.issues[0]?.message || "Data edit DPT tidak valid." },
          { status: 400 }
        );
      }

      const { voterId, nim, fullName, batch } = parsedUpdate.data;
      const target = await prisma.voter.findUnique({ where: { id: voterId } });
      if (!target) {
        return NextResponse.json({ error: "Pemilih tidak ditemukan." }, { status: 404 });
      }
      if (target.hasVoted) {
        return NextResponse.json(
          { error: "Tidak dapat mengubah data pemilih yang sudah memberikan suara." },
          { status: 400 }
        );
      }

      if (nim !== target.nim) {
        const conflict = await prisma.voter.findUnique({ where: { nim } });
        if (conflict) {
          return NextResponse.json(
            { error: `NIM ${nim} sudah terdaftar atas nama ${conflict.fullName}.` },
            { status: 409 }
          );
        }
      }

      const updated = await prisma.voter.update({
        where: { id: voterId },
        data: { nim, fullName, batch },
      });

      await prisma.adminLog.create({
        data: {
          action: "UPDATE_DPT",
          detail: `Mengubah DPT ${target.nim} -> ${updated.nim} (${updated.fullName}, ${updated.batch}).`,
          actorEmail: admin.email,
        },
      });

      return NextResponse.json({ ok: true, voter: updated });
    }

    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Aksi verifikasi tidak valid." }, { status: 400 });
    }

    const { voterId, action, reason } = parsed.data;
    const target = await prisma.voter.findUnique({ where: { id: voterId } });
    if (!target) {
      return NextResponse.json({ error: "Pemilih tidak ditemukan." }, { status: 404 });
    }

    if (action === "APPROVE") {
      await prisma.voter.update({
        where: { id: voterId },
        data: { verificationStatus: "APPROVED", rejectionReason: null },
      });
    } else if (action === "REJECT") {
      if (target.hasVoted) {
        return NextResponse.json(
          { error: "Tidak dapat menolak pemilih yang sudah memberikan suara." },
          { status: 400 }
        );
      }
      await prisma.voter.update({
        where: { id: voterId },
        data: {
          verificationStatus: "REJECTED",
          rejectionReason: reason || "Data tidak sesuai dengan identitas DPT.",
        },
      });
    } else if (action === "RESET_CLAIM") {
      if (target.hasVoted) {
        return NextResponse.json(
          { error: "Tidak bisa mereset pemilih yang sudah memberikan suara." },
          { status: 400 }
        );
      }
      await prisma.voter.update({
        where: { id: voterId },
        data: {
          email: null,
          googleName: null,
          verificationStatus: "UNCLAIMED",
          rejectionReason: null,
        },
      });
    }

    await prisma.adminLog.create({
      data: {
        action: `VOTER_${action}`,
        detail: `${action} pada DPT ${target.nim} (${target.fullName}).`,
        actorEmail: admin.email,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui status pemilih." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID pemilih wajib diisi." }, { status: 400 });
    }

    const target = await prisma.voter.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: "Pemilih tidak ditemukan." }, { status: 404 });
    }

    if (target.hasVoted) {
      return NextResponse.json(
        { error: "Tidak dapat menghapus pemilih yang sudah menggunakan hak suara." },
        { status: 400 }
      );
    }

    await prisma.voter.delete({ where: { id } });
    await prisma.adminLog.create({
      data: {
        action: "DELETE_DPT",
        detail: `Menghapus DPT ${target.nim} (${target.fullName}).`,
        actorEmail: admin.email,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus data DPT." }, { status: 500 });
  }
}
