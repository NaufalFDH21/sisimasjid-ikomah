"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Database,
  EyeOff,
  HandHeart,
  LogIn,
  MessageCircleHeart,
  Newspaper,
  Shield,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ArticleCard } from "@/components/ArticleCard";
import { MengenalIkomahSection } from "@/components/MengenalIkomahSection";
import type { ArticleItem } from "@/lib/articles";
import { ROLE_META, type UserRole } from "@/lib/types";

interface PrayerSchedule {
  id: string;
  prayerName: string;
  sortOrder: number;
  timeLabel: string;
  iqomahOffset: string;
  imamName: string;
}

interface KajianItem {
  id: string;
  title: string;
  speaker: string;
  schedule: string;
  location: string;
  category: string;
  participantCount: number;
  isRegisteredByMe: boolean;
}

interface KasTransaction {
  id: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  donorPseudonym: string;
  description: string;
  occurredAt: string;
}

interface PublicOverview {
  prayerSchedules: PrayerSchedule[];
  kajians: KajianItem[];
  kasSummary: {
    totalIncome: number;
    totalExpense: number;
    balance: number;
  };
  kasTransactions: KasTransaction[];
  articles: ArticleItem[];
  roleMetrics?: {
    unrepliedConsultationsCount: number;
  };
}

interface ActionCardSpec {
  title: string;
  description: string;
  ctaLabel: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function getGreetingCopy(role: UserRole, name: string): {
  headline: string;
  subtitle: string;
} {
  switch (role) {
    case "JAMAAH":
      return {
        headline: `Assalamu'alaikum, ${name}.`,
        subtitle:
          "Pilih layanan Masjid Ikomah di bawah ini—privasi dan data Anda selalu dalam kendali Anda.",
      };
    case "USTADZ":
      return {
        headline: `Assalamu'alaikum, ${name}.`,
        subtitle:
          "Kelola kotak masuk pertanyaan rahasia dari jamaah dengan tenang dan penuh amanah.",
      };
    case "SOSIAL_DKM":
      return {
        headline: `Assalamu'alaikum, ${name}.`,
        subtitle:
          "Tinjau pengajuan bantuan mahasiswa secara amanah dan kelola laporan kas tanpa mengungkap identitas donatur.",
      };
    case "TAKMIR":
      return {
        headline: `Assalamu'alaikum, ${name}.`,
        subtitle:
          "Atur jadwal salat harian, agenda kajian, serta artikel Masjid Ikomah — UIN Sunan Gunung Djati Bandung.",
      };
    case "ADMIN_IT":
      return {
        headline: `Assalamu'alaikum, ${name}.`,
        subtitle:
          "Kelola akun pengurus dan pantau integritas enkripsi serta catatan log keamanan sistem.",
      };
  }
}

export default function HomePage() {
  const { user } = useAuth();
  const [data, setData] = useState<PublicOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [rsvpBusyId, setRsvpBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/public/overview", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as PublicOverview;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview, user?.id]);

  async function handleRsvp(kajian: KajianItem) {
    setFeedback(null);
    if (!user) {
      setFeedback({
        type: "err",
        text: "Silakan masuk terlebih dahulu melalui halaman Masuk / Daftar agar kami dapat mencatat kehadiran Anda secara anonim.",
      });
      return;
    }
    if (user.role !== "JAMAAH") {
      setFeedback({
        type: "err",
        text: "Pendaftaran kajian cepat hanya tersedia untuk akun Jamaah / Mahasiswa.",
      });
      return;
    }

    setRsvpBusyId(kajian.id);
    try {
      const method = kajian.isRegisteredByMe ? "DELETE" : "POST";
      const res = await fetch(`/api/kajian/${kajian.id}/rsvp`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify({ confirm: true }) : undefined,
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Gagal memproses pendaftaran kajian.",
        });
      } else {
        setFeedback({
          type: "ok",
          text:
            method === "POST"
              ? "Anda terdaftar pada kajian ini. Nama asli Anda tidak ditampilkan ke publik maupun pengurus."
              : "Pendaftaran kajian dibatalkan.",
        });
        await loadOverview();
      }
    } finally {
      setRsvpBusyId(null);
    }
  }

  function getPrimaryCards(): ActionCardSpec[] {
    if (!user) return [];
    const unreplied = data?.roleMetrics?.unrepliedConsultationsCount ?? 0;

    switch (user.role) {
      case "JAMAAH":
        return [
          {
            title: "Ikut Kajian",
            description:
              "Lihat jadwal salat & daftar kajian masjid tanpa mengisi data pribadi berlebih.",
            ctaLabel: "Lihat Jadwal & Kajian",
            href: "#kajian-section",
            icon: CalendarDays,
          },
          {
            title: "Tanya Ustadz (Privat)",
            description:
              "Kirim pertanyaan syariah atau curhat rahasia langsung ke ustadz pembina.",
            ctaLabel: "Buka Tanya Ustadz",
            href: "/konsultasi",
            icon: MessageCircleHeart,
          },
          {
            title: "Kelola Privasi Saya",
            description:
              "Cek riwayat akses data, unduh salinan data, atau hapus akun permanen.",
            ctaLabel: "Buka Privasi Saya",
            href: "/kedaulatan",
            icon: Shield,
          },
        ];
      case "USTADZ":
        return [
          {
            title: "Kotak Masuk Pertanyaan",
            description: "Baca dan balas pertanyaan rahasia dari jamaah.",
            ctaLabel: "Buka Kotak Masuk",
            href: "/konsultasi",
            icon: MessageCircleHeart,
            badge:
              unreplied > 0
                ? `${unreplied} Belum Dibalas`
                : "Semua Sudah Dibalas",
          },
          {
            title: "Privasi & Data Saya",
            description: "Kelola riwayat akses dan keamanan akun Anda.",
            ctaLabel: "Buka Privasi Saya",
            href: "/kedaulatan",
            icon: Shield,
          },
        ];
      case "SOSIAL_DKM":
        return [
          {
            title: "Verifikasi Pengajuan Bantuan",
            description:
              "Tinjau berkas bantuan warga/mahasiswa secara amanah.",
            ctaLabel: "Periksa Berkas",
            href: "/bantuan-sosial",
            icon: HandHeart,
          },
          {
            title: "Kelola Transparansi Kas",
            description:
              "Catat pemasukan/pengeluaran masjid dengan privasi donatur terjaga.",
            ctaLabel: "Kelola Kas Masjid",
            href: "/dkm",
            icon: Wallet,
          },
          {
            title: "Privasi & Data Saya",
            description:
              "Pantau jejak akses dan pengaturan data Anda.",
            ctaLabel: "Buka Privasi Saya",
            href: "/kedaulatan",
            icon: Shield,
          },
        ];
      case "TAKMIR":
        return [
          {
            title: "Kelola Jadwal, Kajian & Berita",
            description:
              "Atur jadwal salat, agenda kajian, serta publikasi artikel & berita Masjid Ikomah.",
            ctaLabel: "Buka Panel Takmir",
            href: "/takmir",
            icon: CalendarDays,
          },
          {
            title: "Privasi & Data Saya",
            description: "Kelola pengaturan akun Anda.",
            ctaLabel: "Buka Privasi Saya",
            href: "/kedaulatan",
            icon: Shield,
          },
        ];
      case "ADMIN_IT":
        return [
          {
            title: "Monitor Enkripsi & Integritas Log",
            description:
              "Pantau bahwa isi pesan tersimpan teracak (ciphertext) dan rantai log SHA-256 utuh.",
            ctaLabel: "Buka Monitor Enkripsi",
            href: "/admin/inspector",
            icon: Database,
          },
          {
            title: "Kelola Akun Pengurus",
            description:
              "Buat akun Ustadz, Sosial DKM, atau Takmir dengan aktivasi Zero-Knowledge.",
            ctaLabel: "Kelola Pengurus",
            href: "/admin/pengurus",
            icon: UserPlus,
          },
          {
            title: "Privasi & Data Saya",
            description: "Kelola pengaturan dan catatan akses akun Anda.",
            ctaLabel: "Buka Privasi Saya",
            href: "/kedaulatan",
            icon: Shield,
          },
        ];
    }
  }

  const primaryCards = getPrimaryCards();
  const displayName = user ? user.displayName || user.alias : "";
  const greeting = user ? getGreetingCopy(user.role, displayName) : null;
  const needsActivation = Boolean(
    user && (user.mustChangePassword || user.status === "PENDING_ACTIVATION")
  );

  return (
    <div className="space-y-10">
      {/* Role-Based Personal Greeting OR Welcoming Public Hero */}
      {user && needsActivation ? (
        <section className="rounded-3xl border border-amber-300 bg-amber-50 p-6 shadow-xs sm:p-8">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                Akun Pengurus Menunggu Aktivasi
              </h1>
              <p className="mt-1 text-sm text-slate-700">
                Silakan buat password pribadi baru terlebih dahulu untuk
                mengaktifkan kunci privasi dan membuka layanan portal pengurus.
              </p>
              <Link
                href="/pengurus/login"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <span>Aktivasi Akun Sekarang</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      ) : user && greeting ? (
        <section className="space-y-6">
          <div className="overflow-hidden rounded-2xl border border-emerald-900/15 bg-white/95 shadow-sm backdrop-blur-xs">
            <div className="grid items-stretch lg:grid-cols-12">
              <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-900 px-3 py-1 text-xs font-semibold text-white">
                    <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                    <span>{ROLE_META[user.role].label}</span>
                  </span>
                  <span className="text-xs font-medium text-emerald-900">
                    SisiMasjid • Masjid Ikomah — UIN Sunan Gunung Djati Bandung
                  </span>
                </div>
                <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">
                  {greeting.headline}
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-700 sm:text-base">
                  {greeting.subtitle}
                </p>
              </div>
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#042F2E] lg:col-span-5">
                <Image
                  src="/images/hero-banner.jpg"
                  alt="SisiMasjid — Layanan Masjid Berbasis Amanah Digital"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 520px"
                  className="object-cover object-right"
                />
              </div>
            </div>
          </div>

          <div
            className={`grid gap-4 ${
              primaryCards.length === 2
                ? "md:grid-cols-2"
                : "md:grid-cols-3"
            }`}
          >
            {primaryCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-emerald-300 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
                        <Icon className="h-5 w-5" />
                      </div>
                      {card.badge && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            card.badge.includes("Belum")
                              ? "border border-amber-300 bg-amber-50 text-amber-800"
                              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          {card.badge}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-slate-900">
                      {card.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-5">
                    <Link
                      href={card.href}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
                    >
                      <span>{card.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {user.role === "JAMAAH" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Link
                href="/bantuan-sosial"
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 transition hover:border-emerald-300"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <HandHeart className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Ajukan Bantuan Sosial
                    </p>
                    <p className="text-xs text-slate-500">
                      Pengajuan subsidi UKT atau kebutuhan mendesak secara tertutup.
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>

              <Link
                href="#kas-section"
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 transition hover:border-emerald-300"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Wallet className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Transparansi Kas Masjid
                    </p>
                    <p className="text-xs text-slate-500">
                      Pantau pemasukan, penyaluran, dan saldo kas masjid terkini.
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>
            </div>
          )}
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-[#042F2E] text-white shadow-sm">
          <div className="grid items-stretch lg:grid-cols-12">
            {/* Hero Visual Banner (Unobscured SisiMasjid Artwork + Glowing Mosque) */}
            <div className="relative order-1 aspect-[16/9] w-full overflow-hidden bg-[#053b2e] md:min-h-[340px] lg:order-2 lg:col-span-7">
              <Image
                src="/images/hero-banner.jpg"
                alt="SisiMasjid — Layanan Masjid Berbasis Amanah Digital"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 760px"
                className="object-cover object-right"
              />
            </div>

            {/* Copy & High-Contrast CTA Bar */}
            <div className="order-2 flex flex-col justify-center bg-gradient-to-br from-[#042F2E] via-[#053b34] to-[#064E3B] p-6 sm:p-8 lg:order-1 lg:col-span-5 lg:p-10">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#F5C518]/40 bg-[#032624]/85 px-3 py-1 text-xs font-semibold text-emerald-100">
                <ShieldCheck className="h-3.5 w-3.5 text-[#F5C518]" />
                <span>Masjid Ikomah — UIN Sunan Gunung Djati Bandung</span>
              </span>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Layanan Masjid yang Menjaga Rahasia &amp; Privasi Anda
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-emerald-100/90">
                Ikuti kajian kampus tanpa formulir data pribadi yang panjang,
                kirim pertanyaan rahasia langsung ke ustadz pembina, dan pantau
                transparansi kas masjid dengan tenang.
              </p>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F5C518] px-4 py-2.5 text-xs font-extrabold text-[#042F2E] shadow-sm transition hover:bg-amber-300 sm:text-sm"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Masuk / Buat Akun</span>
                </Link>
                <Link
                  href="#kajian-section"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-[#032624]/60 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-900/70 sm:text-sm"
                >
                  <CalendarDays className="h-4 w-4" />
                  <span>Daftar Kajian</span>
                </Link>
                <Link
                  href="/konsultasi"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-[#032624]/60 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-900/70 sm:text-sm"
                >
                  <MessageCircleHeart className="h-4 w-4" />
                  <span>Tanya Ustadz</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Section 1: Profil & Sejarah Singkat Masjid Ikomah */}
      <MengenalIkomahSection />

      {/* Section 2: Artikel & Berita Terkini */}
      <section id="artikel-section" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-950">
              <Newspaper className="h-5 w-5 text-emerald-700" />
              <span>Artikel &amp; Berita Terkini</span>
            </h2>
            <p className="text-xs text-slate-500">
              Kabar kegiatan Masjid Ikomah, jadwal dakwah kampus, dan literasi
              Amanah Digital.
            </p>
          </div>
          <Link
            href="/artikel"
            className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-bold text-emerald-900 shadow-xs transition hover:border-emerald-400 hover:bg-emerald-50"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : (data?.articles?.length ?? 0) === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            Belum ada artikel atau berita yang diterbitkan saat ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {data?.articles.slice(0, 3).map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        )}
      </section>

      {/* Prayer Schedule */}
      <section id="jadwal-section" className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-950">
            <Clock className="h-5 w-5 text-emerald-700" />
            <span>Jadwal Salat Hari Ini</span>
          </h2>
          <p className="text-xs text-slate-500">
            Jadwal resmi Masjid Ikomah — UIN Sunan Gunung Djati Bandung (tanpa
            pelacakan lokasi perangkat Anda).
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-5">
          {loading
            ? Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))
            : data?.prayerSchedules.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-300"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                      {item.prayerName}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Iqomah {item.iqomahOffset}
                    </span>
                  </div>
                  <p className="mt-2 text-xl font-extrabold text-slate-900">
                    {item.timeLabel}
                  </p>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {item.imamName}
                  </p>
                </div>
              ))}
        </div>
      </section>

      {/* Kajian Agenda */}
      <section id="kajian-section" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-950">
              <CalendarDays className="h-5 w-5 text-emerald-700" />
              <span>Agenda Kajian Terdekat</span>
            </h2>
            <p className="text-xs text-slate-500">
              Cukup klik daftar hadir tanpa mengisi NIK, NIM, atau nomor HP.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            <EyeOff className="h-3.5 w-3.5 text-emerald-700" />
            <span>Nama Peserta Dirahasiakan</span>
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {data?.kajians.map((kajian) => (
            <article
              key={kajian.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {kajian.category}
                </span>
                <h3 className="mt-2.5 text-base font-bold leading-snug text-slate-900">
                  {kajian.title}
                </h3>
                <p className="mt-2 text-xs font-medium text-emerald-800">
                  {kajian.speaker}
                </p>
                <p className="mt-1 text-xs text-slate-500">{kajian.schedule}</p>
                <p className="text-xs text-slate-500">{kajian.location}</p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Users className="h-4 w-4 text-emerald-700" />
                  <span>{kajian.participantCount} Peserta</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRsvp(kajian)}
                  disabled={rsvpBusyId === kajian.id}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    kajian.isRegisteredByMe
                      ? "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : "bg-emerald-900 text-white hover:bg-emerald-800"
                  } disabled:opacity-50`}
                >
                  {kajian.isRegisteredByMe ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Terdaftar ✓</span>
                    </>
                  ) : (
                    <span>
                      {rsvpBusyId === kajian.id
                        ? "Mendaftar..."
                        : "Daftar Hadir"}
                    </span>
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Transparent Kas Report */}
      <section id="kas-section" className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-950">
            <Wallet className="h-5 w-5 text-emerald-700" />
            <span>Ringkasan Transparansi Kas Masjid</span>
          </h2>
          <p className="text-xs text-slate-500">
            Laporan keuangan masjid terbuka untuk publik, sedangkan nama
            donatur otomatis disamarkan demi menjaga keikhlasan.
          </p>
        </div>

        {data && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-semibold text-slate-500">
                Total Pemasukan
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-800">
                {formatRupiah(data.kasSummary.totalIncome)}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-semibold text-slate-500">
                Total Penyaluran &amp; Operasional
              </span>
              <p className="mt-1 text-2xl font-extrabold text-amber-700">
                {formatRupiah(data.kasSummary.totalExpense)}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-900/20 bg-emerald-950 p-4 text-white shadow-xs">
              <span className="text-xs font-semibold text-emerald-200">
                Saldo Akhir Kas Masjid
              </span>
              <p className="mt-1 text-2xl font-extrabold text-amber-300">
                {formatRupiah(data.kasSummary.balance)}
              </p>
            </div>
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Donatur (Disamarkan)</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.kasTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      {tx.type === "INCOME" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                          Masuk
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          Keluar
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {tx.category}
                      </p>
                      <p className="text-xs text-slate-500">{tx.description}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-emerald-900">
                      {tx.donorPseudonym}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-bold ${
                        tx.type === "INCOME"
                          ? "text-emerald-800"
                          : "text-amber-800"
                      }`}
                    >
                      {tx.type === "INCOME" ? "+" : "-"}
                      {formatRupiah(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
