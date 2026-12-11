"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  KeyRound,
  Lock,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AccessGuardCard } from "@/components/AccessGuardCard";
import {
  CREATABLE_STAFF_ROLES,
  ROLE_META,
  type CreatableStaffRole,
  type UserRole,
} from "@/lib/types";

interface StaffAccountRow {
  id: string;
  alias: string;
  displayName: string | null;
  role: UserRole;
  status: "ACTIVE" | "PENDING_ACTIVATION";
  mustChangePassword: boolean;
  hasE2EEKeys: boolean;
  createdAt: string;
}

export default function AdminPengurusPage() {
  const { user, loading } = useAuth();
  const [staff, setStaff] = useState<StaffAccountRow[]>([]);
  const [alias, setAlias] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<CreatableStaffRole>("USTADZ");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [issuedAccount, setIssuedAccount] = useState<{
    alias: string;
    displayName: string;
    role: string;
    temporaryPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const isAuthorized = user?.role === "ADMIN_IT";

  const loadStaff = useCallback(async () => {
    if (!isAuthorized) return;
    const res = await fetch("/api/admin/staff", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { staff: StaffAccountRow[] };
      setStaff(json.staff);
    }
  }, [isAuthorized]);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setIssuedAccount(null);
    setCopied(false);
    setSubmitting(true);

    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alias: alias.trim(),
          displayName: displayName.trim(),
          role,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        staff?: StaffAccountRow;
        temporaryPassword?: string;
      };

      if (!res.ok || !json.staff || !json.temporaryPassword) {
        setErrorMsg(json.error || "Gagal membuat akun pengurus.");
        return;
      }

      setIssuedAccount({
        alias: json.staff.alias,
        displayName: json.staff.displayName || json.staff.alias,
        role: json.staff.role,
        temporaryPassword: json.temporaryPassword,
      });
      setAlias("");
      setDisplayName("");
      await loadStaff();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyTempPassword() {
    if (!issuedAccount) return;
    await navigator.clipboard.writeText(issuedAccount.temporaryPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (!loading && !isAuthorized) {
    return (
      <AccessGuardCard
        title="Kelola Akun Pengurus"
        allowedRoles={["ADMIN_IT"]}
        explanation="Hanya Admin IT yang berwenang menerbitkan akun internal pengurus untuk Ustadz, Divisi Sosial DKM, dan Takmir."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-emerald-950">
            <Users className="h-6 w-6 text-emerald-700" />
            <span>Kelola Akun Pengurus</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Terbitkan akun internal dengan mekanisme aktivasi{" "}
            <em>Zero-Knowledge</em>—Admin IT tidak memiliki akses terhadap
            password aktif maupun kunci privasi Ustadz dan Divisi Sosial DKM.
          </p>
        </div>

        <Link
          href="/admin/inspector"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Database className="h-3.5 w-3.5" />
          <span>Monitor Enkripsi &amp; Log</span>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Create Staff Account Form */}
        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={handleCreateStaff}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-950">
              <UserPlus className="h-4 w-4 text-emerald-700" />
              <span>Buat Akun Pengurus Baru</span>
            </h2>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs leading-relaxed text-emerald-950">
              <div className="flex items-start gap-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>
                  Akun baru berstatus <strong>Menunggu Aktivasi</strong> tanpa
                  kunci E2EE. Kunci privasi dibuat langsung di perangkat
                  pengurus saat mereka login pertama kali dan menetapkan
                  password pribadi.
                </span>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Username Resmi
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={40}
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="Contoh: ustadz_ahmad"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Tampilan
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Ustadz Ahmad Fauzan"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Peran Pengurus
              </label>
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as CreatableStaffRole)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              >
                {CREATABLE_STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r].label} ({r})
                  </option>
                ))}
              </select>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              <span>
                {submitting
                  ? "Menerbitkan Akun..."
                  : "Buat Akun & Kode Aktivasi"}
              </span>
            </button>
          </form>

          {issuedAccount && (
            <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 shadow-xs">
              <div className="flex items-center gap-2 text-amber-950">
                <ShieldCheck className="h-5 w-5 text-amber-700" />
                <h3 className="text-sm font-extrabold">
                  Password Sementara / Kode Aktivasi Sekali Pakai
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-amber-900">
                Serahkan kredensial berikut kepada{" "}
                <strong>{issuedAccount.displayName}</strong> (
                <code>{issuedAccount.alias}</code>) untuk login pertama di{" "}
                <strong>/pengurus/login</strong>. Kode ini hanya ditampilkan
                satu kali.
              </p>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-white px-3.5 py-2.5">
                <code className="font-mono text-sm font-bold text-emerald-950 select-all">
                  {issuedAccount.temporaryPassword}
                </code>
                <button
                  type="button"
                  onClick={handleCopyTempPassword}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Active & Pending Staff Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-emerald-950">
            Daftar Akun Pengurus Internal ({staff.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/70 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Pengurus</th>
                  <th className="px-4 py-2.5">Peran</th>
                  <th className="px-4 py-2.5">Status Aktivasi</th>
                  <th className="px-4 py-2.5">Kunci Privasi E2EE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">
                        {row.displayName || row.alias}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        @{row.alias}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-900">
                      {row.role}
                    </td>
                    <td className="px-4 py-3">
                      {row.status === "PENDING_ACTIVATION" ||
                      row.mustChangePassword ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          <Clock className="h-3 w-3" />
                          <span>Menunggu Aktivasi</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Aktif</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.hasE2EEKeys ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                          <Lock className="h-3 w-3" />
                          <span>Terbuat (Zero-Knowledge)</span>
                        </span>
                      ) : row.role === "TAKMIR" || row.role === "ADMIN_IT" ? (
                        <span className="text-[11px] text-slate-500">
                          Non-E2EE (Administratif)
                        </span>
                      ) : (
                        <span className="text-[11px] text-amber-700">
                          Belum Dibuat (Saat Aktivasi)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
