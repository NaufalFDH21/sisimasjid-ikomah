import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { verifyAuditLogChain } from "../src/lib/audit";
import {
  decryptE2EEPayload,
  deriveAuthSecret,
  encryptE2EEPayload,
  exportPublicKeyJwk,
  generateRsaKeyPair,
  unwrapPrivateKeyEnvelope,
  wrapPrivateKeyEnvelope,
} from "../src/lib/crypto-client";
import {
  INITIAL_JAMAAH_PASSWORD,
  INITIAL_STAFF_PASSWORD,
} from "../src/lib/seed-service";

const EXTERNAL_BASE_URL = process.env.BASE_URL;
const TEST_PORT = 3199;
const BASE_URL = EXTERNAL_BASE_URL || `http://127.0.0.1:${TEST_PORT}`;

async function waitForServerReady(url: string, timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/public/overview`);
      if (res.status === 200) return;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server Next.js tidak merespons di ${url} dalam ${timeoutMs}ms.`);
}

async function api(pathName: string, options: RequestInit = {}, cookie = "") {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (cookie) {
    headers.Cookie = cookie;
  }
  const res = await fetch(`${BASE_URL}${pathName}`, { ...options, headers });
  const setCookie = res.headers.get("set-cookie");
  const nextCookie = setCookie ? setCookie.split(";")[0] : cookie;
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json: json as Record<string, unknown>, cookie: nextCookie };
}

async function login(
  alias: string,
  password: string,
  portal: "JAMAAH" | "PENGURUS"
) {
  const authSecret = await deriveAuthSecret(alias, password);
  return api("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ alias, authSecret, portal }),
  });
}

async function runSecuritySuite() {
  console.log("=== SisiMasjid Automated Security Verification (npm run test:security) ===");
  console.log(`Target Server: ${BASE_URL}\n`);

  let rbacChecks = 0;
  let strictChecks = 0;

  // 1. Authenticate initial seeded accounts via their designated portals
  const mhs = await login("mhs_naufal", INITIAL_JAMAAH_PASSWORD, "JAMAAH");
  assert.equal(mhs.status, 200, "Login Jamaah gagal");
  const ustadz = await login("ustadz_farhan", INITIAL_STAFF_PASSWORD, "PENGURUS");
  assert.equal(ustadz.status, 200, "Login Ustadz gagal");
  const sosial = await login("dkm_sosial", INITIAL_STAFF_PASSWORD, "PENGURUS");
  assert.equal(sosial.status, 200, "Login Sosial DKM gagal");
  const takmir = await login("takmir_iqomah", INITIAL_STAFF_PASSWORD, "PENGURUS");
  assert.equal(takmir.status, 200, "Login Takmir gagal");
  const admin = await login("admin_iqomah", INITIAL_STAFF_PASSWORD, "PENGURUS");
  assert.equal(admin.status, 200, "Login Admin IT gagal");

  // 2. Cross-Portal Login Blocking
  const wrongPortal1 = await login("ustadz_farhan", INITIAL_STAFF_PASSWORD, "JAMAAH");
  assert.equal(wrongPortal1.status, 403);
  assert.equal(wrongPortal1.json.code, "WRONG_PORTAL");
  rbacChecks++;

  const wrongPortal2 = await login("mhs_naufal", INITIAL_JAMAAH_PASSWORD, "PENGURUS");
  assert.equal(wrongPortal2.status, 403);
  assert.equal(wrongPortal2.json.code, "WRONG_PORTAL");
  rbacChecks++;
  console.log("[PASS] 1. Pemisahan Portal Login (/login vs /pengurus/login): 2/2 ditolak HTTP 403");

  // 3. Comprehensive Cross-Role RBAC Matrix (HTTP 403 + Audit Log)
  const forbiddenMatrix: Array<{
    actor: string;
    cookie: string;
    method: string;
    path: string;
    body?: unknown;
  }> = [
    { actor: "TAKMIR", cookie: takmir.cookie, method: "GET", path: "/api/consultations" },
    { actor: "TAKMIR", cookie: takmir.cookie, method: "GET", path: "/api/social-assistance" },
    { actor: "TAKMIR", cookie: takmir.cookie, method: "POST", path: "/api/kas", body: { type: "INCOME", category: "Test", amount: 5000, description: "Blocked" } },
    { actor: "TAKMIR", cookie: takmir.cookie, method: "GET", path: "/api/admin/inspector" },
    { actor: "TAKMIR", cookie: takmir.cookie, method: "GET", path: "/api/admin/staff" },

    { actor: "USTADZ", cookie: ustadz.cookie, method: "GET", path: "/api/social-assistance" },
    { actor: "USTADZ", cookie: ustadz.cookie, method: "POST", path: "/api/kas", body: { type: "INCOME", category: "Test", amount: 5000, description: "Blocked" } },
    { actor: "USTADZ", cookie: ustadz.cookie, method: "POST", path: "/api/kajian", body: { title: "Blocked Kajian", speaker: "X", schedule: "Y", location: "Z" } },
    { actor: "USTADZ", cookie: ustadz.cookie, method: "POST", path: "/api/articles", body: { title: "Blocked Article", category: "Berita Masjid", excerpt: "Blocked excerpt test.", content: "Konten uji coba terblokir oleh RBAC backend SisiMasjid.", authorLabel: "Ustadz", isPublished: true } },
    { actor: "USTADZ", cookie: ustadz.cookie, method: "GET", path: "/api/admin/inspector" },
    { actor: "USTADZ", cookie: ustadz.cookie, method: "GET", path: "/api/admin/staff" },

    { actor: "SOSIAL_DKM", cookie: sosial.cookie, method: "GET", path: "/api/consultations" },
    { actor: "SOSIAL_DKM", cookie: sosial.cookie, method: "POST", path: "/api/kajian", body: { title: "Blocked Kajian", speaker: "X", schedule: "Y", location: "Z" } },
    { actor: "SOSIAL_DKM", cookie: sosial.cookie, method: "POST", path: "/api/articles", body: { title: "Blocked Article", category: "Berita Masjid", excerpt: "Blocked excerpt test.", content: "Konten uji coba terblokir oleh RBAC backend SisiMasjid.", authorLabel: "Sosial", isPublished: true } },
    { actor: "SOSIAL_DKM", cookie: sosial.cookie, method: "GET", path: "/api/admin/inspector" },
    { actor: "SOSIAL_DKM", cookie: sosial.cookie, method: "GET", path: "/api/admin/staff" },

    { actor: "JAMAAH", cookie: mhs.cookie, method: "POST", path: "/api/kas", body: { type: "INCOME", category: "Test", amount: 5000, description: "Blocked" } },
    { actor: "JAMAAH", cookie: mhs.cookie, method: "POST", path: "/api/kajian", body: { title: "Blocked Kajian", speaker: "X", schedule: "Y", location: "Z" } },
    { actor: "JAMAAH", cookie: mhs.cookie, method: "POST", path: "/api/articles", body: { title: "Blocked Article", category: "Berita Masjid", excerpt: "Blocked excerpt test.", content: "Konten uji coba terblokir oleh RBAC backend SisiMasjid.", authorLabel: "Jamaah", isPublished: true } },
    { actor: "JAMAAH", cookie: mhs.cookie, method: "GET", path: "/api/admin/inspector" },
    { actor: "JAMAAH", cookie: mhs.cookie, method: "GET", path: "/api/admin/staff" },

    { actor: "ADMIN_IT", cookie: admin.cookie, method: "GET", path: "/api/consultations" },
    { actor: "ADMIN_IT", cookie: admin.cookie, method: "GET", path: "/api/social-assistance" },
    { actor: "ADMIN_IT", cookie: admin.cookie, method: "POST", path: "/api/kas", body: { type: "INCOME", category: "Test", amount: 5000, description: "Blocked" } },
    { actor: "ADMIN_IT", cookie: admin.cookie, method: "POST", path: "/api/kajian", body: { title: "Blocked Kajian", speaker: "X", schedule: "Y", location: "Z" } },
    { actor: "ADMIN_IT", cookie: admin.cookie, method: "POST", path: "/api/articles", body: { title: "Blocked Article", category: "Berita Masjid", excerpt: "Blocked excerpt test.", content: "Konten uji coba terblokir oleh RBAC backend SisiMasjid.", authorLabel: "Admin IT", isPublished: true } },
  ];

  for (const probe of forbiddenMatrix) {
    const res = await api(
      probe.path,
      {
        method: probe.method,
        headers: probe.body ? { "Content-Type": "application/json" } : undefined,
        body: probe.body ? JSON.stringify(probe.body) : undefined,
      },
      probe.cookie
    );
    assert.equal(
      res.status,
      403,
      `Expected HTTP 403 for ${probe.actor} -> ${probe.method} ${probe.path}, got ${res.status}`
    );
    assert.equal(res.json.code, "RBAC_FORBIDDEN");
    rbacChecks++;
  }
  console.log(`[PASS] 2. Matriks Penegakan RBAC Lintas Peran: ${forbiddenMatrix.length}/${forbiddenMatrix.length} diblokir HTTP 403 Forbidden`);

  // 4. Zod .strict() Anti-Over-Collection & Role Tampering
  const piiRegister = await api("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      alias: "uji_overcollect",
      password: "Password123",
      nik: "3273010101010001",
      nim: "1227050001",
      no_hp: "08123456789",
      alamat: "Jl. Cibiru",
    }),
  });
  assert.equal(piiRegister.status, 400);
  assert.equal(piiRegister.json.code, "DATA_MINIMIZATION_REJECTED");
  strictChecks++;

  const roleTamper = await api("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      alias: "uji_tamper_role",
      password: "Password123",
      role: "ADMIN_IT",
    }),
  });
  assert.equal(roleTamper.status, 400);
  assert.equal(roleTamper.json.code, "ROLE_MANIPULATION_REJECTED");
  strictChecks++;

  const weakPassword = await api("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      alias: "uji_weak_pw",
      password: "short",
    }),
  });
  assert.equal(weakPassword.status, 400);
  strictChecks++;

  const pubRes = await api("/api/public/overview");
  const firstKajianId = (pubRes.json.kajians as Array<{ id: string }>)[0].id;
  const rsvpPii = await api(
    `/api/kajian/${firstKajianId}/rsvp`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nim: "1227050099", no_hp: "0812345" }),
    },
    mhs.cookie
  );
  assert.equal(rsvpPii.status, 400);
  strictChecks++;

  const articlePii = await api(
    "/api/articles",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Artikel Uji Ketat Zod",
        category: "Berita Masjid",
        excerpt: "Ringkasan uji validasi ketat untuk artikel Takmir.",
        content: "Isi lengkap artikel pengujian validasi ketat Anti-Tajassus pada SisiMasjid.",
        authorLabel: "Takmir Masjid Ikomah",
        email: "takmir@example.com",
      }),
    },
    takmir.cookie
  );
  assert.equal(articlePii.status, 400);
  strictChecks++;
  console.log(`[PASS] 3. Validasi Ketat Zod .strict() & Anti-Over-Collection: ${strictChecks}/${strictChecks} ditolak HTTP 400 Bad Request`);

  // 4b. Takmir Article CRUD & Public Visibility
  const createdArt = await api(
    "/api/articles",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Berita Uji Takmir Masjid Ikomah",
        category: "Berita Masjid",
        excerpt: "Artikel pengujian siklus pembuatan dan publikasi Takmir Masjid Ikomah.",
        content: "Ini adalah konten pengujian terperinci untuk memastikan peran TAKMIR dapat menerbitkan, mengubah, dan menghapus berita masjid tanpa kendala.",
        authorLabel: "Redaksi Takmir Ikomah",
        isPublished: true,
      }),
    },
    takmir.cookie
  );
  assert.equal(createdArt.status, 201);
  const testArticle = createdArt.json.article as { id: string; slug: string };
  const pubArtGet = await api(`/api/articles/${testArticle.slug}`);
  assert.equal(pubArtGet.status, 200);
  const patchedArt = await api(
    `/api/articles/${testArticle.id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Berita Uji Takmir Diperbarui", isPublished: false }),
    },
    takmir.cookie
  );
  assert.equal(patchedArt.status, 200);
  const hiddenDraftGet = await api(`/api/articles/${testArticle.slug}`);
  assert.equal(hiddenDraftGet.status, 404);
  const deletedArt = await api(`/api/articles/${testArticle.id}`, { method: "DELETE" }, takmir.cookie);
  assert.equal(deletedArt.status, 200);
  console.log("[PASS] 3b. RBAC Artikel TAKMIR (POST -> Public GET -> PATCH Draft -> DELETE): terverifikasi");

  // 5. Zero-Knowledge Staff Creation -> First-Login Activation -> E2EE Roundtrip
  const tempAlias = `ustadz_uji_${Date.now().toString().slice(-6)}`;
  const createStaff = await api(
    "/api/admin/staff",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        alias: tempAlias,
        displayName: "Ustadz Uji Zero-Knowledge",
        role: "USTADZ",
      }),
    },
    admin.cookie
  );
  assert.equal(createStaff.status, 201);
  const tempPass = createStaff.json.temporaryPassword as string;
  assert.ok(tempPass && tempPass.length >= 10);

  const pendingLogin = await login(tempAlias, tempPass, "PENGURUS");
  assert.equal(pendingLogin.status, 200);
  assert.equal(pendingLogin.json.requiresActivation, true);

  // Before activation, staff must be blocked from accessing consultations
  const beforeAct = await api("/api/consultations", {}, pendingLogin.cookie);
  assert.equal(beforeAct.status, 403);
  assert.equal(beforeAct.json.code, "ACTIVATION_REQUIRED");

  // Activate in browser style: generate RSA-OAEP keys locally + new strong password
  const newStaffPass = "AktivasiAmanah#99";
  const [curAuthSec, newAuthSec, staffPair] = await Promise.all([
    deriveAuthSecret(tempAlias, tempPass),
    deriveAuthSecret(tempAlias, newStaffPass),
    generateRsaKeyPair(),
  ]);
  const [staffPubJwk, staffWrappedPriv] = await Promise.all([
    exportPublicKeyJwk(staffPair.publicKey),
    wrapPrivateKeyEnvelope(staffPair.privateKey, tempAlias, newStaffPass),
  ]);

  const actRes = await api(
    "/api/auth/activate",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentAuthSecret: curAuthSec,
        newAuthSecret: newAuthSec,
        publicKeyJwk: staffPubJwk,
        encryptedPrivateKey: staffWrappedPriv,
      }),
    },
    pendingLogin.cookie
  );
  assert.equal(actRes.status, 200);
  const actUser = actRes.json.user as { id: string; status: string; hasE2EEKeys: boolean };
  assert.equal(actUser.status, "ACTIVE");
  assert.equal(actUser.hasE2EEKeys, true);

  // Jamaah sends E2EE message to newly activated Ustadz; Admin cannot read it
  const mhsPubJwk = (mhs.json.user as { publicKeyJwk: string }).publicKeyJwk;
  const secretProbeText = "Pesan Rahasia Uji Zero-Knowledge 2026";
  const encMsg = await encryptE2EEPayload(
    {
      subject: "Uji Aktivasi Ustadz",
      category: "Fiqih",
      body: secretProbeText,
      sentAt: new Date().toISOString(),
    },
    staffPubJwk,
    mhsPubJwk
  );
  const sendRes = await api(
    "/api/consultations",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ustadzId: actUser.id,
        ciphertext: encMsg.ciphertext,
        iv: encMsg.iv,
        wrappedKeyForSender: encMsg.wrappedKeyForSender,
        wrappedKeyForUstadz: encMsg.wrappedKeyForRecipient,
      }),
    },
    mhs.cookie
  );
  assert.equal(sendRes.status, 201);

  // Admin IT Inspector confirms Zero-Knowledge (only ciphertext stored)
  const adminInspect = await api("/api/admin/inspector", {}, admin.cookie);
  assert.equal(adminInspect.status, 200);
  assert.equal(adminInspect.json.zeroKnowledgeVerified, true);
  assert.equal(JSON.stringify(adminInspect.json).includes(secretProbeText), false);

  // Newly activated Ustadz unwraps private key with new password & decrypts message
  const activatedPriv = await unwrapPrivateKeyEnvelope(
    staffWrappedPriv,
    tempAlias,
    newStaffPass
  );
  const ustadzInbox = await api("/api/consultations", {}, actRes.cookie);
  assert.equal(ustadzInbox.status, 200);
  const inboxItems = ustadzInbox.json.consultations as Array<{
    ciphertext: string;
    iv: string;
    wrappedKeyForUstadz: string;
  }>;
  assert.equal(inboxItems.length, 1);
  const decInbox = await decryptE2EEPayload<{ body: string }>(
    inboxItems[0].ciphertext,
    inboxItems[0].iv,
    inboxItems[0].wrappedKeyForUstadz,
    activatedPriv
  );
  assert.equal(decInbox.data.body, secretProbeText);

  // Clean up ephemeral test staff user via Crypto-Shredding
  const shredTestUser = await api("/api/sovereignty/shred", { method: "DELETE" }, actRes.cookie);
  assert.equal(shredTestUser.status, 200);
  console.log("[PASS] 4. Zero-Knowledge Staff Activation & E2EE Isolation: Pembuatan akun -> Aktivasi -> Enkripsi/Dekripsi -> Shred terverifikasi");

  // 6. Verify SHA-256 Audit Log Hash Chain Integrity
  const chainStatus = await verifyAuditLogChain();
  assert.equal(chainStatus.valid, true, `Audit Log chain broken at #${chainStatus.brokenAtSequence}`);
  console.log(`[PASS] 5. Integritas Rantai Hash SHA-256 Audit Log: VALID (${chainStatus.totalEntries} entri, latest=${chainStatus.latestHash.slice(0, 16)}...)`);

  console.log(`\nRINGKASAN: ${rbacChecks} uji RBAC 403 lulus, ${strictChecks} uji validasi 400 lulus, rantai SHA-256 valid.`);
}

async function main() {
  let child: ChildProcess | null = null;
  try {
    if (!EXTERNAL_BASE_URL) {
      const nextBin = path.join(
        process.cwd(),
        "node_modules",
        "next",
        "dist",
        "bin",
        "next"
      );
      child = spawn(process.execPath, [nextBin, "start", "-p", String(TEST_PORT), "-H", "127.0.0.1"], {
        cwd: process.cwd(),
        stdio: "ignore",
      });
      await waitForServerReady(BASE_URL);
    }

    await runSecuritySuite();
  } finally {
    if (child && !child.killed) {
      child.kill("SIGTERM");
    }
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("\n[FAIL] Uji keamanan gagal:", err);
  process.exit(1);
});
