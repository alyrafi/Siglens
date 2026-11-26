export type BisindoDomain = 'dasar' | 'kesehatan' | 'pendidikan' | 'publik';

export type BisindoMotionPattern =
  | 'wave'
  | 'forward_arc'
  | 'circle'
  | 'tap_pulse'
  | 'side_sweep'
  | 'vertical_lift'
  | 'dual_sync'
  | 'static_hold';

export const MOTION_LABELS: Record<BisindoMotionPattern, string> = {
  wave: 'Melambai',
  forward_arc: 'Ayun ke Depan',
  circle: 'Melingkar',
  tap_pulse: 'Ketuk Berulang',
  side_sweep: 'Geser Menyamping',
  vertical_lift: 'Angkat Vertikal',
  dual_sync: 'Sinkron 2 Tangan',
  static_hold: 'Tahan Statis',
};

export interface FingerPoseConfig {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
  hands: 1 | 2;
  pinch?: boolean;
  tiltRad?: number;
}

export interface YouTubeBisindoVideo {
  id: string;
  videoId: string;
  title: string;
  channel: string;
  url: string;
  domain: BisindoDomain;
  vocabCovered: string[];
  keypointSamplesCount: number;
  notes: string;
  loadedByDefault: boolean;
}

export interface BisindoSignItem {
  id: string;
  code: string;
  word: string;
  domain: BisindoDomain;
  poseInstruction: string;
  motionPattern: BisindoMotionPattern;
  motionInstruction: string;
  poseConfig: FingerPoseConfig;
  sourceDataset: string;
  youtubeVideoId: string;
  youtubeUrl: string;
}

export interface InternetDatasetSource {
  id: string;
  name: string;
  provider: string;
  url: string;
  modality: string;
  rawSize: string;
  vocabCoverage: string;
  domains: BisindoDomain[];
  keypointPackCount: number;
  description: string;
  loadedByDefault: boolean;
}

export const DOMAIN_LABELS: Record<BisindoDomain, string> = {
  dasar: 'Dasar',
  kesehatan: 'Kesehatan',
  pendidikan: 'Pendidikan',
  publik: 'Fasilitas Publik',
};

export interface PovScene {
  id: string;
  domain: BisindoDomain;
  label: string;
  location: string;
  imageUrl: string;
}

export const POV_SCENES: PovScene[] = [
  {
    id: 'clinic',
    domain: 'kesehatan',
    label: 'Layanan Kesehatan',
    location: 'Meja Registrasi & Poli Klinik',
    imageUrl: '/src/assets/images/pov_healthcare_clinic_1795661647610.jpg',
  },
  {
    id: 'classroom',
    domain: 'pendidikan',
    label: 'Lingkungan Pendidikan',
    location: 'Ruang Kelas & Diskusi Kampus',
    imageUrl: '/src/assets/images/pov_education_classroom_1795661648393.jpg',
  },
  {
    id: 'station',
    domain: 'publik',
    label: 'Fasilitas Publik',
    location: 'Loket Informasi & Stasiun Transit',
    imageUrl: '/src/assets/images/pov_public_station_1795661648056.jpg',
  },
];

/**
 * 21 Verified YouTube BISINDO Video Sources across 4 Public-Service Domains
 * (Strictly BISINDO — Indonesian Sign Language, curated from verified Indonesian Deaf
 * communities, universities, hospitals, and public-service agencies on YouTube).
 */
export const YOUTUBE_BISINDO_VIDEOS: YouTubeBisindoVideo[] = [
  // 1. DASAR (6 verified YouTube BISINDO videos)
  {
    id: 'yt-dasar-dilans-perkenalan',
    videoId: 'fgcQgKKpW4U',
    title: 'Belajar KATA PERKENALAN dalam Bahasa Isyarat Indonesia bersama DILANS! | Tutorial BISINDO #4',
    channel: 'DILANS Indonesia',
    url: 'https://www.youtube.com/watch?v=fgcQgKKpW4U',
    domain: 'dasar',
    vocabCovered: ['Halo, Permisi', 'Halo, Saya Tuli', 'Nama Saya'],
    keypointSamplesCount: 30,
    notes: 'Peragaan perkenalan diri, sapaan, dan identitas Tuli dalam BISINDO.',
    loadedByDefault: true,
  },
  {
    id: 'yt-dasar-sehari-hari',
    videoId: 'NaafQwd0XEY',
    title: 'Kalimat Sehari-hari dalam BISINDO Part 1',
    channel: 'Dan Hyuk',
    url: 'https://www.youtube.com/watch?v=NaafQwd0XEY',
    domain: 'dasar',
    vocabCovered: ['Saya Mengerti', 'Maaf, Saya Belum Paham', 'Halo, Permisi'],
    keypointSamplesCount: 30,
    notes: 'Kalimat percakapan harian BISINDO untuk komunikasi dua arah.',
    loadedByDefault: true,
  },
  {
    id: 'yt-dasar-4kata-ajaib',
    videoId: 'BQtY9_nYoH4',
    title: '4 Kata Ajaib Dalam Bahasa Isyarat (Maaf, Tolong, Terima Kasih, Permisi)',
    channel: 'Bunda Suci',
    url: 'https://www.youtube.com/shorts/BQtY9_nYoH4',
    domain: 'dasar',
    vocabCovered: ['Terima Kasih', 'Maaf, Mohon Bantu Saya', 'Halo, Permisi'],
    keypointSamplesCount: 25,
    notes: 'Empat kosakata etika komunikasi paling esensial dalam interaksi harian.',
    loadedByDefault: true,
  },
  {
    id: 'yt-dasar-tolong-maaf',
    videoId: 'yAXaeSnPQao',
    title: 'Bahasa Isyarat "Tolong", "Terimakasih", dan "Maaf"',
    channel: 'R A G MAGER',
    url: 'https://www.youtube.com/watch?v=yAXaeSnPQao',
    domain: 'dasar',
    vocabCovered: ['Terima Kasih', 'Maaf, Mohon Bantu Saya'],
    keypointSamplesCount: 25,
    notes: 'Fokus sudut depan untuk ekstraksi 21 titik kunci jari dan lintasan gerak tangan.',
    loadedByDefault: true,
  },
  {
    id: 'yt-dasar-dilans-abjad',
    videoId: 'BNLZqGRFoFQ',
    title: 'Belajar ABJAD dalam Bahasa Isyarat Indonesia bersama DILANS! | Tutorial BISINDO #1',
    channel: 'DILANS Indonesia',
    url: 'https://www.youtube.com/watch?v=BNLZqGRFoFQ',
    domain: 'dasar',
    vocabCovered: ['Abjad A–Z BISINDO', 'Ejaan Jari Nama'],
    keypointSamplesCount: 30,
    notes: 'Dasar bentuk tangan 1-tangan dan 2-tangan abjad BISINDO.',
    loadedByDefault: true,
  },
  {
    id: 'yt-dasar-hari-bbppks',
    videoId: 'sDWLmnua8cE',
    title: 'BISINDO (Bahasa Isyarat Indonesia) - Nama Hari',
    channel: 'BBPPKS BANDUNG',
    url: 'https://www.youtube.com/watch?v=sDWLmnua8cE',
    domain: 'dasar',
    vocabCovered: ['Senin–Minggu', 'Jadwal Harian'],
    keypointSamplesCount: 20,
    notes: 'Referensi resmi Balai Besar Pendidikan & Pelatihan Kesejahteraan Sosial.',
    loadedByDefault: true,
  },

  // 2. KESEHATAN (5 verified YouTube BISINDO videos)
  {
    id: 'yt-kes-penyakit-okke',
    videoId: 'daSJnKyjDq4',
    title: '"PENYAKIT" DALAM BAHASA ISYARAT #BISINDO',
    channel: 'Okke Hidayah Kahfi',
    url: 'https://www.youtube.com/watch?v=daSJnKyjDq4',
    domain: 'kesehatan',
    vocabCovered: ['Saya Sakit Demam', 'Kepala Saya Pusing', 'Kondisi Darurat Medis'],
    keypointSamplesCount: 35,
    notes: 'Kosakata keluhan gejala sakit dan penyakit umum dalam BISINDO.',
    loadedByDefault: true,
  },
  {
    id: 'yt-kes-obat-ugm',
    videoId: 'aJq96_y2Z9w',
    title: 'Video (BISINDO) Edukasi Terkait Penggolongan Obat',
    channel: 'Kanal Pengetahuan Farmasi UGM',
    url: 'https://www.youtube.com/watch?v=aJq96_y2Z9w',
    domain: 'kesehatan',
    vocabCovered: ['Tebus Resep Obat', 'Saya Punya Alergi Obat'],
    keypointSamplesCount: 30,
    notes: 'Edukasi farmasi resmi UGM menggunakan BISINDO untuk pasien Tuli.',
    loadedByDefault: true,
  },
  {
    id: 'yt-kes-nakes-rst',
    videoId: 'BQyKej0z_ck',
    title: 'Workshop Pengenalan Bahasa Isyarat Indonesia Tingkat Dasar Bagi Tenaga Kesehatan',
    channel: 'RST Soedjono Magelang',
    url: 'https://www.youtube.com/watch?v=BQyKej0z_ck',
    domain: 'kesehatan',
    vocabCovered: ['Ingin Periksa Dokter', 'Saya Sakit Demam', 'Kondisi Darurat Medis'],
    keypointSamplesCount: 30,
    notes: 'Pelatihan BISINDO rumah sakit untuk pendaftaran & pemeriksaan dokter.',
    loadedByDefault: true,
  },
  {
    id: 'yt-kes-penunjang-dki',
    videoId: 'eyoVbHMs4Cc',
    title: 'Video Pembelajaran Bahasa Isyarat Bagian 4: Penunjang Medik',
    channel: 'Puslatkesda DKI Jakarta',
    url: 'https://www.youtube.com/watch?v=eyoVbHMs4Cc',
    domain: 'kesehatan',
    vocabCovered: ['Ingin Periksa Dokter', 'Tebus Resep Obat', 'Laboratorium'],
    keypointSamplesCount: 25,
    notes: 'Modul pelatihan layanan kesehatan inklusif DKI Jakarta.',
    loadedByDefault: true,
  },
  {
    id: 'yt-kes-layanan-cilacap',
    videoId: 'tOJ33IJAYus',
    title: 'Pelatihan Bahasa Isyarat untuk Petugas Layanan Kesehatan Part 1',
    channel: 'Dinas Kearsipan & Perpustakaan Kab. Cilacap',
    url: 'https://www.youtube.com/watch?v=tOJ33IJAYus',
    domain: 'kesehatan',
    vocabCovered: ['Saya Punya Alergi Obat', 'Kepala Saya Pusing', 'Ingin Periksa Dokter'],
    keypointSamplesCount: 25,
    notes: 'Komunikasi petugas medis dan pasien Tuli di puskesmas/klinik.',
    loadedByDefault: true,
  },

  // 3. PENDIDIKAN (5 verified YouTube BISINDO videos)
  {
    id: 'yt-pend-pldub-kuliah',
    videoId: 'W45fNq8imdQ',
    title: 'Kosaisyarat Hari Ini: Aktivitas Kuliah #Bisindo #BahasaIsyarat',
    channel: 'PLD UB (Universitas Brawijaya)',
    url: 'https://www.youtube.com/watch?v=W45fNq8imdQ',
    domain: 'pendidikan',
    vocabCovered: ['Belajar Materi Kuliah', 'Saya Mengumpulkan Tugas', 'Ayo Diskusi Kelompok'],
    keypointSamplesCount: 35,
    notes: 'Kosakata aktivitas perkuliahan langsung dari Pusat Layanan Disabilitas UB.',
    loadedByDefault: true,
  },
  {
    id: 'yt-pend-labriset',
    videoId: 'CiQ6Xq1KcbY',
    title: 'Kelas Daring Bahasa Isyarat Indonesia (BISINDO) #1',
    channel: 'Laboratorium Riset Bahasa Isyarat',
    url: 'https://www.youtube.com/watch?v=CiQ6Xq1KcbY',
    domain: 'pendidikan',
    vocabCovered: ['Saya Ingin Bertanya', 'Belajar Materi Kuliah', 'Saya Mengerti'],
    keypointSamplesCount: 30,
    notes: 'Materi kelas daring resmi Laboratorium Riset Bahasa Isyarat.',
    loadedByDefault: true,
  },
  {
    id: 'yt-pend-uts-level1',
    videoId: '6vzuLlljHmQ',
    title: 'BAHASA ISYARAT (BISINDO - Level 1) - Ujian Tengah Semester',
    channel: 'YAP',
    url: 'https://www.youtube.com/watch?v=6vzuLlljHmQ',
    domain: 'pendidikan',
    vocabCovered: ['Kapan Jadwal Ujian?', 'Ayo Diskusi Kelompok'],
    keypointSamplesCount: 25,
    notes: 'Praktik dialog akademik BISINDO tingkat perguruan tinggi.',
    loadedByDefault: true,
  },
  {
    id: 'yt-pend-ujian-level1',
    videoId: 'HiROGeTOPi4',
    title: 'Ujian Pelatihan Bahasa Isyarat Level 1 #kelaslevel1 #bisindo',
    channel: 'Winda Sandra',
    url: 'https://www.youtube.com/watch?v=HiROGeTOPi4',
    domain: 'pendidikan',
    vocabCovered: ['Kapan Jadwal Ujian?', 'Saya Mengumpulkan Tugas'],
    keypointSamplesCount: 25,
    notes: 'Demonstrasi kosakata evaluasi & pelatihan BISINDO level 1.',
    loadedByDefault: true,
  },
  {
    id: 'yt-pend-kemendikdasmen',
    videoId: '_DoCS5kXJ7Y',
    title: 'Kelas Akhir Pekan - Kelas Belajar Bahasa Isyarat',
    channel: 'Cerdas Berkarakter Kemendikdasmen RI',
    url: 'https://www.youtube.com/watch?v=_DoCS5kXJ7Y',
    domain: 'pendidikan',
    vocabCovered: ['Pinjam Buku di Perpustakaan', 'Saya Ingin Bertanya'],
    keypointSamplesCount: 25,
    notes: 'Sesi edukasi bahasa isyarat inklusif dari Kemendikdasmen RI.',
    loadedByDefault: true,
  },

  // 4. FASILITAS PUBLIK (5 verified YouTube BISINDO videos)
  {
    id: 'yt-pub-tempat-umum',
    videoId: 'HQ8MmT0K4r0',
    title: 'Bahasa Isyarat Tempat-tempat Umum',
    channel: 'Humas Jateng',
    url: 'https://www.youtube.com/watch?v=HQ8MmT0K4r0',
    domain: 'publik',
    vocabCovered: ['Di Mana Lokasi Toilet?', 'Di Mana Loket Tiket?', 'Saya Ingin Daftar Layanan'],
    keypointSamplesCount: 35,
    notes: 'Kosakata fasilitas publik dan tempat umum untuk aksesibilitas warga Tuli.',
    loadedByDefault: true,
  },
  {
    id: 'yt-pub-transportasi-okke',
    videoId: 'lor4YdtK8tU',
    title: 'Belajar Bahasa Isyarat BISINDO #5 TRANSPORTASI',
    channel: 'Okke Hidayah Kahfi',
    url: 'https://www.youtube.com/watch?v=lor4YdtK8tU',
    domain: 'publik',
    vocabCovered: ['Di Mana Loket Tiket?', 'Berapa Harga Tiketnya?'],
    keypointSamplesCount: 30,
    notes: 'Gerakan BISINDO moda transportasi umum (kereta, bus, stasiun, tiket).',
    loadedByDefault: true,
  },
  {
    id: 'yt-pub-transportasi-nanik',
    videoId: 'l9c4cKKofjA',
    title: 'Nama-nama Alat Transportasi, Bahasa Isyarat BISINDO',
    channel: 'the nanik',
    url: 'https://www.youtube.com/watch?v=l9c4cKKofjA',
    domain: 'publik',
    vocabCovered: ['Berapa Harga Tiketnya?', 'Di Mana Loket Tiket?'],
    keypointSamplesCount: 25,
    notes: 'Variasi penutur BISINDO untuk istilah transportasi dan perjalanan.',
    loadedByDefault: true,
  },
  {
    id: 'yt-pub-bisik-jateng',
    videoId: 'wyx_21oBkMM',
    title: 'Webinar BISIK: Bahasa Isyarat Asik Untuk Pelayanan Publik',
    channel: 'Dinkesprov Jateng',
    url: 'https://www.youtube.com/watch?v=wyx_21oBkMM',
    domain: 'publik',
    vocabCovered: ['Ambil Nomor Antrean', 'Butuh Bantuan Petugas', 'Saya Ingin Daftar Layanan'],
    keypointSamplesCount: 30,
    notes: 'Panduan interaksi loket, nomor antrean, dan pendaftaran layanan publik.',
    loadedByDefault: true,
  },
  {
    id: 'yt-pub-bbpom-jakarta',
    videoId: 'HNXbPzlzSQk',
    title: 'BAHASA ISYARAT - PELAYANAN PUBLIK BBPOM DI JAKARTA Part 1 #Bisindo',
    channel: 'Balai Besar POM di Jakarta',
    url: 'https://www.youtube.com/shorts/HNXbPzlzSQk',
    domain: 'publik',
    vocabCovered: ['Ambil Nomor Antrean', 'Butuh Bantuan Petugas', 'Di Mana Lokasi Toilet?'],
    keypointSamplesCount: 25,
    notes: 'Video layanan publik BISINDO instansi pemerintah untuk aksesibilitas Tuli.',
    loadedByDefault: true,
  },
];

export const BISINDO_CATALOG: BisindoSignItem[] = [
  // 1. KOSAKATA DASAR (6)
  {
    id: 'dasar-halo',
    code: 'OPEN_5',
    word: 'Halo, Permisi',
    domain: 'dasar',
    poseInstruction: '5 jari terbuka menghadap depan',
    motionPattern: 'wave',
    motionInstruction: 'Lambaikan telapak tangan ke kanan–kiri setinggi bahu',
    poseConfig: { thumb: true, index: true, middle: true, ring: true, pinky: true, hands: 1, tiltRad: 0 },
    sourceDataset: 'YouTube · DILANS Indonesia',
    youtubeVideoId: 'fgcQgKKpW4U',
    youtubeUrl: 'https://www.youtube.com/watch?v=fgcQgKKpW4U',
  },
  {
    id: 'dasar-tuli',
    code: 'ILY',
    word: 'Halo, Saya Tuli',
    domain: 'dasar',
    poseInstruction: 'Jempol, telunjuk, dan kelingking terbuka',
    motionPattern: 'tap_pulse',
    motionInstruction: 'Ketukkan perlahan di samping telinga lalu arahkan ke dada',
    poseConfig: { thumb: true, index: true, middle: false, ring: false, pinky: true, hands: 1, tiltRad: -0.08 },
    sourceDataset: 'YouTube · DILANS Indonesia',
    youtubeVideoId: 'fgcQgKKpW4U',
    youtubeUrl: 'https://www.youtube.com/watch?v=fgcQgKKpW4U',
  },
  {
    id: 'dasar-terimakasih',
    code: 'THUMB_UP',
    word: 'Terima Kasih',
    domain: 'dasar',
    poseInstruction: 'Ibu jari terbuka ke atas, 4 jari mengepal',
    motionPattern: 'forward_arc',
    motionInstruction: 'Ayunkan tangan dari arah dagu melengkung ke depan lawan bicara',
    poseConfig: { thumb: true, index: false, middle: false, ring: false, pinky: false, hands: 1, tiltRad: 0.12 },
    sourceDataset: 'YouTube · Bunda Suci',
    youtubeVideoId: 'BQtY9_nYoH4',
    youtubeUrl: 'https://www.youtube.com/shorts/BQtY9_nYoH4',
  },
  {
    id: 'dasar-maaf',
    code: 'FIST',
    word: 'Maaf, Mohon Bantu Saya',
    domain: 'dasar',
    poseInstruction: 'Kepalan tangan penuh di depan dada',
    motionPattern: 'circle',
    motionInstruction: 'Putar tangan melingkar perlahan di depan dada searah jarum jam',
    poseConfig: { thumb: false, index: false, middle: false, ring: false, pinky: false, hands: 1, tiltRad: 0 },
    sourceDataset: 'YouTube · R A G MAGER',
    youtubeVideoId: 'yAXaeSnPQao',
    youtubeUrl: 'https://www.youtube.com/watch?v=yAXaeSnPQao',
  },
  {
    id: 'dasar-mengerti',
    code: 'OK_PINCH',
    word: 'Saya Mengerti',
    domain: 'dasar',
    poseInstruction: 'Ujung jempol & telunjuk menyatu (gestur OK)',
    motionPattern: 'forward_arc',
    motionInstruction: 'Gerakkan sedikit maju ke depan disertai anggukan singkat',
    poseConfig: { thumb: true, index: true, middle: true, ring: true, pinky: true, hands: 1, pinch: true, tiltRad: 0.05 },
    sourceDataset: 'YouTube · Dan Hyuk',
    youtubeVideoId: 'NaafQwd0XEY',
    youtubeUrl: 'https://www.youtube.com/watch?v=NaafQwd0XEY',
  },
  {
    id: 'dasar-tidak-paham',
    code: 'RING_PINKY',
    word: 'Maaf, Saya Belum Paham',
    domain: 'dasar',
    poseInstruction: 'Jari manis & kelingking terbuka, 3 jari lain dilipat',
    motionPattern: 'side_sweep',
    motionInstruction: 'Geser telapak menyamping kanan–kiri sebagai tanda belum paham',
    poseConfig: { thumb: false, index: false, middle: false, ring: true, pinky: true, hands: 1, tiltRad: -0.15 },
    sourceDataset: 'YouTube · Dan Hyuk',
    youtubeVideoId: 'NaafQwd0XEY',
    youtubeUrl: 'https://www.youtube.com/watch?v=NaafQwd0XEY',
  },

  // 2. BIDANG KESEHATAN (6)
  {
    id: 'kes-demam',
    code: 'FOUR_B',
    word: 'Saya Sakit Demam',
    domain: 'kesehatan',
    poseInstruction: '4 jari tegak rapat, ibu jari dilipat ke telapak',
    motionPattern: 'tap_pulse',
    motionInstruction: 'Tempelkan dan ketuk punggung jari perlahan ke arah dahi',
    poseConfig: { thumb: false, index: true, middle: true, ring: true, pinky: true, hands: 1, tiltRad: 0.04 },
    sourceDataset: 'YouTube · Okke Hidayah Kahfi',
    youtubeVideoId: 'daSJnKyjDq4',
    youtubeUrl: 'https://www.youtube.com/watch?v=daSJnKyjDq4',
  },
  {
    id: 'kes-pusing',
    code: 'ROCK_HORNS',
    word: 'Kepala Saya Pusing',
    domain: 'kesehatan',
    poseInstruction: 'Telunjuk dan kelingking terbuka',
    motionPattern: 'circle',
    motionInstruction: 'Putar jari melingkar kecil di samping pelipis kepala',
    poseConfig: { thumb: false, index: true, middle: false, ring: false, pinky: true, hands: 1, tiltRad: 0.1 },
    sourceDataset: 'YouTube · Okke Hidayah Kahfi',
    youtubeVideoId: 'daSJnKyjDq4',
    youtubeUrl: 'https://www.youtube.com/watch?v=daSJnKyjDq4',
  },
  {
    id: 'kes-dokter',
    code: 'PEACE_V',
    word: 'Ingin Periksa Dokter',
    domain: 'kesehatan',
    poseInstruction: '2 jari (telunjuk dan jari tengah) terbuka',
    motionPattern: 'tap_pulse',
    motionInstruction: 'Ketukkan ujung dua jari ke pergelangan nadi secara ritmis',
    poseConfig: { thumb: false, index: true, middle: true, ring: false, pinky: false, hands: 1, tiltRad: -0.05 },
    sourceDataset: 'YouTube · RST Soedjono Magelang',
    youtubeVideoId: 'BQyKej0z_ck',
    youtubeUrl: 'https://www.youtube.com/watch?v=BQyKej0z_ck',
  },
  {
    id: 'kes-obat',
    code: 'THREE_W',
    word: 'Tebus Resep Obat',
    domain: 'kesehatan',
    poseInstruction: '3 jari (telunjuk, tengah, manis) terbuka',
    motionPattern: 'circle',
    motionInstruction: 'Gerakkan memutar kecil di atas telapak seperti meracik obat',
    poseConfig: { thumb: false, index: true, middle: true, ring: true, pinky: false, hands: 1, tiltRad: 0 },
    sourceDataset: 'YouTube · Farmasi UGM',
    youtubeVideoId: 'aJq96_y2Z9w',
    youtubeUrl: 'https://www.youtube.com/watch?v=aJq96_y2Z9w',
  },
  {
    id: 'kes-darurat',
    code: 'TWO_HANDS_OPEN',
    word: 'Kondisi Darurat Medis',
    domain: 'kesehatan',
    poseInstruction: '2 tangan terbuka penuh menghadap kamera',
    motionPattern: 'dual_sync',
    motionInstruction: 'Ayunkan kedua telapak terbuka secara sinkron ke depan',
    poseConfig: { thumb: true, index: true, middle: true, ring: true, pinky: true, hands: 2, tiltRad: 0 },
    sourceDataset: 'YouTube · Puslatkesda DKI Jakarta',
    youtubeVideoId: 'eyoVbHMs4Cc',
    youtubeUrl: 'https://www.youtube.com/watch?v=eyoVbHMs4Cc',
  },
  {
    id: 'kes-alergi',
    code: 'MIDDLE_ONLY',
    word: 'Saya Punya Alergi Obat',
    domain: 'kesehatan',
    poseInstruction: 'Telunjuk, tengah, dan kelingking terbuka',
    motionPattern: 'side_sweep',
    motionInstruction: 'Geser jari menyamping menjauh dari lengan sebagai tanda reaksi alergi',
    poseConfig: { thumb: false, index: true, middle: true, ring: false, pinky: true, hands: 1, tiltRad: 0.08 },
    sourceDataset: 'YouTube · Farmasi UGM',
    youtubeVideoId: 'aJq96_y2Z9w',
    youtubeUrl: 'https://www.youtube.com/watch?v=aJq96_y2Z9w',
  },

  // 3. BIDANG PENDIDIKAN (6)
  {
    id: 'pend-bertanya',
    code: 'POINT_UP',
    word: 'Saya Ingin Bertanya',
    domain: 'pendidikan',
    poseInstruction: '1 jari telunjuk tegak ke atas',
    motionPattern: 'vertical_lift',
    motionInstruction: 'Angkat jari telunjuk lurus ke atas setinggi bahu lalu tahan',
    poseConfig: { thumb: false, index: true, middle: false, ring: false, pinky: false, hands: 1, tiltRad: 0 },
    sourceDataset: 'YouTube · Lab Riset Bahasa Isyarat',
    youtubeVideoId: 'CiQ6Xq1KcbY',
    youtubeUrl: 'https://www.youtube.com/watch?v=CiQ6Xq1KcbY',
  },
  {
    id: 'pend-belajar',
    code: 'L_SHAPE',
    word: 'Belajar Materi Kuliah',
    domain: 'pendidikan',
    poseInstruction: 'Ibu jari dan telunjuk membentuk huruf L',
    motionPattern: 'vertical_lift',
    motionInstruction: 'Tarik gerakan ke atas menuju dahi seperti menyerap ilmu',
    poseConfig: { thumb: true, index: true, middle: false, ring: false, pinky: false, hands: 1, tiltRad: 0.06 },
    sourceDataset: 'YouTube · PLD UB',
    youtubeVideoId: 'W45fNq8imdQ',
    youtubeUrl: 'https://www.youtube.com/watch?v=W45fNq8imdQ',
  },
  {
    id: 'pend-ujian',
    code: 'THREE_THUMB',
    word: 'Kapan Jadwal Ujian?',
    domain: 'pendidikan',
    poseInstruction: 'Jempol, telunjuk, dan jari tengah terbuka',
    motionPattern: 'tap_pulse',
    motionInstruction: 'Gerakkan tangan turun berulang seperti menulis lembar ujian',
    poseConfig: { thumb: true, index: true, middle: true, ring: false, pinky: false, hands: 1, tiltRad: -0.06 },
    sourceDataset: 'YouTube · Winda Sandra',
    youtubeVideoId: 'HiROGeTOPi4',
    youtubeUrl: 'https://www.youtube.com/watch?v=HiROGeTOPi4',
  },
  {
    id: 'pend-tugas',
    code: 'THUMB_INDEX_MIDDLE_RING',
    word: 'Saya Mengumpulkan Tugas',
    domain: 'pendidikan',
    poseInstruction: '4 jari (kecuali kelingking) terbuka',
    motionPattern: 'forward_arc',
    motionInstruction: 'Dorong tangan perlahan ke depan seolah menyerahkan berkas tugas',
    poseConfig: { thumb: true, index: true, middle: true, ring: true, pinky: false, hands: 1, tiltRad: 0.05 },
    sourceDataset: 'YouTube · PLD UB',
    youtubeVideoId: 'W45fNq8imdQ',
    youtubeUrl: 'https://www.youtube.com/watch?v=W45fNq8imdQ',
  },
  {
    id: 'pend-buku',
    code: 'TWO_HANDS_PEACE',
    word: 'Pinjam Buku di Perpustakaan',
    domain: 'pendidikan',
    poseInstruction: '2 tangan dengan telunjuk & jari tengah terbuka',
    motionPattern: 'dual_sync',
    motionInstruction: 'Buka kedua tangan ke samping secara simetris seperti membuka buku',
    poseConfig: { thumb: false, index: true, middle: true, ring: false, pinky: false, hands: 2, tiltRad: 0.04 },
    sourceDataset: 'YouTube · Kemendikdasmen RI',
    youtubeVideoId: '_DoCS5kXJ7Y',
    youtubeUrl: 'https://www.youtube.com/watch?v=_DoCS5kXJ7Y',
  },
  {
    id: 'pend-diskusi',
    code: 'THUMB_MIDDLE_RING_PINKY',
    word: 'Ayo Diskusi Kelompok',
    domain: 'pendidikan',
    poseInstruction: 'Telunjuk dilipat, 4 jari lainnya terbuka',
    motionPattern: 'circle',
    motionInstruction: 'Buat lingkaran horizontal ke depan sebagai tanda diskusi bersama',
    poseConfig: { thumb: true, index: false, middle: true, ring: true, pinky: true, hands: 1, tiltRad: -0.04 },
    sourceDataset: 'YouTube · YAP BISINDO',
    youtubeVideoId: '6vzuLlljHmQ',
    youtubeUrl: 'https://www.youtube.com/watch?v=6vzuLlljHmQ',
  },

  // 4. BIDANG FASILITAS PUBLIK (6)
  {
    id: 'pub-toilet',
    code: 'PINKY_I',
    word: 'Di Mana Lokasi Toilet?',
    domain: 'publik',
    poseInstruction: '1 jari kelingking tegak ke atas',
    motionPattern: 'wave',
    motionInstruction: 'Goyangkan jari kelingking ke kanan–kiri dengan cepat di depan dada',
    poseConfig: { thumb: false, index: false, middle: false, ring: false, pinky: true, hands: 1, tiltRad: 0 },
    sourceDataset: 'YouTube · Humas Jateng',
    youtubeVideoId: 'HQ8MmT0K4r0',
    youtubeUrl: 'https://www.youtube.com/watch?v=HQ8MmT0K4r0',
  },
  {
    id: 'pub-tiket',
    code: 'SHAKA_Y',
    word: 'Di Mana Loket Tiket?',
    domain: 'publik',
    poseInstruction: 'Ibu jari dan kelingking terbuka (gestur Y)',
    motionPattern: 'side_sweep',
    motionInstruction: 'Geser gestur ke samping kanan seperti menunjukkan arah loket',
    poseConfig: { thumb: true, index: false, middle: false, ring: false, pinky: true, hands: 1, tiltRad: 0.1 },
    sourceDataset: 'YouTube · Okke Hidayah Kahfi',
    youtubeVideoId: 'lor4YdtK8tU',
    youtubeUrl: 'https://www.youtube.com/watch?v=lor4YdtK8tU',
  },
  {
    id: 'pub-antrean',
    code: 'TWO_HANDS_FIST',
    word: 'Ambil Nomor Antrean',
    domain: 'publik',
    poseInstruction: '2 tangan mengepal sejajar di depan kamera',
    motionPattern: 'dual_sync',
    motionInstruction: 'Gerakkan dua tangan berbaris maju bergantian seperti barisan antrean',
    poseConfig: { thumb: false, index: false, middle: false, ring: false, pinky: false, hands: 2, tiltRad: 0 },
    sourceDataset: 'YouTube · Dinkesprov Jateng',
    youtubeVideoId: 'wyx_21oBkMM',
    youtubeUrl: 'https://www.youtube.com/watch?v=wyx_21oBkMM',
  },
  {
    id: 'pub-petugas',
    code: 'TWO_HANDS_POINT',
    word: 'Butuh Bantuan Petugas',
    domain: 'publik',
    poseInstruction: '2 tangan dengan masing-masing telunjuk ke atas',
    motionPattern: 'dual_sync',
    motionInstruction: 'Angkat kedua telunjuk serentak ke depan untuk memanggil petugas',
    poseConfig: { thumb: false, index: true, middle: false, ring: false, pinky: false, hands: 2, tiltRad: 0 },
    sourceDataset: 'YouTube · BBPOM Jakarta',
    youtubeVideoId: 'HNXbPzlzSQk',
    youtubeUrl: 'https://www.youtube.com/shorts/HNXbPzlzSQk',
  },
  {
    id: 'pub-harga',
    code: 'THUMB_MIDDLE',
    word: 'Berapa Harga Tiketnya?',
    domain: 'publik',
    poseInstruction: 'Jempol dan jari tengah terbuka',
    motionPattern: 'tap_pulse',
    motionInstruction: 'Ketukkan ibu jari dan jari tengah berulang seperti menghitung tarif',
    poseConfig: { thumb: true, index: false, middle: true, ring: false, pinky: false, hands: 1, tiltRad: 0.08 },
    sourceDataset: 'YouTube · the nanik',
    youtubeVideoId: 'l9c4cKKofjA',
    youtubeUrl: 'https://www.youtube.com/watch?v=l9c4cKKofjA',
  },
  {
    id: 'pub-daftar',
    code: 'INDEX_RING',
    word: 'Saya Ingin Daftar Layanan',
    domain: 'publik',
    poseInstruction: 'Telunjuk, jari manis, dan kelingking terbuka',
    motionPattern: 'forward_arc',
    motionInstruction: 'Gerakkan tangan melengkung maju ke meja pendaftaran',
    poseConfig: { thumb: false, index: true, middle: false, ring: true, pinky: true, hands: 1, tiltRad: -0.05 },
    sourceDataset: 'YouTube · Humas Jateng',
    youtubeVideoId: 'HQ8MmT0K4r0',
    youtubeUrl: 'https://www.youtube.com/watch?v=HQ8MmT0K4r0',
  },
];

export const INTERNET_DATASET_SOURCES: InternetDatasetSource[] = [
  {
    id: 'yt-pusbisindo-channel',
    name: 'Channel Resmi PUSBISINDO (YouTube)',
    provider: 'YouTube · @pusbisindo (Pusat Bahasa Isyarat Indonesia)',
    url: 'https://www.youtube.com/@pusbisindo',
    modality: 'Kanal Video Edukasi & Kamus BISINDO Resmi',
    rawSize: 'Ratusan video dokumentasi penutur asli Tuli Indonesia',
    vocabCoverage: 'Sapaan, tata bahasa BISINDO, layanan publik, dan kamus daerah',
    domains: ['dasar', 'kesehatan', 'pendidikan', 'publik'],
    keypointPackCount: 160,
    description:
      'Kanal YouTube resmi Pusat Bahasa Isyarat Indonesia sebagai rujukan utama validasi gerakan tangan BISINDO.',
    loadedByDefault: true,
  },
  {
    id: 'wl-bisindo',
    name: 'WL-BISINDO (Word-Level BISINDO)',
    provider: 'Kaggle & GitHub · AceKinnn/WL-BISINDO',
    url: 'https://github.com/AceKinnn/WL-BISINDO',
    modality: '1.600 Video RGB → Ekstraksi 21 Titik Tangan + Gerakan',
    rawSize: '32 kosakata · 5 penutur asli Tuli',
    vocabCoverage: 'Sapaan, Kata Tanya, Identitas Tuli, Belajar, Teman, Rumah',
    domains: ['dasar', 'pendidikan'],
    keypointPackCount: 160,
    description:
      'Dataset video terbuka kosakata BISINDO untuk pelengkap benchmark evaluasi model ADDIE.',
    loadedByDefault: true,
  },
  {
    id: 'github-kabsyahr-bisindo',
    name: 'BISINDO Hand Landmark Keypoints',
    provider: 'GitHub · kabsyahr/bisindo-sign-language-detection',
    url: 'https://github.com/kabsyahr/bisindo-sign-language-detection',
    modality: '832 Citra 1 & 2 Tangan → 42 & 84 Fitur Landmark',
    rawSize: '26 kelas abjad & isyarat dasar · Akurasi referensi 98,9%',
    vocabCoverage: 'Isyarat 1-tangan dan 2-tangan berbasis MediaPipe Hands + FCNN',
    domains: ['dasar', 'kesehatan', 'publik'],
    keypointPackCount: 160,
    description:
      'Korpus titik kunci tangan BISINDO berbasis MediaPipe Hands dengan dukungan deteksi simultan 1 dan 2 tangan.',
    loadedByDefault: true,
  },
];
