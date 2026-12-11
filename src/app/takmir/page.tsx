"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FilePlus2,
  Newspaper,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AccessGuardCard } from "@/components/AccessGuardCard";
import {
  type ArticleItem,
  estimateReadingMinutes,
  formatArticleDate,
  getArticleCategoryStyle,
} from "@/lib/articles";
import { ARTICLE_CATEGORIES, type ArticleCategory } from "@/lib/types";

interface PrayerSchedule {
  id: string;
  prayerName: string;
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
}

export default function TakmirPage() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<"jadwal" | "artikel">("jadwal");

  const [schedules, setSchedules] = useState<PrayerSchedule[]>([]);
  const [kajians, setKajians] = useState<KajianItem[]>([]);
  const [articles, setArticles] = useState<ArticleItem[]>([]);

  // Kajian form
  const [title, setTitle] = useState("");
  const [speaker, setSpeaker] = useState("");
  const [schedule, setSchedule] = useState("");
  const [location, setLocation] = useState("Ruang Utama Masjid Ikomah");
  const [category, setCategory] = useState("Kajian Pekanan");
  const [savingPrayer, setSavingPrayer] = useState<string | null>(null);
  const [creatingKajian, setCreatingKajian] = useState(false);

  // Article CMS form
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [artTitle, setArtTitle] = useState("");
  const [artCategory, setArtCategory] = useState<ArticleCategory>("Berita Masjid");
  const [artAuthorLabel, setArtAuthorLabel] = useState("Redaksi DKM Ikomah");
  const [artExcerpt, setArtExcerpt] = useState("");
  const [artContent, setArtContent] = useState("");
  const [artPublished, setArtPublished] = useState(true);
  const [savingArticle, setSavingArticle] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const isAuthorized = user?.role === "TAKMIR";

  const loadData = useCallback(async () => {
    const [pRes, kRes, aRes] = await Promise.all([
      fetch("/api/prayer-schedules", { cache: "no-store" }),
      fetch("/api/kajian", { cache: "no-store" }),
      fetch("/api/articles?manage=1", { cache: "no-store" }),
    ]);
    if (pRes.ok) {
      const pJson = (await pRes.json()) as { schedules: PrayerSchedule[] };
      setSchedules(pJson.schedules);
    }
    if (kRes.ok) {
      const kJson = (await kRes.json()) as { kajians: KajianItem[] };
      setKajians(kJson.kajians);
    }
    if (aRes.ok) {
      const aJson = (await aRes.json()) as { articles: ArticleItem[] };
      setArticles(aJson.articles);
    }
  }, []);

  useEffect(() => {
    if (isAuthorized) {
      void loadData();
    }
  }, [isAuthorized, loadData]);

  async function handleSavePrayer(row: PrayerSchedule) {
    setSavingPrayer(row.prayerName);
    setFeedback(null);
    try {
      const res = await fetch("/api/prayer-schedules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prayerName: row.prayerName,
          timeLabel: row.timeLabel,
          iqomahOffset: row.iqomahOffset,
          imamName: row.imamName,
        }),
      });
      if (res.ok) {
        setFeedback({
          type: "ok",
          text: `Jadwal ${row.prayerName} berhasil diperbarui.`,
        });
      }
    } finally {
      setSavingPrayer(null);
    }
  }

  async function handleCreateKajian(e: React.FormEvent) {
    e.preventDefault();
    setCreatingKajian(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/kajian", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          speaker,
          schedule,
          location,
          category,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Gagal menerbitkan agenda kajian.",
        });
        return;
      }
      setTitle("");
      setSpeaker("");
      setSchedule("");
      setFeedback({
        type: "ok",
        text: "Agenda kajian baru berhasil diterbitkan.",
      });
      await loadData();
    } finally {
      setCreatingKajian(false);
    }
  }

  function resetArticleForm() {
    setEditingArticleId(null);
    setArtTitle("");
    setArtCategory("Berita Masjid");
    setArtAuthorLabel("Redaksi DKM Ikomah");
    setArtExcerpt("");
    setArtContent("");
    setArtPublished(true);
  }

  function startEditArticle(item: ArticleItem) {
    setEditingArticleId(item.id);
    setArtTitle(item.title);
    setArtCategory(
      (ARTICLE_CATEGORIES as readonly string[]).includes(item.category)
        ? (item.category as ArticleCategory)
        : "Berita Masjid"
    );
    setArtAuthorLabel(item.authorLabel);
    setArtExcerpt(item.excerpt);
    setArtContent(item.content);
    setArtPublished(item.isPublished);
    setFeedback(null);
  }

  async function handleSubmitArticle(e: React.FormEvent) {
    e.preventDefault();
    setSavingArticle(true);
    setFeedback(null);
    try {
      const isEditing = Boolean(editingArticleId);
      const url = isEditing
        ? `/api/articles/${editingArticleId}`
        : "/api/articles";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: artTitle,
          category: artCategory,
          authorLabel: artAuthorLabel,
          excerpt: artExcerpt,
          content: artContent,
          isPublished: artPublished,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Gagal menyimpan artikel.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: isEditing
          ? "Artikel berhasil diperbarui."
          : artPublished
          ? "Artikel baru berhasil diterbitkan dan tampil di Beranda."
          : "Artikel disimpan sebagai draf.",
      });
      resetArticleForm();
      await loadData();
    } finally {
      setSavingArticle(false);
    }
  }

  async function handleTogglePublish(item: ArticleItem) {
    setFeedback(null);
    const res = await fetch(`/api/articles/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !item.isPublished }),
    });
    if (res.ok) {
      setFeedback({
        type: "ok",
        text: !item.isPublished
          ? `"${item.title}" diterbitkan ke publik.`
          : `"${item.title}" dipindahkan ke draf.`,
      });
      await loadData();
    }
  }

  async function handleDeleteArticle(id: string) {
    setFeedback(null);
    const res = await fetch(`/api/articles/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (editingArticleId === id) {
        resetArticleForm();
      }
      setConfirmDeleteId(null);
      setFeedback({
        type: "ok",
        text: "Artikel berhasil dihapus.",
      });
      await loadData();
    }
  }

  if (!loading && !isAuthorized) {
    return (
      <AccessGuardCard
        title="Jadwal, Kajian & Artikel Takmir"
        allowedRoles={["TAKMIR"]}
        apiEndpoint="/api/articles"
        explanation="Hanya pengurus Divisi Takmir yang mengelola jadwal salat harian, agenda kajian, serta publikasi artikel & berita Masjid Ikomah."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-emerald-950">
            <CalendarDays className="h-6 w-6 text-emerald-700" />
            <span>Panel Takmir Masjid Ikomah</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Atur jadwal salat, publikasikan kajian tanpa mengungkap nama peserta,
            dan kelola artikel berita masjid.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab("jadwal")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "jadwal"
                ? "bg-emerald-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Jadwal &amp; Kajian</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("artikel")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "artikel"
                ? "bg-emerald-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Newspaper className="h-3.5 w-3.5" />
            <span>Kelola Artikel &amp; Berita</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                activeTab === "artikel"
                  ? "bg-emerald-800 text-[#F5C518]"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {articles.length}
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {activeTab === "jadwal" ? (
        <>
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateKajian}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
            >
              <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <CalendarPlus className="h-4 w-4 text-emerald-700" />
                <span>Tambah Agenda Kajian Baru</span>
              </h2>
              <input
                type="text"
                required
                placeholder="Judul kajian..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Nama pemateri..."
                value={speaker}
                onChange={(e) => setSpeaker(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Jadwal (mis. Jumat, 18 Des 2026 • 16.00 WIB)"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Lokasi..."
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Kategori..."
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={creatingKajian}
                className="w-full rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {creatingKajian ? "Menerbitkan..." : "Terbitkan Agenda Kajian"}
              </button>
            </form>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
              <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <Users className="h-4 w-4 text-emerald-700" />
                <span>Jumlah Pendaftar Kajian (Total Agregat)</span>
              </h2>
              {kajians.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  Belum ada agenda kajian. Tambahkan kajian baru melalui formulir
                  di samping.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {kajians.map((k) => (
                    <div
                      key={k.id}
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{k.title}</p>
                        <p className="text-xs text-slate-500">
                          {k.speaker} • {k.schedule}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                        {k.participantCount} Peserta
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-950">
              <Clock className="h-4 w-4 text-emerald-700" />
              <span>Perbarui Jadwal Salat Harian</span>
            </h2>
            <div className="grid gap-3 md:grid-cols-5">
              {schedules.map((row, idx) => (
                <div
                  key={row.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  <p className="text-xs font-bold uppercase text-emerald-900">
                    {row.prayerName}
                  </p>
                  <input
                    type="text"
                    value={row.timeLabel}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSchedules((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, timeLabel: val } : s
                        )
                      );
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={row.iqomahOffset}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSchedules((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, iqomahOffset: val } : s
                        )
                      );
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={row.imamName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSchedules((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, imamName: val } : s
                        )
                      );
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={savingPrayer === row.prayerName}
                    onClick={() => handleSavePrayer(row)}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Save className="h-3 w-3" />
                    <span>Simpan</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Article Create / Edit Form */}
          <form
            onSubmit={handleSubmitArticle}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <FilePlus2 className="h-4 w-4 text-emerald-700" />
                <span>
                  {editingArticleId
                    ? "Edit Artikel & Berita"
                    : "Tulis Artikel / Berita Baru"}
                </span>
              </h2>
              {editingArticleId && (
                <button
                  type="button"
                  onClick={resetArticleForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Judul Artikel
              </label>
              <input
                type="text"
                required
                minLength={5}
                maxLength={180}
                placeholder="Judul berita atau artikel..."
                value={artTitle}
                onChange={(e) => setArtTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kategori
                </label>
                <select
                  value={artCategory}
                  onChange={(e) =>
                    setArtCategory(e.target.value as ArticleCategory)
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                >
                  {ARTICLE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Penulis / Divisi
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={80}
                  placeholder="Redaksi DKM Ikomah"
                  value={artAuthorLabel}
                  onChange={(e) => setArtAuthorLabel(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Ringkasan Singkat (Excerpt)
              </label>
              <textarea
                rows={2}
                required
                minLength={10}
                maxLength={400}
                placeholder="Ringkasan 1-2 kalimat yang tampil di kartu Beranda..."
                value={artExcerpt}
                onChange={(e) => setArtExcerpt(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Isi Artikel Lengkap
              </label>
              <textarea
                rows={7}
                required
                minLength={30}
                maxLength={40000}
                placeholder="Tulis isi artikel lengkap (pisahkan paragraf dengan baris kosong)..."
                value={artContent}
                onChange={(e) => setArtContent(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={artPublished}
                onChange={(e) => setArtPublished(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-800"
              />
              <span>Terbitkan langsung ke publik (Beranda &amp; /artikel)</span>
            </label>

            <button
              type="submit"
              disabled={savingArticle}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {savingArticle
                  ? "Menyimpan..."
                  : editingArticleId
                  ? "Simpan Perubahan"
                  : artPublished
                  ? "Terbitkan Artikel"
                  : "Simpan sebagai Draf"}
              </span>
            </button>
          </form>

          {/* Article List Management */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <Newspaper className="h-4 w-4 text-emerald-700" />
                <span>Daftar Artikel &amp; Berita ({articles.length})</span>
              </h2>
              <Link
                href="/artikel"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
              >
                <span>Lihat Halaman Publik</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            {articles.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                Belum ada artikel tersimpan. Mulai tulis artikel baru melalui
                formulir di samping.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {articles.map((item) => (
                  <div key={item.id} className="space-y-2 py-4 first:pt-2 last:pb-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            item.isPublished
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-amber-200 bg-amber-50 text-amber-800"
                          }`}
                        >
                          {item.isPublished ? "Terbit" : "Draf"}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getArticleCategoryStyle(
                            item.category
                          )}`}
                        >
                          {item.category}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatArticleDate(item.publishedAt)} •{" "}
                          {estimateReadingMinutes(item.content)} mnt baca
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        {item.authorLabel}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-slate-900">
                      {item.title}
                    </p>
                    <p className="line-clamp-2 text-xs text-slate-600">
                      {item.excerpt}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => startEditArticle(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTogglePublish(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                      >
                        {item.isPublished ? (
                          <>
                            <EyeOff className="h-3 w-3" />
                            <span>Jadikan Draf</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3 w-3" />
                            <span>Terbitkan</span>
                          </>
                        )}
                      </button>

                      {item.isPublished && (
                        <Link
                          href={`/artikel/${item.slug}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:border-emerald-300"
                        >
                          <span>Baca</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}

                      {confirmDeleteId === item.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteArticle(item.id)}
                            className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-700"
                          >
                            Yakin Hapus?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
