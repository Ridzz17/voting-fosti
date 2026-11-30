import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const config = await prisma.electionConfig.findUnique({
    where: { id: "default" },
  });

  const candidates = await prisma.candidate.findMany({
    orderBy: { orderNumber: "asc" },
    include: {
      _count: {
        select: { votes: true },
      },
    },
  });

  const [totalDpt, totalVoted] = await Promise.all([
    prisma.voter.count(),
    prisma.voter.count({ where: { hasVoted: true } }),
  ]);

  const isPublished = config?.status === "PUBLISHED";
  const totalVotes = candidates.reduce((acc, c) => acc + c._count.votes, 0);

  return NextResponse.json({
    config,
    turnout: {
      totalDpt,
      totalVoted,
      percentage: totalDpt > 0 ? Number(((totalVoted / totalDpt) * 100).toFixed(1)) : 0,
    },
    candidates: candidates.map((c) => ({
      id: c.id,
      orderNumber: c.orderNumber,
      name: c.name,
      nim: c.nim,
      batch: c.batch,
      tagline: c.tagline,
      vision: c.vision,
      missions: JSON.parse(c.missions) as string[],
      photoUrl: c.photoUrl,
      // Jumlah suara HANYA dibuka ke publik jika status pemilihan = PUBLISHED
      voteCount: isPublished ? c._count.votes : null,
      votePercentage:
        isPublished && totalVotes > 0
          ? Number(((c._count.votes / totalVotes) * 100).toFixed(1))
          : null,
    })),
  });
}
