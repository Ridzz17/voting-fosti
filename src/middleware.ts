import { NextRequest, NextResponse } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

/**
 * Proteksi CSRF berlapis untuk seluruh endpoint mutasi API:
 * Jika browser mengirim header Origin, Origin wajib cocok dengan host aplikasi ini.
 */
export function middleware(request: NextRequest) {
  if (MUTATING_METHODS.has(request.method)) {
    const origin = request.headers.get("origin");
    if (origin) {
      const host = request.headers.get("host");
      const allowedOrigins = new Set<string>();

      if (host) {
        allowedOrigins.add(`http://${host}`);
        allowedOrigins.add(`https://${host}`);
      }

      const appUrl = process.env.NEXT_PUBLIC_APP_URL;
      if (appUrl) {
        try {
          allowedOrigins.add(new URL(appUrl).origin);
        } catch {
          // Abaikan jika NEXT_PUBLIC_APP_URL belum valid
        }
      }

      if (!allowedOrigins.has(origin)) {
        return NextResponse.json(
          { error: "Permintaan lintas-origin (CSRF) ditolak." },
          { status: 403 }
        );
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};

