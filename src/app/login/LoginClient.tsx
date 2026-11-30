"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertCircle, ArrowLeft, LogIn, Mail, User } from "lucide-react";
import { Navbar } from "@/components/Navbar";

const ERROR_MESSAGES: Record<string, string> = {
  invalid_domain: "Gunakan akun email kampus resmi yang terdaftar.",
  unverified_email: "Email Google Anda belum terverifikasi. Pastikan akun kampus aktif.",
  oauth_not_configured: "Login Google belum dikonfigurasi oleh panitia. Gunakan mode masuk lokal.",
  invalid_state: "Sesi autentikasi tidak valid atau kadaluarsa. Silakan coba lagi.",
  token_exchange_failed: "Gagal menukar token autentikasi Google.",
  userinfo_failed: "Gagal membaca profil akun Google Anda.",
  oauth_error: "Terjadi gangguan saat autentikasi Google.",
};

const SEEDED_TEST_ACCOUNTS = [
  { nim: "L200240001", name: "Ahmad Fauzan", email: "l200240001@student.ums.ac.id" },
  { nim: "L200240002", name: "Siti Rahmawati", email: "l200240002@student.ums.ac.id" },
  { nim: "L200250008", name: "Rizky Dwi Saputra", email: "l200250008@student.ums.ac.id" },
];

function LoginFormContent({
  googleConfigured,
  allowedDomain,
}: {
  googleConfigured: boolean;
  allowedDomain: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [googleName, setGoogleName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError ? ERROR_MESSAGES[urlError] || "Terjadi kesalahan saat masuk." : null
  );

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, googleName }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal masuk ke sistem.");
        setSubmitting(false);
        return;
      }

      router.push(data.nextRoute || "/verify");
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-700 dark:text-slate-400 dark:hover:text-brand-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Beranda
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900"
        >
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Masuk sebagai Pemilih
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Gunakan email kampus berakhiran{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-brand-800 dark:bg-slate-800 dark:text-brand-300">
              @{allowedDomain}
            </code>{" "}
            untuk melanjutkan ke tahap verifikasi NIM.
          </p>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </motion.div>
          )}

          {googleConfigured ? (
            <div className="mt-6">
              <a
                href="/api/auth/google"
                className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Masuk dengan Google Kampus
              </a>
            </div>
          ) : (
            <form onSubmit={handleDemoSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="voter-email"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Email Kampus
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="voter-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={`nim@${allowedDomain}`}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="voter-name"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Nama Lengkap (sesuai DPT)
                </label>
                <div className="relative mt-1.5">
                  <User
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="voter-name"
                    type="text"
                    required
                    minLength={2}
                    value={googleName}
                    onChange={(e) => setGoogleName(e.target.value)}
                    placeholder="Nama Lengkap Anda"
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <motion.button
                type="submit"
                disabled={submitting}
                whileTap={{ scale: 0.985 }}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Memproses sesi..." : "Masuk & Lanjut Verifikasi"}
              </motion.button>

              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mode Pengujian Lokal (Data DPT Seed)
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Google OAuth belum diisi di .env. Klik salah satu akun contoh dari database seed
                  untuk mencoba alur voting:
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {SEEDED_TEST_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.nim}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setGoogleName(acc.name);
                        setError(null);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-brand-500 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-brand-500"
                    >
                      <span className="font-mono font-semibold">{acc.nim}</span> · {acc.name}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}
        </motion.div>
      </main>
    </div>
  );
}

export function LoginClient(props: { googleConfigured: boolean; allowedDomain: string }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAFBF9] dark:bg-[#090E0C]" />}>
      <LoginFormContent {...props} />
    </Suspense>
  );
}

