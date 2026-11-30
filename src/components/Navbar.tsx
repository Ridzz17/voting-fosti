"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, Moon, Sun, Vote, X, ShieldCheck } from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { cn } from "@/lib/utils";

interface NavbarProps {
  voterEmail?: string | null;
  onLogout?: () => void;
}

export function Navbar({ voterEmail, onLogout }: NavbarProps) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "Beranda" },
    { href: "/#kandidat", label: "Kandidat" },
    { href: "/#alur", label: "Alur Voting" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[#FAFBF9]/95 dark:border-slate-800/80 dark:bg-[#090E0C]/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg py-1 text-slate-900 transition-colors hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-400"
        >
          <span
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white"
            aria-hidden="true"
          >
            <Vote className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight">FOSTI VOTE</span>
            <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
              UMS 2026
            </span>
          </div>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
          {navLinks.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-brand-50 text-brand-800 dark:bg-brand-950/60 dark:text-brand-300"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {voterEmail ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/vote"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Bilik Suara
              </Link>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex h-10 items-center rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Keluar
                </button>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden h-10 items-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 sm:inline-flex"
            >
              Masuk Pemilih
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 md:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden border-t border-slate-200 bg-[#FAFBF9] md:hidden dark:border-slate-800 dark:bg-[#090E0C]"
          >
            <div className="space-y-1 px-4 py-3">
              {navLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {item.label}
                </Link>
              ))}
              <div className="pt-2">
                {voterEmail ? (
                  <div className="flex flex-col gap-2">
                    <Link
                      href="/vote"
                      onClick={() => setMobileOpen(false)}
                      className="flex h-11 items-center justify-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white"
                    >
                      Buka Bilik Suara
                    </Link>
                    {onLogout && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          onLogout();
                        }}
                        className="flex h-11 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300"
                      >
                        Keluar ({voterEmail})
                      </button>
                    )}
                  </div>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-11 items-center justify-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white"
                  >
                    Masuk Pemilih
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

