"use client";

import React from "react";
import { motion } from "framer-motion";

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StatusLabel({ status }: { status?: string }) {
  const map: Record<string, { label: string; className: string }> = {
    OPEN: {
      label: "Pemilihan Dibuka",
      className:
        "border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-800/80 dark:bg-brand-950/70 dark:text-brand-300",
    },
    DRAFT: {
      label: "Persiapan Panitia",
      className:
        "border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
    },
    CLOSED: {
      label: "Voting Ditutup",
      className:
        "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300",
    },
    PUBLISHED: {
      label: "Hasil Resmi Dipublikasikan",
      className:
        "border-brand-300 bg-brand-100 text-brand-900 dark:border-brand-700 dark:bg-brand-900/60 dark:text-brand-200",
    },
  };

  const info = map[status || "DRAFT"] || map.DRAFT;

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-semibold ${info.className}`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          status === "OPEN"
            ? "bg-brand-600 dark:bg-brand-400"
            : status === "CLOSED"
              ? "bg-amber-600 dark:bg-amber-400"
              : "bg-slate-500"
        }`}
        aria-hidden="true"
      />
      {info.label}
    </span>
  );
}

