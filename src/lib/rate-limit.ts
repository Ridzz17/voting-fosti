import { prisma } from "@/lib/prisma";

interface MemoryBucket {
  count: number;
  resetAt: number;
}

// Fallback in-memory hanya jika database sementara tidak bisa dijangkau
const memoryBuckets = new Map<string, MemoryBucket>();

function checkMemoryFallback(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Rate limiter persisten berbasis database (PostgreSQL/Prisma) agar 100% sinkron
 * di semua instance Vercel Serverless dan tahan terhadap cold start.
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = new Date();
  const nextReset = new Date(now.getTime() + windowMs);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.rateLimitBucket.findUnique({ where: { key } });

      if (!existing || existing.resetAt <= now) {
        await tx.rateLimitBucket.upsert({
          where: { key },
          update: { count: 1, resetAt: nextReset },
          create: { key, count: 1, resetAt: nextReset },
        });
        return { allowed: true, retryAfterSec: 0 };
      }

      if (existing.count >= maxRequests) {
        return {
          allowed: false,
          retryAfterSec: Math.max(1, Math.ceil((existing.resetAt.getTime() - now.getTime()) / 1000)),
        };
      }

      await tx.rateLimitBucket.update({
        where: { key },
        data: { count: { increment: 1 } },
      });
      return { allowed: true, retryAfterSec: 0 };
    });
  } catch {
    return checkMemoryFallback(key, maxRequests, windowMs);
  }
}

/**
 * Hanya mempercayai header proxy (Vercel / Nginx / Cloudflare) jika TRUST_PROXY="true",
 * mencegah bypass rate limiter lewat pemalsuan header IP.
 */
export function getClientIp(request: Request): string {
  if (process.env.TRUST_PROXY === "true") {
    const vercelIp = request.headers.get("x-vercel-forwarded-for");
    if (vercelIp) {
      return vercelIp.split(",")[0]?.trim() || "proxy-unknown";
    }
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
      return forwarded.split(",")[0]?.trim() || "proxy-unknown";
    }
    return request.headers.get("x-real-ip")?.trim() || "proxy-unknown";
  }
  return "direct";
}
