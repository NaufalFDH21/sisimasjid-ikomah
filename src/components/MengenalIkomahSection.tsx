import React from "react";
import { BookOpen, ExternalLink, Landmark } from "lucide-react";

const TIMELINE_STEPS = [
  {
    era: "Masa Awal",
    title: "Masjid Al-Ghanam",
    description:
      "Dinamai Al-Ghanam karena dulunya area di depan masjid dipenuhi ternak domba.",
  },
  {
    era: "Tahun 1968",
    title: "Pindah ke Cibiru",
    description:
      "Kampus (saat itu IAIN Sunan Gunung Djati) berpindah dari Tangkuban Parahu ke Cibiru dengan bangunan masjid yang masih sederhana.",
  },
  {
    era: "Kini",
    title: "Masjid Ikomah",
    description:
      "Diperluas dan direnovasi berkat dukungan Ikatan Orang Tua Mahasiswa, kini aktif setiap hari untuk salat berjamaah, kajian, dan dakwah mahasiswa.",
  },
] as const;

export function MengenalIkomahSection() {
  return (
    <section
      aria-labelledby="mengenal-ikomah-heading"
      className="relative overflow-hidden rounded-2xl border border-emerald-900/10 bg-gradient-to-br from-white via-[#f7fbf8] to-emerald-50/60 p-6 shadow-xs sm:p-8"
    >
      {/* Gold editorial accent line */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1.5 bg-[#F5C518]"
      />

      <div className="pl-2 sm:pl-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900">
            <Landmark className="h-3.5 w-3.5 text-emerald-700" />
            <span>Profil &amp; Sejarah Singkat</span>
          </span>
        </div>

        <h2
          id="mengenal-ikomah-heading"
          className="mt-3 text-xl font-extrabold tracking-tight text-emerald-950 sm:text-2xl"
        >
          Mengenal Masjid Ikomah
        </h2>

        <p className="mt-2.5 max-w-4xl text-sm leading-relaxed text-slate-700">
          Berlokasi di Kampus 1 UIN Sunan Gunung Djati Bandung (Cibiru), Masjid
          Ikomah merupakan pusat ibadah dan kegiatan keagamaan civitas
          academica. Bermula dari bangunan sederhana bernama{" "}
          <strong className="font-bold text-emerald-950">
            Masjid Al-Ghanam
          </strong>
          , masjid ini berkembang menjadi masjid kampus megah berkat kontribusi
          besar orang tua mahasiswa—yang kemudian diabadikan melalui nama{" "}
          <strong className="font-bold text-emerald-950">
            Ikomah (Ikatan Orang Tua Mahasiswa)
          </strong>
          .
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {TIMELINE_STEPS.map((step, index) => (
            <div
              key={step.era}
              className="relative rounded-xl border border-emerald-900/10 bg-white/95 p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-900 px-2.5 py-0.5 text-[11px] font-bold text-[#F5C518]">
                  <span>0{index + 1}</span>
                  <span>•</span>
                  <span>{step.era}</span>
                </span>
              </div>
              <h3 className="mt-3 text-sm font-extrabold text-emerald-950">
                {step.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {step.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end border-t border-emerald-900/10 pt-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-emerald-700" />
            <span>Referensi sejarah:</span>
            <a
              href="http://www.dakwahpos.com/2023/12/masjid-ikomah-uin-bandung-awalnya.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-2 transition hover:text-emerald-950"
            >
              <span>Dakwahpos.com (2023)</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </span>
        </div>
      </div>
    </section>
  );
}
