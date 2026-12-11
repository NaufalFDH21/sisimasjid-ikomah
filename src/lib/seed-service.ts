import { prisma } from "@/lib/prisma";
import { hashAuthSecret } from "@/lib/auth-server";
import { computeAuditHash, GENESIS_HASH } from "@/lib/audit";
import { computeUserPseudonymId } from "@/lib/pseudonym";
import {
  deriveAuthSecret,
  encryptE2EEPayload,
  exportPublicKeyJwk,
  generateRsaKeyPair,
  wrapPrivateKeyEnvelope,
} from "@/lib/crypto-client";
import type { AssistancePayload, ConsultationPayload, UserRole } from "@/lib/types";

export const INITIAL_JAMAAH_PASSWORD = "JamaahIqomah2026";
export const INITIAL_STAFF_PASSWORD = "PengurusIqomah#2026";

async function createSeedUser(params: {
  alias: string;
  displayName: string | null;
  role: UserRole;
  password: string;
  isE2EE: boolean;
}) {
  const authSecret = await deriveAuthSecret(params.alias, params.password);
  const passwordHash = await hashAuthSecret(authSecret);

  let publicKeyJwk: string | null = null;
  let encryptedPrivateKey: string | null = null;

  if (params.isE2EE) {
    const pair = await generateRsaKeyPair();
    publicKeyJwk = await exportPublicKeyJwk(pair.publicKey);
    encryptedPrivateKey = await wrapPrivateKeyEnvelope(
      pair.privateKey,
      params.alias,
      params.password
    );
  }

  return prisma.user.create({
    data: {
      alias: params.alias,
      displayName: params.displayName,
      passwordHash,
      role: params.role,
      status: "ACTIVE",
      mustChangePassword: false,
      publicKeyJwk,
      encryptedPrivateKey,
    },
  });
}

export async function seedDatabase() {
  await prisma.article.deleteMany();
  await prisma.consultation.deleteMany();
  await prisma.socialAssistance.deleteMany();
  await prisma.kajianRegistration.deleteMany();
  await prisma.kajian.deleteMany();
  await prisma.kasTransaction.deleteMany();
  await prisma.prayerSchedule.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.user.deleteMany();

  // 1. Realistic Masjid Ikomah Users
  const [
    mhsNaufal,
    ustadzFarhan,
    dkmSosial,
    takmirIqomah,
    adminIqomah,
    mhsAisyah,
    ustadzRidwan,
  ] = await Promise.all([
    createSeedUser({
      alias: "mhs_naufal",
      displayName: null,
      role: "JAMAAH",
      password: INITIAL_JAMAAH_PASSWORD,
      isE2EE: true,
    }),
    createSeedUser({
      alias: "ustadz_farhan",
      displayName: "Ustadz Farhan Al-Bantani",
      role: "USTADZ",
      password: INITIAL_STAFF_PASSWORD,
      isE2EE: true,
    }),
    createSeedUser({
      alias: "dkm_sosial",
      displayName: "Divisi Sosial DKM",
      role: "SOSIAL_DKM",
      password: INITIAL_STAFF_PASSWORD,
      isE2EE: true,
    }),
    createSeedUser({
      alias: "takmir_iqomah",
      displayName: "Sekretaris Takmir Masjid Ikomah",
      role: "TAKMIR",
      password: INITIAL_STAFF_PASSWORD,
      isE2EE: false,
    }),
    createSeedUser({
      alias: "admin_iqomah",
      displayName: "Administrator Sistem Masjid Ikomah",
      role: "ADMIN_IT",
      password: INITIAL_STAFF_PASSWORD,
      isE2EE: false,
    }),
    createSeedUser({
      alias: "mhs_aisyah",
      displayName: null,
      role: "JAMAAH",
      password: INITIAL_JAMAAH_PASSWORD,
      isE2EE: true,
    }),
    createSeedUser({
      alias: "ustadz_ridwan",
      displayName: "Ustadz Dr. Ridwan Hakim",
      role: "USTADZ",
      password: INITIAL_STAFF_PASSWORD,
      isE2EE: true,
    }),
  ]);

  // 2. Prayer schedules
  await prisma.prayerSchedule.createMany({
    data: [
      {
        prayerName: "Subuh",
        sortOrder: 1,
        timeLabel: "04:21 WIB",
        iqomahOffset: "+12 mnt",
        imamName: "Ustadz H. Fauzan Musthofa",
      },
      {
        prayerName: "Dzuhur",
        sortOrder: 2,
        timeLabel: "11:51 WIB",
        iqomahOffset: "+10 mnt",
        imamName: "Ustadz Dr. Ridwan Hakim",
      },
      {
        prayerName: "Ashar",
        sortOrder: 3,
        timeLabel: "15:14 WIB",
        iqomahOffset: "+10 mnt",
        imamName: "Ustadz Farhan Al-Bantani",
      },
      {
        prayerName: "Maghrib",
        sortOrder: 4,
        timeLabel: "17:58 WIB",
        iqomahOffset: "+7 mnt",
        imamName: "Ustadz H. Fauzan Musthofa",
      },
      {
        prayerName: "Isya",
        sortOrder: 5,
        timeLabel: "19:11 WIB",
        iqomahOffset: "+10 mnt",
        imamName: "Ustadz Dr. Ridwan Hakim",
      },
    ],
  });

  // 3. Kajian list & pseudonymous registrations
  const kajian1 = await prisma.kajian.create({
    data: {
      title: "Etika Privasi Digital & Larangan Tajassus dalam Islam",
      speaker: "Ustadz Dr. Ridwan Hakim",
      schedule: "Sabtu, 12 Desember 2026 • 16.00 - 17.30 WIB",
      location: "Ruang Utama Masjid Ikomah UIN SGD",
      category: "Kajian Maqashid Syariah",
      participantCount: 42,
    },
  });
  const kajian2 = await prisma.kajian.create({
    data: {
      title: "Fiqih Muamalah Mahasiswa & Amanah Pengelolaan Dana Sosial",
      speaker: "Ustadz H. Fauzan Musthofa",
      schedule: "Ahad, 13 Desember 2026 • 09.00 - 11.00 WIB",
      location: "Aula Lt. 2 Masjid Ikomah",
      category: "Fiqih Kontemporer",
      participantCount: 31,
    },
  });
  const kajian3 = await prisma.kajian.create({
    data: {
      title: "Hifz al-Irdh & Kesehatan Mental Pemuda Kampus",
      speaker: "Ustadz Farhan Al-Bantani",
      schedule: "Rabu, 16 Desember 2026 • 18.30 - 20.00 WIB",
      location: "Serambi Barat Masjid Ikomah",
      category: "Pembinaan Jiwa",
      participantCount: 28,
    },
  });

  await prisma.kajianRegistration.create({
    data: {
      kajianId: kajian2.id,
      userPseudonymId: computeUserPseudonymId(mhsNaufal.id),
    },
  });

  // 4. Transparent Kas Transactions
  await prisma.kasTransaction.createMany({
    data: [
      {
        type: "INCOME",
        category: "Infaq Jumat Kampus",
        amount: 4250000,
        donorPseudonym: "Muzakki-#842A",
        description: "Infaq kotak amal & transfer QRIS jamaah pekan pertama",
        occurredAt: new Date("2026-12-01T13:15:00+07:00"),
      },
      {
        type: "INCOME",
        category: "Dana Beasiswa Ikomah Peduli",
        amount: 6500000,
        donorPseudonym: "Muzakki-#19F4",
        description: "Titipan zakat mal alumni (identitas disamarkan)",
        occurredAt: new Date("2026-12-03T10:00:00+07:00"),
      },
      {
        type: "INCOME",
        category: "Wakaf Operasional Kajian",
        amount: 2100000,
        donorPseudonym: "Muzakki-#C30E",
        description: "Dukungan konsumsi kajian pekanan mahasiswa",
        occurredAt: new Date("2026-12-05T16:40:00+07:00"),
      },
      {
        type: "EXPENSE",
        category: "Penyaluran Bantuan Pendidikan",
        amount: 3000000,
        donorPseudonym: "Divisi Sosial DKM",
        description: "Penyaluran subsidi UKT darurat batch Desember (agregat)",
        occurredAt: new Date("2026-12-06T09:30:00+07:00"),
      },
      {
        type: "EXPENSE",
        category: "Operasional & Kebersihan Masjid",
        amount: 1150000,
        donorPseudonym: "Divisi Takmir",
        description: "Perawatan sound system ruang utama & perlengkapan wudhu",
        occurredAt: new Date("2026-12-07T08:15:00+07:00"),
      },
    ],
  });

  // 5. E2EE Consultations
  const c1Payload: ConsultationPayload = {
    subject: "Menjaga Kehormatan Keluarga & Tekanan Skripsi",
    category: "Konsultasi Jiwa & Keluarga",
    body: "Assalamu'alaikum Ustadz, saya mahasiswa tingkat akhir yang sedang menghadapi beban ekonomi keluarga sekaligus revisi tugas akhir. Bagaimana adab meminta pertolongan tanpa membuka aib keluarga secara terbuka?",
    sentAt: "2026-12-06T20:15:00+07:00",
  };
  const c1Enc = await encryptE2EEPayload(
    c1Payload,
    ustadzFarhan.publicKeyJwk!,
    mhsNaufal.publicKeyJwk!
  );
  const rootConsultation = await prisma.consultation.create({
    data: {
      senderId: mhsNaufal.id,
      ustadzId: ustadzFarhan.id,
      authorId: mhsNaufal.id,
      parentId: null,
      ciphertext: c1Enc.ciphertext,
      iv: c1Enc.iv,
      wrappedKeyForSender: c1Enc.wrappedKeyForSender,
      wrappedKeyForUstadz: c1Enc.wrappedKeyForRecipient,
    },
  });

  const c1ReplyPayload: ConsultationPayload = {
    subject: "Re: Menjaga Kehormatan Keluarga & Tekanan Skripsi",
    category: "Tanggapan Konselor",
    body: "Wa'alaikumussalam warahmatullah. Semoga Allah lapangkan urusan ananda. Dalam Islam menjaga izzah keluarga termasuk Hifz al-Irdh yang mulia. Silakan manfaatkan saluran Ajukan Bantuan DKM agar kebutuhan pokok terbantu secara tertutup, dan mari jadwalkan bimbingan doa serta ketenangan hati.",
    sentAt: "2026-12-06T21:05:00+07:00",
  };
  const c1ReplyEnc = await encryptE2EEPayload(
    c1ReplyPayload,
    ustadzFarhan.publicKeyJwk!,
    mhsNaufal.publicKeyJwk!
  );
  await prisma.consultation.create({
    data: {
      senderId: mhsNaufal.id,
      ustadzId: ustadzFarhan.id,
      authorId: ustadzFarhan.id,
      parentId: rootConsultation.id,
      ciphertext: c1ReplyEnc.ciphertext,
      iv: c1ReplyEnc.iv,
      wrappedKeyForSender: c1ReplyEnc.wrappedKeyForSender,
      wrappedKeyForUstadz: c1ReplyEnc.wrappedKeyForRecipient,
    },
  });

  // Secondary consultation isolated to ustadz_ridwan
  const c2Payload: ConsultationPayload = {
    subject: "Pertanyaan Fiqih Zakat Beasiswa Kampus",
    category: "Fiqih Ibadah & Muamalah",
    body: "Assalamu'alaikum Ustadz, bagaimana hukum penyaluran zakat mal untuk membantu mahasiswa perantau yang tertunggak biaya kuliah?",
    sentAt: "2026-12-07T09:10:00+07:00",
  };
  const c2Enc = await encryptE2EEPayload(
    c2Payload,
    ustadzRidwan.publicKeyJwk!,
    mhsAisyah.publicKeyJwk!
  );
  await prisma.consultation.create({
    data: {
      senderId: mhsAisyah.id,
      ustadzId: ustadzRidwan.id,
      authorId: mhsAisyah.id,
      parentId: null,
      ciphertext: c2Enc.ciphertext,
      iv: c2Enc.iv,
      wrappedKeyForSender: c2Enc.wrappedKeyForSender,
      wrappedKeyForUstadz: c2Enc.wrappedKeyForRecipient,
    },
  });

  // 6. E2EE Social Assistance Applications
  const a1Payload: AssistancePayload = {
    programType: "Subsidi UKT Darurat Mahasiswa",
    academicContext: "Fakultas Sains & Teknologi — Semester 7",
    requestedAmount: 1750000,
    urgencyReason:
      "Orang tua mengalami penurunan usaha mendadak bulan ini sehingga membutuhkan keringanan pelunasan daftar ulang semester agar tidak cuti kuliah.",
    disbursementChannel: "Rekening Syariah Kampus (verifikasi tertutup saat luring)",
    submittedAt: "2026-12-06T14:20:00+07:00",
  };
  const a1Enc = await encryptE2EEPayload(
    a1Payload,
    dkmSosial.publicKeyJwk!,
    mhsNaufal.publicKeyJwk!
  );
  const assistance1 = await prisma.socialAssistance.create({
    data: {
      applicantId: mhsNaufal.id,
      assignedDkmId: dkmSosial.id,
      ciphertext: a1Enc.ciphertext,
      iv: a1Enc.iv,
      wrappedKeyForApplicant: a1Enc.wrappedKeyForSender,
      wrappedKeyForDkm: a1Enc.wrappedKeyForRecipient,
      status: "UNDER_REVIEW",
    },
  });

  const a2Payload: AssistancePayload = {
    programType: "Bantuan Biaya Asrama & Kitab Kuliah",
    academicContext: "Fakultas Ushuluddin — Semester 5",
    requestedAmount: 900000,
    urgencyReason:
      "Pengajuan bantuan biaya asrama semester ganjil karena keterlambatan kiriman keluarga.",
    disbursementChannel: "Penyerahan langsung di Sekretariat DKM",
    submittedAt: "2026-12-07T10:00:00+07:00",
  };
  const a2Enc = await encryptE2EEPayload(
    a2Payload,
    dkmSosial.publicKeyJwk!,
    mhsAisyah.publicKeyJwk!
  );
  const assistance2 = await prisma.socialAssistance.create({
    data: {
      applicantId: mhsAisyah.id,
      assignedDkmId: dkmSosial.id,
      ciphertext: a2Enc.ciphertext,
      iv: a2Enc.iv,
      wrappedKeyForApplicant: a2Enc.wrappedKeyForSender,
      wrappedKeyForDkm: a2Enc.wrappedKeyForRecipient,
      status: "SUBMITTED",
    },
  });

  // 7. Masjid Ikomah Editorial Articles (4 initial items)
  const seededArticles = [
    {
      slug: "sejarah-masjid-ikomah-dari-masjid-al-ghanam-hingga-pusat-ibadah-kampus-1-uin-bandung",
      title:
        "Sejarah Masjid Ikomah: Dari Masjid Al-Ghanam hingga Pusat Ibadah Kampus 1 UIN Bandung",
      category: "Berita Masjid",
      excerpt:
        "Mengulas perjalanan historis Masjid Ikomah di Kampus 1 UIN Sunan Gunung Djati Bandung—mulai dari Masjid Al-Ghanam, kepindahan tahun 1968 ke Cibiru, hingga dukungan Ikatan Orang Tua Mahasiswa.",
      content:
        "Masjid Ikomah yang berdiri megah di jantung Kampus 1 UIN Sunan Gunung Djati Bandung (Cibiru) menyimpan sejarah panjang yang tidak terpisahkan dari perjalanan perguruan tinggi Islam di Jawa Barat.\n\nPada masa awalnya, masjid kampus ini dikenal dengan nama Masjid Al-Ghanam. Penamaan tersebut lahir dari kondisi lingkungan sekitar pada masa lampau, ketika area di depan masjid masih dipenuhi ternak domba (al-ghanam) milik warga sekitar.\n\nTitik penting berikutnya terjadi pada tahun 1968, saat kampus—yang kala itu masih berstatus IAIN Sunan Gunung Djati—berpindah lokasi dari kawasan Tangkuban Parahu menuju Cibiru. Bangunan masjid yang tersedia saat itu masih sangat sederhana untuk menampung kebutuhan salat berjamaah sivitas akademika.\n\nSeiring bertambahnya jumlah mahasiswa, renovasi dan perluasan masjid mendapat dorongan kuat melalui kontribusi para orang tua mahasiswa yang tergabung dalam wadah Ikatan Orang Tua Mahasiswa (Ikomah). Sebagai bentuk penghormatan atas amal jariyah dan gotong royong tersebut, nama masjid diabadikan menjadi Masjid Ikomah.\n\nKini, Masjid Ikomah tidak hanya berfungsi sebagai ruang salat berjamaah lima waktu, tetapi juga pusat pembinaan karakter, kajian tematik mahasiswa, konsultasi keagamaan yang amanah, serta kegiatan dakwah kampus.\n\nReferensi sejarah: Dakwahpos.com (2023) — http://www.dakwahpos.com/2023/12/masjid-ikomah-uin-bandung-awalnya.html",
      authorLabel: "Redaksi DKM Ikomah",
      publishedAt: new Date("2026-12-11T08:00:00+07:00"),
      isPublished: true,
      createdById: takmirIqomah.id,
    },
    {
      slug: "jadwal-kajian-rutin-bada-ashar-dan-persiapan-kegiatan-pekan-ini-masjid-ikomah",
      title:
        "Jadwal Kajian Rutin Ba'da Ashar & Persiapan Kegiatan Pekan Ini di Masjid Ikomah",
      category: "Kajian & Dakwah",
      excerpt:
        "Rangkaian kajian tafsir tematik, fiqih muamalah mahasiswa, serta pembinaan karakter islami kembali digelar pekan ini di Ruang Utama dan Aula Lt. 2 Masjid Ikomah.",
      content:
        "Memasuki pekan kedua Desember, Divisi Takmir Masjid Ikomah UIN Sunan Gunung Djati Bandung kembali membuka pendaftaran peserta kajian rutin bagi mahasiswa, dosen, tenaga kependidikan, serta masyarakat sekitar Cibiru.\n\nKegiatan kajian ba'da Ashar akan membahas tema-tema kontekstual mahasiswa, antara lain etika bermuamalah digital, keseimbangan studi dan kesehatan mental (hifz al-nafs dan hifz al-'aql), serta literasi keuangan syariah di lingkungan kampus.\n\nMelalui sistem SisiMasjid, mahasiswa dapat mendaftarkan kehadiran secara cepat tanpa mengisi formulir identitas sensitif seperti NIM, NIK, maupun nomor telepon. Takmir hanya mencatat jumlah pendaftar secara agregat guna menyiapkan kapasitas ruang utama, kebersihan karpet, serta konsumsi buka puasa sunnah dan kudapan kajian.\n\nJamaah yang berhalangan hadir langsung tetap dapat mengikuti ringkasan materi yang diperbarui secara berkala pada papan pengumuman Masjid Ikomah dan halaman Berita & Artikel.",
      authorLabel: "Divisi Takmir Ikomah",
      publishedAt: new Date("2026-12-10T14:30:00+07:00"),
      isPublished: true,
      createdById: takmirIqomah.id,
    },
    {
      slug: "menjaga-amanah-digital-dan-menjauhi-tajassus-di-era-media-sosial",
      title:
        "Menjaga Amanah Digital dan Menjauhi Tajassus di Era Media Sosial",
      category: "Etika Digital",
      excerpt:
        "Refleksi QS. An-Nisa: 58 dan QS. Al-Hujurat: 12 tentang pentingnya menjaga kerahasiaan data sesama muslim serta bagaimana SisiMasjid melindungi privasi jamaah.",
      content:
        "Di era layanan serba digital, sering kali pengguna diminta menyerahkan data pribadi secara berlebihan meski hanya untuk keperluan sederhana seperti mendaftar kajian atau berkonsultasi.\n\nIslam memandang kehormatan dan privasi individu (hifz al-irdh) sebagai amanah besar. Allah SWT memerintahkan umat-Nya untuk menunaikan amanah kepada yang berhak (QS. An-Nisa: 58) serta melarang keras perilaku tajassus—mencari-cari kesalahan dan mengintip urusan pribadi orang lain (QS. Al-Hujurat: 12).\n\nBerangkat dari nilai tersebut, SisiMasjid Masjid Ikomah merancang sistem dengan prinsip Privacy-First dan Zero-Knowledge: pertanyaan konsultasi pribadi diacak otomatis sejak dari peramban pengguna sebelum dikirim ke server, sehingga hanya pengirim dan ustadz pembina tujuan yang dapat membacanya.\n\nPengurus Admin IT maupun pengurus divisi lain tetap terpisah kewenangannya. Semoga ikhtiar teknologi yang amanah ini menumbuhkan rasa tenang bagi mahasiswa dan jamaah untuk semakin dekat dengan masjid kampus.",
      authorLabel: "Ustadz Pembina Ikomah",
      publishedAt: new Date("2026-12-09T09:15:00+07:00"),
      isPublished: true,
      createdById: takmirIqomah.id,
    },
    {
      slug: "kolaborasi-ukm-keagamaan-mahasiswa-uin-bandung-makmurkan-masjid-ikomah",
      title:
        "Kolaborasi UKM Keagamaan Mahasiswa UIN Bandung Makmurkan Masjid Ikomah",
      category: "Kegiatan Mahasiswa",
      excerpt:
        "Sinergi unit kegiatan mahasiswa kerohanian bersama DKM Ikomah menyelenggarakan kerja bakti, klinik tahsin Al-Qur'an, dan penyaluran solidaritas mahasiswa.",
      content:
        "Berbagai Unit Kegiatan Mahasiswa (UKM) keagamaan di lingkungan Kampus 1 UIN Sunan Gunung Djati Bandung berkolaborasi bersama pengurus DKM dalam program memakmurkan Masjid Ikomah sepanjang semester berjalan.\n\nAgenda kolaboratif mencakup gerakan Jumat Bersih di serambi barat, halaqah tahsin Al-Qur'an bagi mahasiswa baru setiap Selasa dan Kamis sore, hingga pengelolaan posko solidaritas untuk membantu mahasiswa perantau yang membutuhkan dukungan biaya studi mendesak.\n\nSeluruh proses koordinasi tetap menjunjung tinggi adab menjaga marwah penerima manfaat. Pengajuan dukungan disalurkan melalui sistem tertutup kepada Divisi Sosial DKM tanpa membuka daftar nama mahasiswa ke ruang publik.\n\nDKM Ikomah mengundang komunitas mahasiswa lainnya untuk turut meramaikan kegiatan positif yang membangun keilmuan, kepedulian sosial, dan ukhuwah Islamiyah di kampus.",
      authorLabel: "Redaksi DKM Ikomah",
      publishedAt: new Date("2026-12-07T11:00:00+07:00"),
      isPublished: true,
      createdById: takmirIqomah.id,
    },
  ];

  await prisma.article.createMany({ data: seededArticles });

  // 8. Hash-Chained Immutable Audit Logs
  const initialEvents = [
    {
      targetUserId: null,
      actorId: adminIqomah.id,
      actorRole: adminIqomah.role,
      actorAlias: adminIqomah.alias,
      action: "SYSTEM_INITIALIZED",
      resourceType: "SYSTEM",
      resourceId: "sisimasjid-iqomah-init",
      detail: "Inisialisasi basis data layanan Masjid Ikomah — UIN SGD Bandung",
    },
    {
      targetUserId: mhsNaufal.id,
      actorId: mhsNaufal.id,
      actorRole: mhsNaufal.role,
      actorAlias: mhsNaufal.alias,
      action: "CREATE_CONSULTATION",
      resourceType: "CONSULTATION",
      resourceId: rootConsultation.id,
      detail: "Pengiriman konsultasi terenkripsi E2EE ke ustadz_farhan",
    },
    {
      targetUserId: mhsNaufal.id,
      actorId: mhsNaufal.id,
      actorRole: mhsNaufal.role,
      actorAlias: mhsNaufal.alias,
      action: "CREATE_ASSISTANCE",
      resourceType: "SOCIAL_ASSISTANCE",
      resourceId: assistance1.id,
      detail: "Pengajuan berkas bantuan sosial E2EE ke dkm_sosial",
    },
    {
      targetUserId: mhsNaufal.id,
      actorId: dkmSosial.id,
      actorRole: dkmSosial.role,
      actorAlias: dkmSosial.alias,
      action: "READ_ASSISTANCE_FILE",
      resourceType: "SOCIAL_ASSISTANCE",
      resourceId: assistance1.id,
      detail:
        "Divisi Sosial DKM membuka berkas bantuan sosial terenkripsi milik mhs_naufal",
    },
    {
      targetUserId: mhsAisyah.id,
      actorId: mhsAisyah.id,
      actorRole: mhsAisyah.role,
      actorAlias: mhsAisyah.alias,
      action: "CREATE_ASSISTANCE",
      resourceType: "SOCIAL_ASSISTANCE",
      resourceId: assistance2.id,
      detail: "Pengajuan berkas bantuan sosial E2EE ke dkm_sosial",
    },
  ];

  let prevHash = GENESIS_HASH;
  const baseTime = Date.now() - initialEvents.length * 60_000;

  for (let i = 0; i < initialEvents.length; i++) {
    const ev = initialEvents[i];
    const sequence = i + 1;
    const timestamp = new Date(baseTime + i * 60_000);
    const entryHash = computeAuditHash({
      sequence,
      targetUserId: ev.targetUserId,
      actorId: ev.actorId,
      actorRole: ev.actorRole,
      actorAlias: ev.actorAlias,
      action: ev.action,
      resourceType: ev.resourceType,
      resourceId: ev.resourceId,
      detail: ev.detail,
      timestampISO: timestamp.toISOString(),
      prevHash,
    });

    await prisma.auditLog.create({
      data: {
        sequence,
        targetUserId: ev.targetUserId,
        actorId: ev.actorId,
        actorRole: ev.actorRole,
        actorAlias: ev.actorAlias,
        action: ev.action,
        resourceType: ev.resourceType,
        resourceId: ev.resourceId,
        detail: ev.detail,
        timestamp,
        prevHash,
        entryHash,
      },
    });
    prevHash = entryHash;
  }

  return {
    usersCreated: 7,
    kajiansCreated: 3,
    articlesCreated: seededArticles.length,
    kajianIds: [kajian1.id, kajian2.id, kajian3.id],
    takmirId: takmirIqomah.id,
  };
}
