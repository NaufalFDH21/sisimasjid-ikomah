"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  FileLock2,
  HandHeart,
  HelpCircle,
  Lock,
  ScrollText,
  Send,
  Unlock,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AccessGuardCard } from "@/components/AccessGuardCard";
import {
  AmanahDigitalBanner,
  E2EEStatusBanner,
} from "@/components/E2EEStatusBanner";
import { PayloadPreviewBox } from "@/components/PayloadPreviewBox";
import { decryptE2EEPayload, encryptE2EEPayload } from "@/lib/crypto-client";
import {
  ASSISTANCE_STATUS_META,
  ASSISTANCE_STATUSES,
  type AssistancePayload,
  type AssistanceStatus,
} from "@/lib/types";

interface DkmRecipient {
  id: string;
  alias: string;
  displayName?: string | null;
  role: string;
  publicKeyJwk: string;
}

interface AssistanceListItem {
  id: string;
  applicantId: string;
  assignedDkmId: string;
  ciphertext?: string;
  ciphertextPreview?: string;
  iv?: string;
  wrappedKeyForApplicant?: string;
  wrappedKeyForDkm?: string;
  status: AssistanceStatus;
  createdAt: string;
  updatedAt: string;
  applicant: { id: string; alias: string };
  assignedDkm: { id: string; alias: string };
}

interface DecryptedAssistanceRecord {
  payload: AssistancePayload;
  latencyMs: number;
  auditHash?: string;
  auditSequence?: number;
}

export default function BantuanSosialPage() {
  const { user, loading, privateKey } = useAuth();
  const contextInputRef = useRef<HTMLInputElement | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const [dkmList, setDkmList] = useState<DkmRecipient[]>([]);
  const [selectedDkmId, setSelectedDkmId] = useState("");
  const [programType, setProgramType] = useState(
    "Subsidi UKT Darurat Mahasiswa"
  );
  const [academicContext, setAcademicContext] = useState("");
  const [requestedAmount, setRequestedAmount] = useState("1500000");
  const [urgencyReason, setUrgencyReason] = useState("");
  const [disbursementChannel, setDisbursementChannel] = useState(
    "Penyerahan langsung di Sekretariat DKM / Rekening Syariah"
  );

  const [items, setItems] = useState<AssistanceListItem[]>([]);
  const [decryptedMap, setDecryptedMap] = useState<
    Record<string, DecryptedAssistanceRecord>
  >({});
  const [showTechIds, setShowTechIds] = useState<Record<string, boolean>>({});
  const [outboundPreview, setOutboundPreview] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const isAuthorized = user?.role === "JAMAAH" || user?.role === "SOSIAL_DKM";

  const loadItems = useCallback(async () => {
    if (!isAuthorized) return;
    const res = await fetch("/api/social-assistance", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { items: AssistanceListItem[] };
      setItems(json.items);
    }
  }, [isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) return;
    void loadItems();

    if (user?.role === "JAMAAH") {
      void (async () => {
        const res = await fetch("/api/recipients?role=SOSIAL_DKM", {
          cache: "no-store",
        });
        if (res.ok) {
          const json = (await res.json()) as { recipients: DkmRecipient[] };
          setDkmList(json.recipients);
          if (json.recipients.length > 0) {
            setSelectedDkmId((prev) => prev || json.recipients[0].id);
          }
        }
      })();
    }
  }, [isAuthorized, user?.role, loadItems]);

  useEffect(() => {
    if (user?.role !== "JAMAAH" || !privateKey) return;
    let cancelled = false;
    async function decryptOwn() {
      const next: Record<string, DecryptedAssistanceRecord> = {};
      for (const item of items) {
        if (item.ciphertext && item.iv && item.wrappedKeyForApplicant) {
          try {
            const dec = await decryptE2EEPayload<AssistancePayload>(
              item.ciphertext,
              item.iv,
              item.wrappedKeyForApplicant,
              privateKey!
            );
            next[item.id] = { payload: dec.data, latencyMs: dec.latencyMs };
          } catch {
            // Ignore malformed item
          }
        }
      }
      if (!cancelled) {
        setDecryptedMap(next);
      }
    }
    void decryptOwn();
    return () => {
      cancelled = true;
    };
  }, [items, user?.role, privateKey]);

  function focusNewApplicationForm() {
    contextInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    contextInputRef.current?.focus();
  }

  async function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!user || !user.publicKeyJwk || !privateKey) {
      setFeedback({
        type: "err",
        text: "Silakan aktifkan kunci privasi pribadi terlebih dahulu.",
      });
      return;
    }
    const targetDkm = dkmList.find((d) => d.id === selectedDkmId);
    if (!targetDkm) {
      setFeedback({ type: "err", text: "Pilih petugas Divisi Sosial DKM." });
      return;
    }

    setSubmitting(true);
    try {
      const payload: AssistancePayload = {
        programType,
        academicContext: academicContext.trim(),
        requestedAmount: Number(requestedAmount) || 0,
        urgencyReason: urgencyReason.trim(),
        disbursementChannel: disbursementChannel.trim(),
        submittedAt: new Date().toISOString(),
      };
      const enc = await encryptE2EEPayload(
        payload,
        targetDkm.publicKeyJwk,
        user.publicKeyJwk
      );
      const apiBody = {
        assignedDkmId: targetDkm.id,
        ciphertext: enc.ciphertext,
        iv: enc.iv,
        wrappedKeyForApplicant: enc.wrappedKeyForSender,
        wrappedKeyForDkm: enc.wrappedKeyForRecipient,
      };
      setOutboundPreview(apiBody);

      const res = await fetch("/api/social-assistance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiBody),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Gagal mengirim pengajuan bantuan.",
        });
      } else {
        setAcademicContext("");
        setUrgencyReason("");
        setFeedback({
          type: "ok",
          text: `Pengajuan bantuan Anda sudah diacak aman dan dikirim ke ${targetDkm.alias}.`,
        });
        await loadItems();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDkmOpenAndDecrypt(itemId: string) {
    if (!privateKey) {
      setFeedback({
        type: "err",
        text: "Aktifkan pembuka pesan pribadi pada kotak di atas sebelum memeriksa berkas.",
      });
      return;
    }
    setOpeningId(itemId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/social-assistance/${itemId}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        error?: string;
        item?: AssistanceListItem;
        auditEntry?: { sequence: number; entryHash: string };
      };
      if (!res.ok || !json.item) {
        setFeedback({
          type: "err",
          text: json.error || "Gagal membuka berkas.",
        });
        return;
      }

      const full = json.item;
      if (!full.ciphertext || !full.iv || !full.wrappedKeyForDkm) {
        setFeedback({
          type: "err",
          text: "Data pengajuan tidak lengkap.",
        });
        return;
      }

      const dec = await decryptE2EEPayload<AssistancePayload>(
        full.ciphertext,
        full.iv,
        full.wrappedKeyForDkm,
        privateKey
      );

      setDecryptedMap((prev) => ({
        ...prev,
        [itemId]: {
          payload: dec.data,
          latencyMs: dec.latencyMs,
          auditSequence: json.auditEntry?.sequence,
          auditHash: json.auditEntry?.entryHash,
        },
      }));
      setFeedback({
        type: "ok",
        text: "Berkas dibuka untuk pemeriksaan. Riwayat akses otomatis tercatat bagi pemohon.",
      });
    } finally {
      setOpeningId(null);
    }
  }

  async function handleStatusUpdate(itemId: string, status: AssistanceStatus) {
    setUpdatingId(itemId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/social-assistance/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Gagal memperbarui status.",
        });
      } else {
        setFeedback({
          type: "ok",
          text: `Status pengajuan diperbarui menjadi "${ASSISTANCE_STATUS_META[status].label}".`,
        });
        await loadItems();
      }
    } finally {
      setUpdatingId(null);
    }
  }

  if (!loading && !isAuthorized) {
    return (
      <AccessGuardCard
        title="Bantuan Sosial Masjid"
        allowedRoles={["JAMAAH", "SOSIAL_DKM"]}
        apiEndpoint="/api/social-assistance"
        explanation="Demi menjaga kehormatan pemohon bantuan, berkas pengajuan hanya dapat dibuka oleh pemohon sendiri dan petugas Divisi Sosial DKM yang ditugaskan."
      />
    );
  }

  const pageTitle =
    user?.role === "SOSIAL_DKM" ? "Verifikasi Bantuan" : "Ajukan Bantuan";
  const pageSubtitle =
    user?.role === "SOSIAL_DKM"
      ? "Peninjauan berkas bantuan warga & mahasiswa secara amanah"
      : "Pengajuan bantuan pendidikan & kebutuhan mendesak secara tertutup";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-emerald-950">
            <HandHeart className="h-6 w-6 text-emerald-700" />
            <span>{pageTitle}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">{pageSubtitle}</p>
        </div>

        {!showGuide && (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Cara Kerja</span>
          </button>
        )}
      </div>

      <AmanahDigitalBanner recipientLabel="Divisi Sosial DKM" />
      <E2EEStatusBanner />

      {/* Dismissible 3-Step Mini Guide */}
      {showGuide && (
        <div className="relative rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            aria-label="Tutup panduan singkat"
            className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="grid gap-3 pr-8 text-xs sm:grid-cols-3">
            {user?.role === "SOSIAL_DKM" ? (
              <>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-[11px] font-bold text-white">
                    1
                  </span>
                  <span className="font-semibold text-slate-800">
                    Pilih Berkas Masuk
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-[11px] font-bold text-white">
                    2
                  </span>
                  <span className="font-semibold text-slate-800">
                    Buka Amanah (Tercatat)
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-[11px] font-bold text-white">
                    3
                  </span>
                  <span className="font-semibold text-slate-800">
                    Perbarui Status Bantuan
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-[11px] font-bold text-white">
                    1
                  </span>
                  <span className="font-semibold text-slate-800">
                    Isi Pengajuan
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-[11px] font-bold text-white">
                    2
                  </span>
                  <span className="font-semibold text-slate-800">
                    Diacak Otomatis di Perangkat
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-[11px] font-bold text-white">
                    3
                  </span>
                  <span className="font-semibold text-slate-800">
                    Ditinjau Divisi Sosial DKM
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium sm:text-sm ${
            feedback.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-red-300 bg-red-50 text-red-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {user?.role === "JAMAAH" && (
          <div className="min-w-0 space-y-4 lg:col-span-5">
            <form
              onSubmit={handleSubmitApplication}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-emerald-950">
                  Formulir Pengajuan Bantuan
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <Lock className="h-3 w-3" />
                  Tertutup
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Petugas Verifikator (Divisi Sosial DKM)
                </label>
                <select
                  value={selectedDkmId}
                  onChange={(e) => setSelectedDkmId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                >
                  {dkmList.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.displayName || d.alias} (@{d.alias})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Program Bantuan
                </label>
                <select
                  value={programType}
                  onChange={(e) => setProgramType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                >
                  <option>Subsidi UKT Darurat Mahasiswa</option>
                  <option>Bantuan Biaya Asrama &amp; Buku Kuliah</option>
                  <option>Santunan Kebutuhan Pokok / Kesehatan</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Fakultas / Semester (Tanpa NIM)
                </label>
                <input
                  ref={contextInputRef}
                  type="text"
                  required
                  value={academicContext}
                  onChange={(e) => setAcademicContext(e.target.value)}
                  placeholder="Contoh: Fakultas Tarbiyah — Semester 6"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Estimasi Kebutuhan Dana (IDR)
                </label>
                <input
                  type="number"
                  required
                  min={50000}
                  step={50000}
                  value={requestedAmount}
                  onChange={(e) => setRequestedAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ceritakan Kondisi &amp; Kebutuhan Anda
                </label>
                <textarea
                  required
                  rows={4}
                  minLength={15}
                  value={urgencyReason}
                  onChange={(e) => setUrgencyReason(e.target.value)}
                  placeholder="Jelaskan kondisi Anda secara ringkas. Informasi ini tetap terjaga kerahasiaannya..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Cara Penyaluran yang Diinginkan
                </label>
                <input
                  type="text"
                  required
                  value={disbursementChannel}
                  onChange={(e) => setDisbursementChannel(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !privateKey}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>
                  {submitting ? "Mengirim..." : "Kirim Pengajuan Tertutup"}
                </span>
              </button>
            </form>

            <PayloadPreviewBox
              title="Data Pengajuan Teracak yang Dikirim"
              endpoint="/api/social-assistance"
              payload={outboundPreview}
            />
          </div>
        )}

        <div
          className={`min-w-0 space-y-4 ${
            user?.role === "JAMAAH" ? "lg:col-span-7" : "lg:col-span-12"
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-emerald-950">
              {user?.role === "SOSIAL_DKM"
                ? "Berkas Pengajuan untuk Ditinjau"
                : "Riwayat Pengajuan Anda"}
            </h2>
            <span className="text-xs text-slate-500">
              {items.length} berkas
            </span>
          </div>

          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <HandHeart className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-700">
                {user?.role === "SOSIAL_DKM"
                  ? "Belum ada berkas pengajuan bantuan yang ditugaskan kepada Anda saat ini."
                  : "Belum ada pengajuan bantuan. Anda dapat mengajukan kebutuhan mendesak secara tertutup kapan saja."}
              </p>
              {user?.role === "JAMAAH" && (
                <button
                  type="button"
                  onClick={focusNewApplicationForm}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Buat Pengajuan Pertama</span>
                </button>
              )}
            </div>
          ) : (
            items.map((item) => {
              const statusMeta = ASSISTANCE_STATUS_META[item.status];
              const decrypted = decryptedMap[item.id];
              const showTech = Boolean(showTechIds[item.id]);
              return (
                <article
                  key={item.id}
                  className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="text-xs text-slate-500">
                          Pemohon: <strong>{item.applicant.alias}</strong> •
                          Verifikator: <strong>{item.assignedDkm.alias}</strong>
                        </span>
                      </div>
                    </div>

                    {user?.role === "SOSIAL_DKM" && !decrypted && (
                      <button
                        type="button"
                        onClick={() => handleDkmOpenAndDecrypt(item.id)}
                        disabled={openingId === item.id || !privateKey}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        <span>
                          {openingId === item.id
                            ? "Membuka Berkas..."
                            : "Buka & Tinjau Berkas"}
                        </span>
                      </button>
                    )}
                  </div>

                  {decrypted ? (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl bg-slate-50 p-3.5">
                          <span className="text-[11px] font-semibold text-slate-500">
                            Program &amp; Latar Belakang
                          </span>
                          <p className="mt-0.5 text-sm font-bold text-emerald-950">
                            {decrypted.payload.programType}
                          </p>
                          <p className="text-xs text-slate-600">
                            {decrypted.payload.academicContext}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3.5">
                          <span className="text-[11px] font-semibold text-slate-500">
                            Nominal &amp; Mekanisme Penyaluran
                          </span>
                          <p className="mt-0.5 text-sm font-bold text-amber-700">
                            Rp{" "}
                            {decrypted.payload.requestedAmount.toLocaleString(
                              "id-ID"
                            )}
                          </p>
                          <p className="text-xs text-slate-600">
                            {decrypted.payload.disbursementChannel}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                        <span className="text-[11px] font-semibold text-emerald-800">
                          Keterangan Kebutuhan:
                        </span>
                        <p className="mt-1 text-sm text-slate-800">
                          {decrypted.payload.urgencyReason}
                        </p>
                      </div>

                      {decrypted.auditHash && (
                        <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-900">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-2 font-medium">
                              <ScrollText className="h-4 w-4 shrink-0 text-emerald-700" />
                              <span>
                                Akses berkas tercatat aman agar pemohon
                                mengetahuinya.
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setShowTechIds((prev) => ({
                                  ...prev,
                                  [item.id]: !prev[item.id],
                                }))
                              }
                              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
                            >
                              <Code2 className="h-3.5 w-3.5" />
                              <span>Detail Teknis</span>
                              {showTech ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                          {showTech && (
                            <p className="max-w-full overflow-x-auto font-mono text-[11px] text-slate-600 [overflow-wrap:anywhere] break-all">
                              AuditLog READ_ASSISTANCE_FILE (#
                              {decrypted.auditSequence}) • Hash SHA-256:{" "}
                              {decrypted.auditHash}
                            </p>
                          )}
                        </div>
                      )}

                      {user?.role === "SOSIAL_DKM" && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                          <span className="text-xs font-semibold text-slate-600">
                            Perbarui Status:
                          </span>
                          {ASSISTANCE_STATUSES.map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={
                                updatingId === item.id || item.status === st
                              }
                              onClick={() => handleStatusUpdate(item.id, st)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                item.status === st
                                  ? "bg-emerald-900 text-white"
                                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              {item.status === st && (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              <span>{ASSISTANCE_STATUS_META[st].label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                      <FileLock2 className="h-5 w-5 shrink-0 text-emerald-700" />
                      <div>
                        <p className="font-semibold text-slate-900">
                          Berkas Masih Terkunci Aman
                        </p>
                        <p className="mt-0.5 text-slate-600">
                          Klik <strong>&quot;Buka &amp; Tinjau Berkas&quot;</strong>{" "}
                          di atas untuk membacanya. Akses akan otomatis
                          tercatat pada riwayat privasi pemohon.
                        </p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
