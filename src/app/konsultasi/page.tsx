"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Code2,
  HelpCircle,
  Lock,
  MessageCircleHeart,
  Send,
  UserCheck,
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
import type { ConsultationPayload } from "@/lib/types";

interface RecipientOption {
  id: string;
  alias: string;
  displayName?: string | null;
  role: string;
  publicKeyJwk: string;
}

interface RawConsultationRow {
  id: string;
  senderId: string;
  ustadzId: string;
  authorId: string;
  parentId: string | null;
  ciphertext: string;
  iv: string;
  wrappedKeyForSender: string;
  wrappedKeyForUstadz: string;
  createdAt: string;
  sender: { id: string; alias: string; publicKeyJwk: string | null };
  ustadz: { id: string; alias: string; publicKeyJwk: string | null };
  author: { id: string; alias: string; role: string };
}

interface DecryptedMessage extends RawConsultationRow {
  decrypted?: ConsultationPayload;
  decryptLatencyMs?: number;
  decryptError?: string;
}

export default function KonsultasiPage() {
  const { user, loading, privateKey } = useAuth();
  const subjectInputRef = useRef<HTMLInputElement | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const [ustadzList, setUstadzList] = useState<RecipientOption[]>([]);
  const [selectedUstadzId, setSelectedUstadzId] = useState("");
  const [category, setCategory] = useState("Konsultasi Jiwa & Keluarga");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [rawRows, setRawRows] = useState<RawConsultationRow[]>([]);
  const [messages, setMessages] = useState<DecryptedMessage[]>([]);
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});
  const [showTechIds, setShowTechIds] = useState<Record<string, boolean>>({});
  const [outboundPreview, setOutboundPreview] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const isAuthorized = user?.role === "JAMAAH" || user?.role === "USTADZ";

  const fetchConsultations = useCallback(async () => {
    if (!isAuthorized) return;
    const res = await fetch("/api/consultations", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as {
        consultations: RawConsultationRow[];
      };
      setRawRows(json.consultations);
    }
  }, [isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) return;
    void fetchConsultations();

    if (user?.role === "JAMAAH") {
      void (async () => {
        const res = await fetch("/api/recipients?role=USTADZ", {
          cache: "no-store",
        });
        if (res.ok) {
          const json = (await res.json()) as { recipients: RecipientOption[] };
          setUstadzList(json.recipients);
          if (json.recipients.length > 0) {
            setSelectedUstadzId((prev) => prev || json.recipients[0].id);
          }
        }
      })();
    }
  }, [isAuthorized, user?.role, fetchConsultations]);

  useEffect(() => {
    let cancelled = false;
    async function decryptAll() {
      if (!user) return;
      if (!privateKey) {
        setMessages(
          rawRows.map((row) => ({
            ...row,
            decryptError:
              "Masukkan password akun Anda pada kotak di atas untuk membuka pesan pribadi.",
          }))
        );
        return;
      }

      const decryptedList = await Promise.all(
        rawRows.map(async (row): Promise<DecryptedMessage> => {
          try {
            const wrapped =
              user.id === row.senderId
                ? row.wrappedKeyForSender
                : row.wrappedKeyForUstadz;
            const res = await decryptE2EEPayload<ConsultationPayload>(
              row.ciphertext,
              row.iv,
              wrapped,
              privateKey
            );
            return {
              ...row,
              decrypted: res.data,
              decryptLatencyMs: res.latencyMs,
            };
          } catch {
            return {
              ...row,
              decryptError:
                "Pesan tidak dapat dibuka oleh kunci perangkat saat ini.",
            };
          }
        })
      );
      if (!cancelled) {
        setMessages(decryptedList);
      }
    }
    void decryptAll();
    return () => {
      cancelled = true;
    };
  }, [rawRows, privateKey, user]);

  const threads = useMemo(() => {
    const map = new Map<string, DecryptedMessage[]>();
    for (const msg of messages) {
      const rootId = msg.parentId ?? msg.id;
      const existing = map.get(rootId) ?? [];
      existing.push(msg);
      map.set(rootId, existing);
    }
    return Array.from(map.entries()).reverse();
  }, [messages]);

  function focusNewQuestionForm() {
    subjectInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    subjectInputRef.current?.focus();
  }

  async function handleCreateConsultation(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!user || !user.publicKeyJwk || !privateKey) {
      setFeedback({
        type: "err",
        text: "Silakan aktifkan pembuka pesan pribadi terlebih dahulu.",
      });
      return;
    }
    const targetUstadz = ustadzList.find((u) => u.id === selectedUstadzId);
    if (!targetUstadz) {
      setFeedback({ type: "err", text: "Pilih Ustadz pembina tujuan." });
      return;
    }

    setSubmitting(true);
    try {
      const payloadObj: ConsultationPayload = {
        subject: subject.trim(),
        category,
        body: body.trim(),
        sentAt: new Date().toISOString(),
      };
      const encrypted = await encryptE2EEPayload(
        payloadObj,
        targetUstadz.publicKeyJwk,
        user.publicKeyJwk
      );
      const apiBody = {
        ustadzId: targetUstadz.id,
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        wrappedKeyForSender: encrypted.wrappedKeyForSender,
        wrappedKeyForUstadz: encrypted.wrappedKeyForRecipient,
      };
      setOutboundPreview(apiBody);

      const res = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiBody),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Gagal mengirim pertanyaan.",
        });
      } else {
        setSubject("");
        setBody("");
        setFeedback({
          type: "ok",
          text: `Pertanyaan Anda sudah diacak aman dan terkirim ke ${targetUstadz.alias}.`,
        });
        await fetchConsultations();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReply(rootId: string, rootMsg: DecryptedMessage) {
    const text = (replyTexts[rootId] ?? "").trim();
    if (!text || !user) return;
    if (!rootMsg.sender.publicKeyJwk || !rootMsg.ustadz.publicKeyJwk) {
      setFeedback({
        type: "err",
        text: "Identitas penerima tidak tersedia untuk membalas.",
      });
      return;
    }

    setReplyBusyId(rootId);
    setFeedback(null);
    try {
      const replyPayload: ConsultationPayload = {
        subject: `Re: ${rootMsg.decrypted?.subject ?? "Tanya Ustadz"}`,
        category: "Balasan",
        body: text,
        sentAt: new Date().toISOString(),
      };
      const encrypted = await encryptE2EEPayload(
        replyPayload,
        rootMsg.ustadz.publicKeyJwk,
        rootMsg.sender.publicKeyJwk
      );
      const apiBody = {
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        wrappedKeyForSender: encrypted.wrappedKeyForSender,
        wrappedKeyForUstadz: encrypted.wrappedKeyForRecipient,
      };
      setOutboundPreview(apiBody);

      const res = await fetch(`/api/consultations/${rootId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiBody),
      });
      if (res.ok) {
        setReplyTexts((prev) => ({ ...prev, [rootId]: "" }));
        setFeedback({
          type: "ok",
          text: "Balasan Anda terkirim dengan aman.",
        });
        await fetchConsultations();
      } else {
        const json = (await res.json()) as { error?: string };
        setFeedback({
          type: "err",
          text: json.error || "Gagal mengirim balasan.",
        });
      }
    } finally {
      setReplyBusyId(null);
    }
  }

  if (!loading && !isAuthorized) {
    return (
      <AccessGuardCard
        title="Tanya Ustadz"
        allowedRoles={["JAMAAH", "USTADZ"]}
        apiEndpoint="/api/consultations"
        explanation="Demi menjaga kehormatan dan privasi jamaah, layanan Tanya Ustadz hanya dapat dibuka oleh Jamaah yang bersangkutan dan Ustadz pembina tujuan."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-emerald-950">
            <MessageCircleHeart className="h-6 w-6 text-emerald-700" />
            <span>Tanya Ustadz</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Konsultasi syariah &amp; pribadi secara rahasia
          </p>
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

      <AmanahDigitalBanner recipientLabel="Ustadz Pembina" />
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
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-[11px] font-bold text-white">
                1
              </span>
              <span className="font-semibold text-slate-800">Tulis Pesan</span>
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
                Hanya Dibaca Anda &amp; Ustadz
              </span>
            </div>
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
              onSubmit={handleCreateConsultation}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-emerald-950">
                  Kirim Pertanyaan Baru
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <Lock className="h-3 w-3" />
                  Privat
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Pilih Ustadz Pembina
                </label>
                <select
                  value={selectedUstadzId}
                  onChange={(e) => setSelectedUstadzId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                >
                  {ustadzList.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName || u.alias} (@{u.alias})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Topik Pembahasan
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                >
                  <option>Konsultasi Jiwa &amp; Keluarga</option>
                  <option>Fiqih Ibadah &amp; Muamalah</option>
                  <option>Bimbingan Etika &amp; Akademik</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Judul Singkat
                </label>
                <input
                  ref={subjectInputRef}
                  type="text"
                  required
                  minLength={4}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Contoh: Mohon arahan menghadapi tekanan keluarga"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ceritakan Persoalan / Pertanyaan Anda
                </label>
                <textarea
                  required
                  rows={5}
                  minLength={10}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Tuliskan dengan tenang. Hanya Anda dan Ustadz tujuan yang dapat membaca pesan ini..."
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
                  {submitting ? "Mengirim..." : "Kirim Pertanyaan Rahasia"}
                </span>
              </button>
            </form>

            <PayloadPreviewBox
              title="Data Teracak yang Dikirim ke Server"
              endpoint="/api/consultations"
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
              {user?.role === "USTADZ"
                ? "Kotak Masuk Pertanyaan Jamaah"
                : "Percakapan Anda"}
            </h2>
            <span className="text-xs text-slate-500">
              {threads.length} percakapan
            </span>
          </div>

          {user?.role === "USTADZ" && outboundPreview && (
            <PayloadPreviewBox
              title="Balasan Teracak yang Dikirim ke Server"
              endpoint="/api/consultations/[id]/reply"
              payload={outboundPreview}
            />
          )}

          {threads.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <MessageCircleHeart className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-700">
                {user?.role === "USTADZ"
                  ? "Belum ada pertanyaan masuk dari jamaah saat ini."
                  : "Belum ada percakapan. Anda bisa bertanya secara rahasia kepada Ustadz kapan saja."}
              </p>
              {user?.role === "JAMAAH" && (
                <button
                  type="button"
                  onClick={focusNewQuestionForm}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Mulai Pertanyaan Pertama</span>
                </button>
              )}
            </div>
          ) : (
            threads.map(([rootId, threadMsgs]) => {
              const root = threadMsgs[0];
              return (
                <div
                  key={rootId}
                  className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          {root.decrypted?.category ?? "Konsultasi"}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                          <span>
                            {root.sender.alias} &amp; {root.ustadz.alias}
                          </span>
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-slate-900">
                        {root.decrypted?.subject ?? "Percakapan Privat"}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                      <Lock className="h-3 w-3" />
                      Terlindungi
                    </span>
                  </div>

                  <div className="space-y-3">
                    {threadMsgs.map((msg) => {
                      const isMe = msg.authorId === user?.id;
                      const showTech = Boolean(showTechIds[msg.id]);
                      return (
                        <div
                          key={msg.id}
                          className={`rounded-xl border p-3.5 text-sm ${
                            isMe
                              ? "border-emerald-200 bg-emerald-50/50"
                              : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-emerald-950">
                              {isMe ? "Anda" : msg.author.alias}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setShowTechIds((prev) => ({
                                  ...prev,
                                  [msg.id]: !prev[msg.id],
                                }))
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
                            >
                              <Code2 className="h-3 w-3" />
                              <span>Detail Teknis</span>
                              {showTech ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          </div>

                          {msg.decrypted ? (
                            <p className="whitespace-pre-wrap leading-relaxed text-slate-800">
                              {msg.decrypted.body}
                            </p>
                          ) : (
                            <p className="text-xs italic text-amber-800">
                              {msg.decryptError}
                            </p>
                          )}

                          {showTech && (
                            <div className="mt-2.5 max-w-full overflow-x-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300 [overflow-wrap:anywhere] break-all">
                              <p className="text-amber-300">
                                Tersimpan teracak (AES-256-GCM
                                {msg.decryptLatencyMs !== undefined
                                  ? ` • dibuka lokal ${msg.decryptLatencyMs} ms`
                                  : ""}
                                ):
                              </p>
                              <p className="mt-1 [overflow-wrap:anywhere] break-all">
                                {msg.ciphertext}
                              </p>
                              <p className="mt-1 text-slate-400">
                                IV: {msg.iv}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Reply Input */}
                  <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row">
                    <input
                      type="text"
                      value={replyTexts[rootId] ?? ""}
                      onChange={(e) =>
                        setReplyTexts((prev) => ({
                          ...prev,
                          [rootId]: e.target.value,
                        }))
                      }
                      placeholder="Tulis balasan Anda..."
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={
                        replyBusyId === rootId ||
                        !privateKey ||
                        !(replyTexts[rootId] ?? "").trim()
                      }
                      onClick={() => handleReply(rootId, root)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        {replyBusyId === rootId ? "Mengirim..." : "Kirim Balasan"}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
