import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const now = new Date();
  const startAt = new Date(now.getTime() - 1000 * 60 * 60); // 1 jam lalu
  const endAt = new Date(now.getTime() + 1000 * 60 * 60 * 48); // 48 jam ke depan

  await prisma.electionConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      title: "Pemilihan Ketua Umum FOSTI 2026",
      subtitle: "Forum Open Source Teknik Informatika Universitas Muhammadiyah Surakarta",
      status: "OPEN",
      startAt,
      endAt,
    },
  });

  // Data contoh kandidat (ganti dengan data kandidat resmi melalui Dashboard Panitia)
  const sampleCandidates = [
    {
      orderNumber: 1,
      name: "[CONTOH] Kandidat Pertama",
      nim: "L200230001",
      batch: "2023",
      tagline: "Kolaborasi Terbuka, Kontribusi Nyata untuk Ekosistem Open Source Kampus",
      vision:
        "Menjadikan FOSTI UMS sebagai ruang belajar terbuka yang inklusif, kolaboratif, dan produktif dalam melahirkan kontributor open source dari tingkat mahasiswa baru hingga alumni.",
      missions: JSON.stringify([
        "Menyelenggarakan kelas rutin Linux, Git, dan kontribusi proyek open source bagi mahasiswa baru.",
        "Membangun repositori proyek komunitas FOSTI yang terstruktur dan terdokumentasi dengan baik.",
        "Memperluas jejaring kolaborasi dengan komunitas teknologi di tingkat lokal maupun nasional.",
      ]),
    },
    {
      orderNumber: 2,
      name: "[CONTOH] Kandidat Kedua",
      nim: "L200230002",
      batch: "2023",
      tagline: "Inovasi Berkelanjutan, Regenerasi Kuat, Karya Berdampak",
      vision:
        "Mewujudkan FOSTI UMS yang adaptif terhadap perkembangan teknologi modern dengan sistem kaderisasi yang solid dan berorientasi pada karya nyata.",
      missions: JSON.stringify([
        "Menghadirkan program mentoring terarah antar angkatan untuk mempercepat penguasaan teknologi.",
        "Mengadakan hackathon dan showcase karya open source tahunan yang melibatkan civitas akademika.",
        "Mengoptimalkan transparansi administrasi dan manajemen kegiatan berbasis perangkat lunak terbuka.",
      ]),
    },
  ];

  for (const c of sampleCandidates) {
    await prisma.candidate.upsert({
      where: { orderNumber: c.orderNumber },
      update: {},
      create: c,
    });
  }

  // Data contoh DPT untuk pengujian alur lokal (hapus/ganti melalui import CSV DPT)
  const sampleVoters = [
    { nim: "L200240001", fullName: "Ahmad Fauzan", batch: "2024" },
    { nim: "L200240002", fullName: "Siti Rahmawati", batch: "2024" },
    { nim: "L200230015", fullName: "Budi Santoso", batch: "2023" },
    { nim: "L200220042", fullName: "Nadia Putri Pratama", batch: "2022" },
    { nim: "L200250008", fullName: "Rizky Dwi Saputra", batch: "2025" },
  ];

  for (const v of sampleVoters) {
    await prisma.voter.upsert({
      where: { nim: v.nim },
      update: {},
      create: v,
    });
  }

  console.log("Seed selesai: konfigurasi pemilihan, kandidat contoh, dan DPT contoh telah siap.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
