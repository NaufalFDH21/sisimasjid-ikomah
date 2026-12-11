import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, ShieldCheck, UserCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  estimateReadingMinutes,
  formatArticleDate,
  getArticleCategoryStyle,
} from "@/lib/articles";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await prisma.article.findFirst({
    where: { slug, isPublished: true },
    select: { title: true, excerpt: true },
  });
  if (!article) {
    return { title: "Artikel Tidak Ditemukan — SisiMasjid" };
  }
  return {
    title: `${article.title} — SisiMasjid`,
    description: article.excerpt,
  };
}

export default async function ArtikelDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await prisma.article.findFirst({
    where: { slug, isPublished: true },
  });

  if (!article) {
    notFound();
  }

  const readingMinutes = estimateReadingMinutes(article.content);
  const categoryStyle = getArticleCategoryStyle(article.category);
  const paragraphs = article.content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/artikel"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 shadow-xs transition hover:border-emerald-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Semua Artikel &amp; Berita</span>
        </Link>
        <Link
          href="/"
          className="text-xs font-semibold text-slate-600 hover:text-emerald-900 hover:underline"
        >
          Kembali ke Beranda →
        </Link>
      </div>

      <article className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white/95 p-6 shadow-xs backdrop-blur-xs sm:p-10">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex rounded-full border px-3 py-0.5 text-xs font-bold ${categoryStyle}`}
          >
            {article.category}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
            <span>{formatArticleDate(article.publishedAt)}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>{readingMinutes} menit baca</span>
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold leading-snug tracking-tight text-emerald-950 sm:text-3xl">
          {article.title}
        </h1>

        <p className="mt-3 rounded-xl border-l-4 border-[#F5C518] bg-emerald-50/60 px-4 py-3 text-sm leading-relaxed text-slate-700">
          {article.excerpt}
        </p>

        <div className="mt-4 flex items-center gap-2 border-b border-slate-100 pb-4 text-xs text-slate-600">
          <UserCheck className="h-4 w-4 text-emerald-700" />
          <span>
            Ditulis oleh <strong className="text-slate-900">{article.authorLabel}</strong> • Masjid Ikomah — UIN Sunan Gunung Djati Bandung
          </span>
        </div>

        <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-800 sm:text-base sm:leading-7">
          {paragraphs.map((paragraph, index) => (
            <p key={index} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))}
        </div>

        <div className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs leading-relaxed text-emerald-900">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              <strong>Bebas Pelacakan (Zero-Tracker):</strong> Halaman baca
              artikel ini tidak mencatat riwayat bacaan pribadi maupun meminta
              kolom komentar berisi email atau identitas Anda.
            </span>
          </div>
        </div>
      </article>
    </div>
  );
}
