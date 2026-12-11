import {
  decryptE2EEPayload,
  encryptE2EEPayload,
  exportPublicKeyJwk,
  generateRsaKeyPair,
} from "../src/lib/crypto-client";

interface BenchmarkRow {
  Skenario: string;
  "Ukuran Input (KB)": string;
  "Ukuran Ciphertext (KB)": string;
  "Overhead (%)": string;
  "Rata-rata Enkripsi (ms)": string;
  "Rata-rata Dekripsi (ms)": string;
  "Total Round-Trip (ms)": string;
}

async function main() {
  console.log("=== SisiMasjid Web Crypto API Benchmark (AES-256-GCM + RSA-OAEP-2048) ===");
  console.log("Mengukur performa hybrid encryption untuk laporan akademis / IEEE...\n");

  // Measure RSA-OAEP 2048-bit key generation latency
  const keyGenTimes: number[] = [];
  let senderPair = await generateRsaKeyPair();
  let recipientPair = await generateRsaKeyPair();

  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    senderPair = await generateRsaKeyPair();
    keyGenTimes.push(performance.now() - t0);
  }
  const avgKeyGenMs =
    keyGenTimes.reduce((acc, v) => acc + v, 0) / keyGenTimes.length;

  const [senderPubStr, recipientPubStr] = await Promise.all([
    exportPublicKeyJwk(senderPair.publicKey),
    exportPublicKeyJwk(recipientPair.publicKey),
  ]);

  // Warmup run (excluded from stats)
  const warmupEnc = await encryptE2EEPayload(
    { text: "warmup-payload" },
    recipientPubStr,
    senderPubStr
  );
  await decryptE2EEPayload(
    warmupEnc.ciphertext,
    warmupEnc.iv,
    warmupEnc.wrappedKeyForRecipient,
    recipientPair.privateKey
  );

  const scenarios = [
    { label: "Kecil (1 KB)", targetBytes: 1024 },
    { label: "Sedang (10 KB)", targetBytes: 10240 },
    { label: "Besar (100 KB)", targetBytes: 102400 },
  ];

  const iterations = 10;
  const rows: BenchmarkRow[] = [];

  for (const sc of scenarios) {
    const pattern = "SisiMasjid-SistemInformasiMasjid-";
    const bodyText = pattern
      .repeat(Math.ceil(sc.targetBytes / pattern.length))
      .slice(0, sc.targetBytes);

    const payload = {
      subject: `Benchmark ${sc.label}`,
      body: bodyText,
    };

    const encTimes: number[] = [];
    const decTimes: number[] = [];
    let plaintextBytes = 0;
    let ciphertextBytes = 0;

    for (let i = 0; i < iterations; i++) {
      const enc = await encryptE2EEPayload(
        payload,
        recipientPubStr,
        senderPubStr
      );
      const dec = await decryptE2EEPayload<typeof payload>(
        enc.ciphertext,
        enc.iv,
        enc.wrappedKeyForRecipient,
        recipientPair.privateKey
      );
      encTimes.push(enc.latencyMs);
      decTimes.push(dec.latencyMs);
      plaintextBytes = enc.plaintextBytes;
      ciphertextBytes = enc.ciphertextBytes;
    }

    const avgEnc = encTimes.reduce((a, b) => a + b, 0) / iterations;
    const avgDec = decTimes.reduce((a, b) => a + b, 0) / iterations;
    const overheadPct =
      ((ciphertextBytes - plaintextBytes) / plaintextBytes) * 100;

    rows.push({
      Skenario: sc.label,
      "Ukuran Input (KB)": (plaintextBytes / 1024).toFixed(2),
      "Ukuran Ciphertext (KB)": (ciphertextBytes / 1024).toFixed(2),
      "Overhead (%)": `${overheadPct.toFixed(2)}%`,
      "Rata-rata Enkripsi (ms)": avgEnc.toFixed(2),
      "Rata-rata Dekripsi (ms)": avgDec.toFixed(2),
      "Total Round-Trip (ms)": (avgEnc + avgDec).toFixed(2),
    });
  }

  console.log(`Algoritma               : AES-256-GCM (Payload) + RSA-OAEP-2048 SHA-256 (Key Wrapping)`);
  console.log(`Iterasi per Skenario    : ${iterations}x (setelah warmup)`);
  console.log(`RSA-OAEP 2048 KeyGen    : ${avgKeyGenMs.toFixed(2)} ms (rata-rata 5x)\n`);
  console.table(rows);
}

main().catch((err) => {
  console.error("[FAIL] Benchmark kriptografi gagal:", err);
  process.exit(1);
});
