"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, CheckCircle2, Copy, Home, LogOut, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { formatDateTimeID } from "@/lib/utils";

interface MePayload {
  authenticated: boolean;
  session?: { email: string; googleName: string };
  voter?: {
    nim: string;
    fullName: string;
    batch: string;
    hasVoted: boolean;
    votedAt: string | null;
    receiptCode: string | null;
  } | null;
}

export default function ReceiptPage() {
  const router = useRouter();
  const [me, setMe] = useState<MePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/voter/me", { cache: "no-store" });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const data: MePayload = await res.json();
        if (!data.voter?.hasVoted) {
          router.replace("/vote");
          return;
        }
        setMe(data);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [router]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
  };

  const handleCopy = async () => {
    if (!me?.voter?.receiptCode) return;
    try {
      await navigator.clipboard.writeText(me.voter.receiptCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar voterEmail={me?.session?.email} onLogout={handleLogout} />

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        {loading ? (
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ) : (
          <motion.section
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="bg-brand-600 px-6 py-7 text-center text-white">
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 280, damping: 18, delay: 0.12 }}
                className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15"
              >
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </motion.div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight">
                Suara Anda Telah Tercatat
              </h1>
              <p className="mt-1 text-sm text-brand-100">
                Terima kasih telah berpartisipasi dalam Pemilihan Ketua Umum FOSTI UMS 2026.
              </p>
            </div>

            <div className="p-6 sm:p-8">
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center dark:border-slate-700 dark:bg-slate-950/60">
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Kode Bukti Partisipasi
                </span>
                <p className="mt-2 font-mono text-2xl font-bold tracking-wider text-slate-900 dark:text-white">
                  {me?.voter?.receiptCode || "-"}
                </p>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                      Kode Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Salin Kode Bukti
                    </>
                  )}
                </button>
              </div>

              <dl className="mt-6 space-y-3 text-sm">
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                  <dt className="text-slate-600 dark:text-slate-400">Nama Pemilih</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {me?.voter?.fullName}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                  <dt className="text-slate-600 dark:text-slate-400">NIM / Angkatan</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-white">
                    {me?.voter?.nim} ({me?.voter?.batch})
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600 dark:text-slate-400">Waktu Pemilihan</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {me?.voter?.votedAt ? formatDateTimeID(me.voter.votedAt) : "-"}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 flex items-start gap-2.5 rounded-xl bg-brand-50 p-3.5 text-xs leading-relaxed text-brand-900 dark:bg-brand-950/50 dark:text-brand-200">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Sesuai asas LUBER JURDIL, bukti ini hanya mencatat bahwa Anda telah menggunakan
                  hak suara tanpa menyimpan identitas kandidat yang Anda pilih.
                </span>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <Link
                  href="/"
                  className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  <Home className="h-4 w-4" aria-hidden="true" />
                  Kembali ke Beranda
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Keluar
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </main>
    </div>
  );
}

