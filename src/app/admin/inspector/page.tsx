"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Database,
  EyeOff,
  Lock,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AccessGuardCard } from "@/components/AccessGuardCard";

interface InspectorPayload {
  zeroKnowledgeVerified: boolean;
  consultations: Array<{
    id: string;
    senderId: string;
    ustadzId: string;
    parentId: string | null;
    ciphertext: string;
    iv: string;
    wrappedKeyForSender: string;
    wrappedKeyForUstadz: string;
    createdAt: string;
  }>;
  socialAssistances: Array<{
    id: string;
    applicantId: string;
    assignedDkmId: string;
    ciphertext: string;
    iv: string;
    wrappedKeyForApplicant: string;
    wrappedKeyForDkm: string;
    status: string;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    sequence: number;
    actorAlias: string;
    actorRole: string;
    action: string;
    resourceType: string;
    detail: string | null;
    entryHash: string;
    prevHash: string;
  }>;
  chainStatus: {
    valid: boolean;
    totalEntries: number;
    brokenAtSequence: number | null;
    latestHash: string;
  };
}

export default function AdminInspectorPage() {
  const { user, loading } = useAuth();
  const [inspector, setInspector] = useState<InspectorPayload | null>(null);

  const isAuthorized = user?.role === "ADMIN_IT";

  const loadAll = useCallback(async () => {
    if (!isAuthorized) return;
    const iRes = await fetch("/api/admin/inspector", { cache: "no-store" });
    if (iRes.ok) {
      setInspector((await iRes.json()) as InspectorPayload);
    }
  }, [isAuthorized]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!loading && !isAuthorized) {
    return (
      <AccessGuardCard
        title="Monitor Enkripsi & Integritas Log"
        allowedRoles={["ADMIN_IT"]}
        explanation="Halaman pemantauan teknis enkripsi dan integritas log sistem hanya dapat dibuka oleh Admin IT."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-emerald-950">
            <Database className="h-6 w-6 text-emerald-700" />
            <span>Monitor Enkripsi &amp; Integritas Log</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Memastikan seluruh pesan Tanya Ustadz dan berkas bantuan tersimpan
            sebagai <em>ciphertext</em> teracak (<em>Zero-Knowledge</em>) serta
            rantai hash SHA-256 Audit Log dalam status valid.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/pengurus"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Kelola Akun Pengurus</span>
          </Link>
          <button
            type="button"
            onClick={() => loadAll()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {inspector && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <EyeOff className="h-4 w-4 text-amber-700" />
                Status Zero-Knowledge Admin
              </span>
              <p className="mt-1 text-lg font-extrabold text-amber-950">
                {inspector.zeroKnowledgeVerified
                  ? "TERVERIFIKASI (Tanpa Kunci Pembuka)"
                  : "PERIKSA KONFIGURASI"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-xs text-slate-500">
                Catatan Terenkripsi di Basis Data
              </span>
              <p className="mt-1 text-lg font-extrabold text-emerald-950">
                {inspector.consultations.length} Tanya Ustadz •{" "}
                {inspector.socialAssistances.length} Bantuan
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <ShieldCheck className="h-4 w-4" />
                Keutuhan Rantai Hash SHA-256
              </span>
              <p className="mt-1 flex items-center gap-1.5 text-lg font-extrabold text-emerald-950">
                <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                <span>
                  {inspector.chainStatus.valid ? "VALID" : "TERPUTUS"} (
                  {inspector.chainStatus.totalEntries} entri)
                </span>
              </p>
            </div>
          </div>

          {/* Raw Consultations Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-950 px-4 py-3 text-white">
              <span className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <Lock className="h-4 w-4" />
                Tabel consultations (Ciphertext AES-256-GCM)
              </span>
              <span className="font-mono text-[11px] text-emerald-300">
                {inspector.consultations.length} baris
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">ID</th>
                    <th className="px-3 py-2">senderId / ustadzId</th>
                    <th className="px-3 py-2">iv (Base64)</th>
                    <th className="px-3 py-2">ciphertext</th>
                    <th className="px-3 py-2">wrappedKeyForUstadz</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspector.consultations.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 text-slate-500">
                        {row.id.slice(0, 8)}...
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        {row.senderId.slice(0, 6)} → {row.ustadzId.slice(0, 6)}
                      </td>
                      <td className="px-3 py-2 text-amber-700">{row.iv}</td>
                      <td className="max-w-xs truncate px-3 py-2 text-emerald-800">
                        {row.ciphertext}
                      </td>
                      <td className="max-w-xs truncate px-3 py-2 text-slate-500">
                        {row.wrappedKeyForUstadz}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Raw Social Assistance Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-950 px-4 py-3 text-white">
              <span className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <Lock className="h-4 w-4" />
                Tabel social_assistances (Ciphertext AES-256-GCM)
              </span>
              <span className="font-mono text-[11px] text-emerald-300">
                {inspector.socialAssistances.length} baris
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">ID</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">iv (Base64)</th>
                    <th className="px-3 py-2">ciphertext</th>
                    <th className="px-3 py-2">wrappedKeyForDkm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspector.socialAssistances.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 text-slate-500">
                        {row.id.slice(0, 8)}...
                      </td>
                      <td className="px-3 py-2 font-bold text-slate-800">
                        {row.status}
                      </td>
                      <td className="px-3 py-2 text-amber-700">{row.iv}</td>
                      <td className="max-w-xs truncate px-3 py-2 text-emerald-800">
                        {row.ciphertext}
                      </td>
                      <td className="max-w-xs truncate px-3 py-2 text-slate-500">
                        {row.wrappedKeyForDkm}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Audit Log Hash Integrity Feed */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
              <span className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <ScrollText className="h-4 w-4 text-emerald-700" />
                <span>Log Audit Keamanan Berantai Hash (SHA-256)</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                Latest: {inspector.chainStatus.latestHash.slice(0, 18)}...
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/70 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">#Seq</th>
                    <th className="px-4 py-2.5">Aksi</th>
                    <th className="px-4 py-2.5">Aktor &amp; Peran</th>
                    <th className="px-4 py-2.5">Keterangan</th>
                    <th className="px-4 py-2.5">Entry Hash (SHA-256)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspector.auditLogs.slice(0, 20).map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-700">
                        #{row.sequence}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                            row.action === "RBAC_FORBIDDEN_ATTEMPT"
                              ? "bg-red-50 text-red-700"
                              : "bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          {row.action}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        {row.actorAlias} ({row.actorRole})
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {row.detail ?? "-"}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                        {row.entryHash.slice(0, 18)}...
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
