import { z } from "zod";
import {
  ARTICLE_CATEGORIES,
  ASSISTANCE_STATUSES,
  CREATABLE_STAFF_ROLES,
  ROLES,
} from "@/lib/types";

export const FORBIDDEN_PII_FIELDS = [
  "nik",
  "nim",
  "ktp",
  "no_hp",
  "nohp",
  "hp",
  "phone",
  "telepon",
  "alamat",
  "address",
  "email",
  "nama_asli",
  "nama_lengkap",
  "fullname",
  "tanggal_lahir",
] as const;

export function detectForbiddenPiiKeys(body: unknown): string[] {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return [];
  }
  const forbiddenSet = new Set<string>(FORBIDDEN_PII_FIELDS);
  return Object.keys(body).filter((key) =>
    forbiddenSet.has(key.trim().toLowerCase())
  );
}

export function validateStrictInput<T extends z.ZodTypeAny>(
  schema: T,
  rawBody: unknown
):
  | { ok: true; data: z.infer<T> }
  | { ok: false; error: string; forbiddenFields: string[] } {
  const forbiddenFields = detectForbiddenPiiKeys(rawBody);
  if (forbiddenFields.length > 0) {
    return {
      ok: false,
      forbiddenFields,
      error: `Ditolak oleh prinsip Anti-Tajassus & Data Minimization (QS. Al-Hujurat: 12). Field PII berlebih tidak diizinkan: ${forbiddenFields.join(", ")}.`,
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const detail = firstIssue
      ? `${firstIssue.path.join(".") || "payload"}: ${firstIssue.message}`
      : "Format payload tidak valid.";
    return {
      ok: false,
      forbiddenFields: [],
      error: `Validasi ketat (Zod .strict) gagal — ${detail}`,
    };
  }

  return { ok: true, data: parsed.data };
}

export function validateJamaahPasswordComplexity(password: string): string | null {
  if (password.length < 8) {
    return "Password Jamaah minimal 8 karakter.";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password Jamaah wajib mengandung kombinasi huruf dan angka.";
  }
  return null;
}

export function validateStaffPasswordComplexity(password: string): string | null {
  if (password.length < 10) {
    return "Password Pengurus minimal 10 karakter.";
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password)) {
    return "Password Pengurus wajib mengandung huruf besar dan huruf kecil.";
  }
  if (!/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
    return "Password Pengurus wajib mengandung minimal 1 angka atau simbol.";
  }
  return null;
}

export const registerSchema = z
  .object({
    alias: z
      .string()
      .trim()
      .min(3, "Alias minimal 3 karakter")
      .max(40, "Alias maksimal 40 karakter")
      .regex(
        /^[a-zA-Z0-9_.-]+$/,
        "Alias hanya boleh huruf, angka, underscore, titik, atau strip"
      ),
    authSecret: z.string().min(8).max(256).optional(),
    password: z.string().min(8).max(256).optional(),
    role: z.enum(["JAMAAH"]).default("JAMAAH"),
    publicKeyJwk: z.string().min(20).max(8000).optional(),
    encryptedPrivateKey: z.string().min(20).max(16000).optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    alias: z.string().trim().min(1, "Username / Alias wajib diisi").max(40),
    authSecret: z.string().min(1).max(256).optional(),
    password: z.string().min(1).max(256).optional(),
    portal: z.enum(["JAMAAH", "PENGURUS"]).optional(),
  })
  .strict();

export const staffActivateSchema = z
  .object({
    currentAuthSecret: z.string().min(8).max(256),
    newAuthSecret: z.string().min(8).max(256),
    publicKeyJwk: z.string().min(20).max(8000).optional(),
    encryptedPrivateKey: z.string().min(20).max(16000).optional(),
  })
  .strict();

export const staffCreateSchema = z
  .object({
    alias: z
      .string()
      .trim()
      .min(3, "Username resmi minimal 3 karakter")
      .max(40, "Username resmi maksimal 40 karakter")
      .regex(
        /^[a-zA-Z0-9_.-]+$/,
        "Username hanya boleh huruf, angka, underscore, titik, atau strip"
      ),
    displayName: z
      .string()
      .trim()
      .min(3, "Nama tampilan minimal 3 karakter")
      .max(80, "Nama tampilan maksimal 80 karakter"),
    role: z.enum(CREATABLE_STAFF_ROLES),
  })
  .strict();

export const rsvpSchema = z
  .object({
    confirm: z.literal(true).optional(),
  })
  .strict();

export const consultationCreateSchema = z
  .object({
    ustadzId: z.string().uuid("ustadzId harus berupa UUID valid"),
    ciphertext: z.string().min(16, "Ciphertext tidak boleh kosong").max(120000),
    iv: z.string().min(8, "IV tidak valid").max(128),
    wrappedKeyForSender: z.string().min(32).max(4096),
    wrappedKeyForUstadz: z.string().min(32).max(4096),
  })
  .strict();

export const consultationReplySchema = z
  .object({
    parentId: z.string().uuid("parentId harus berupa UUID valid").optional(),
    ciphertext: z.string().min(16).max(120000),
    iv: z.string().min(8).max(128),
    wrappedKeyForSender: z.string().min(32).max(4096),
    wrappedKeyForUstadz: z.string().min(32).max(4096),
  })
  .strict();

export const assistanceCreateSchema = z
  .object({
    assignedDkmId: z.string().uuid("assignedDkmId harus berupa UUID valid"),
    ciphertext: z.string().min(16).max(150000),
    iv: z.string().min(8).max(128),
    wrappedKeyForApplicant: z.string().min(32).max(4096),
    wrappedKeyForDkm: z.string().min(32).max(4096),
  })
  .strict();

export const assistanceStatusSchema = z
  .object({
    status: z.enum(ASSISTANCE_STATUSES),
  })
  .strict();

export const kajianCreateSchema = z
  .object({
    title: z.string().trim().min(5).max(160),
    speaker: z.string().trim().min(3).max(100),
    schedule: z.string().trim().min(5).max(120),
    location: z.string().trim().min(3).max(120),
    category: z.string().trim().min(3).max(60).default("Kajian Pekanan"),
  })
  .strict();

export const prayerUpdateSchema = z
  .object({
    prayerName: z.string().trim().min(3).max(40),
    timeLabel: z.string().trim().min(4).max(20),
    iqomahOffset: z.string().trim().min(2).max(20),
    imamName: z.string().trim().min(3).max(80),
  })
  .strict();

export const kasCreateSchema = z
  .object({
    type: z.enum(["INCOME", "EXPENSE"]),
    category: z.string().trim().min(3).max(80),
    amount: z.number().int().positive().max(1_000_000_000),
    donorAliasHint: z.string().trim().max(60).optional(),
    description: z.string().trim().min(4).max(240),
    occurredAt: z.string().datetime().optional(),
  })
  .strict();

export const adminRoleUpdateSchema = z
  .object({
    role: z.enum(ROLES),
  })
  .strict();

export const articleCreateSchema = z
  .object({
    title: z.string().trim().min(5, "Judul artikel minimal 5 karakter").max(180),
    slug: z
      .string()
      .trim()
      .min(3)
      .max(120)
      .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan strip")
      .optional(),
    category: z.enum(ARTICLE_CATEGORIES),
    excerpt: z
      .string()
      .trim()
      .min(10, "Ringkasan minimal 10 karakter")
      .max(400),
    content: z
      .string()
      .trim()
      .min(30, "Konten artikel minimal 30 karakter")
      .max(40000),
    authorLabel: z
      .string()
      .trim()
      .min(3, "Nama penulis/divisi minimal 3 karakter")
      .max(80),
    isPublished: z.boolean().default(true),
  })
  .strict();

export const articleUpdateSchema = z
  .object({
    title: z.string().trim().min(5).max(180).optional(),
    slug: z
      .string()
      .trim()
      .min(3)
      .max(120)
      .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan strip")
      .optional(),
    category: z.enum(ARTICLE_CATEGORIES).optional(),
    excerpt: z.string().trim().min(10).max(400).optional(),
    content: z.string().trim().min(30).max(40000).optional(),
    authorLabel: z.string().trim().min(3).max(80).optional(),
    isPublished: z.boolean().optional(),
  })
  .strict();
