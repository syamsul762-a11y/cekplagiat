import type {
  AiSourceAttribution,
  AiSourceCandidate,
  AnalysisResult,
  LinguisticMetrics,
  PlagiarismSource,
  SentenceAnalysis,
  SentenceClassification,
  SourceCategory,
} from '../../src/types/analysis.ts';
import type { LiveReferenceDocument } from './liveCorpusSearch.ts';

interface ReferenceCorpusEntry {
  id: string;
  title: string;
  url: string;
  domain: string;
  sourceType: SourceCategory;
  keywords: string[];
  canonicalPhrases: string[];
}

const REFERENCE_CORPUS: ReferenceCorpusEntry[] = [
  {
    id: 'src-unesco-ai',
    title: 'Artificial Intelligence in Education: Challenges and Opportunities for Sustainable Development',
    url: 'https://unesdoc.unesco.org/ark:/48223/pf0000366994',
    domain: 'unesdoc.unesco.org',
    sourceType: 'Jurnal Akademik',
    keywords: [
      'kecerdasan',
      'buatan',
      'pendidikan',
      'pembelajaran',
      'algoritma',
      'adaptif',
      'kurikulum',
      'artificial',
      'intelligence',
      'education',
      'learning',
      'mahasiswa',
      'siswa',
      'teknologi',
    ],
    canonicalPhrases: [
      'kecerdasan buatan telah mengubah',
      'personalisasi pembelajaran',
      'artificial intelligence in education',
      'revolusi industri keempat',
      'transformasi digital di sektor pendidikan',
      'efisiensi proses belajar mengajar',
    ],
  },
  {
    id: 'src-garuda-riset',
    title: 'Transformasi Digital dan Etika Akademik di Era Otomasi Informasi',
    url: 'https://garuda.kemdikbud.go.id/documents/detail/3184920',
    domain: 'garuda.kemdikbud.go.id',
    sourceType: 'Jurnal Akademik',
    keywords: [
      'etika',
      'akademik',
      'plagiarisme',
      'penelitian',
      'ilmiah',
      'integritas',
      'sitasi',
      'literatur',
      'analisis',
      'metodologi',
      'data',
      'publikasi',
    ],
    canonicalPhrases: [
      'integritas akademik merupakan fondasi',
      'perkembangan teknologi informasi yang pesat',
      'dalam konteks penelitian ilmiah',
      'berdasarkan hasil analisis data',
      'secara signifikan mempengaruhi kualitas',
    ],
  },
  {
    id: 'src-kompas-tekno',
    title: 'Dampak Model Bahasa Besar terhadap Ekosistem Penulisan dan Literasi Digital',
    url: 'https://tekno.kompas.com/read/2025/04/18/literasi-digital-llm',
    domain: 'tekno.kompas.com',
    sourceType: 'Artikel Web',
    keywords: [
      'bahasa',
      'model',
      'generatif',
      'otomatis',
      'penulisan',
      'konten',
      'digital',
      'produktivitas',
      'algoritma',
      'teks',
      'komunikasi',
    ],
    canonicalPhrases: [
      'model bahasa besar mampu menghasilkan',
      'di era digital saat ini',
      'meningkatkan efisiensi dan produktivitas',
      'tantangan baru dalam verifikasi informasi',
    ],
  },
  {
    id: 'src-wikipedia-nlp',
    title: 'Pemrosesan Bahasa Alami — Definisi, Metode Statistik, dan Aplikasi Modern',
    url: 'https://id.wikipedia.org/wiki/Pemrosesan_bahasa_alami',
    domain: 'id.wikipedia.org',
    sourceType: 'Ensiklopedia',
    keywords: [
      'pemrosesan',
      'bahasa',
      'alami',
      'komputer',
      'linguistik',
      'statistik',
      'korpus',
      'semantik',
      'sintaksis',
      'natural',
      'language',
      'processing',
      'token',
    ],
    canonicalPhrases: [
      'cabang ilmu komputer dan kecerdasan buatan',
      'interaksi antara komputer dan bahasa manusia',
      'menganalisis struktur kalimat secara otomatis',
      'menggunakan pendekatan berbasis korpus',
    ],
  },
  {
    id: 'src-arxiv-survey',
    title: 'Evaluating Perplexity and Burstiness Signals in Neural Text Generation',
    url: 'https://arxiv.org/abs/2402.11842',
    domain: 'arxiv.org',
    sourceType: 'Repositori Publik',
    keywords: [
      'perplexity',
      'burstiness',
      'neural',
      'transformer',
      'detection',
      'probability',
      'distribution',
      'tokens',
      'variance',
      'statistical',
      'entropy',
      'climate',
      'change',
      'economic',
      'policy',
    ],
    canonicalPhrases: [
      'large language models exhibit lower perplexity',
      'rapidly evolving landscape of',
      'in conclusion it is important to note',
      'plays a crucial role in shaping',
      'significant impact on global',
    ],
  },
];

// Frasa transisi dan pola retorika formal yang sering muncul pada teks buatan AI (ID & EN)
const AI_FORMULAIC_MARKERS = [
  'selain itu',
  'lebih lanjut',
  'oleh karena itu',
  'di sisi lain',
  'penting untuk dicatat',
  'perlu dipahami bahwa',
  'secara keseluruhan',
  'dalam konteks ini',
  'sebagai kesimpulan',
  'dapat disimpulkan bahwa',
  'tidak dapat dipungkiri',
  'pada akhirnya',
  'dengan kata lain',
  'di era digital',
  'dalam dunia yang semakin',
  'memainkan peran penting',
  'memberikan dampak yang signifikan',
  'memiliki potensi besar untuk',
  'furthermore',
  'moreover',
  'in addition',
  'it is important to note',
  'in conclusion',
  'plays a crucial role',
  'on the other hand',
  'significantly impacts',
  'comprehensive approach',
  'delve into',
  'tapestry of',
  'multifaceted',
  'pivotal role',
];

// Penanda ekspresi personal/spontan manusia yang menaikkan variabilitas linguistik
const HUMAN_VOICE_MARKERS = [
  'menurut saya',
  'jujur',
  'ternyata',
  'anehnya',
  'kebetulan',
  'waktu itu',
  'pas saya',
  'agak',
  'banget',
  'sebenarnya',
  'entah mengapa',
  'sayangnya',
  'untungnya',
  'misalnya saja',
  'i think',
  'honestly',
  'surprisingly',
  'actually',
  'weirdly',
  'back when',
  'in my experience',
];

interface AiModelProfile {
  id: string;
  name: string;
  vendor: string;
  markers: string[];
}

const AI_MODEL_PROFILES: AiModelProfile[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT (Keluarga GPT)',
    vendor: 'OpenAI',
    markers: [
      'selain itu',
      'oleh karena itu',
      'penting untuk dicatat',
      'secara keseluruhan',
      'dapat disimpulkan bahwa',
      'di era digital',
      'dengan kata lain',
      'furthermore',
      'moreover',
      'in conclusion',
      'it is important to note',
      'delve into',
      'tapestry of',
      'pivotal role',
    ],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    vendor: 'Google',
    markers: [
      'di sisi lain',
      'dalam konteks ini',
      'memiliki potensi besar',
      'memberikan dampak yang signifikan',
      'memainkan peran penting',
      'pendekatan komprehensif',
      'berbagai faktor',
      'secara efektif',
      'in addition',
      'plays a crucial role',
      'comprehensive approach',
      'significantly impacts',
    ],
  },
  {
    id: 'claude',
    name: 'Claude',
    vendor: 'Anthropic',
    markers: [
      'perlu dipahami bahwa',
      'tidak dapat dipungkiri',
      'pada akhirnya',
      'namun demikian',
      'meskipun demikian',
      'pada dasarnya',
      'dalam praktiknya',
      'on the other hand',
      'multifaceted',
      'worth noting',
      'nuanced',
    ],
  },
  {
    id: 'open-weight',
    name: 'Llama / DeepSeek (Open-Weight)',
    vendor: 'Meta / Open-Source',
    markers: [
      'dalam dunia yang semakin',
      'perkembangan teknologi informasi',
      'dapat dilihat bahwa',
      'hal ini menunjukkan bahwa',
      'sebagai tambahan',
      'therefore it is clear',
      'as a result of this',
    ],
  },
];

function computeAiSourceAttribution(
  cleanText: string,
  sentences: SentenceAnalysis[],
  metrics: LinguisticMetrics,
  aiScore: number
): AiSourceAttribution {
  const lowerText = cleanText.toLowerCase();
  const hasStructuredLists = /(^|\n)\s*(\d+\.|[-•*])\s+/m.test(cleanText) || /:\s*\n/.test(cleanText);
  const hasColonLeadIns = (cleanText.match(/:\s+/g) ?? []).length >= 2;
  const hasFormalConclusion = /(secara keseluruhan|dapat disimpulkan|pada akhirnya|in conclusion|overall,)/i.test(cleanText);

  if (aiScore < 25) {
    return {
      isAiDetected: false,
      primaryEstimate: 'Tidak Terdeteksi Sumber AI Dominan',
      vendor: 'Penulis Manusia',
      confidence: 0,
      summary:
        'Struktur tulisan menunjukkan variasi ritme alami (burstiness memadai) dan gaya bahasa personal sehingga tidak mengarah pada generator AI tertentu.',
      candidates: [],
    };
  }

  const scoredCandidates = AI_MODEL_PROFILES.map((profile) => {
    let rawScore = 16;
    const matchedMarkers: string[] = [];

    for (const marker of profile.markers) {
      if (lowerText.includes(marker)) {
        rawScore += 16;
        if (matchedMarkers.length < 2) {
          matchedMarkers.push(`"${marker}"`);
        }
      }
    }

    const signals: string[] = [];
    if (matchedMarkers.length > 0) {
      signals.push(`Penanda diksi & transisi khas (${matchedMarkers.join(', ')})`);
    }

    if (profile.id === 'chatgpt') {
      if (hasFormalConclusion) {
        rawScore += 14;
        signals.push('Pola penutup rangkuman simetris');
      }
      if (metrics.avgSentenceLength >= 15 && metrics.avgSentenceLength <= 25 && metrics.burstinessIndex < 45) {
        rawScore += 12;
        signals.push(`Ritme kalimat seragam (${metrics.avgSentenceLength} kata/kalimat)`);
      }
    } else if (profile.id === 'gemini') {
      if (hasStructuredLists || hasColonLeadIns) {
        rawScore += 16;
        signals.push('Struktur eksplanatif dengan pemetaan poin/titik dua');
      }
      if (metrics.lexicalDiversity >= 50 && metrics.lexicalDiversity <= 82) {
        rawScore += 10;
        signals.push(`Keseimbangan kosakata informatif (${metrics.lexicalDiversity}%)`);
      }
    } else if (profile.id === 'claude') {
      if (metrics.avgSentenceLength >= 19) {
        rawScore += 14;
        signals.push(`Klausa analitis panjang (rata-rata ${metrics.avgSentenceLength} kata)`);
      }
      if (metrics.lexicalDiversity >= 65) {
        rawScore += 12;
        signals.push(`Keragaman leksikal tinggi (${metrics.lexicalDiversity}%)`);
      }
    } else if (profile.id === 'open-weight') {
      if (metrics.repetitionRate >= 6) {
        rawScore += 16;
        signals.push(`Pengulangan pola frasa terdeteksi (${metrics.repetitionRate}%)`);
      }
      if (metrics.burstinessIndex < 32) {
        rawScore += 10;
        signals.push(`Variabilitas panjang kalimat rendah (${metrics.burstinessIndex}/100)`);
      }
    }

    if (signals.length === 0) {
      signals.push(`Kesesuaian profil perplexity (${metrics.perplexityEstimate}) terhadap gaya ${profile.vendor}`);
    }

    // Variasi halus deterministik agar distribusi skor tidak identik
    const hashBias = stableHash(`${profile.id}:${cleanText.slice(0, 120)}`) % 7;
    return {
      profile,
      rawScore: rawScore + hashBias,
      signals: signals.slice(0, 3),
    };
  });

  const totalRaw = Math.max(
    1,
    scoredCandidates.reduce((sum, item) => sum + item.rawScore, 0)
  );

  const candidates: AiSourceCandidate[] = scoredCandidates
    .map((item) => ({
      id: item.profile.id,
      name: item.profile.name,
      vendor: item.profile.vendor,
      confidence: Math.max(5, Math.round((item.rawScore / totalRaw) * 100)),
      matchedSignals: item.signals,
    }))
    .sort((a, b) => b.confidence - a.confidence);

  // Pastikan jumlah persentase tepat 100%
  const sumConfidence = candidates.reduce((sum, c) => sum + c.confidence, 0);
  if (candidates.length > 0 && sumConfidence !== 100) {
    candidates[0].confidence = Math.max(1, candidates[0].confidence + (100 - sumConfidence));
  }

  const top = candidates[0];
  const aiSentenceCount = sentences.filter(
    (s) => s.classification === 'ai' || s.classification === 'both'
  ).length;

  return {
    isAiDetected: true,
    primaryEstimate: top.name,
    vendor: top.vendor,
    confidence: top.confidence,
    summary: `Dari ${aiSentenceCount} kalimat berpola AI (skor AI ${aiScore}%), gaya retorika, transisi antarkalimat, dan profil perplexity paling mendekati keluarga ${top.name} (${top.vendor}).`,
    candidates,
  };
}

function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  // Pisahkan berdasarkan tanda baca akhir kalimat atau jeda baris (umum pada PDF/DOCX)
  const rawSegments = normalized
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  // Gabungkan fragmen sangat pendek (< 3 kata) ke kalimat sebelumnya jika memungkinkan
  const merged: string[] = [];
  for (const segment of rawSegments) {
    const wordCount = tokenizeWords(segment).length;
    if (merged.length > 0 && wordCount < 3 && !/[.!?]$/.test(merged[merged.length - 1])) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${segment}`;
    } else {
      merged.push(segment);
    }
  }
  return merged;
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

function computeNgramRepetitions(words: string[]): number {
  if (words.length < 8) return 0;
  const trigrams = new Map<string, number>();
  for (let i = 0; i <= words.length - 3; i++) {
    const gram = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
    trigrams.set(gram, (trigrams.get(gram) ?? 0) + 1);
  }
  let repeatedOccurrences = 0;
  for (const count of trigrams.values()) {
    if (count > 1) {
      repeatedOccurrences += count - 1;
    }
  }
  const totalGrams = Math.max(1, words.length - 2);
  return Math.min(100, Math.round((repeatedOccurrences / totalGrams) * 320));
}

function computeSentenceMetrics(
  sentences: string[],
  allWords: string[]
): LinguisticMetrics {
  const sentenceLengths = sentences.map((s) => tokenizeWords(s).length);
  const sentenceCount = Math.max(1, sentences.length);
  const wordCount = allWords.length;
  const avgSentenceLength = wordCount / sentenceCount;

  // Hitung standar deviasi panjang kalimat (proksi burstiness)
  const variance =
    sentenceLengths.reduce((acc, len) => acc + Math.pow(len - avgSentenceLength, 2), 0) /
    sentenceCount;
  const stdDev = Math.sqrt(variance);
  const coeffOfVariation = avgSentenceLength > 0 ? stdDev / avgSentenceLength : 0;

  // Burstiness 0-100: kalimat manusia bervariasi tinggi (CoV ~0.45 - 0.85)
  const burstinessIndex = Math.max(
    8,
    Math.min(96, Math.round(coeffOfVariation * 130))
  );

  // Lexical diversity (Type-Token Ratio dengan koreksi panjang teks)
  const uniqueWords = new Set(allWords);
  const rawTtr = wordCount > 0 ? uniqueWords.size / Math.sqrt(wordCount * 2) : 0;
  const lexicalDiversity = Math.max(18, Math.min(95, Math.round(rawTtr * 85)));

  // Perplexity estimate (semakin tinggi variasi kata & kurang formulaik -> semakin tinggi)
  const repetitionRate = computeNgramRepetitions(allWords);
  const perplexityEstimate = Math.max(
    18,
    Math.min(140, Math.round(28 + lexicalDiversity * 0.65 + burstinessIndex * 0.35 - repetitionRate * 0.4))
  );

  return {
    wordCount,
    characterCount: sentences.join(' ').length,
    sentenceCount: sentences.length,
    avgSentenceLength: Number(avgSentenceLength.toFixed(1)),
    burstinessIndex,
    perplexityEstimate,
    lexicalDiversity,
    repetitionRate,
  };
}

function matchCorpusSource(
  sentenceLower: string,
  sentenceWords: string[]
): { entry: ReferenceCorpusEntry; score: number; matchedPhrase?: string } | null {
  let bestEntry: ReferenceCorpusEntry | null = null;
  let bestScore = 0;
  let matchedPhrase: string | undefined;

  for (const entry of REFERENCE_CORPUS) {
    let score = 0;
    let foundPhrase: string | undefined;

    for (const phrase of entry.canonicalPhrases) {
      if (sentenceLower.includes(phrase)) {
        score += 58;
        foundPhrase = phrase;
        break;
      }
    }

    let keywordHits = 0;
    for (const kw of entry.keywords) {
      if (sentenceWords.includes(kw)) {
        keywordHits += 1;
      }
    }

    if (keywordHits >= 2) {
      score += Math.min(42, keywordHits * 13);
    }

    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
      matchedPhrase = foundPhrase;
    }
  }

  if (!bestEntry || bestScore < 34) {
    return null;
  }

  return {
    entry: bestEntry,
    score: Math.min(96, bestScore),
    matchedPhrase,
  };
}

const MATCH_STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'pada', 'dalam', 'untuk', 'dengan', 'adalah',
  'ini', 'itu', 'atau', 'juga', 'oleh', 'sebagai', 'bahwa', 'tersebut', 'akan',
  'dapat', 'bisa', 'telah', 'sudah', 'karena', 'sehingga', 'namun', 'tetapi',
  'tidak', 'bukan', 'ada', 'secara', 'lebih', 'sangat', 'bagi', 'antara', 'saat',
  'the', 'and', 'of', 'to', 'in', 'a', 'is', 'that', 'for', 'it', 'as', 'was',
  'with', 'be', 'by', 'on', 'not', 'are', 'this', 'from', 'or', 'an', 'which',
]);

interface PreparedLiveDoc {
  doc: LiveReferenceDocument;
  words: string[];
  wordSet: Set<string>;
  trigrams: Set<string>;
  fourgrams: Set<string>;
}

function prepareLiveDocs(liveDocs: LiveReferenceDocument[]): PreparedLiveDoc[] {
  return liveDocs.map((doc) => {
    const words = tokenizeWords(doc.content);
    const wordSet = new Set(words.filter((w) => w.length >= 3 && !MATCH_STOPWORDS.has(w)));
    const trigrams = new Set<string>();
    const fourgrams = new Set<string>();

    for (let i = 0; i <= words.length - 3; i++) {
      trigrams.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
      if (i <= words.length - 4) {
        fourgrams.add(`${words[i]} ${words[i + 1]} ${words[i + 2]} ${words[i + 3]}`);
      }
    }

    return { doc, words, wordSet, trigrams, fourgrams };
  });
}

function matchLiveDocumentSource(
  sentenceWords: string[],
  preparedDocs: PreparedLiveDoc[]
): { entry: ReferenceCorpusEntry; score: number; snippetNote: string } | null {
  if (preparedDocs.length === 0 || sentenceWords.length < 5) return null;

  const contentWords = sentenceWords.filter(
    (w) => w.length >= 3 && !MATCH_STOPWORDS.has(w)
  );
  if (contentWords.length < 3) return null;

  let bestDoc: PreparedLiveDoc | null = null;
  let bestScore = 0;
  let bestMatchedPhrase: string | null = null;
  let bestOverlapCount = 0;

  for (const item of preparedDocs) {
    let fourGramHits = 0;
    let triGramHits = 0;
    let firstPhrase: string | null = null;

    for (let i = 0; i <= sentenceWords.length - 3; i++) {
      if (i <= sentenceWords.length - 4) {
        const quad = `${sentenceWords[i]} ${sentenceWords[i + 1]} ${sentenceWords[i + 2]} ${sentenceWords[i + 3]}`;
        if (item.fourgrams.has(quad)) {
          fourGramHits += 1;
          if (!firstPhrase) firstPhrase = quad;
        }
      }
      const tri = `${sentenceWords[i]} ${sentenceWords[i + 1]} ${sentenceWords[i + 2]}`;
      if (item.trigrams.has(tri)) {
        triGramHits += 1;
        if (!firstPhrase) firstPhrase = tri;
      }
    }

    let overlapCount = 0;
    const uniqueContent = new Set(contentWords);
    for (const cw of uniqueContent) {
      if (item.wordSet.has(cw)) {
        overlapCount += 1;
      }
    }
    const containmentRatio = overlapCount / Math.max(1, uniqueContent.size);

    // Hitung skor kemiripan gabungan (n-gram berurutan + tumpang tindih kata bermakna)
    let score = 0;
    if (fourGramHits >= 1) {
      score = Math.min(97, 58 + fourGramHits * 14 + Math.round(containmentRatio * 24));
    } else if (triGramHits >= 2) {
      score = Math.min(92, 46 + triGramHits * 10 + Math.round(containmentRatio * 24));
    } else if (triGramHits === 1 && overlapCount >= 3 && containmentRatio >= 0.35) {
      score = Math.min(82, 36 + Math.round(containmentRatio * 40));
    } else if (overlapCount >= 4 && containmentRatio >= 0.48) {
      score = Math.min(78, Math.round(containmentRatio * 74));
    }

    if (score > bestScore) {
      bestScore = score;
      bestDoc = item;
      bestMatchedPhrase = firstPhrase;
      bestOverlapCount = overlapCount;
    }
  }

  if (!bestDoc || bestScore < 36) return null;

  const entry: ReferenceCorpusEntry = {
    id: bestDoc.doc.id,
    title: bestDoc.doc.title,
    url: bestDoc.doc.url,
    domain: bestDoc.doc.domain,
    sourceType: bestDoc.doc.sourceType,
    keywords: [],
    canonicalPhrases: [],
  };

  const snippetNote = bestMatchedPhrase
    ? `Kecocokan urutan frasa "${bestMatchedPhrase}" ditemukan pada sumber "${bestDoc.doc.title}".`
    : `Kemiripan ${bestScore}% (${bestOverlapCount} kata kunci cocok) dengan konten pada "${bestDoc.doc.title}".`;

  return { entry, score: bestScore, snippetNote };
}

export function runMockAnalysisEngine(
  rawText: string,
  sensitivity: 'standard' | 'strict' = 'standard',
  externalAiOverride?: number,
  liveDocs: LiveReferenceDocument[] = []
): AnalysisResult {
  const cleanText = rawText.trim();
  const sentences = splitIntoSentences(cleanText);
  const allWords = tokenizeWords(cleanText);
  const metrics = computeSentenceMetrics(sentences, allWords);
  metrics.characterCount = cleanText.length;

  const preparedLiveDocs = prepareLiveDocs(liveDocs);
  const sensitivityBoost = sensitivity === 'strict' ? 8 : 0;

  // Hitung frekuensi trigram global untuk mendeteksi pengulangan internal (copy-paste berulang)
  const trigramCounts = new Map<string, number>();
  for (let i = 0; i <= allWords.length - 3; i++) {
    const tri = `${allWords[i]} ${allWords[i + 1]} ${allWords[i + 2]}`;
    trigramCounts.set(tri, (trigramCounts.get(tri) ?? 0) + 1);
  }

  // Hitung kesamaan panjang antar kalimat bertetangga
  const sentenceWordCounts = sentences.map((s) => tokenizeWords(s).length);

  const sourceMatchesMap = new Map<
    string,
    { entry: ReferenceCorpusEntry; matchedWords: number; snippets: string[]; maxScore: number }
  >();

  const analyzedSentences: SentenceAnalysis[] = sentences.map((sentence, idx) => {
    const lower = sentence.toLowerCase();
    const words = tokenizeWords(sentence);
    const wordCount = words.length;

    // 1. Analisis AI (perplexity & burstiness lokal)
    let aiSignal = 24;

    // Cek penanda transisi formal khas LLM
    let formulaicCount = 0;
    for (const marker of AI_FORMULAIC_MARKERS) {
      if (lower.includes(marker)) {
        formulaicCount += 1;
      }
    }
    aiSignal += Math.min(36, formulaicCount * 22);

    // Panjang kalimat berada di zona seragam LLM (15-28 kata)
    if (wordCount >= 14 && wordCount <= 30) {
      aiSignal += 14;
    } else if (wordCount <= 6 || wordCount >= 38) {
      aiSignal -= 12;
    }

    // Cek keseragaman dengan kalimat tetangga
    const prevLen = idx > 0 ? sentenceWordCounts[idx - 1] : wordCount;
    const nextLen = idx < sentenceWordCounts.length - 1 ? sentenceWordCounts[idx + 1] : wordCount;
    const localDiff = Math.abs(wordCount - prevLen) + Math.abs(wordCount - nextLen);
    if (sentences.length >= 3 && localDiff <= 6) {
      aiSignal += 14;
    } else if (localDiff >= 18) {
      aiSignal -= 10;
    }

    // Cek penanda suara personal manusia
    let humanMarkerHits = 0;
    for (const marker of HUMAN_VOICE_MARKERS) {
      if (lower.includes(marker)) {
        humanMarkerHits += 1;
      }
    }
    aiSignal -= humanMarkerHits * 20;

    // Tanda baca ekspresif (?, !, tanda kutip percakapan, atau angka spesifik non-generik)
    if (/[!?]/.test(sentence)) aiSignal -= 12;
    if (/\b(20\d{2}|19\d{2}|\d+[.,]\d+%?)\b/.test(sentence)) aiSignal -= 6;

    // Sedikit variasi deterministik berbasis isi kalimat agar skor realistis
    const hashMod = (stableHash(sentence) % 11) - 5;
    let aiProbability = Math.max(
      4,
      Math.min(97, Math.round(aiSignal + hashMod + (metrics.burstinessIndex < 35 ? 12 : -4) + sensitivityBoost))
    );

    if (typeof externalAiOverride === 'number') {
      aiProbability = Math.max(
        5,
        Math.min(97, Math.round(aiProbability * 0.55 + externalAiOverride * 0.45))
      );
    }

    const sentencePerplexity = Math.max(
      14,
      Math.min(130, Math.round(115 - aiProbability * 0.85 + humanMarkerHits * 14))
    );
    const sentenceBurstiness = Math.max(
      10,
      Math.min(95, Math.round(metrics.burstinessIndex * 0.7 + Math.min(30, localDiff * 2)))
    );

    // 2. Analisis Plagiarisme (pencocokan live web/jurnal + korpus referensi + duplikasi internal)
    const liveMatch = matchLiveDocumentSource(words, preparedLiveDocs);
    const corpusMatch = matchCorpusSource(lower, words);

    let plagiarismScore = 0;
    let matchedEntry: ReferenceCorpusEntry | undefined;
    let matchedSnippet: string | undefined;

    if (liveMatch && (!corpusMatch || liveMatch.score >= corpusMatch.score)) {
      plagiarismScore = Math.min(97, liveMatch.score + (sensitivity === 'strict' ? 6 : 0));
      matchedEntry = liveMatch.entry;
      matchedSnippet = liveMatch.snippetNote;
    } else if (corpusMatch && wordCount >= 5) {
      plagiarismScore = Math.min(96, corpusMatch.score + (sensitivity === 'strict' ? 6 : 0));
      matchedEntry = corpusMatch.entry;
      matchedSnippet = corpusMatch.matchedPhrase
        ? `Kecocokan frasa kunci "${corpusMatch.matchedPhrase}" terdeteksi pada struktur kalimat ini.`
        : `Tumpang tindih konsep dan urutan istilah utama sebesar ${plagiarismScore}% dengan dokumen referensi.`;
    } else {
      // Cek pengulangan internal trigram di dalam dokumen yang sama
      let repeatedTriCount = 0;
      for (let i = 0; i <= words.length - 3; i++) {
        const tri = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
        if ((trigramCounts.get(tri) ?? 0) > 1) {
          repeatedTriCount += 1;
        }
      }
      if (repeatedTriCount >= 3 && wordCount >= 8) {
        plagiarismScore = Math.min(78, 38 + repeatedTriCount * 9);
        matchedSnippet =
          'Terdeteksi pengulangan struktur frasa identik berulang di dalam dokumen tanpa parafrasa.';
      }
    }

    if (matchedEntry && plagiarismScore >= 36) {
      const existing = sourceMatchesMap.get(matchedEntry.id);
      if (existing) {
        existing.matchedWords += Math.max(4, Math.round(wordCount * (plagiarismScore / 100)));
        existing.snippets.push(sentence);
        existing.maxScore = Math.max(existing.maxScore, plagiarismScore);
      } else {
        sourceMatchesMap.set(matchedEntry.id, {
          entry: matchedEntry,
          matchedWords: Math.max(4, Math.round(wordCount * (plagiarismScore / 100))),
          snippets: [sentence],
          maxScore: plagiarismScore,
        });
      }
    }

    // 3. Klasifikasi final kalimat
    const plagiarismThreshold = sensitivity === 'strict' ? 35 : 40;
    const aiThreshold = sensitivity === 'strict' ? 56 : 62;

    const isPlagiarized = plagiarismScore >= plagiarismThreshold;
    const isAi = aiProbability >= aiThreshold;

    let classification: SentenceClassification = 'human';
    let reason =
      'Struktur kalimat memiliki variasi ritme alami dan pemilihan diksi yang beragam.';

    if (isPlagiarized && isAi) {
      classification = 'both';
      reason =
        'Terdeteksi kemiripan tinggi dengan sumber eksternal sekaligus pola sintaksis seragam khas model AI.';
    } else if (isPlagiarized) {
      classification = 'plagiarism';
      reason =
        matchedSnippet ??
        'Frasa dan susunan kata pada kalimat ini cocok dengan referensi publik yang terindeks.';
    } else if (isAi) {
      classification = 'ai';
      reason =
        formulaicCount > 0
          ? 'Menggunakan penghubung transisi formal khas generasi AI dengan perplexity rendah.'
          : 'Panjang kalimat seragam dengan prediktabilitas tinggi dan variasi ritme (burstiness) rendah.';
    }

    return {
      id: `sent-${idx + 1}`,
      index: idx,
      text: sentence,
      wordCount,
      plagiarismScore,
      aiProbability,
      perplexityScore: sentencePerplexity,
      burstinessScore: sentenceBurstiness,
      classification,
      matchedSourceId: isPlagiarized ? matchedEntry?.id : undefined,
      matchedUrl: isPlagiarized ? matchedEntry?.url : undefined,
      matchedTitle: isPlagiarized ? matchedEntry?.title : undefined,
      matchedSnippet: isPlagiarized ? matchedSnippet : undefined,
      reason,
    };
  });

  // Agregasi skor dokumen berbasis bobot jumlah kata
  const totalWords = Math.max(
    1,
    analyzedSentences.reduce((sum, s) => sum + s.wordCount, 0)
  );

  const weightedAi =
    analyzedSentences.reduce((sum, s) => sum + s.aiProbability * s.wordCount, 0) /
    totalWords;

  const plagiarizedWordTotal = analyzedSentences.reduce(
    (sum, s) =>
      s.classification === 'plagiarism' || s.classification === 'both'
        ? sum + Math.round(s.wordCount * (s.plagiarismScore / 100))
        : sum,
    0
  );

  const aiScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        typeof externalAiOverride === 'number'
          ? weightedAi * 0.6 + externalAiOverride * 0.4
          : weightedAi
      )
    )
  );
  const plagiarismScore = Math.max(
    0,
    Math.min(100, Math.round((plagiarizedWordTotal / totalWords) * 100))
  );

  const sources: PlagiarismSource[] = Array.from(sourceMatchesMap.values())
    .map((item) => ({
      id: item.entry.id,
      title: item.entry.title,
      url: item.entry.url,
      domain: item.entry.domain,
      matchPercentage: Math.max(
        1,
        Math.min(100, Math.round((item.matchedWords / totalWords) * 100))
      ),
      matchedWords: item.matchedWords,
      snippet: item.snippets[0].slice(0, 180) + (item.snippets[0].length > 180 ? '...' : ''),
      sourceType: item.entry.sourceType,
    }))
    .sort((a, b) => b.matchPercentage - a.matchPercentage);

  // Bangun verdict & ringkasan profesional berbahasa Indonesia
  let verdict = 'Dokumen Dominan Orisinal & Ditulis Manusia';
  if (plagiarismScore >= 25 && aiScore >= 60) {
    verdict = 'Indikasi Tinggi Konten AI & Plagiarisme Signifikan';
  } else if (plagiarismScore >= 25) {
    verdict = 'Terdeteksi Kemiripan Eksternal Signifikan';
  } else if (aiScore >= 65) {
    verdict = 'Indikasi Kuat Dihasilkan oleh AI';
  } else if (aiScore >= 40 || plagiarismScore >= 10) {
    verdict = 'Teks Campuran (Sebagian Terindikasi AI / Kemiripan)';
  }

  const flaggedAiCount = analyzedSentences.filter(
    (s) => s.classification === 'ai' || s.classification === 'both'
  ).length;
  const flaggedPlagCount = analyzedSentences.filter(
    (s) => s.classification === 'plagiarism' || s.classification === 'both'
  ).length;

  const summary = `Dari ${analyzedSentences.length} kalimat (${metrics.wordCount} kata) yang dipindai, ditemukan ${flaggedPlagCount} kalimat dengan indikasi kemiripan sumber eksternal dan ${flaggedAiCount} kalimat berpola sintaksis AI. Nilai burstiness dokumen berada di ${metrics.burstinessIndex}/100 dengan keragaman leksikal ${metrics.lexicalDiversity}%.`;

  const aiSourceAttribution = computeAiSourceAttribution(
    cleanText,
    analyzedSentences,
    metrics,
    aiScore
  );

  if (aiSourceAttribution.isAiDetected) {
    for (const sentence of analyzedSentences) {
      if (sentence.classification === 'ai' || sentence.classification === 'both') {
        const lowerSentence = sentence.text.toLowerCase();
        let bestSentenceModel = aiSourceAttribution.primaryEstimate;
        let bestHits = 0;

        for (const profile of AI_MODEL_PROFILES) {
          let hits = 0;
          for (const marker of profile.markers) {
            if (lowerSentence.includes(marker)) hits += 1;
          }
          if (hits > bestHits) {
            bestHits = hits;
            bestSentenceModel = `${profile.name} (${profile.vendor})`;
          }
        }

        if (bestHits === 0) {
          bestSentenceModel = `${aiSourceAttribution.primaryEstimate} (${aiSourceAttribution.vendor})`;
        }
        sentence.suspectedAiModel = bestSentenceModel;
      }
    }
  }

  return {
    analyzedAt: new Date().toISOString(),
    plagiarismScore,
    aiScore,
    humanScore: 100 - aiScore,
    originalityScore: 100 - plagiarismScore,
    verdict,
    summary,
    metrics,
    aiSourceAttribution,
    sentences: analyzedSentences,
    sources,
    providerInfo: {
      aiProvider: typeof externalAiOverride === 'number' ? 'external' : 'builtin',
      plagiarismProvider: 'builtin',
    },
  };
}
