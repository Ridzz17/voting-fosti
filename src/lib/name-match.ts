/**
 * Membandingkan nama tampilan akun Google dengan nama resmi di DPT secara ketat.
 * Mencegah false-positive dari prefix singkat (misal 1 kata/2 huruf) agar tidak
 * bisa melewati antrean review panitia secara tidak sah.
 */
function normalize(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 1) return 2;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      dp[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return dp[b.length];
}

function tokensMatch(tokenA: string, tokenB: string): boolean {
  if (tokenA === tokenB) return true;
  // Toleransi 1 huruf typo hanya untuk kata >= 5 karakter (bukan prefix bebas)
  if (tokenA.length >= 5 && tokenB.length >= 5 && levenshtein(tokenA, tokenB) <= 1) {
    return true;
  }
  return false;
}

export function evaluateNameMatch(
  googleName: string,
  dptFullName: string
): { matched: boolean; score: number } {
  const a = normalize(googleName);
  const b = normalize(dptFullName);

  if (a.length === 0 || b.length === 0) {
    return { matched: false, score: 0 };
  }

  // Persis sama setelah normalisasi
  if (a.join(" ") === b.join(" ")) {
    return { matched: true, score: 1 };
  }

  // Jika nama DPT terdiri dari >= 2 kata, nama Google 1 kata wajib lewat review panitia
  if (b.length >= 2 && a.length < 2) {
    return { matched: false, score: Number((1 / b.length).toFixed(2)) };
  }

  const usedIndices = new Set<number>();
  let matchedCount = 0;

  for (const tokenB of b) {
    const idx = a.findIndex((tokenA, i) => !usedIndices.has(i) && tokensMatch(tokenA, tokenB));
    if (idx !== -1) {
      usedIndices.add(idx);
      matchedCount++;
    }
  }

  const score = matchedCount / Math.max(a.length, b.length);
  const matched =
    b.length === 1
      ? matchedCount === 1 && a.length === 1
      : matchedCount >= 2 && score >= 0.65;

  return { matched, score: Number(score.toFixed(2)) };
}
