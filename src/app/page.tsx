"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Lock,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  Vote,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Reveal, StatusLabel } from "@/components/MotionPrimitives";
import { formatDateTimeID, getInitials } from "@/lib/utils";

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
  voteCount: number | null;
  votePercentage: number | null;
}

interface ElectionResponse {
  config: {
    id: string;
    title: string;
    subtitle: string;
    status: "DRAFT" | "OPEN" | "CLOSED" | "PUBLISHED";
    startAt: string;
    endAt: string;
  } | null;
  turnout: {
    totalDpt: number;
    totalVoted: number;
    percentage: number;
  };
  candidates: CandidateItem[];
}

interface VoterMeResponse {
  authenticated: boolean;
  session?: { email: string; googleName: string };
  voter?: {
    hasVoted: boolean;
    verificationStatus: string;
  } | null;
}

function useCountdown(targetIso?: string) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!targetIso || now === null) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, ended: false, ready: false };
  }

  const diff = new Date(targetIso).getTime() - now;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, ended: true, ready: true };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return { days, hours, minutes, seconds, ended: false, ready: true };
}

function CountdownUnit({ value, label }: { value: number; label: string }) {
  const formatted = String(value).padStart(2, "0");
  return (
    <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
      <div className="relative h-8 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={formatted}
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -14, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="block font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100"
          >
            {formatted}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
        {label}
      </span>
    </div>
  );
}

export default function HomePage() {
  const [data, setData] = useState<ElectionResponse | null>(null);
  const [me, setMe] = useState<VoterMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [electionRes, meRes] = await Promise.all([
        fetch("/api/election", { cache: "no-store" }),
        fetch("/api/voter/me", { cache: "no-store" }),
      ]);

      if (!electionRes.ok) {
        throw new Error("Gagal memuat data pemilihan dari server.");
      }
      const electionJson: ElectionResponse = await electionRes.json();
      setData(electionJson);

      if (electionJson.candidates.length > 0 && !expandedId) {
        setExpandedId(electionJson.candidates[0].id);
      }

      if (meRes.ok) {
        const meJson: VoterMeResponse = await meRes.json();
        setMe(meJson);
      } else {
        setMe({ authenticated: false });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan memuat data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setMe({ authenticated: false });
  };

  const countdown = useCountdown(data?.config?.endAt);

  const primaryAction = (() => {
    if (me?.authenticated) {
      if (me.voter?.hasVoted) {
        return { href: "/receipt", label: "Lihat Bukti Suara Anda" };
      }
      if (
        me.voter?.verificationStatus === "AUTO_VERIFIED" ||
        me.voter?.verificationStatus === "APPROVED"
      ) {
        return { href: "/vote", label: "Lanjut ke Bilik Suara" };
      }
      return { href: "/verify", label: "Verifikasi NIM Sekarang" };
    }
    return { href: "/login", label: "Masuk & Gunakan Hak Suara" };
  })();

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar voterEmail={me?.session?.email} onLogout={handleLogout} />

      <main className="flex-1">
        {/* Hero Section: Asymmetric Split Layout */}
        <section className="border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-20">
            {loading ? (
              <div className="grid gap-10 lg:grid-cols-12" aria-busy="true" aria-label="Memuat informasi pemilihan">
                <div className="space-y-5 lg:col-span-7">
                  <div className="h-7 w-44 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />
                  <div className="h-14 w-full animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
                  <div className="h-20 w-5/6 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
                  <div className="h-12 w-56 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
                </div>
                <div className="h-72 animate-pulse rounded-2xl bg-slate-200 lg:col-span-5 dark:bg-slate-800" />
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                <p className="font-semibold">Data pemilihan tidak dapat dimuat</p>
                <p className="mt-1 text-sm">{error}</p>
                <button
                  type="button"
                  onClick={loadData}
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Muat Ulang Data
                </button>
              </div>
            ) : (
              <div className="grid items-start gap-10 lg:grid-cols-12">
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="lg:col-span-7"
                >
                  <StatusLabel status={data?.config?.status} />

                  <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12] dark:text-white">
                    {data?.config?.title || "Pemilihan Ketua Umum FOSTI 2026"}
                  </h1>

                  <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
                    {data?.config?.subtitle ||
                      "Forum Open Source Teknik Informatika Universitas Muhammadiyah Surakarta"}
                    . Suara anggota baru dan pengurus menentukan arah kolaborasi open source FOSTI
                    satu periode ke depan.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                      <Link
                        href={primaryAction.href}
                        className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
                      >
                        <Vote className="h-4 w-4" aria-hidden="true" />
                        {primaryAction.label}
                      </Link>
                    </motion.div>

                    <a
                      href="#kandidat"
                      className="inline-flex h-12 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Kenali Kandidat
                    </a>
                  </div>

                  {data?.config && (
                    <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
                        Dibuka: {formatDateTimeID(data.config.startAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
                        Ditutup: {formatDateTimeID(data.config.endAt)}
                      </span>
                    </div>
                  )}
                </motion.div>

                {/* Live Turnout & Countdown Panel */}
                <motion.aside
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/90"
                  aria-label="Ringkasan partisipasi dan sisa waktu pemilihan"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      Sisa Waktu Voting
                    </span>
                    <span className="font-mono text-xs font-medium text-amber-700 dark:text-amber-400">
                      {countdown.ended ? "Waktu Berakhir" : "Real-time"}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-4 gap-2.5">
                    <CountdownUnit value={countdown.days} label="Hari" />
                    <CountdownUnit value={countdown.hours} label="Jam" />
                    <CountdownUnit value={countdown.minutes} label="Menit" />
                    <CountdownUnit value={countdown.seconds} label="Detik" />
                  </div>

                  <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
                    <div className="flex items-baseline justify-between">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                        <Users className="h-4 w-4 text-brand-600 dark:text-brand-400" aria-hidden="true" />
                        Partisipasi DPT
                      </span>
                      <span className="font-mono text-lg font-bold text-brand-700 dark:text-brand-400">
                        {data?.turnout.percentage ?? 0}%
                      </span>
                    </div>

                    <div
                      className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                      role="progressbar"
                      aria-valuenow={data?.turnout.percentage ?? 0}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Persentase partisipasi pemilih"
                    >
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, data?.turnout.percentage ?? 0)}%` }}
                        transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full bg-brand-600 dark:bg-brand-500"
                      />
                    </div>

                    <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400">
                      <strong className="font-semibold text-slate-900 dark:text-slate-200">
                        {data?.turnout.totalVoted ?? 0}
                      </strong>{" "}
                      dari{" "}
                      <strong className="font-semibold text-slate-900 dark:text-slate-200">
                        {data?.turnout.totalDpt ?? 0}
                      </strong>{" "}
                      pemilih terdaftar telah menggunakan hak suaranya.
                    </p>
                  </div>
                </motion.aside>
              </div>
            )}
          </div>
        </section>

        {/* Candidate Showcase Section */}
        <section id="kandidat" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <Reveal>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                  Kandidat Ketua Umum
                </h2>
                <p className="mt-2 max-w-xl text-sm text-slate-600 sm:text-base dark:text-slate-400">
                  Pelajari visi dan program kerja setiap calon sebelum masuk ke bilik suara.
                  Klik kartu kandidat untuk membuka detail misi secara lengkap.
                </p>
              </div>
              {data?.config?.status === "PUBLISHED" && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-800 dark:bg-brand-950 dark:text-brand-300">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Perolehan suara resmi telah dibuka
                </span>
              )}
            </div>
          </Reveal>

          {!loading && !error && (!data || data.candidates.length === 0) ? (
            <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900/50">
              <p className="font-semibold text-slate-900 dark:text-white">
                Daftar kandidat sedang disiapkan
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Informasi resmi calon Ketua Umum FOSTI 2026 akan tampil di halaman ini setelah
                panitia menyelesaikan tahap penetapan kandidat.
              </p>
            </div>
          ) : (
            <div className="mt-8 space-y-5">
              {data?.candidates.map((candidate, idx) => {
                const isExpanded = expandedId === candidate.id;
                return (
                  <Reveal key={candidate.id} delay={idx * 0.08}>
                    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors hover:border-brand-300 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-brand-800">
                      <div className="p-5 sm:p-7">
                        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                          <div className="flex items-start gap-4">
                            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-xl font-bold text-white">
                              {candidate.photoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={candidate.photoUrl}
                                  alt={`Foto ${candidate.name}`}
                                  width={64}
                                  height={64}
                                  className="h-16 w-16 rounded-2xl object-cover"
                                />
                              ) : (
                                getInitials(candidate.name)
                              )}
                              <span className="absolute -bottom-2 -right-2 flex h-7 w-7 items-center justify-center rounded-lg border-2 border-white bg-slate-900 font-mono text-xs font-bold text-white dark:border-slate-900 dark:bg-brand-500">
                                {String(candidate.orderNumber).padStart(2, "0")}
                              </span>
                            </div>

                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                                  No. Urut {candidate.orderNumber}
                                </span>
                                <span className="text-xs text-slate-400" aria-hidden="true">
                                  /
                                </span>
                                <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                                  {candidate.nim} (Angkatan {candidate.batch})
                                </span>
                              </div>
                              <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                                {candidate.name}
                              </h3>
                              <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                                &ldquo;{candidate.tagline}&rdquo;
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : candidate.id)}
                            aria-expanded={isExpanded}
                            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            {isExpanded ? "Tutup Visi & Misi" : "Lihat Visi & Misi"}
                            <motion.span
                              animate={{ rotate: isExpanded ? 180 : 0 }}
                              transition={{ duration: 0.2 }}
                              aria-hidden="true"
                            >
                              <ChevronDown className="h-4 w-4" />
                            </motion.span>
                          </button>
                        </div>

                        {candidate.voteCount !== null && candidate.votePercentage !== null && (
                          <div className="mt-5 rounded-xl bg-brand-50/70 p-4 dark:bg-brand-950/40">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-semibold text-brand-900 dark:text-brand-200">
                                Perolehan Suara Sah
                              </span>
                              <span className="font-mono font-bold text-brand-800 dark:text-brand-300">
                                {candidate.voteCount} suara ({candidate.votePercentage}%)
                              </span>
                            </div>
                            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-brand-200/70 dark:bg-brand-900">
                              <motion.div
                                initial={{ width: 0 }}
                                whileInView={{ width: `${candidate.votePercentage}%` }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                                className="h-full rounded-full bg-brand-600 dark:bg-brand-400"
                              />
                            </div>
                          </div>
                        )}

                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                              className="overflow-hidden"
                            >
                              <div className="mt-6 grid gap-6 border-t border-slate-200 pt-6 md:grid-cols-12 dark:border-slate-800">
                                <div className="md:col-span-5">
                                  <h4 className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                                    Visi
                                  </h4>
                                  <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                                    {candidate.vision}
                                  </p>
                                </div>
                                <div className="md:col-span-7">
                                  <h4 className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                                    Misi & Program Kerja
                                  </h4>
                                  <ol className="mt-2 space-y-2.5">
                                    {candidate.missions.map((m, i) => (
                                      <li
                                        key={i}
                                        className="flex items-start gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                                      >
                                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                          {i + 1}
                                        </span>
                                        <span>{m}</span>
                                      </li>
                                    ))}
                                  </ol>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          )}
        </section>

        {/* Voting Process Strip (Exact 3-step backend flow) */}
        <section
          id="alur"
          className="border-t border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-900/40"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
            <Reveal>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Alur Pemberian Suara
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-400">
                Sistem memisahkan identitas pemilih dari pilihan suara secara langsung di database
                untuk menjaga asas LUBER JURDIL.
              </p>
            </Reveal>

            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: "01",
                  icon: ShieldCheck,
                  title: "Masuk Email Kampus",
                  desc: "Gunakan akun resmi @student.ums.ac.id untuk membuka sesi pemilih yang aman.",
                },
                {
                  step: "02",
                  icon: UserCheck,
                  title: "Klaim & Verifikasi NIM",
                  desc: "Masukkan NIM Anda. Sistem mencocokkan nama dengan Daftar Pemilih Tetap (DPT) secara otomatis.",
                },
                {
                  step: "03",
                  icon: Vote,
                  title: "Pilih & Terima Kode Bukti",
                  desc: "Tentukan pilihan di bilik suara digital. Anda langsung mendapat kode bukti unik tanpa menyimpan nama kandidat.",
                },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <Reveal key={item.step} delay={idx * 0.08}>
                    <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-[#FAFBF9] p-6 dark:border-slate-800 dark:bg-[#0D1411]">
                      <div className="flex items-center justify-between">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600/10 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-400 dark:text-slate-500">
                          {item.step}
                        </span>
                      </div>
                      <h3 className="mt-5 text-base font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        {item.desc}
                      </p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 py-8 dark:border-slate-800/80">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-sm text-slate-600 sm:flex-row sm:items-center sm:px-6 dark:text-slate-400">
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-200">
              FOSTI UMS (Forum Open Source Teknik Informatika)
            </p>
            <p className="mt-0.5 text-xs">
              Sistem E-Voting Resmi Pemilihan Ketua Umum 2026
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs font-medium">
            <a href="#kandidat" className="hover:text-brand-700 dark:hover:text-brand-400">
              Kandidat
            </a>
            <a href="#alur" className="hover:text-brand-700 dark:hover:text-brand-400">
              Alur Voting
            </a>
            <Link href="/login" className="hover:text-brand-700 dark:hover:text-brand-400">
              Masuk Pemilih
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

