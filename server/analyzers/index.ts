import type { AnalysisResult } from '../../src/types/analysis.ts';
import {
  runExternalAIDetector,
  runExternalPlagiarismSearch,
} from './externalProviders.ts';
import { runMockAnalysisEngine } from './mockEngine.ts';

export async function analyzeDocumentText(
  text: string,
  sensitivity: 'standard' | 'strict' = 'standard'
): Promise<AnalysisResult> {
  const sentencesSample = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20)
    .slice(0, 3);

  const [externalAi, externalPlagiarism] = await Promise.all([
    runExternalAIDetector(text),
    runExternalPlagiarismSearch(sentencesSample),
  ]);

  const result = runMockAnalysisEngine(
    text,
    sensitivity,
    externalAi.available ? externalAi.overallAiProbability : undefined
  );

  if (externalPlagiarism.available && externalPlagiarism.sources) {
    result.sources = [...externalPlagiarism.sources, ...result.sources].slice(0, 6);
    result.providerInfo.plagiarismProvider = 'external';
  }

  return result;
}
