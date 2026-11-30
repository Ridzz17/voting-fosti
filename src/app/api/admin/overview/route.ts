import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [config, candidates, voters, logs] = await Promise.all([
    prisma.electionConfig.findUnique({ where: { id: "default" } }),
    prisma.candidate.findMany({
      orderBy: { orderNumber: "asc" },
      include: { _count: { select: { votes: true } } },
    }),
    prisma.voter.findMany({
      orderBy: [{ verificationStatus: "asc" }, { nim: "asc" }],
    }),
    prisma.adminLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
  ]);

  const totalDpt = voters.length;
  const totalVoted = voters.filter((v) => v.hasVoted).length;
  const pendingCount = voters.filter((v) => v.verificationStatus === "PENDING_REVIEW").length;
  const verifiedCount = voters.filter(
    (v) => v.verificationStatus === "AUTO_VERIFIED" || v.verificationStatus === "APPROVED"
  ).length;

  return NextResponse.json({
    admin,
    config,
    stats: {
      totalDpt,
      totalVoted,
      pendingCount,
      verifiedCount,
      turnoutPercentage: totalDpt > 0 ? Number(((totalVoted / totalDpt) * 100).toFixed(1)) : 0,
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
      voteCount: c._count.votes,
    })),
    voters,
    logs,
  });
}
