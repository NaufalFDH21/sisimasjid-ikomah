"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Newspaper, Search } from "lucide-react";
import { ArticleCard } from "@/components/ArticleCard";
import type { ArticleItem } from "@/lib/articles";
import { ARTICLE_CATEGORIES } from "@/lib/types";

export default function ArtikelIndexPage() {
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("Semua");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/articles", { cache: "no-store" });
        if (res.ok && active) {
          const json = (await res.json()) as { articles: ArticleItem[] };
          setArticles(json.articles);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((item) => {
      const catOk =
        selectedCategory === "Semua" || item.category === selectedCategory;
      const queryOk = !q || item.title.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [articles, selectedCategory, searchQuery]);

  const filterTabs = ["Semua", ...ARTICLE_CATEGORIES];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Beranda</span>
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-emerald-950 sm:text-3xl">
            <Newspaper className="h-6 w-6 text-emerald-700" />
            <span>Artikel &amp; Berita Masjid Ikomah</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Informasi kegiatan kampus, kajian keislaman, dan literasi Amanah
            Digital tanpa pelacakan riwayat bacaan Anda.
          </p>
        </div>
      </div>

      {/* Category Filters & Privacy-Safe Client Title Search */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {filterTabs.map((tab) => {
            const active = selectedCategory === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setSelectedCategory(tab)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-emerald-900 text-white shadow-xs"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul artikel..."
            aria-label="Cari judul artikel"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : filteredArticles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/90 p-10 text-center">
          <Newspaper className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-bold text-slate-800">
            Belum ada artikel yang sesuai filter.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Coba pilih kategori lain atau kosongkan kata kunci pencarian.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredArticles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      )}
    </div>
  );
}
