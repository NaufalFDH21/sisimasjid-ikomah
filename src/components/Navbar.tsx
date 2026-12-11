"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  Database,
  HandHeart,
  Home,
  Lock,
  LogIn,
  LogOut,
  Menu,
  MessageCircleHeart,
  Shield,
  ShieldCheck,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BrandLogo, BrandLogoMark } from "@/components/BrandLogo";
import { ROLE_META, type UserRole } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ROLE_NAV_MAP: Record<UserRole, NavItem[]> = {
  JAMAAH: [
    { href: "/", label: "Beranda", icon: Home },
    { href: "/konsultasi", label: "Tanya Ustadz", icon: MessageCircleHeart },
    { href: "/bantuan-sosial", label: "Ajukan Bantuan", icon: HandHeart },
    { href: "/kedaulatan", label: "Privasi & Data Saya", icon: Shield },
  ],
  USTADZ: [
    { href: "/", label: "Beranda", icon: Home },
    { href: "/konsultasi", label: "Tanya Ustadz", icon: MessageCircleHeart },
    { href: "/kedaulatan", label: "Privasi & Data Saya", icon: Shield },
  ],
  SOSIAL_DKM: [
    { href: "/", label: "Beranda", icon: Home },
    { href: "/bantuan-sosial", label: "Verifikasi Bantuan", icon: HandHeart },
    { href: "/dkm", label: "Transparansi Kas", icon: Wallet },
    { href: "/kedaulatan", label: "Privasi & Data Saya", icon: Shield },
  ],
  TAKMIR: [
    { href: "/", label: "Beranda", icon: Home },
    { href: "/takmir", label: "Jadwal & Kajian", icon: CalendarDays },
    { href: "/kedaulatan", label: "Privasi & Data Saya", icon: Shield },
  ],
  ADMIN_IT: [
    { href: "/", label: "Beranda", icon: Home },
    {
      href: "/admin/inspector",
      label: "Monitor Enkripsi",
      icon: Database,
    },
    {
      href: "/admin/pengurus",
      label: "Kelola Pengurus",
      icon: UserPlus,
    },
    { href: "/kedaulatan", label: "Privasi & Data Saya", icon: Shield },
  ],
};

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, unlockStatus, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [privacyPopoverOpen, setPrivacyPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setPrivacyPopoverOpen(false);
      }
    }
    if (privacyPopoverOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [privacyPopoverOpen]);

  const visibleNavItems = useMemo(() => {
    if (!user) {
      return [{ href: "/", label: "Beranda", icon: Home }];
    }
    if (user.mustChangePassword || user.status === "PENDING_ACTIVATION") {
      return [{ href: "/pengurus/login", label: "Aktivasi Akun", icon: Shield }];
    }
    return ROLE_NAV_MAP[user.role];
  }, [user]);

  async function handleLogout() {
    await logout();
    setMobileOpen(false);
    router.push("/");
  }

  return (
    <>
      {/* Calm Top Announcement Bar */}
      <div className="bg-emerald-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
              <BrandLogoMark size={20} priority className="h-5 w-5 rounded-md" />
            </span>
            <span className="font-medium tracking-wide text-emerald-50">
              SisiMasjid • Masjid Ikomah — UIN Sunan Gunung Djati Bandung
              <span className="hidden text-emerald-200/90 sm:inline">
                {" "}
                • Sistem Informasi Masjid Berbasis Amanah Digital
              </span>
            </span>
          </div>

          <div ref={popoverRef} className="relative">
            <button
              type="button"
              onClick={() => setPrivacyPopoverOpen((prev) => !prev)}
              aria-expanded={privacyPopoverOpen}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-900/80 px-2.5 py-0.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-800"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
              <span>Privasi Terjaga</span>
            </button>

            {privacyPopoverOpen && (
              <div
                role="dialog"
                aria-label="Penjelasan Privasi Terjaga"
                className="absolute right-0 top-8 z-50 w-72 rounded-2xl border border-emerald-200 bg-white p-4 text-left text-xs text-slate-700 shadow-xl"
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-bold text-emerald-950">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    Komitmen Amanah Digital
                  </span>
                  <button
                    type="button"
                    onClick={() => setPrivacyPopoverOpen(false)}
                    aria-label="Tutup penjelasan privasi"
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="leading-relaxed text-slate-600">
                  Aplikasi ini tidak melacak aktivitas Anda, tidak meminta data
                  berlebihan, dan mengacak pesan pribadi secara otomatis.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Sticky Role-Aware Navigation Bar */}
      <header className="sticky top-0 z-40 w-full border-b border-emerald-900/10 bg-white/95 shadow-xs backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/"
            aria-label="SisiMasjid — Beranda"
            className="flex shrink-0 items-center transition hover:opacity-90"
          >
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="icon" compact priority />
            </span>
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="horizontal" hideSubtitleOnMobile priority />
            </span>
          </Link>

          <nav
            aria-label="Navigasi utama berbasis peran"
            className="hidden min-w-0 items-center gap-0.5 whitespace-nowrap md:flex lg:gap-1"
          >
            {visibleNavItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold whitespace-nowrap transition lg:gap-1.5 lg:px-3 ${
                    active
                      ? "bg-emerald-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-emerald-900"
                  }`}
                >
                  <Icon className="hidden h-3.5 w-3.5 shrink-0 lg:block" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
            {user ? (
              <div className="flex items-center gap-1.5 lg:gap-2">
                <div className="hidden max-w-[165px] rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-right sm:block lg:max-w-[210px] lg:px-2.5">
                  <div className="flex items-center justify-end gap-1 text-xs font-bold text-emerald-950">
                    <span className="max-w-[90px] truncate lg:max-w-[125px]">
                      {user.displayName || user.alias}
                    </span>
                    <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      {ROLE_META[user.role].shortLabel}
                    </span>
                  </div>

                  {user.mustChangePassword ||
                  user.status === "PENDING_ACTIVATION" ? (
                    <div className="inline-flex items-center justify-end gap-1 text-[10px] font-semibold text-amber-700">
                      <AlertCircle className="h-2.5 w-2.5 shrink-0 text-amber-600" />
                      <span className="truncate">Menunggu Aktivasi</span>
                    </div>
                  ) : unlockStatus === "unlocked" ? (
                    <div
                      title="Kunci privasi pribadi Anda aktif di perangkat ini. Pesan terenkripsi otomatis."
                      className="inline-flex cursor-help items-center justify-end gap-1 text-[10px] font-semibold text-emerald-700"
                    >
                      <Lock className="h-2.5 w-2.5 shrink-0 text-emerald-700" />
                      <span className="truncate">Privasi Aktif</span>
                    </div>
                  ) : unlockStatus === "locked" ? (
                    <div
                      title="Masukkan password Anda untuk mengaktifkan pembuka pesan pribadi di perangkat ini."
                      className="inline-flex items-center justify-end gap-1 text-[10px] font-semibold text-amber-700"
                    >
                      <Lock className="h-2.5 w-2.5 shrink-0 text-amber-600" />
                      <span className="truncate">Perlu Buka Kunci</span>
                    </div>
                  ) : (
                    <div
                      title="Peran ini hanya mengelola tugas administratif dan tidak memiliki kunci untuk membuka pesan pribadi jamaah."
                      className="inline-flex items-center justify-end gap-1 text-[10px] font-medium text-slate-500"
                    >
                      <Shield className="h-2.5 w-2.5 shrink-0 text-slate-500" />
                      <span className="hidden truncate lg:inline">
                        Tanpa Akses Pesan Pribadi
                      </span>
                      <span className="truncate lg:hidden">Administratif</span>
                    </div>
                  )}
                </div>

                <button
                  onClick={handleLogout}
                  type="button"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Keluar</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Masuk / Daftar</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Buka menu navigasi"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-700 md:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Role-Aware Drawer */}
        {mobileOpen && (
          <nav className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {visibleNavItems.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                      active
                        ? "bg-emerald-900 text-white"
                        : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
