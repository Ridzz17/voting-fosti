import React from "react";
import { getAllowedDomain, isGoogleOAuthConfigured } from "@/lib/auth";
import { LoginClient } from "./LoginClient";

export default function LoginPage() {
  const googleConfigured = isGoogleOAuthConfigured();
  const allowedDomain = getAllowedDomain();

  return <LoginClient googleConfigured={googleConfigured} allowedDomain={allowedDomain} />;
}

