import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ),
  title: "SisiMasjid — Sistem Informasi Masjid Ikomah",
  description:
    "Layanan jamaah Masjid Ikomah UIN Sunan Gunung Djati Bandung berbasis Privacy-First dan Prinsip Digital Amanah.",
  icons: {
    icon: [
      { url: "/images/favicon.png", sizes: "32x32", type: "image/png" },
      { url: "/images/favicon.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/images/favicon.png",
    apple: "/images/favicon.png",
  },
  openGraph: {
    title: "SisiMasjid — Sistem Informasi Masjid Ikomah",
    description:
      "Layanan jamaah Masjid Ikomah UIN Sunan Gunung Djati Bandung berbasis Privacy-First dan Prinsip Digital Amanah.",
    type: "website",
    locale: "id_ID",
    siteName: "SisiMasjid",
    images: [
      {
        url: "/images/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "SisiMasjid — Sistem Informasi Masjid Ikomah",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SisiMasjid — Sistem Informasi Masjid Ikomah",
    description:
      "Layanan jamaah Masjid Ikomah UIN Sunan Gunung Djati Bandung berbasis Privacy-First dan Prinsip Digital Amanah.",
    images: ["/images/og-image.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#f3f7f4] text-slate-900 antialiased">
        <AuthProvider>
          <div className="masjid-page-canvas relative flex min-h-screen flex-col overflow-x-clip">
            {/* Layered Architectural Ambient Backdrop */}
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
            >
              <div className="islamic-lattice absolute inset-0 opacity-85" />
              <div
                className="masjid-fade-mask absolute inset-x-0 top-0 h-[440px] bg-cover bg-center opacity-[0.12] saturate-90"
                style={{ backgroundImage: "url('/images/masjid-iqomah.jpg')" }}
              />
            </div>

            <div className="relative z-10 flex min-h-screen flex-col">
              <Navbar />
              <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-10 sm:pt-8">
                {children}
              </main>
              <footer className="border-t border-emerald-900/10 bg-white/90 backdrop-blur-xs">
                <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-3">
                    <BrandLogo variant="horizontal" compact />
                    <span className="hidden text-slate-300 sm:inline">|</span>
                    <p className="text-slate-600">
                      Masjid Ikomah — UIN Sunan Gunung Djati Bandung
                    </p>
                  </div>
                  <p className="font-medium text-emerald-800">
                    Tanpa Pelacak Pihak Ketiga • Privasi Terjaga Amanah Digital
                  </p>
                </div>
              </footer>
            </div>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
