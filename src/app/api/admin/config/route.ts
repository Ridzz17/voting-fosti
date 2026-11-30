import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const configSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  subtitle: z.string().trim().min(3).max(240).optional(),
  status: z.enum(["DRAFT", "OPEN", "CLOSED", "PUBLISHED"]).optional(),
  startAt: z.string().optional(),
  endAt: z.string().optional(),
});

export async function PATCH(request: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = configSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data konfigurasi tidak valid." }, { status: 400 });
    }

    const current = await prisma.electionConfig.findUnique({ where: { id: "default" } });
    if (!current) {
      return NextResponse.json({ error: "Konfigurasi pemilihan tidak ditemukan." }, { status: 404 });
    }

    const nextStart = parsed.data.startAt ? new Date(parsed.data.startAt) : current.startAt;
    const nextEnd = parsed.data.endAt ? new Date(parsed.data.endAt) : current.endAt;

    if (Number.isNaN(nextStart.getTime()) || Number.isNaN(nextEnd.getTime())) {
      return NextResponse.json({ error: "Format tanggal mulai atau selesai tidak valid." }, { status: 400 });
    }

    if (nextStart >= nextEnd) {
      return NextResponse.json(
        { error: "Waktu mulai pemilihan harus lebih awal daripada waktu selesai." },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.title) data.title = parsed.data.title;
    if (parsed.data.subtitle) data.subtitle = parsed.data.subtitle;
    if (parsed.data.status) data.status = parsed.data.status;
    if (parsed.data.startAt) data.startAt = nextStart;
    if (parsed.data.endAt) data.endAt = nextEnd;

    const updated = await prisma.electionConfig.update({
      where: { id: "default" },
      data,
    });

    await prisma.adminLog.create({
      data: {
        action: "UPDATE_CONFIG",
        detail: `Mengubah konfigurasi pemilihan (status: ${updated.status}).`,
        actorEmail: admin.email,
      },
    });

    return NextResponse.json({ ok: true, config: updated });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui konfigurasi." }, { status: 500 });
  }
}
