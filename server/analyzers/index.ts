import type { AnalysisResult } from '../../src/types/analysis.ts';
import {
  runExternalAIDetector,
  runExternalPlagiarismSearch,
} from './externalProviders.ts';
import {
  searchLiveReferenceCorpus,
  type LiveReferenceDocument,
} from './liveCorpusSearch.ts';
import { runMockAnalysisEngine } from './mockEngine.ts';

export async function analyzeDocumentText(
  text: string,
  sensitivity: 'standard' | 'strict' = 'standard'
): Promise<AnalysisResult> {
  const sentencesSample = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20)
    .slice(0, 3);

  const [externalAi, externalPlagiarism, liveWikiAcademicDocs] = await Promise.all([
    runExternalAIDetector(text),
    runExternalPlagiarismSearch(sentencesSample),
    searchLiveReferenceCorpus(text),
  ]);

  const combinedLiveDocs: LiveReferenceDocument[] = [...liveWikiAcademicDocs];

  if (externalPlagiarism.available && externalPlagiarism.sources) {
    for (const src of externalPlagiarism.sources) {
      combinedLiveDocs.push({
        id: src.id,
        title: src.title,
        url: src.url,
        domain: src.domain,
        sourceType: src.sourceType,
        content: `${src.title}. ${src.snippet}`,
      });
    }
  }

  const result = runMockAnalysisEngine(
    text,
    sensitivity,
    externalAi.available ? externalAi.overallAiProbability : undefined,
    combinedLiveDocs
  );

  if (externalPlagiarism.available && externalPlagiarism.sources) {
    const existingUrls = new Set(result.sources.map((s) => s.url));
    const extraSources = externalPlagiarism.sources.filter(
      (s) => !existingUrls.has(s.url)
    );
    result.sources = [...result.sources, ...extraSources].slice(0, 8);
    result.providerInfo.plagiarismProvider = 'external';
  }

  return result;
}
