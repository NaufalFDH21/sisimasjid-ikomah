"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Download,
  Eye,
  Flame,
  Shield,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AccessGuardCard } from "@/components/AccessGuardCard";
import { E2EEStatusBanner } from "@/components/E2EEStatusBanner";
import { decryptE2EEPayload } from "@/lib/crypto-client";
import { ROLES } from "@/lib/types";

interface AuditRow {
  id: string;
  sequence: number;
  actorAlias: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  detail: string | null;
  timestamp: string;
  prevHash: string;
  entryHash: string;
}

interface SovereigntyOverview {
  profile: {
    id: string;
    alias: string;
    role: string;
    createdAt: string;
  };
  userPseudonymId: string;
  counts: {
    consultations: number;
    socialAssistance: number;
    kajianRsvp: number;
  };
  auditLogs: AuditRow[];
  chainStatus: {
    valid: boolean;
    totalEntries: number;
    latestHash: string;
  };
}

function formatReadableDate(iso: string): string {
  try {
    const formatted = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
    return `${formatted} WIB`;
  } catch {
    return iso;
  }
}

function formatHumanAuditEvent(log: AuditRow, myAlias: string): string {
  switch (log.action) {
    case "READ_ASSISTANCE_FILE":
      return `Divisi Sosial DKM (${log.actorAlias}) membuka berkas bantuan Anda`;
    case "UPDATE_ASSISTANCE_STATUS":
      return `Divisi Sosial DKM (${log.actorAlias}) memperbarui status bantuan Anda`;
    case "CREATE_ASSISTANCE":
      return "Anda mengirim pengajuan bantuan secara tertutup";
    case "CREATE_CONSULTATION":
      return "Anda mengirim pertanyaan rahasia di layanan Tanya Ustadz";
    case "REPLY_CONSULTATION":
      return log.actorAlias === myAlias
        ? "Anda mengirim balasan pada percakapan Tanya Ustadz"
        : `${log.actorAlias} membalas percakapan Tanya Ustadz Anda`;
    case "KAJIAN_RSVP":
      return "Anda mendaftar hadir kajian secara anonim";
    case "EXPORT_SOVEREIGNTY_DATA":
      return "Anda mengunduh salinan data pribadi Anda";
    case "USER_REGISTERED":
      return "Akun Anda dibuat tanpa meminta data pribadi berlebih";
    case "UPDATE_PRAYER_SCHEDULE":
      return "Anda memperbarui jadwal salat masjid";
    case "CREATE_KAJIAN":
      return "Anda menerbitkan agenda kajian masjid baru";
    case "CREATE_KAS_TRANSACTION":
      return "Anda mencatat transaksi kas masjid";
    case "UPDATE_USER_ROLE":
      return "Perubahan peran akun dicatat oleh pengelola";
    case "CREATE_ARTICLE":
      return "Anda menerbitkan artikel baru untuk Masjid Ikomah";
    case "UPDATE_ARTICLE":
      return "Anda memperbarui konten artikel Masjid Ikomah";
    case "DELETE_ARTICLE":
      return "Anda menghapus artikel dari daftar Masjid Ikomah";
    case "CREATE_STAFF_ACCOUNT":
      return "Akun pengurus baru didaftarkan oleh Admin IT";
    case "STAFF_ACCOUNT_ACTIVATED":
      return "Akun diaktivasi dengan password pribadi & kunci privasi baru";
    case "SYSTEM_INITIALIZED":
    case "SYSTEM_SEED_INITIALIZED":
      return "Data awal layanan Masjid Ikomah disiapkan";
    case "RBAC_FORBIDDEN_ATTEMPT":
      return "Percobaan akses lintas hak ditolak otomatis oleh sistem";
    default:
      return log.detail || log.action;
  }
}

export default function KedaulatanPage() {
  const { user, loading, privateKey, shredLocalState } = useAuth();
  const [overview, setOverview] = useState<SovereigntyOverview | null>(null);
  const [showCryptoProof, setShowCryptoProof] = useState(false);
  const [exportedJson, setExportedJson] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [shredding, setShredding] = useState(false);
  const [shredReceipt, setShredReceipt] = useState<{
    destroyedUserId: string;
    deletedCounts: Record<string, number>;
    auditEntry: { sequence: number; entryHash: string };
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isAuthorized = Boolean(user && ROLES.includes(user.role));

  const loadOverview = useCallback(async () => {
    if (!isAuthorized) return;
    const res = await fetch("/api/sovereignty/overview", {
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as SovereigntyOverview;
      setOverview(json);
    }
  }, [isAuthorized]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleExportJson() {
    if (!user) return;
    setErrorMsg(null);
    setExporting(true);
    try {
      const res = await fetch("/api/sovereignty/export", {
        cache: "no-store",
      });
      const rawBundle = (await res.json()) as {
        error?: string;
        exportedAt: string;
        profile: unknown;
        userPseudonymId: string;
        kajianRegistrations: unknown[];
        consultations: Array<{
          id: string;
          parentId: string | null;
          senderAlias: string;
          ustadzAlias: string;
          authorAlias: string;
          authorRole: string;
          ciphertext: string;
          iv: string;
          wrappedKeyForMe: string;
          createdAt: string;
        }>;
        socialAssistances: Array<{
          id: string;
          applicantAlias: string;
          assignedDkmAlias: string;
          status: string;
          ciphertext: string;
          iv: string;
          wrappedKeyForMe: string;
          createdAt: string;
          updatedAt: string;
        }>;
        auditLogs: AuditRow[];
      };

      if (!res.ok) {
        setErrorMsg(rawBundle.error || "Gagal menyiapkan salinan data.");
        return;
      }

      const decryptedConsultations = await Promise.all(
        rawBundle.consultations.map(async (c) => {
          if (!privateKey) {
            return {
              id: c.id,
              senderAlias: c.senderAlias,
              ustadzAlias: c.ustadzAlias,
              createdAt: c.createdAt,
              ciphertext: c.ciphertext,
            };
          }
          try {
            const dec = await decryptE2EEPayload(
              c.ciphertext,
              c.iv,
              c.wrappedKeyForMe,
              privateKey
            );
            return {
              id: c.id,
              parentId: c.parentId,
              senderAlias: c.senderAlias,
              ustadzAlias: c.ustadzAlias,
              authorAlias: c.authorAlias,
              createdAt: c.createdAt,
              isiPesan: dec.data,
            };
          } catch {
            return { id: c.id, ciphertext: c.ciphertext };
          }
        })
      );

      const decryptedAssistances = await Promise.all(
        rawBundle.socialAssistances.map(async (a) => {
          if (!privateKey) {
            return {
              id: a.id,
              applicantAlias: a.applicantAlias,
              assignedDkmAlias: a.assignedDkmAlias,
              status: a.status,
              createdAt: a.createdAt,
              ciphertext: a.ciphertext,
            };
          }
          try {
            const dec = await decryptE2EEPayload(
              a.ciphertext,
              a.iv,
              a.wrappedKeyForMe,
              privateKey
            );
            return {
              id: a.id,
              applicantAlias: a.applicantAlias,
              assignedDkmAlias: a.assignedDkmAlias,
              status: a.status,
              createdAt: a.createdAt,
              updatedAt: a.updatedAt,
              rincianPengajuan: dec.data,
            };
          } catch {
            return { id: a.id, ciphertext: a.ciphertext };
          }
        })
      );

      const portableDocument = {
        schema: "SisiMasjid-Salinan-Data-v1",
        exportedAt: rawBundle.exportedAt,
        decryptedClientSide: Boolean(privateKey),
        profile: rawBundle.profile,
        kajianRegistrations: rawBundle.kajianRegistrations,
        percakapanTanyaUstadz: decryptedConsultations,
        pengajuanBantuan: decryptedAssistances,
        riwayatAkses: rawBundle.auditLogs,
      };

      const formatted = JSON.stringify(portableDocument, null, 2);
      setExportedJson(formatted);

      const blob = new Blob([formatted], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `sisimasjid-data-saya-${user.alias}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      await loadOverview();
    } finally {
      setExporting(false);
    }
  }

  async function handleCryptoShred() {
    if (confirmPhrase.trim().toUpperCase() !== "HAPUS PERMANEN") {
      setErrorMsg('Ketikkan "HAPUS PERMANEN" untuk mengonfirmasi penghapusan.');
      return;
    }
    setErrorMsg(null);
    setShredding(true);
    try {
      const res = await fetch("/api/sovereignty/shred", { method: "DELETE" });
      const json = (await res.json()) as {
        error?: string;
        shredded?: boolean;
        destroyedUserId: string;
        deletedCounts: Record<string, number>;
        auditEntry: { sequence: number; entryHash: string };
      };
      if (!res.ok || !json.shredded) {
        setErrorMsg(json.error || "Gagal menghapus data secara permanen.");
        return;
      }

      setConfirmOpen(false);
      await shredLocalState();
      setShredReceipt({
        destroyedUserId: json.destroyedUserId,
        deletedCounts: json.deletedCounts,
        auditEntry: json.auditEntry,
      });
    } finally {
      setShredding(false);
    }
  }

  if (shredReceipt) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-emerald-300 bg-white p-8 shadow-xs">
        <div className="flex items-center gap-3 text-emerald-800">
          <CheckCircle2 className="h-8 w-8 shrink-0" />
          <div>
            <h1 className="text-xl font-extrabold text-emerald-950">
              Akun &amp; Data Anda Telah Dihapus Permanen
            </h1>
            <p className="text-xs text-slate-600">
              Seluruh pesan, berkas, daftar kajian, serta kunci akses pribadi
              Anda telah dimusnahkan dan tidak dapat dipulihkan kembali.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-700 space-y-1">
          <p>
            • Akun &amp; kunci pribadi: {shredReceipt.deletedCounts.userAccounts}{" "}
            dihapus permanen
          </p>
          <p>
            • Percakapan Tanya Ustadz: {shredReceipt.deletedCounts.consultations}{" "}
            dihapus
          </p>
          <p>
            • Berkas bantuan sosial:{" "}
            {shredReceipt.deletedCounts.socialAssistances} dihapus
          </p>
          <p>
            • Catatan daftar kajian:{" "}
            {shredReceipt.deletedCounts.kajianRegistrations} dihapus
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  if (!loading && !isAuthorized) {
    return (
      <AccessGuardCard
        title="Privasi & Data Saya"
        allowedRoles={[...ROLES]}
        apiEndpoint="/api/sovereignty/overview"
        explanation="Silakan masuk ke akun Anda terlebih dahulu untuk melihat siapa yang pernah membuka data Anda, mengunduh salinan data, atau menghapus akun."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-emerald-950">
          <Shield className="h-6 w-6 text-emerald-700" />
          <span>Privasi &amp; Data Saya</span>
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kendali penuh atas siapa yang pernah mengakses data Anda, unduhan
          salinan data pribadi, serta penghapusan akun permanen.
        </p>
      </div>

      <E2EEStatusBanner />

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Summary Counts */}
      {overview && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <span className="text-xs text-slate-500">
              Pesan Tanya Ustadz Tersimpan
            </span>
            <p className="mt-1 text-2xl font-extrabold text-emerald-950">
              {overview.counts.consultations}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <span className="text-xs text-slate-500">
              Berkas Bantuan Sosial
            </span>
            <p className="mt-1 text-2xl font-extrabold text-emerald-950">
              {overview.counts.socialAssistance}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <span className="text-xs text-slate-500">
              Kajian yang Diikuti
            </span>
            <p className="mt-1 text-2xl font-extrabold text-emerald-950">
              {overview.counts.kajianRsvp}
            </p>
          </div>
        </div>
      )}

      {/* Card 1: Siapa yang Pernah Membuka Data Saya? */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-emerald-950">
              <Eye className="h-5 w-5 text-emerald-700" />
              <span>1. Siapa yang Pernah Membuka Data Saya?</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Setiap kali pengurus yang berwenang membuka berkas Anda,
              aktivitasnya langsung tercatat secara jujur di bawah ini.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowCryptoProof((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>
              {showCryptoProof
                ? "Sembunyikan Bukti Kriptografi"
                : "Lihat Bukti Kriptografi (Hash)"}
            </span>
          </button>
        </div>

        {showCryptoProof && overview && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950">
            <span className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Status Rantai Hash SHA-256:{" "}
              {overview.chainStatus.valid ? "VALID (Utuh)" : "TIDAK VALID"}
            </span>
            <span className="font-mono text-[11px] text-emerald-800">
              {overview.chainStatus.totalEntries} entri terverifikasi
            </span>
          </div>
        )}

        {!overview || overview.auditLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center text-xs text-slate-600 sm:text-sm">
            Belum ada catatan akses data untuk akun Anda. Jika nanti pengurus
            berwenang membuka berkas Anda, catatannya akan muncul di sini.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {overview.auditLogs.map((log) => (
              <li key={log.id} className="px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-slate-800">
                    {formatHumanAuditEvent(log, user?.alias ?? "")}
                  </p>
                  <span className="text-xs text-slate-500">
                    {formatReadableDate(log.timestamp)}
                  </span>
                </div>
                {showCryptoProof && (
                  <p className="mt-1 max-w-full overflow-x-auto font-mono text-[11px] text-slate-500 [overflow-wrap:anywhere] break-all">
                    Seq #{log.sequence} • {log.action} • Hash SHA-256:{" "}
                    {log.entryHash}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Card 2 & 3 */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Card 2: Unduh Salinan Data Saya */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 space-y-4">
          <div className="space-y-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-emerald-950">
              <Download className="h-5 w-5 text-emerald-700" />
              <span>2. Unduh Salinan Data Saya</span>
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
              Simpan seluruh riwayat percakapan Tanya Ustadz, pengajuan bantuan,
              dan catatan kehadiran kajian Anda ke perangkat sendiri dalam bentuk
              file JSON.
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleExportJson}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 sm:text-sm"
            >
              <Download className="h-4 w-4" />
              <span>
                {exporting ? "Menyiapkan File..." : "Unduh Data (JSON)"}
              </span>
            </button>

            {exportedJson && (
              <details className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-emerald-900">
                  Pratinjau Salinan Data Terunduh
                </summary>
                <pre className="mt-2 max-h-60 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-200">
                  {exportedJson}
                </pre>
              </details>
            )}
          </div>
        </section>

        {/* Card 3: Hapus Data Permanen */}
        <section className="flex flex-col justify-between rounded-2xl border border-red-200 bg-white p-5 shadow-xs sm:p-6 space-y-4">
          <div className="space-y-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-red-900">
              <Trash2 className="h-5 w-5 text-red-600" />
              <span>3. Hapus Data Permanen</span>
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
              Menghapus akun akan memusnahkan seluruh data Anda beserta kunci
              aksesnya secara permanen. Setelah dihapus, pesan dan berkas tidak
              dapat dipulihkan lagi oleh siapa pun.
            </p>
          </div>

          <div>
            <button
              type="button"
              onClick={() => {
                setConfirmPhrase("");
                setErrorMsg(null);
                setConfirmOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-800 hover:bg-red-100 sm:text-sm"
            >
              <Flame className="h-4 w-4" />
              <span>Hapus Akun &amp; Data Permanen</span>
            </button>
          </div>
        </section>
      </div>

      {/* Confirmation Dialog Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-shred-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-red-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 text-red-700">
                <AlertTriangle className="h-6 w-6 shrink-0" />
                <h3
                  id="confirm-shred-title"
                  className="text-base font-extrabold text-slate-900"
                >
                  Konfirmasi Hapus Data Permanen
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label="Tutup dialog"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
              Apakah Anda yakin? Seluruh akun, pesan Tanya Ustadz, berkas
              bantuan, daftar kajian, serta kunci pembuka data di perangkat ini
              akan <strong>dimusnahkan permanen</strong> dan tidak bisa
              dikembalikan.
            </p>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Ketik <code className="text-red-700">HAPUS PERMANEN</code> untuk
                melanjutkan:
              </label>
              <input
                type="text"
                value={confirmPhrase}
                onChange={(e) => setConfirmPhrase(e.target.value)}
                placeholder="HAPUS PERMANEN"
                className="w-full rounded-xl border border-red-300 px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCryptoShred}
                disabled={shredding}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {shredding ? "Menghapus..." : "Ya, Hapus Permanen"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
