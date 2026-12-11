export const ROLES = [
  "JAMAAH",
  "USTADZ",
  "SOSIAL_DKM",
  "TAKMIR",
  "ADMIN_IT",
] as const;

export type UserRole = (typeof ROLES)[number];

export const STAFF_ROLES: readonly UserRole[] = [
  "USTADZ",
  "SOSIAL_DKM",
  "TAKMIR",
  "ADMIN_IT",
];

export const CREATABLE_STAFF_ROLES = [
  "USTADZ",
  "SOSIAL_DKM",
  "TAKMIR",
] as const;

export type CreatableStaffRole = (typeof CREATABLE_STAFF_ROLES)[number];

export const E2EE_ROLES: readonly UserRole[] = [
  "JAMAAH",
  "USTADZ",
  "SOSIAL_DKM",
];

export const SOVEREIGNTY_ROLES: readonly UserRole[] = ROLES;

export const ARTICLE_CATEGORIES = [
  "Berita Masjid",
  "Kajian & Dakwah",
  "Kegiatan Mahasiswa",
  "Etika Digital",
] as const;

export type ArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortLabel: string;
    description: string;
    hasE2EE: boolean;
  }
> = {
  JAMAAH: {
    label: "Jamaah / Mahasiswa",
    shortLabel: "Jamaah",
    description:
      "Ikuti kajian minim data, tanya ustadz secara rahasia, ajukan bantuan, dan kelola privasi pribadi.",
    hasE2EE: true,
  },
  USTADZ: {
    label: "Ustadz / Konselor",
    shortLabel: "Ustadz",
    description:
      "Membaca & membalas pertanyaan rahasia jamaah yang ditujukan kepada Anda.",
    hasE2EE: true,
  },
  SOSIAL_DKM: {
    label: "Divisi Sosial / Bendahara",
    shortLabel: "Sosial DKM",
    description:
      "Meninjau pengajuan bantuan sosial secara amanah dan mengelola laporan kas masjid.",
    hasE2EE: true,
  },
  TAKMIR: {
    label: "Sekretaris / Takmir",
    shortLabel: "Takmir",
    description:
      "Mengatur jadwal salat harian dan agenda kajian masjid.",
    hasE2EE: false,
  },
  ADMIN_IT: {
    label: "Admin IT / Pengelola Sistem",
    shortLabel: "Admin IT",
    description:
      "Mengelola akun pengurus dan memonitor integritas enkripsi serta log keamanan.",
    hasE2EE: false,
  },
};

export const ASSISTANCE_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "NEEDS_INFO",
] as const;

export type AssistanceStatus = (typeof ASSISTANCE_STATUSES)[number];

export const ASSISTANCE_STATUS_META: Record<
  AssistanceStatus,
  { label: string; badgeClass: string }
> = {
  SUBMITTED: {
    label: "Terkirim (Aman)",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
  },
  UNDER_REVIEW: {
    label: "Sedang Diverifikasi",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
  },
  APPROVED: {
    label: "Disetujui",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
  },
  NEEDS_INFO: {
    label: "Butuh Klarifikasi",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-300",
  },
};

export interface SessionUser {
  id: string;
  alias: string;
  displayName: string | null;
  role: UserRole;
  status: "ACTIVE" | "PENDING_ACTIVATION";
  mustChangePassword: boolean;
  hasE2EEKeys: boolean;
  publicKeyJwk: string | null;
}

export interface EncryptedPrivateKeyEnvelope {
  version: 1;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

export interface ConsultationPayload {
  subject: string;
  category: string;
  body: string;
  sentAt: string;
}

export interface AssistancePayload {
  programType: string;
  academicContext: string;
  requestedAmount: number;
  urgencyReason: string;
  disbursementChannel: string;
  submittedAt: string;
}
