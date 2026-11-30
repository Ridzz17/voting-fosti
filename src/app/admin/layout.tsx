import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Portal Panitia | E-Voting FOSTI UMS 2026",
  description: "Panel internal khusus panitia pemilihan Ketua Umum FOSTI UMS 2026.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}

