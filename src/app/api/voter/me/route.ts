import { NextResponse } from "next/server";
import { getVoterSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getVoterSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const voter = await prisma.voter.findUnique({
    where: { email: session.email },
    select: {
      id: true,
      nim: true,
      fullName: true,
      batch: true,
      email: true,
      googleName: true,
      verificationStatus: true,
      rejectionReason: true,
      hasVoted: true,
      votedAt: true,
      receiptCode: true,
    },
  });

  const config = await prisma.electionConfig.findUnique({
    where: { id: "default" },
  });

  return NextResponse.json({
    authenticated: true,
    session,
    voter,
    config,
  });
}
