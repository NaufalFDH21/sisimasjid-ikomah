"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { E2EE_ROLES } from "@/lib/types";
import { validateStaffPasswordComplexity } from "@/lib/validation";

export default function PengurusLoginPage() {
  const router = useRouter();
  const { user, loginWithCredentials, activateStaffAccount } = useAuth();

  const [alias, setAlias] = useState("");
  const [password, setPassword] = useState("");
  const [tempPasswordHeld, setTempPasswordHeld] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [activationStep, setActivationStep] = useState(false);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [portalRedirect, setPortalRedirect] = useState<string | null>(null);

  const mustActivateNow =
    activationStep || Boolean(user && (user.mustChangePassword || user.status === "PENDING_ACTIVATION"));

  async function handleStaffLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setPortalRedirect(null);

    if (password.length < 10) {
      setErrorMsg("Password Pengurus minimal 10 karakter.");
      return;
    }

    setBusy(true);
    setStatusMsg("Memverifikasi kredensial portal pengurus...");
    const res = await loginWithCredentials(alias, password, "PENGURUS");
    setBusy(false);

    if (!res.ok) {
      setStatusMsg(null);
      setErrorMsg(res.error || "Gagal masuk ke Portal Pengurus.");
      if (res.redirectTo) {
        setPortalRedirect(res.redirectTo);
      }
      return;
    }

    if (res.requiresActivation) {
      setTempPasswordHeld(password);
      setStatusMsg(null);
      setActivationStep(true);
      return;
    }

    router.push("/");
  }

  async function handleActivateAccount(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const complexityErr = validateStaffPasswordComplexity(newPassword);
    if (complexityErr) {
      setErrorMsg(complexityErr);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi password baru tidak sama.");
      return;
    }
    if (!tempPasswordHeld) {
      setErrorMsg("Password sementara diperlukan untuk menyelesaikan aktivasi.");
      return;
    }

    setBusy(true);
    const needsE2EE = user ? E2EE_ROLES.includes(user.role) : false;
    setStatusMsg(
      needsE2EE
        ? "Mengaktifkan akun dan membangkitkan kunci privasi pribadi Anda..."
        : "Menyimpan password pribadi dan mengaktifkan akun pengurus..."
    );

    const res = await activateStaffAccount(tempPasswordHeld, newPassword);
    setBusy(false);

    if (!res.ok) {
      setStatusMsg(null);
      setErrorMsg(res.error || "Gagal mengaktivasi akun.");
      return;
    }

    router.push("/");
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="grid overflow-hidden rounded-2xl border border-[#F5C518]/30 bg-[#042F2E] text-white shadow-xl lg:grid-cols-2">
        {/* Left Dark Visual Banner Panel */}
        <div className="flex flex-col justify-between gap-6 border-b border-emerald-800/70 bg-[#032423] p-6 sm:p-8 lg:border-b-0 lg:border-r">
          <div className="space-y-5">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#F5C518]/25 bg-[#042F2E] shadow-sm">
              <Image
                src="/images/banner-dark.jpg"
                alt="Portal Pengurus SisiMasjid Masjid Ikomah"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 440px"
                className="object-cover object-center"
              />
            </div>

            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5C518]/45 bg-[#064E3B] px-3 py-1 text-[11px] font-bold text-[#F5C518]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#F5C518]" />
                <span>Akses Internal DKM &amp; Pembina Masjid Ikomah</span>
              </span>
              <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                Portal Otoritas Terbatas &amp; Amanah Digital
              </h2>
              <p className="text-xs leading-relaxed text-emerald-100/85">
                Gerbang khusus internal untuk melayani jamaah sesuai kewenangan
                peran tanpa membuka data pribadi di luar hak akses.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-800/80 bg-[#042F2E]/90 p-4 text-xs">
            <p className="font-semibold text-[#F5C518]">
              Peran Internal Terdaftar:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {["Ustadz Pembina", "Sosial DKM", "Takmir Masjid", "Admin IT"].map(
                (roleLabel) => (
                  <span
                    key={roleLabel}
                    className="rounded-md border border-emerald-700/80 bg-[#064E3B]/70 px-2.5 py-1 text-[11px] font-medium text-emerald-50"
                  >
                    {roleLabel}
                  </span>
                )
              )}
            </div>
          </div>
        </div>

        {/* Right Staff Authentication Form Panel */}
        <div className="flex flex-col justify-center bg-[#042F2E] p-6 sm:p-8">
          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C518]">
              <Lock className="h-3.5 w-3.5" />
              <span>Autentikasi Internal</span>
            </span>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white">
              {mustActivateNow
                ? "Aktivasi Akun & Buat Password Pribadi"
                : "Masuk Portal Pengurus"}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/80">
              {mustActivateNow
                ? `Selamat datang, ${
                    user?.displayName || user?.alias || "Pengurus"
                  }. Buat password pribadi baru yang hanya Anda ketahui.`
                : "Khusus untuk Ustadz Pembina, Divisi Sosial DKM, Takmir, dan Admin IT."}
            </p>
          </div>

          {mustActivateNow ? (
            <form onSubmit={handleActivateAccount} className="space-y-4">
              <div className="rounded-xl border border-[#F5C518]/30 bg-[#064E3B]/70 p-3 text-xs leading-relaxed text-emerald-50">
                <div className="flex items-start gap-2">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F5C518]" />
                  <span>
                    Setelah password baru disimpan, kunci pembuka pesan pribadi
                    (untuk Ustadz &amp; Sosial DKM) dibuat langsung di perangkat
                    Anda sehingga Admin IT tidak dapat membaca pesan apa pun.
                  </span>
                </div>
              </div>

              {!tempPasswordHeld && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-emerald-50">
                    Password Sementara / Kode Aktivasi
                  </label>
                  <input
                    type="password"
                    required
                    value={tempPasswordHeld}
                    onChange={(e) => setTempPasswordHeld(e.target.value)}
                    placeholder="Masukkan kode aktivasi dari Admin IT"
                    className="w-full rounded-xl border border-emerald-700 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F5C518] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-emerald-50">
                  Password Pribadi Baru
                </label>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 10 karakter"
                  className="w-full rounded-xl border border-emerald-700 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F5C518] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-emerald-200/80">
                  Wajib minimal 10 karakter dan memuat huruf besar, huruf kecil,
                  serta angka atau simbol.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-emerald-50">
                  Ulangi Password Pribadi Baru
                </label>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang password baru"
                  className="w-full rounded-xl border border-emerald-700 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F5C518] focus:outline-none"
                />
              </div>

              {statusMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-[#F5C518]/35 bg-[#064E3B] px-3 py-2.5 text-xs text-emerald-50">
                  <KeyRound className="h-4 w-4 shrink-0 text-[#F5C518]" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-red-400/50 bg-red-950/70 px-3 py-2.5 text-xs font-medium text-red-100">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5C518] px-4 py-2.5 text-sm font-extrabold text-[#042F2E] shadow-sm transition hover:bg-amber-300 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {busy ? "Mengaktivasi Akun..." : "Aktifkan Akun & Masuk"}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleStaffLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="pengurus-alias"
                  className="mb-1 block text-xs font-semibold text-emerald-50"
                >
                  ID Pengurus / Username Resmi
                </label>
                <input
                  id="pengurus-alias"
                  type="text"
                  required
                  minLength={3}
                  maxLength={40}
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="ustadz_farhan atau dkm_sosial"
                  className="w-full rounded-xl border border-emerald-700 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F5C518] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="pengurus-password"
                  className="mb-1 block text-xs font-semibold text-emerald-50"
                >
                  Password Pengurus
                </label>
                <input
                  id="pengurus-password"
                  type="password"
                  required
                  minLength={10}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 10 karakter"
                  className="w-full rounded-xl border border-emerald-700 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F5C518] focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-emerald-200/80">
                  Password internal wajib minimal 10 karakter (huruf besar,
                  huruf kecil, dan angka/simbol).
                </p>
              </div>

              {statusMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-[#F5C518]/35 bg-[#064E3B] px-3 py-2.5 text-xs text-emerald-50">
                  <KeyRound className="h-4 w-4 shrink-0 text-[#F5C518]" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="space-y-2 rounded-xl border border-red-400/50 bg-red-950/70 px-3 py-2.5 text-xs font-medium text-red-100">
                  <p>{errorMsg}</p>
                  {portalRedirect && (
                    <Link
                      href={portalRedirect}
                      className="inline-flex items-center gap-1 font-bold text-[#F5C518] underline"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>Kembali ke Portal Jamaah</span>
                    </Link>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5C518] px-4 py-2.5 text-sm font-extrabold text-[#042F2E] shadow-sm transition hover:bg-amber-300 disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{busy ? "Memproses..." : "Masuk Portal Pengurus"}</span>
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-emerald-800/80 pt-4 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 transition hover:text-[#F5C518] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Jamaah atau Mahasiswa? Masuk di Portal Jamaah</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
