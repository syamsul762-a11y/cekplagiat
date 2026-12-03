export type SentenceClassification = 'human' | 'ai' | 'plagiarism' | 'both';

export type SourceCategory =
  | 'Jurnal Akademik'
  | 'Repositori Publik'
  | 'Artikel Web'
  | 'Ensiklopedia';

export interface PlagiarismSource {
  id: string;
  title: string;
  url: string;
  domain: string;
  matchPercentage: number;
  matchedWords: number;
  snippet: string;
  sourceType: SourceCategory;
}

export interface AiSourceCandidate {
  id: string;
  name: string;
  vendor: string;
  confidence: number;
  matchedSignals: string[];
}

export interface AiSourceAttribution {
  isAiDetected: boolean;
  primaryEstimate: string;
  vendor: string;
  confidence: number;
  summary: string;
  candidates: AiSourceCandidate[];
}

export interface SentenceAnalysis {
  id: string;
  index: number;
  text: string;
  wordCount: number;
  plagiarismScore: number;
  aiProbability: number;
  perplexityScore: number;
  burstinessScore: number;
  classification: SentenceClassification;
  matchedSourceId?: string;
  matchedUrl?: string;
  matchedTitle?: string;
  matchedSnippet?: string;
  suspectedAiModel?: string;
  reason: string;
}

export interface LinguisticMetrics {
  wordCount: number;
  characterCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  burstinessIndex: number;
  perplexityEstimate: number;
  lexicalDiversity: number;
  repetitionRate: number;
}

export interface AnalysisResult {
  analyzedAt: string;
  plagiarismScore: number;
  aiScore: number;
  humanScore: number;
  originalityScore: number;
  verdict: string;
  summary: string;
  metrics: LinguisticMetrics;
  aiSourceAttribution: AiSourceAttribution;
  sentences: SentenceAnalysis[];
  sources: PlagiarismSource[];
  providerInfo: {
    aiProvider: 'external' | 'builtin';
    plagiarismProvider: 'external' | 'builtin';
  };
}

export interface AnalyzeRequestPayload {
  text: string;
  sensitivity?: 'standard' | 'strict';
}
