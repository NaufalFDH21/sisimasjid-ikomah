import type { ArticleCategory } from "@/lib/types";

export interface ArticleItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  authorLabel: string;
  publishedAt: string;
  isPublished: boolean;
  createdById?: string;
}

export const ARTICLE_CATEGORY_BADGES: Record<
  ArticleCategory,
  { bg: string; text: string; border: string }
> = {
  "Berita Masjid": {
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200",
  },
  "Kajian & Dakwah": {
    bg: "bg-amber-50",
    text: "text-amber-800",
    border: "border-amber-200",
  },
  "Kegiatan Mahasiswa": {
    bg: "bg-sky-50",
    text: "text-sky-800",
    border: "border-sky-200",
  },
  "Etika Digital": {
    bg: "bg-teal-50",
    text: "text-teal-800",
    border: "border-teal-200",
  },
};

export function getArticleCategoryStyle(category: string): string {
  const style =
    ARTICLE_CATEGORY_BADGES[category as ArticleCategory] ?? {
      bg: "bg-slate-100",
      text: "text-slate-700",
      border: "border-slate-200",
    };
  return `${style.bg} ${style.text} ${style.border}`;
}

export function slugifyTitle(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

export function estimateReadingMinutes(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export function formatArticleDate(value: string | Date): string {
  const dt = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
