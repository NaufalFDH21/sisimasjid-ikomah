"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  KeyRound,
  Lock,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { validateJamaahPasswordComplexity } from "@/lib/validation";

export default function JamaahLoginPage() {
  const router = useRouter();
  const { user, loginWithCredentials, registerWithCredentials } = useAuth();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [alias, setAlias] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [portalRedirect, setPortalRedirect] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setPortalRedirect(null);

    if (mode === "register") {
      const complexityErr = validateJamaahPasswordComplexity(password);
      if (complexityErr) {
        setErrorMsg(complexityErr);
        return;
      }
    }

    setBusy(true);
    if (mode === "login") {
      setStatusMsg("Memverifikasi akun dan mengaktifkan ruang aman Anda...");
      const res = await loginWithCredentials(alias, password, "JAMAAH");
      setBusy(false);
      if (!res.ok) {
        setStatusMsg(null);
        setErrorMsg(res.error || "Gagal masuk ke akun.");
        if (res.redirectTo) {
          setPortalRedirect(res.redirectTo);
        }
        return;
      }
      router.push("/");
      return;
    }

    setStatusMsg("Menyiapkan akun dan pelindung privasi pribadi Anda...");
    const res = await registerWithCredentials(alias, password);
    setBusy(false);
    if (!res.ok) {
      setStatusMsg(null);
      setErrorMsg(res.error || "Gagal mendaftar.");
      return;
    }
    router.push("/");
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="overflow-hidden rounded-2xl border border-emerald-900/15 bg-white/95 shadow-sm backdrop-blur-xs">
        <div className="relative h-28 w-full overflow-hidden bg-emerald-950">
          <Image
            src="/images/masjid-iqomah.jpg"
            alt="Masjid Ikomah — UIN Sunan Gunung Djati Bandung"
            fill
            priority
            sizes="(max-width: 768px) 100vw, 448px"
            className="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-emerald-950/35 to-emerald-950/15"
          />
          <div className="absolute inset-x-0 bottom-3 px-6 sm:px-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/40 bg-emerald-900/80 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-50 backdrop-blur-xs">
              <Lock className="h-3 w-3 text-amber-300" />
              Portal Jamaah Masjid Ikomah
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="mb-5 flex justify-center">
            <BrandLogo variant="stacked" priority />
          </div>

          <div className="mb-5 text-center">
            <h1 className="text-xl font-extrabold text-emerald-950">
              {mode === "login"
                ? "Masuk Akun Jamaah"
                : "Daftar Akun Jamaah Baru"}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Cukup gunakan <strong>nama samaran (alias)</strong> dan{" "}
              <strong>1 password</strong>—tanpa NIK, NIM, nomor HP, atau alamat.
            </p>
          </div>

        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
              setStatusMsg(null);
              setPortalRedirect(null);
            }}
            className={`rounded-lg py-2 transition ${
              mode === "login"
                ? "bg-white text-emerald-950 shadow-xs"
                : "text-slate-600"
            }`}
          >
            Masuk Akun
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setErrorMsg(null);
              setStatusMsg(null);
              setPortalRedirect(null);
            }}
            className={`rounded-lg py-2 transition ${
              mode === "register"
                ? "bg-white text-emerald-950 shadow-xs"
                : "text-slate-600"
            }`}
          >
            Daftar Baru
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="jamaah-alias"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Nama Samaran / Alias
            </label>
            <input
              id="jamaah-alias"
              type="text"
              required
              minLength={3}
              maxLength={40}
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="mahasiswa_uin01"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="jamaah-password"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Password Akun
            </label>
            <input
              id="jamaah-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter (huruf & angka)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
            />
            <p className="mt-1.5 text-[11px] text-slate-500">
              {mode === "register"
                ? "Wajib minimal 8 karakter dengan kombinasi huruf dan angka. Password ini juga mengacak pesan pribadi Anda secara otomatis."
                : "Password ini juga menjaga kerahasiaan pesan pribadi Anda secara otomatis di perangkat ini."}
            </p>
          </div>

          {statusMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
              <KeyRound className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800">
              <p>{errorMsg}</p>
              {portalRedirect && (
                <Link
                  href={portalRedirect}
                  className="inline-flex items-center gap-1 font-bold text-emerald-900 underline"
                >
                  <span>Buka Portal Pengurus</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {mode === "register" ? (
              <>
                <UserPlus className="h-4 w-4" />
                <span>
                  {busy ? "Menyiapkan Akun..." : "Daftar & Aktifkan Privasi"}
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>{busy ? "Memproses..." : "Masuk Akun"}</span>
              </>
            )}
          </button>
        </form>

        {user && (
          <p className="mt-4 text-xs text-emerald-800">
            Saat ini Anda masuk sebagai <strong>{user.alias}</strong>.
          </p>
        )}

        <div className="mt-6 border-t border-slate-100 pt-4 text-center">
          <Link
            href="/pengurus/login"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-950 hover:underline"
          >
            <span>Pengurus DKM atau Ustadz? Masuk di Portal Pengurus</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        </div>
      </div>
    </div>
  );
}
