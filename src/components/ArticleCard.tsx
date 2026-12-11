import React from "react";
import Link from "next/link";
import { ArrowRight, Clock, UserCheck } from "lucide-react";
import {
  type ArticleItem,
  estimateReadingMinutes,
  formatArticleDate,
  getArticleCategoryStyle,
} from "@/lib/articles";

export function ArticleCard({ article }: { article: ArticleItem }) {
  const readingMinutes = estimateReadingMinutes(article.content);
  const categoryStyle = getArticleCategoryStyle(article.category);

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-xs backdrop-blur-xs transition hover:border-emerald-300 hover:shadow-sm">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${categoryStyle}`}
          >
            {article.category}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Clock className="h-3 w-3 text-slate-400" />
            <span>{readingMinutes} mnt baca</span>
          </span>
        </div>

        <h3 className="mt-3 text-base font-extrabold leading-snug text-emerald-950">
          <Link
            href={`/artikel/${article.slug}`}
            className="transition hover:text-emerald-700"
          >
            {article.title}
          </Link>
        </h3>

        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
          {article.excerpt}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
        <div className="min-w-0 text-slate-500">
          <p className="inline-flex items-center gap-1 font-semibold text-slate-700">
            <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
            <span className="truncate">{article.authorLabel}</span>
          </p>
          <p className="text-[11px] text-slate-400">
            {formatArticleDate(article.publishedAt)}
          </p>
        </div>

        <Link
          href={`/artikel/${article.slug}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-bold text-emerald-900 transition hover:bg-emerald-900 hover:text-white"
        >
          <span>Baca</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
