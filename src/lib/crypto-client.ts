import type { EncryptedPrivateKeyEnvelope } from "@/lib/types";

const PBKDF2_AUTH_ITERATIONS = 100_000;
const PBKDF2_WRAP_ITERATIONS = 120_000;

function getSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error(
      "Web Crypto API (crypto.subtle) tidak tersedia pada konteks ini. Gunakan localhost atau HTTPS."
    );
  }
  return cryptoObj.subtle;
}

function getRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(length);
  const bytes = new Uint8Array(buf);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== "undefined") {
    const raw = Buffer.from(b64, "base64");
    const ab = new ArrayBuffer(raw.byteLength);
    const view = new Uint8Array(ab);
    view.set(raw);
    return view;
  }
  const binary = atob(b64);
  const ab = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(ab);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function utf8ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(value);
  const ab = new ArrayBuffer(encoded.byteLength);
  const view = new Uint8Array(ab);
  view.set(encoded);
  return view;
}

function bytesToUtf8(bytes: ArrayBuffer): string {
  return new TextDecoder().decode(bytes);
}

/**
 * Domain-separated auth secret derivation (PBKDF2-SHA256).
 * Server receives only this derived secret (and re-hashes with scrypt),
 * never the raw password used to unwrap the E2EE private key.
 */
export async function deriveAuthSecret(
  alias: string,
  password: string
): Promise<string> {
  const subtle = getSubtle();
  const normalizedAlias = alias.trim().toLowerCase();
  const keyMaterial = await subtle.importKey(
    "raw",
    utf8ToBytes(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derivedBits = await subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: utf8ToBytes(`sisimasjid:auth:v1:${normalizedAlias}`),
      iterations: PBKDF2_AUTH_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return bytesToBase64(new Uint8Array(derivedBits));
}

async function deriveWrappingAesKey(
  alias: string,
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: "encrypt" | "decrypt"
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const normalizedAlias = alias.trim().toLowerCase();
  const secretInput = utf8ToBytes(
    `sisimasjid:e2ee-wrap:v1:${normalizedAlias}:${password}`
  );
  const baseKey = await subtle.importKey(
    "raw",
    secretInput,
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );
  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    [usage]
  );
}

export async function generateRsaKeyPair(): Promise<CryptoKeyPair> {
  const subtle = getSubtle();
  return subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["wrapKey", "unwrapKey"]
  );
}

export async function exportPublicKeyJwk(publicKey: CryptoKey): Promise<string> {
  const subtle = getSubtle();
  const jwk = await subtle.exportKey("jwk", publicKey);
  return JSON.stringify(jwk);
}

export async function importPublicKeyJwk(
  publicKeyJwkStr: string
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const jwk = JSON.parse(publicKeyJwkStr) as JsonWebKey;
  return subtle.importKey(
    "jwk",
    jwk,
    {
      name: "RSA-OAEP",
      hash: "SHA-256",
    },
    false,
    ["wrapKey"]
  );
}

export async function wrapPrivateKeyEnvelope(
  privateKey: CryptoKey,
  alias: string,
  password: string
): Promise<string> {
  const subtle = getSubtle();
  const pkcs8 = await subtle.exportKey("pkcs8", privateKey);
  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const aesKey = await deriveWrappingAesKey(
    alias,
    password,
    salt,
    PBKDF2_WRAP_ITERATIONS,
    "encrypt"
  );
  const ciphertextBuf = await subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    pkcs8
  );
  const envelope: EncryptedPrivateKeyEnvelope = {
    version: 1,
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_WRAP_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertextBuf)),
  };
  return JSON.stringify(envelope);
}

export async function unwrapPrivateKeyEnvelope(
  envelopeStr: string,
  alias: string,
  password: string
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const envelope = JSON.parse(envelopeStr) as EncryptedPrivateKeyEnvelope;
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const aesKey = await deriveWrappingAesKey(
    alias,
    password,
    salt,
    envelope.iterations || PBKDF2_WRAP_ITERATIONS,
    "decrypt"
  );
  const pkcs8Buf = await subtle.decrypt(
    { name: "AES-GCM", iv },
    aesKey,
    ciphertext
  );
  return subtle.importKey(
    "pkcs8",
    pkcs8Buf,
    {
      name: "RSA-OAEP",
      hash: "SHA-256",
    },
    false,
    ["unwrapKey"]
  );
}

export interface HybridEncryptionResult {
  ciphertext: string;
  iv: string;
  wrappedKeyForRecipient: string;
  wrappedKeyForSender: string;
  plaintextBytes: number;
  ciphertextBytes: number;
  latencyMs: number;
}

export async function encryptE2EEPayload(
  payload: unknown,
  recipientPublicKeyJwkStr: string,
  senderPublicKeyJwkStr: string
): Promise<HybridEncryptionResult> {
  const startedAt = performance.now();
  const subtle = getSubtle();

  const dek = await subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
  const iv = getRandomBytes(12);
  const plaintext = utf8ToBytes(JSON.stringify(payload));
  const ciphertextBuf = await subtle.encrypt(
    { name: "AES-GCM", iv },
    dek,
    plaintext
  );

  const [recipientPub, senderPub] = await Promise.all([
    importPublicKeyJwk(recipientPublicKeyJwkStr),
    importPublicKeyJwk(senderPublicKeyJwkStr),
  ]);

  const [wrappedRecipientBuf, wrappedSenderBuf] = await Promise.all([
    subtle.wrapKey("raw", dek, recipientPub, { name: "RSA-OAEP" }),
    subtle.wrapKey("raw", dek, senderPub, { name: "RSA-OAEP" }),
  ]);

  const ciphertextBytes = new Uint8Array(ciphertextBuf);
  const latencyMs = Number((performance.now() - startedAt).toFixed(2));

  return {
    ciphertext: bytesToBase64(ciphertextBytes),
    iv: bytesToBase64(iv),
    wrappedKeyForRecipient: bytesToBase64(new Uint8Array(wrappedRecipientBuf)),
    wrappedKeyForSender: bytesToBase64(new Uint8Array(wrappedSenderBuf)),
    plaintextBytes: plaintext.byteLength,
    ciphertextBytes: ciphertextBytes.byteLength,
    latencyMs,
  };
}

export async function decryptE2EEPayload<T>(
  ciphertextB64: string,
  ivB64: string,
  wrappedKeyB64: string,
  privateKey: CryptoKey
): Promise<{ data: T; latencyMs: number }> {
  const startedAt = performance.now();
  const subtle = getSubtle();
  const wrappedKeyBytes = base64ToBytes(wrappedKeyB64);
  const ivBytes = base64ToBytes(ivB64);
  const ciphertextBytes = base64ToBytes(ciphertextB64);

  const dek = await subtle.unwrapKey(
    "raw",
    wrappedKeyBytes,
    privateKey,
    { name: "RSA-OAEP" },
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
  const plaintextBuf = await subtle.decrypt(
    { name: "AES-GCM", iv: ivBytes },
    dek,
    ciphertextBytes
  );

  const data = JSON.parse(bytesToUtf8(plaintextBuf)) as T;
  const latencyMs = Number((performance.now() - startedAt).toFixed(2));
  return { data, latencyMs };
}

export async function runCryptoBenchmark() {
  const keyStart = performance.now();
  const pairA = await generateRsaKeyPair();
  const rsaKeyGenMs = Number((performance.now() - keyStart).toFixed(2));
  const pairB = await generateRsaKeyPair();

  const [pubAStr, pubBStr] = await Promise.all([
    exportPublicKeyJwk(pairA.publicKey),
    exportPublicKeyJwk(pairB.publicKey),
  ]);

  const sampleSpecs = [
    { label: "Pesan Konsultasi Ringkas (512 B)", size: 512 },
    { label: "Formulir Bantuan Sosial (2 KB)", size: 2048 },
    { label: "Dokumen Narasi Panjang (10 KB)", size: 10240 },
    { label: "Arsip Lampiran Teks (32 KB)", size: 32768 },
  ];

  const samples = [];
  for (const spec of sampleSpecs) {
    const filler = "AmanahDigital-MasjidIqomah-".repeat(
      Math.ceil(spec.size / 27)
    );
    const payload = {
      type: "benchmark",
      content: filler.slice(0, spec.size),
    };
    const enc = await encryptE2EEPayload(payload, pubBStr, pubAStr);
    const dec = await decryptE2EEPayload<{ type: string; content: string }>(
      enc.ciphertext,
      enc.iv,
      enc.wrappedKeyForRecipient,
      pairB.privateKey
    );

    const overheadPercent = Number(
      (
        ((enc.ciphertextBytes - enc.plaintextBytes) / enc.plaintextBytes) *
        100
      ).toFixed(2)
    );

    samples.push({
      label: spec.label,
      inputBytes: enc.plaintextBytes,
      ciphertextBytes: enc.ciphertextBytes,
      overheadPercent,
      encryptMs: enc.latencyMs,
      decryptMs: dec.latencyMs,
      totalMs: Number((enc.latencyMs + dec.latencyMs).toFixed(2)),
    });
  }

  return {
    rsaKeyGenMs,
    algorithm: "AES-256-GCM + RSA-OAEP-2048 (SHA-256)",
    executedAt: new Date().toISOString(),
    samples,
  };
}
