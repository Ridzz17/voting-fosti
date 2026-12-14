"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  ImagePlus,
  Lock,
  LogOut,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { StatusLabel } from "@/components/MotionPrimitives";
import { formatDateTimeID, getInitials } from "@/lib/utils";

interface AdminOverview {
  admin: { email: string };
  config: {
    id: string;
    title: string;
    subtitle: string;
    status: "DRAFT" | "OPEN" | "CLOSED" | "PUBLISHED";
    startAt: string;
    endAt: string;
  } | null;
  stats: {
    totalDpt: number;
    totalVoted: number;
    pendingCount: number;
    verifiedCount: number;
    turnoutPercentage: number;
  };
  candidates: Array<{
    id: string;
    orderNumber: number;
    name: string;
    nim: string;
    batch: string;
    tagline: string;
    vision: string;
    missions: string[];
    photoUrl: string | null;
    voteCount: number;
  }>;
  voters: Array<{
    id: string;
    nim: string;
    fullName: string;
    batch: string;
    email: string | null;
    googleName: string | null;
    verificationStatus: string;
    rejectionReason: string | null;
    hasVoted: boolean;
    votedAt: string | null;
    receiptCode: string | null;
  }>;
  logs: Array<{
    id: string;
    action: string;
    detail: string;
    actorEmail: string;
    createdAt: string;
  }>;
}

type AdminTab = "overview" | "voters" | "candidates" | "logs";

function toLocalDateTimeInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export default function AdminPage() {
  const { theme, toggleTheme } = useTheme();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [authState, setAuthState] = useState<"loading" | "unauthenticated" | "authenticated">(
    "loading"
  );
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Login form state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Config form state
  const [cfgTitle, setCfgTitle] = useState("");
  const [cfgSubtitle, setCfgSubtitle] = useState("");
  const [cfgStatus, setCfgStatus] = useState<"DRAFT" | "OPEN" | "CLOSED" | "PUBLISHED">("OPEN");
  const [cfgStart, setCfgStart] = useState("");
  const [cfgEnd, setCfgEnd] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);

  // Voter filter & add/edit state
  const [voterFilter, setVoterFilter] = useState<string>("ALL");
  const [voterSearch, setVoterSearch] = useState("");
  const [editingVoterId, setEditingVoterId] = useState<string | null>(null);
  const [singleNim, setSingleNim] = useState("");
  const [singleName, setSingleName] = useState("");
  const [singleBatch, setSingleBatch] = useState("2025");
  const [savingVoter, setSavingVoter] = useState(false);
  const [csvText, setCsvText] = useState("");

  // Candidate form state
  const [editingCandidateId, setEditingCandidateId] = useState<string | null>(null);
  const [candOrder, setCandOrder] = useState("3");
  const [candName, setCandName] = useState("");
  const [candNim, setCandNim] = useState("");
  const [candBatch, setCandBatch] = useState("2023");
  const [candTagline, setCandTagline] = useState("");
  const [candVision, setCandVision] = useState("");
  const [candMissions, setCandMissions] = useState("");
  const [candPhotoUrl, setCandPhotoUrl] = useState("");
  const [processingPhoto, setProcessingPhoto] = useState(false);

  const showToast = (type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        setAuthState("unauthenticated");
        setOverview(null);
        return;
      }
      if (!res.ok) {
        throw new Error("Gagal memuat data dashboard panitia.");
      }
      const data: AdminOverview = await res.json();
      setOverview(data);
      setAuthState("authenticated");

      if (data.config) {
        setCfgTitle(data.config.title);
        setCfgSubtitle(data.config.subtitle);
        setCfgStatus(data.config.status);
        setCfgStart(toLocalDateTimeInput(data.config.startAt));
        setCfgEnd(toLocalDateTimeInput(data.config.endAt));
      }
    } catch {
      showToast("err", "Tidak dapat memuat data dari server.");
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Login panitia gagal.");
        setLoginLoading(false);
        return;
      }
      await loadOverview();
    } catch {
      showToast("err", "Gangguan jaringan saat login panitia.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthState("unauthenticated");
    setOverview(null);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await fetch("/api/admin/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: cfgTitle,
          subtitle: cfgSubtitle,
          status: cfgStatus,
          startAt: cfgStart ? new Date(cfgStart).toISOString() : undefined,
          endAt: cfgEnd ? new Date(cfgEnd).toISOString() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Gagal menyimpan konfigurasi.");
      } else {
        showToast("ok", "Konfigurasi pemilihan berhasil diperbarui.");
        await loadOverview();
      }
    } finally {
      setSavingConfig(false);
    }
  };

  const handleVoterAction = async (
    voterId: string,
    action: "APPROVE" | "REJECT" | "RESET_CLAIM"
  ) => {
    const res = await fetch("/api/admin/voters", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voterId, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error || "Gagal memperbarui status pemilih.");
    } else {
      showToast("ok", `Aksi ${action} berhasil dijalankan.`);
      await loadOverview();
    }
  };

  const handleEditVoter = (v: AdminOverview["voters"][number]) => {
    setEditingVoterId(v.id);
    setSingleNim(v.nim);
    setSingleName(v.fullName);
    setSingleBatch(v.batch);
    showToast("ok", `Mode edit aktif untuk DPT ${v.nim} (${v.fullName}).`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEditVoter = () => {
    setEditingVoterId(null);
    setSingleNim("");
    setSingleName("");
    setSingleBatch("2025");
  };

  const handleDeleteVoter = async (v: AdminOverview["voters"][number]) => {
    if (!window.confirm(`Hapus ${v.fullName} (${v.nim}) dari DPT?`)) return;
    const res = await fetch(`/api/admin/voters?id=${encodeURIComponent(v.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error || "Gagal menghapus data DPT.");
    } else {
      if (editingVoterId === v.id) {
        handleCancelEditVoter();
      }
      showToast("ok", `Pemilih ${v.nim} berhasil dihapus dari DPT.`);
      await loadOverview();
    }
  };

  const handleAddSingleVoter = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingVoter(true);
    try {
      const res = editingVoterId
        ? await fetch("/api/admin/voters", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              voterId: editingVoterId,
              action: "UPDATE_INFO",
              nim: singleNim,
              fullName: singleName,
              batch: singleBatch,
            }),
          })
        : await fetch("/api/admin/voters", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "single",
              nim: singleNim,
              fullName: singleName,
              batch: singleBatch,
            }),
          });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Gagal menyimpan data DPT.");
      } else {
        const wasEditing = Boolean(editingVoterId);
        handleCancelEditVoter();
        showToast(
          "ok",
          wasEditing ? "Perubahan data DPT berhasil disimpan." : "Pemilih berhasil ditambahkan ke DPT."
        );
        await loadOverview();
      }
    } finally {
      setSavingVoter(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/voters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "csv", csvText }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error || "Gagal mengimpor CSV.");
    } else {
      setCsvText("");
      const extraLocked = data.lockedSkipped
        ? `, ${data.lockedSkipped} terkunci (sudah memilih)`
        : "";
      showToast(
        "ok",
        `Import selesai: ${data.imported} berhasil, ${data.skipped} dilewati${extraLocked}.`
      );
      await loadOverview();
    }
  };

  const handleEditCandidate = (c: AdminOverview["candidates"][number]) => {
    setEditingCandidateId(c.id);
    setCandOrder(String(c.orderNumber));
    setCandName(c.name);
    setCandNim(c.nim);
    setCandBatch(c.batch);
    setCandTagline(c.tagline);
    setCandVision(c.vision);
    setCandMissions(c.missions.join("\n"));
    setCandPhotoUrl(c.photoUrl || "");
    showToast("ok", `Mode edit aktif untuk Kandidat No. ${c.orderNumber}.`);
  };

  const handleCancelEditCandidate = () => {
    setEditingCandidateId(null);
    setCandOrder(String((overview?.candidates.length || 0) + 1));
    setCandName("");
    setCandNim("");
    setCandBatch("2023");
    setCandTagline("");
    setCandVision("");
    setCandMissions("");
    setCandPhotoUrl("");
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      showToast("err", "Format foto harus JPG, PNG, atau WebP.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast("err", "Ukuran file foto maksimal 5 MB.");
      return;
    }

    setProcessingPhoto(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Gagal membaca file foto."));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error("File bukan gambar yang valid."));
          img.onload = () => {
            const maxDim = 400;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              reject(new Error("Browser tidak mendukung pemrosesan gambar."));
              return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            let out = canvas.toDataURL("image/webp", 0.85);
            if (!out.startsWith("data:image/webp")) {
              out = canvas.toDataURL("image/jpeg", 0.85);
            }
            resolve(out);
          };
          img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
      });

      if (dataUrl.length > 400_000) {
        showToast("err", "Foto hasil kompresi masih terlalu besar. Pilih foto lain.");
        return;
      }

      setCandPhotoUrl(dataUrl);
      showToast("ok", "Foto kandidat siap disimpan.");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Gagal memproses foto.");
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleSaveCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    const missionsList = candMissions
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const res = await fetch("/api/admin/candidates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderNumber: Number(candOrder),
        name: candName,
        nim: candNim,
        batch: candBatch,
        tagline: candTagline,
        vision: candVision,
        missions: missionsList,
        photoUrl: candPhotoUrl.trim() || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error || "Gagal menyimpan kandidat.");
    } else {
      handleCancelEditCandidate();
      showToast("ok", "Data kandidat berhasil disimpan.");
      await loadOverview();
    }
  };

  const handleDeleteCandidate = async (id: string) => {
    const res = await fetch(`/api/admin/candidates?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error || "Gagal menghapus kandidat.");
    } else {
      showToast("ok", "Kandidat berhasil dihapus.");
      await loadOverview();
    }
  };

  const filteredVoters = (overview?.voters || []).filter((v) => {
    const matchesStatus =
      voterFilter === "ALL"
        ? true
        : voterFilter === "VERIFIED"
          ? v.verificationStatus === "AUTO_VERIFIED" || v.verificationStatus === "APPROVED"
          : v.verificationStatus === voterFilter;

    if (!matchesStatus) return false;

    const q = voterSearch.trim().toLowerCase();
    if (!q) return true;

    return (
      v.nim.toLowerCase().includes(q) ||
      v.fullName.toLowerCase().includes(q) ||
      (v.email?.toLowerCase().includes(q) ?? false) ||
      (v.receiptCode?.toLowerCase().includes(q) ?? false)
    );
  });

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Ringkasan & Kontrol", icon: Settings },
    { id: "voters", label: "Verifikasi & DPT", icon: Users },
    { id: "candidates", label: "Kandidat", icon: UserCheck },
    { id: "logs", label: "Log Audit", icon: ClipboardList },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-[#070B0A]">
      {/* Dedicated Isolated Admin Top Bar (separate from general voter UI) */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-brand-600"
              aria-hidden="true"
            >
              <Shield className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                PORTAL PANITIA
              </span>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Internal FOSTI UMS 2026
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Lihat Halaman Pemilih
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <AnimatePresence>
          {feedback && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              role="status"
              className={`mb-6 flex items-center gap-2.5 rounded-xl border p-3.5 text-sm font-medium ${
                feedback.type === "ok"
                  ? "border-brand-200 bg-brand-50 text-brand-900 dark:border-brand-900 dark:bg-brand-950/60 dark:text-brand-200"
                  : "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
              }`}
            >
              {feedback.type === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {authState === "loading" ? (
          <div className="space-y-4" aria-busy="true" aria-label="Memuat dashboard panitia">
            <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="grid gap-4 sm:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          </div>
        ) : authState === "unauthenticated" ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto mt-8 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
              Login Panitia Pemilihan
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Masuk untuk mengelola jadwal pemilihan, verifikasi DPT, dan publikasi hasil suara.
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Email Panitia
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="panitia@fosti.ums.ac.id"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan password panitia"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {loginLoading ? "Memverifikasi..." : "Masuk Dashboard Panitia"}
              </button>
            </form>
          </motion.div>
        ) : overview ? (
          <div className="space-y-8">
            {/* Header Bar */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                    Dashboard Panitia
                  </h1>
                  <StatusLabel status={overview.config?.status} />
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Masuk sebagai <span className="font-mono">{overview.admin.email}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadOverview}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Segarkan
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-800 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Keluar
                </button>
              </div>
            </div>

            {/* Real Metrics Strip */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                { label: "Total DPT", value: overview.stats.totalDpt, note: "Pemilih terdaftar" },
                {
                  label: "Suara Masuk",
                  value: overview.stats.totalVoted,
                  note: `${overview.stats.turnoutPercentage}% partisipasi`,
                },
                {
                  label: "Terverifikasi",
                  value: overview.stats.verifiedCount,
                  note: "Siap / sudah memilih",
                },
                {
                  label: "Perlu Review",
                  value: overview.stats.pendingCount,
                  note: "Menunggu persetujuan",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {stat.label}
                  </span>
                  <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
                    {stat.value}
                  </p>
                  <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                    {stat.note}
                  </span>
                </div>
              ))}
            </div>

            {/* Animated Tab Navigation */}
            <div
              role="tablist"
              aria-label="Menu operasional panitia"
              className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
                      active
                        ? "text-white"
                        : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="admin-active-tab"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-brand-600"
                      />
                    )}
                    <Icon className="relative z-10 h-4 w-4" aria-hidden="true" />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Panels */}
            <AnimatePresence mode="wait">
              {activeTab === "overview" && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="grid gap-6 lg:grid-cols-12"
                >
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Perolehan Suara per Kandidat (Real-Time)
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Hanya tampil di dashboard panitia sebelum status diubah ke PUBLISHED.
                    </p>

                    {overview.candidates.length === 0 ? (
                      <p className="mt-8 text-sm text-slate-500">Belum ada kandidat terdaftar.</p>
                    ) : (
                      <div className="mt-6 h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={overview.candidates.map((c) => ({
                              name: `No. ${c.orderNumber}`,
                              fullName: c.name,
                              suara: c.voteCount,
                            }))}
                            margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.25} />
                            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                            <Tooltip />
                            <Bar dataKey="suara" fill="#059669" radius={[8, 8, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={handleSaveConfig}
                    className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Pengaturan & Status Pemilihan
                    </h2>

                    <div>
                      <label htmlFor="cfg-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Judul Pemilihan
                      </label>
                      <input
                        id="cfg-title"
                        type="text"
                        required
                        value={cfgTitle}
                        onChange={(e) => setCfgTitle(e.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>

                    <div>
                      <label htmlFor="cfg-subtitle" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Subjudul
                      </label>
                      <input
                        id="cfg-subtitle"
                        type="text"
                        required
                        value={cfgSubtitle}
                        onChange={(e) => setCfgSubtitle(e.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>

                    <div>
                      <label htmlFor="cfg-status" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Status Tahapan
                      </label>
                      <select
                        id="cfg-status"
                        value={cfgStatus}
                        onChange={(e) =>
                          setCfgStatus(e.target.value as "DRAFT" | "OPEN" | "CLOSED" | "PUBLISHED")
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="DRAFT">DRAFT (Persiapan)</option>
                        <option value="OPEN">OPEN (Pemilihan Dibuka)</option>
                        <option value="CLOSED">CLOSED (Voting Ditutup)</option>
                        <option value="PUBLISHED">PUBLISHED (Publikasikan Hasil)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="cfg-start" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Waktu Mulai
                        </label>
                        <input
                          id="cfg-start"
                          type="datetime-local"
                          value={cfgStart}
                          onChange={(e) => setCfgStart(e.target.value)}
                          className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                      </div>
                      <div>
                        <label htmlFor="cfg-end" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Waktu Selesai
                        </label>
                        <input
                          id="cfg-end"
                          type="datetime-local"
                          value={cfgEnd}
                          onChange={(e) => setCfgEnd(e.target.value)}
                          className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingConfig}
                      className="flex h-11 w-full items-center justify-center rounded-xl bg-brand-600 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                    >
                      {savingConfig ? "Menyimpan..." : "Simpan Konfigurasi"}
                    </button>
                  </form>
                </motion.div>
              )}

              {activeTab === "voters" && (
                <motion.div
                  key="voters"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-6"
                >
                  <div className="grid gap-6 lg:grid-cols-2">
                    <form
                      onSubmit={handleAddSingleVoter}
                      className={`space-y-3 rounded-2xl border bg-white p-5 transition-colors dark:bg-slate-900 ${
                        editingVoterId
                          ? "border-brand-500 ring-1 ring-brand-500/40 dark:border-brand-500"
                          : "border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                          {editingVoterId ? (
                            <Pencil className="h-4 w-4 text-brand-600" aria-hidden="true" />
                          ) : (
                            <Plus className="h-4 w-4 text-brand-600" aria-hidden="true" />
                          )}
                          {editingVoterId ? "Edit Data Pemilih DPT" : "Tambah Satu Pemilih DPT"}
                        </h2>
                        {editingVoterId && (
                          <button
                            type="button"
                            onClick={handleCancelEditVoter}
                            className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                          >
                            Batal Edit
                          </button>
                        )}
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <input
                          type="text"
                          required
                          aria-label="NIM Pemilih"
                          placeholder="NIM (L200250001)"
                          value={singleNim}
                          onChange={(e) => setSingleNim(e.target.value.toUpperCase())}
                          className="h-10 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <input
                          type="text"
                          required
                          aria-label="Nama Lengkap Pemilih"
                          placeholder="Nama Lengkap"
                          value={singleName}
                          onChange={(e) => setSingleName(e.target.value)}
                          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <input
                          type="text"
                          required
                          maxLength={4}
                          aria-label="Angkatan"
                          placeholder="2025"
                          value={singleBatch}
                          onChange={(e) => setSingleBatch(e.target.value)}
                          className="h-10 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={savingVoter}
                          className="h-10 rounded-lg bg-brand-600 px-4 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                        >
                          {savingVoter
                            ? "Menyimpan..."
                            : editingVoterId
                              ? "Simpan Perubahan DPT"
                              : "Simpan DPT"}
                        </button>
                        {editingVoterId && (
                          <button
                            type="button"
                            onClick={handleCancelEditVoter}
                            className="h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            Batal
                          </button>
                        )}
                      </div>
                    </form>

                    <form
                      onSubmit={handleImportCsv}
                      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                        <Upload className="h-4 w-4 text-brand-600" aria-hidden="true" />
                        Import Massal CSV (NIM, Nama, Angkatan)
                      </h2>
                      <textarea
                        rows={3}
                        required
                        aria-label="Data CSV DPT"
                        placeholder={"L200250010, Nama Anggota Baru, 2025\nL200250011, Anggota Kedua, 2025"}
                        value={csvText}
                        onChange={(e) => setCsvText(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="submit"
                        className="h-10 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-brand-600 dark:hover:bg-brand-700"
                      >
                        Import Data CSV
                      </button>
                    </form>
                  </div>

                  {/* Filter & Receipt Lookup Bar */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: "ALL", label: "Semua" },
                        { id: "PENDING_REVIEW", label: "Perlu Review" },
                        { id: "VERIFIED", label: "Terverifikasi" },
                        { id: "UNCLAIMED", label: "Belum Klaim" },
                        { id: "REJECTED", label: "Ditolak" },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setVoterFilter(f.id)}
                          className={`h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                            voterFilter === f.id
                              ? "bg-brand-600 text-white"
                              : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-80">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        aria-label="Cari NIM, nama, atau kode bukti partisipasi"
                        value={voterSearch}
                        onChange={(e) => setVoterSearch(e.target.value)}
                        placeholder="Cari NIM, nama, atau FOSTI26-..."
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Voters Table */}
                  <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                        <tr>
                          <th className="px-4 py-3 font-semibold">NIM</th>
                          <th className="px-4 py-3 font-semibold">Nama DPT & Akun Kampus</th>
                          <th className="px-4 py-3 font-semibold">Status Verifikasi</th>
                          <th className="px-4 py-3 font-semibold">Suara & Kode Bukti</th>
                          <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredVoters.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                              Tidak ada pemilih yang cocok dengan filter atau pencarian ini.
                            </td>
                          </tr>
                        ) : (
                          filteredVoters.map((v) => (
                            <tr key={v.id}>
                              <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                                {v.nim}
                                <span className="block text-[11px] font-normal text-slate-500">
                                  Angkatan {v.batch}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {v.fullName}
                                </span>
                                {v.email && (
                                  <span className="block text-[11px] text-slate-500">
                                    {v.googleName} ({v.email})
                                  </span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-semibold">
                                {v.verificationStatus}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                {v.hasVoted ? (
                                  <div>
                                    <span className="font-semibold text-brand-700 dark:text-brand-400">
                                      Sudah Memilih
                                    </span>
                                    {v.receiptCode && (
                                      <span className="mt-0.5 block font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                        {v.receiptCode}
                                      </span>
                                    )}
                                    {v.votedAt && (
                                      <span className="block text-[10px] text-slate-500">
                                        {formatDateTimeID(v.votedAt)}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-500">Belum</span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right">
                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                  {(v.verificationStatus === "PENDING_REVIEW" ||
                                    v.verificationStatus === "REJECTED") && (
                                    <button
                                      type="button"
                                      onClick={() => handleVoterAction(v.id, "APPROVE")}
                                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-600 px-2.5 text-[11px] font-semibold text-white hover:bg-brand-700"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                      Setujui
                                    </button>
                                  )}
                                  {v.verificationStatus === "PENDING_REVIEW" && (
                                    <button
                                      type="button"
                                      onClick={() => handleVoterAction(v.id, "REJECT")}
                                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-[11px] font-semibold text-white hover:bg-red-700"
                                    >
                                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                      Tolak
                                    </button>
                                  )}
                                  {!v.hasVoted && v.email && (
                                    <button
                                      type="button"
                                      onClick={() => handleVoterAction(v.id, "RESET_CLAIM")}
                                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                    >
                                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                      Reset Klaim
                                    </button>
                                  )}
                                  {!v.hasVoted ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleEditVoter(v)}
                                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                      >
                                        <Pencil className="h-3 w-3" aria-hidden="true" />
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteVoter(v)}
                                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/50"
                                      >
                                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                                        Hapus
                                      </button>
                                    </>
                                  ) : (
                                    <span className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-100 px-2.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                      <Lock className="h-3 w-3" aria-hidden="true" />
                                      Terkunci
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}

              {activeTab === "candidates" && (
                <motion.div
                  key="candidates"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="grid gap-6 lg:grid-cols-12"
                >
                  <div className="space-y-4 lg:col-span-7">
                    {overview.config?.status !== "DRAFT" && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                        Data kandidat terkunci otomatis saat status pemilihan bukan{" "}
                        <strong>DRAFT</strong> (saat ini: <strong>{overview.config?.status}</strong>
                        ). Ubah status ke <strong>DRAFT</strong> di tab Ringkasan untuk menambah,
                        mengubah, atau menghapus kandidat yang belum memiliki suara.
                      </div>
                    )}

                    {overview.candidates.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-600 text-sm font-bold text-white">
                            {c.photoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={c.photoUrl}
                                alt={`Foto ${c.name}`}
                                width={48}
                                height={48}
                                className="h-12 w-12 object-cover"
                              />
                            ) : (
                              getInitials(c.name)
                            )}
                          </div>
                          <div>
                            <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400">
                              No. {c.orderNumber} · {c.nim} ({c.batch})
                            </span>
                            <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                              {c.name}
                            </h3>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                              {c.tagline}
                            </p>
                            <p className="mt-2 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Suara saat ini: {c.voteCount}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={overview.config?.status !== "DRAFT"}
                            onClick={() => handleEditCandidate(c)}
                            aria-label={`Edit kandidat ${c.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={overview.config?.status !== "DRAFT" || c.voteCount > 0}
                            onClick={() => handleDeleteCandidate(c.id)}
                            aria-label={`Hapus kandidat ${c.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-40 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={handleSaveCandidate}
                    className={`space-y-3 rounded-2xl border bg-white p-6 lg:col-span-5 dark:bg-slate-900 ${
                      editingCandidateId
                        ? "border-brand-500 ring-1 ring-brand-500/40 dark:border-brand-500"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        {editingCandidateId ? "Edit Data Kandidat" : "Tambah / Perbarui Kandidat"}
                      </h2>
                      {editingCandidateId && (
                        <button
                          type="button"
                          onClick={handleCancelEditCandidate}
                          className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        >
                          Batal Edit
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <input
                        type="number"
                        min={1}
                        max={20}
                        required
                        aria-label="Nomor Urut"
                        placeholder="No. Urut"
                        value={candOrder}
                        onChange={(e) => setCandOrder(e.target.value)}
                        className="h-10 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        required
                        aria-label="NIM Kandidat"
                        placeholder="NIM"
                        value={candNim}
                        onChange={(e) => setCandNim(e.target.value.toUpperCase())}
                        className="h-10 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        required
                        maxLength={4}
                        aria-label="Angkatan Kandidat"
                        placeholder="2023"
                        value={candBatch}
                        onChange={(e) => setCandBatch(e.target.value)}
                        className="h-10 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      aria-label="Nama Kandidat"
                      placeholder="Nama Lengkap Kandidat"
                      value={candName}
                      onChange={(e) => setCandName(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      required
                      aria-label="Tagline"
                      placeholder="Tagline Kampanye"
                      value={candTagline}
                      onChange={(e) => setCandTagline(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <textarea
                      rows={3}
                      required
                      aria-label="Visi"
                      placeholder="Visi kandidat..."
                      value={candVision}
                      onChange={(e) => setCandVision(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <textarea
                      rows={4}
                      required
                      aria-label="Misi (satu poin per baris)"
                      placeholder={"Misi 1 (satu poin per baris)\nMisi 2\nMisi 3"}
                      value={candMissions}
                      onChange={(e) => setCandMissions(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />

                    {/* Upload / URL Foto Kandidat */}
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Foto Kandidat (Opsional)
                      </span>
                      <div className="flex items-center gap-3">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-900">
                          {candPhotoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={candPhotoUrl}
                              alt="Preview foto kandidat"
                              width={56}
                              height={56}
                              className="h-14 w-14 object-cover"
                            />
                          ) : (
                            <ImagePlus className="h-5 w-5 text-slate-400" aria-hidden="true" />
                          )}
                        </div>
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                          <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
                            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                            {processingPhoto ? "Memproses..." : "Upload Foto"}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              disabled={processingPhoto || overview.config?.status !== "DRAFT"}
                              onChange={handlePhotoUpload}
                              className="sr-only"
                            />
                          </label>
                          {candPhotoUrl && (
                            <button
                              type="button"
                              onClick={() => setCandPhotoUrl("")}
                              className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Hapus Foto
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        type="text"
                        aria-label="URL Foto Kandidat (opsional)"
                        placeholder="Atau tempel URL foto https://..."
                        value={candPhotoUrl.startsWith("data:") ? "" : candPhotoUrl}
                        onChange={(e) => setCandPhotoUrl(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={overview.config?.status !== "DRAFT"}
                      className="flex h-11 w-full items-center justify-center rounded-xl bg-brand-600 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      Simpan Kandidat
                    </button>
                  </form>
                </motion.div>
              )}

              {activeTab === "logs" && (
                <motion.div
                  key="logs"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Log Audit Aktivitas Panitia (25 Terbaru)
                  </h2>
                  {overview.logs.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500">Belum ada catatan aktivitas.</p>
                  ) : (
                    <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                      {overview.logs.map((log) => (
                        <li
                          key={log.id}
                          className="flex flex-col justify-between gap-1 py-3 text-xs sm:flex-row sm:items-center"
                        >
                          <div>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {log.action}
                            </span>{" "}
                            <span className="ml-1.5 text-slate-800 dark:text-slate-200">
                              {log.detail}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] text-slate-500">
                            {formatDateTimeID(log.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : null}
      </main>
    </div>
  );
}

