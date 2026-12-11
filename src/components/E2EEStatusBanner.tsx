"use client";

import React, { useState } from "react";
import { KeyRound, Lock } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export function E2EEBadge({
  label = "Amanah Digital • Pesan Teracak Otomatis",
}: {
  label?: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
      <Lock className="h-3.5 w-3.5 text-emerald-700" />
      <span>{label}</span>
    </span>
  );
}

export function AmanahDigitalBanner({
  recipientLabel,
}: {
  recipientLabel: string;
}) {
  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 px-4 py-3.5 text-xs leading-relaxed text-emerald-950 sm:text-sm">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <Lock className="h-4 w-4" />
        </span>
        <p>
          <strong>Amanah Digital:</strong> Pesan dan berkas Anda diacak
          otomatis sebelum dikirim. Hanya Anda dan{" "}
          <strong>{recipientLabel}</strong> yang dapat membacanya—Admin IT dan
          pengurus lain tidak memiliki akses.
        </p>
      </div>
    </div>
  );
}

export function E2EEStatusBanner() {
  const { user, unlockStatus, unlockWithPassword } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!user || unlockStatus !== "locked") return null;

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await unlockWithPassword(password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || "Password tidak sesuai.");
    } else {
      setPassword("");
    }
  }

  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-2.5">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              Aktifkan Pembaca Pesan Pribadi di Perangkat Ini
            </p>
            <p className="text-xs text-amber-800">
              Untuk menjaga kerahasiaan, masukkan password akun Anda sekali lagi
              agar pesan pribadi dapat dibaca di browser ini.
            </p>
          </div>
        </div>
        <form onSubmit={handleUnlock} className="flex items-center gap-2">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan password..."
            required
            className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-emerald-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {submitting ? "Membuka..." : "Aktifkan"}
          </button>
        </form>
      </div>
      {error && <p className="mt-2 text-xs font-medium text-red-700">{error}</p>}
    </div>
  );
}
