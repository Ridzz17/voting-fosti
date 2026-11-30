"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  IdCard,
  RefreshCw,
  ShieldAlert,
  Vote,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";

interface VoterInfo {
  id: string;
  nim: string;
  fullName: string;
  batch: string;
  email: string | null;
  googleName: string | null;
  verificationStatus:
    | "UNCLAIMED"
    | "AUTO_VERIFIED"
    | "PENDING_REVIEW"
    | "APPROVED"
    | "REJECTED";
  rejectionReason: string | null;
  hasVoted: boolean;
}

interface MePayload {
  authenticated: boolean;
  session?: { email: string; googleName: string };
  voter?: VoterInfo | null;
}

export default function VerifyPage() {
  const router = useRouter();
  const [me, setMe] = useState<MePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [nim, setNim] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMe = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/voter/me", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const data: MePayload = await res.json();
      setMe(data);
      if (data.voter?.hasVoted) {
        router.replace("/receipt");
      }
    } catch {
      setError("Gagal memuat status verifikasi. Coba muat ulang.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/voter/claim-nim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nim }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memverifikasi NIM.");
        setSubmitting(false);
        return;
      }

      await loadMe();
    } catch {
      setError("Terjadi gangguan jaringan saat verifikasi NIM.");
    } finally {
      setSubmitting(false);
    }
  };

  const voter = me?.voter;
  const isVerified =
    voter?.verificationStatus === "AUTO_VERIFIED" ||
    voter?.verificationStatus === "APPROVED";

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar voterEmail={me?.session?.email} onLogout={handleLogout} />

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        {/* Progress Stepper */}
        <ol className="mb-8 flex items-center justify-between text-xs font-semibold">
          <li className="flex items-center gap-2 text-brand-700 dark:text-brand-400">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white">
              1
            </span>
            Login Kampus
          </li>
          <li className="h-px flex-1 bg-brand-300 mx-3 dark:bg-brand-800" aria-hidden="true" />
          <li className="flex items-center gap-2 text-brand-700 dark:text-brand-400">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white">
              2
            </span>
            Verifikasi NIM
          </li>
          <li className="h-px flex-1 bg-slate-200 mx-3 dark:bg-slate-800" aria-hidden="true" />
          <li className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 dark:border-slate-700">
              3
            </span>
            Bilik Suara
          </li>
        </ol>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900"
        >
          {loading ? (
            <div className="space-y-4" aria-busy="true" aria-label="Memuat status pemilih">
              <div className="h-7 w-48 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-16 w-full animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-12 w-full animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {isVerified && voter ? (
                <motion.div
                  key="verified"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center"
                >
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-400">
                    <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                  </div>
                  <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
                    Identitas DPT Terverifikasi
                  </h1>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    NIM{" "}
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {voter.nim}
                    </span>{" "}
                    atas nama{" "}
                    <strong className="text-slate-900 dark:text-white">{voter.fullName}</strong>{" "}
                    (Angkatan {voter.batch}) siap menggunakan hak suara.
                  </p>
                  <Link
                    href="/vote"
                    className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
                  >
                    <Vote className="h-4 w-4" aria-hidden="true" />
                    Masuk ke Bilik Suara
                  </Link>
                </motion.div>
              ) : voter?.verificationStatus === "PENDING_REVIEW" ? (
                <motion.div
                  key="pending"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                    <Clock className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
                    Menunggu Persetujuan Panitia
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    Klaim NIM{" "}
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {voter.nim}
                    </span>{" "}
                    sedang ditinjau panitia karena nama akun kampus (
                    <strong>{me?.session?.googleName}</strong>) berbeda dengan catatan DPT (
                    <strong>{voter.fullName}</strong>).
                  </p>
                  <button
                    type="button"
                    onClick={loadMe}
                    className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Periksa Status Verifikasi
                  </button>
                </motion.div>
              ) : voter?.verificationStatus === "REJECTED" ? (
                <motion.div
                  key="rejected"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                    <ShieldAlert className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
                    Verifikasi NIM Ditolak
                  </h1>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Alasan panitia:{" "}
                    <strong className="text-red-700 dark:text-red-300">
                      {voter.rejectionReason || "Data tidak sesuai dengan DPT."}
                    </strong>
                  </p>
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Hubungi panitia pemilihan FOSTI untuk reset klaim NIM jika terjadi kekeliruan.
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="claim"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700 dark:bg-slate-950/70 dark:text-slate-300">
                    Masuk sebagai{" "}
                    <strong className="font-semibold text-slate-900 dark:text-white">
                      {me?.session?.googleName}
                    </strong>{" "}
                    (<span className="font-mono">{me?.session?.email}</span>)
                  </div>

                  <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    Verifikasi NIM di DPT
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Masukkan Nomor Induk Mahasiswa (NIM) Anda untuk mencocokkan hak pilih dengan
                    Daftar Pemilih Tetap FOSTI 2026.
                  </p>

                  {error && (
                    <div
                      role="alert"
                      className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form onSubmit={handleClaim} className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="nim-input"
                        className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                      >
                        Nomor Induk Mahasiswa (NIM)
                      </label>
                      <div className="relative mt-1.5">
                        <IdCard
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="nim-input"
                          type="text"
                          required
                          minLength={5}
                          maxLength={20}
                          value={nim}
                          onChange={(e) => setNim(e.target.value.toUpperCase())}
                          placeholder="Contoh: L200240001"
                          className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 font-mono text-sm uppercase tracking-wide text-slate-900 placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                      </div>
                    </div>

                    <motion.button
                      type="submit"
                      disabled={submitting}
                      whileTap={{ scale: 0.985 }}
                      className="flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
                    >
                      {submitting ? "Memeriksa DPT..." : "Verifikasi NIM Saya"}
                    </motion.button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </motion.div>
      </main>
    </div>
  );
}

