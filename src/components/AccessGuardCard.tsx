"use client";

import React from "react";
import Link from "next/link";
import { Lock, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { STAFF_ROLES, type UserRole } from "@/lib/types";

interface AccessGuardCardProps {
  title: string;
  allowedRoles: UserRole[];
  apiEndpoint?: string;
  explanation: string;
}

export function AccessGuardCard({
  title,
  allowedRoles,
  explanation,
}: AccessGuardCardProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Memeriksa sesi akun...
      </div>
    );
  }

  if (!user) {
    const isStaffOnly = allowedRoles.every((r) => STAFF_ROLES.includes(r));
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-900/15 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-emerald-950">{title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Silakan masuk terlebih dahulu agar layanan dan privasi Anda tetap
              terjaga hanya untuk Anda dan pihak yang berwenang.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={isStaffOnly ? "/pengurus/login" : "/login"}
                className="rounded-xl bg-emerald-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                {isStaffOnly ? "Masuk Portal Pengurus" : "Masuk / Daftar"}
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (user.mustChangePassword || user.status === "PENDING_ACTIVATION") {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Aktivasi Akun Pengurus Diperlukan
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Silakan buat password pribadi baru dan aktifkan akun Anda terlebih
              dahulu sebelum mengakses layanan internal Masjid Ikomah.
            </p>
            <div className="mt-4">
              <Link
                href="/pengurus/login"
                className="inline-flex rounded-xl bg-emerald-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Selesaikan Aktivasi Akun →
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <div className="flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold text-slate-900">
            Halaman Khusus Peran Tertentu
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {explanation}
          </p>
          <div className="mt-4">
            <Link
              href="/"
              className="inline-flex rounded-xl bg-emerald-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
