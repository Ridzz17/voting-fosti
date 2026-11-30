"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Lock,
  ShieldCheck,
  Vote,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { getInitials } from "@/lib/utils";

interface CandidateItem {
  id: string;
  orderNumber: number;
  name: string;
  nim: string;
  batch: string;
  tagline: string;
  vision: string;
  missions: string[];
  photoUrl: string | null;
}

interface MePayload {
  authenticated: boolean;
  session?: { email: string; googleName: string };
  voter?: {
    nim: string;
    fullName: string;
    batch: string;
    verificationStatus: string;
    hasVoted: boolean;
  } | null;
  config?: {
    title: string;
    status: string;
  } | null;
}

export default function VotePage() {
  const router = useRouter();
  const [me, setMe] = useState<MePayload | null>(null);
  const [candidates, setCandidates] = useState<CandidateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBooth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, electionRes] = await Promise.all([
        fetch("/api/voter/me", { cache: "no-store" }),
        fetch("/api/election", { cache: "no-store" }),
      ]);

      if (meRes.status === 401) {
        router.replace("/login");
        return;
      }

      const meData: MePayload = await meRes.json();
      setMe(meData);

      if (meData.voter?.hasVoted) {
        router.replace("/receipt");
        return;
      }

      const verified =
        meData.voter?.verificationStatus === "AUTO_VERIFIED" ||
        meData.voter?.verificationStatus === "APPROVED";

      if (!verified) {
        router.replace("/verify");
        return;
      }

      if (electionRes.ok) {
        const electionData = await electionRes.json();
        setCandidates(electionData.candidates || []);
      }
    } catch {
      setError("Gagal memuat surat suara. Silakan muat ulang halaman.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadBooth();
  }, [loadBooth]);

  useEffect(() => {
    if (!confirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        setConfirmOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmOpen, submitting]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  const selectedCandidate = candidates.find((c) => c.id === selectedId) || null;

  const submitVote = async () => {
    if (!selectedCandidate) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId: selectedCandidate.id }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan suara.");
        setConfirmOpen(false);
        setSubmitting(false);
        return;
      }

      // Celebratory confetti burst (respects reduced motion)
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduced) {
        confetti({
          particleCount: 90,
          spread: 72,
          origin: { y: 0.65 },
          colors: ["#059669", "#10b981", "#d97706", "#34d399"],
        });
      }

      setTimeout(() => {
        router.replace("/receipt");
      }, reduced ? 100 : 700);
    } catch {
      setError("Gagal terhubung ke server saat mengirim suara.");
      setConfirmOpen(false);
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col pb-28">
      <Navbar voterEmail={me?.session?.email} onLogout={handleLogout} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-400">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Bilik Suara Rahasia (LUBER JURDIL)
            </span>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Pilih Kandidat Ketua Umum FOSTI 2026
            </h1>
          </div>

          {me?.voter && (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="block font-semibold text-slate-900 dark:text-white">
                {me.voter.fullName}
              </span>
              <span className="font-mono text-slate-600 dark:text-slate-400">
                {me.voter.nim} · Angkatan {me.voter.batch}
              </span>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {me?.config?.status && me.config.status !== "OPEN" && (
          <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            Status pemilihan saat ini adalah <strong>{me.config.status}</strong>. Pengiriman suara
            hanya dapat dilakukan saat status pemilihan <strong>OPEN</strong>.
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2" aria-busy="true">
            <div className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          </div>
        ) : (
          <div
            className="mt-8 grid gap-6 md:grid-cols-2"
            role="radiogroup"
            aria-label="Daftar kandidat Ketua Umum FOSTI 2026"
          >
            {candidates.map((candidate, idx) => {
              const isSelected = selectedId === candidate.id;
              const isExpanded = expandedId === candidate.id;

              return (
                <motion.div
                  key={candidate.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: idx * 0.08 }}
                  className="relative"
                >
                  {isSelected && (
                    <motion.div
                      layoutId="ballot-selection-ring"
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      className="pointer-events-none absolute -inset-0.5 rounded-[18px] border-2 border-brand-600 dark:border-brand-400"
                    />
                  )}

                  <div
                    className={`relative flex h-full flex-col rounded-2xl border p-6 transition-colors ${
                      isSelected
                        ? "border-brand-600 bg-brand-50/40 dark:border-brand-500 dark:bg-brand-950/30"
                        : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-bold text-white">
                          {candidate.photoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={candidate.photoUrl}
                              alt={`Foto ${candidate.name}`}
                              width={56}
                              height={56}
                              className="h-14 w-14 rounded-2xl object-cover"
                            />
                          ) : (
                            getInitials(candidate.name)
                          )}
                        </div>
                        <div>
                          <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400">
                            NO. URUT {String(candidate.orderNumber).padStart(2, "0")}
                          </span>
                          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                            {candidate.name}
                          </h2>
                          <p className="font-mono text-xs text-slate-600 dark:text-slate-400">
                            {candidate.nim} · Angkatan {candidate.batch}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          isSelected
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950"
                        }`}
                        aria-hidden="true"
                      >
                        {isSelected && <Check className="h-4 w-4" />}
                      </span>
                    </div>

                    <p className="mt-4 text-sm font-medium text-slate-700 dark:text-slate-300">
                      &ldquo;{candidate.tagline}&rdquo;
                    </p>

                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : candidate.id)}
                        aria-expanded={isExpanded}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
                      >
                        {isExpanded ? "Sembunyikan Visi & Misi" : "Baca Visi & Misi"}
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.24 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 dark:bg-slate-950/70 dark:text-slate-300">
                              <div>
                                <strong className="block text-slate-900 dark:text-white">
                                  Visi:
                                </strong>
                                {candidate.vision}
                              </div>
                              <div>
                                <strong className="block text-slate-900 dark:text-white">
                                  Misi:
                                </strong>
                                <ul className="mt-1 list-disc space-y-1 pl-4">
                                  {candidate.missions.map((m, i) => (
                                    <li key={i}>{m}</li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="mt-auto pt-5">
                      <motion.button
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => setSelectedId(candidate.id)}
                        className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
                          isSelected
                            ? "bg-brand-600 text-white hover:bg-brand-700"
                            : "border border-slate-300 bg-white text-slate-800 hover:border-brand-500 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-brand-500"
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                            Terpilih (No. {candidate.orderNumber})
                          </>
                        ) : (
                          `Pilih Kandidat No. ${candidate.orderNumber}`
                        )}
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>

      {/* Sticky Bottom Ballot Action Dock */}
      <AnimatePresence>
        {selectedCandidate && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-lg dark:border-slate-800 dark:bg-slate-950/95"
          >
            <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-3.5 sm:flex-row sm:px-6">
              <div className="text-center sm:text-left">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Pilihan Anda saat ini:
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  No. {selectedCandidate.orderNumber} · {selectedCandidate.name}
                </span>
              </div>

              <button
                type="button"
                disabled={me?.config?.status !== "OPEN"}
                onClick={() => setConfirmOpen(true)}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50 sm:w-auto"
              >
                <Vote className="h-4 w-4" aria-hidden="true" />
                Konfirmasi & Kirim Suara
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Final Confirmation Modal */}
      <AnimatePresence>
        {confirmOpen && selectedCandidate && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-vote-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !submitting && setConfirmOpen(false)}
              className="fixed inset-0 bg-slate-950/60"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between">
                <h2
                  id="confirm-vote-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  Kunci Pilihan Suara Anda?
                </h2>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmOpen(false)}
                  aria-label="Tutup dialog konfirmasi"
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-900 dark:bg-brand-950/50">
                <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400">
                  KANDIDAT NO. {selectedCandidate.orderNumber}
                </span>
                <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                  {selectedCandidate.name}
                </p>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Setelah dikirim, suara tidak dapat diubah kembali. Pilihan Anda disimpan secara
                anonim dan terpisah dari NIM Anda.
              </p>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmOpen(false)}
                  className="h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Periksa Lagi
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={submitVote}
                  className="h-11 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {submitting ? "Menyimpan suara..." : "Ya, Kirim Suara Sekarang"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

