import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createVoterSession,
  getAllowedDomain,
  isGoogleOAuthConfigured,
  normalizeAndValidateCampusEmail,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(new URL("/login?error=oauth_not_configured", baseUrl));
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const cookieStore = await cookies();
  const savedState = cookieStore.get("fosti_oauth_state")?.value;
  cookieStore.delete("fosti_oauth_state");

  if (!code || !state || state !== savedState) {
    return NextResponse.redirect(new URL("/login?error=invalid_state", baseUrl));
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${baseUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/login?error=token_exchange_failed", baseUrl));
    }

    const tokenData = await tokenRes.json();
    const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userRes.ok) {
      return NextResponse.redirect(new URL("/login?error=userinfo_failed", baseUrl));
    }

    const userInfo = await userRes.json();

    // Wajibkan email terverifikasi dan hosted domain (hd) sesuai kampus
    if (userInfo.verified_email !== true) {
      return NextResponse.redirect(new URL("/login?error=unverified_email", baseUrl));
    }

    const allowedDomain = getAllowedDomain();
    const hostedDomain = typeof userInfo.hd === "string" ? userInfo.hd.toLowerCase().trim() : "";
    // Dukung subdomain Google Workspace (misal student.ums.ac.id di bawah domain induk ums.ac.id)
    const hdValid =
      hostedDomain === allowedDomain ||
      (hostedDomain.length > 0 && allowedDomain.endsWith(`.${hostedDomain}`));
    if (!hdValid) {
      return NextResponse.redirect(new URL("/login?error=invalid_domain", baseUrl));
    }

    const emailCheck = normalizeAndValidateCampusEmail(String(userInfo.email || ""));
    if (!emailCheck.valid) {
      return NextResponse.redirect(new URL("/login?error=invalid_domain", baseUrl));
    }

    const email = emailCheck.email;
    const googleName = String(userInfo.name || "").trim();

    const existingVoter = await prisma.voter.findUnique({ where: { email } });

    await createVoterSession({
      email,
      googleName,
      voterId: existingVoter?.id,
      nim: existingVoter?.nim,
    });

    if (existingVoter?.hasVoted) {
      return NextResponse.redirect(new URL("/receipt", baseUrl));
    }
    if (
      existingVoter &&
      (existingVoter.verificationStatus === "AUTO_VERIFIED" ||
        existingVoter.verificationStatus === "APPROVED")
    ) {
      return NextResponse.redirect(new URL("/vote", baseUrl));
    }

    return NextResponse.redirect(new URL("/verify", baseUrl));
  } catch {
    return NextResponse.redirect(new URL("/login?error=oauth_error", baseUrl));
  }
}
