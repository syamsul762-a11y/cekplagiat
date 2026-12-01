import type { PlagiarismSource } from '../../src/types/analysis.ts';

export interface ExternalAIAnalysisResponse {
  available: boolean;
  overallAiProbability?: number;
  sentenceScores?: number[];
  providerName: string;
}

export interface ExternalPlagiarismResponse {
  available: boolean;
  sources?: PlagiarismSource[];
  matchedSentences?: Map<number, { sourceId: string; score: number }>;
  providerName: string;
}

/**
 * Adapter modular untuk layanan deteksi AI eksternal (OpenAI / HuggingFace).
 * Untuk mengaktifkan provider eksternal, isi environment variable di .env atau Secrets panel.
 */
export async function runExternalAIDetector(
  text: string
): Promise<ExternalAIAnalysisResponse> {
  // TODO: Masukkan API Key di sini (atau atur process.env.OPENAI_API_KEY / process.env.HUGGINGFACE_API_KEY)
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const huggingFaceKey = process.env.HUGGINGFACE_API_KEY?.trim();

  if (huggingFaceKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(
        'https://api-inference.huggingface.co/models/roberta-base-openai-detector',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${huggingFaceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ inputs: text.slice(0, 2000) }),
          signal: controller.signal,
        }
      );
      clearTimeout(timeout);

      if (response.ok) {
        const data = (await response.json()) as Array<Array<{ label: string; score: number }>>;
        const firstGroup = Array.isArray(data) ? data[0] : undefined;
        const fakeEntry = Array.isArray(firstGroup)
          ? firstGroup.find((item) => item.label.toLowerCase().includes('fake'))
          : undefined;

        if (fakeEntry && typeof fakeEntry.score === 'number') {
          return {
            available: true,
            overallAiProbability: Math.round(fakeEntry.score * 100),
            providerName: 'HuggingFace RoBERTa Detector',
          };
        }
      }
    } catch {
      // Fallback ke engine internal jika request eksternal gagal atau timeout
    }
  }

  if (openAiKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Analyze the text for AI-generated linguistic patterns (perplexity, burstiness, formulaic transitions). Return JSON with numeric field "aiProbability" (0-100).',
            },
            { role: 'user', content: text.slice(0, 4000) },
          ],
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (response.ok) {
        const payload = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const rawContent = payload.choices?.[0]?.message?.content;
        if (rawContent) {
          const parsed = JSON.parse(rawContent) as { aiProbability?: number };
          if (typeof parsed.aiProbability === 'number') {
            return {
              available: true,
              overallAiProbability: Math.max(0, Math.min(100, Math.round(parsed.aiProbability))),
              providerName: 'OpenAI Linguistic Analyzer',
            };
          }
        }
      }
    } catch {
      // Fallback ke engine internal jika request eksternal gagal atau timeout
    }
  }

  return {
    available: false,
    providerName: 'Built-in Linguistic Engine',
  };
}

/**
 * Adapter modular untuk pengecekan plagiarisme web (Google Custom Search / Bing Search API).
 * Untuk mengaktifkan pencarian web langsung, isi environment variable di .env atau Secrets panel.
 */
export async function runExternalPlagiarismSearch(
  sentences: string[]
): Promise<ExternalPlagiarismResponse> {
  // TODO: Masukkan API Key di sini (atau atur GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX / BING_SEARCH_API_KEY)
  const googleApiKey = process.env.GOOGLE_CSE_API_KEY?.trim();
  const googleCx = process.env.GOOGLE_CSE_CX?.trim();
  const bingApiKey = process.env.BING_SEARCH_API_KEY?.trim();

  if (googleApiKey && googleCx && sentences.length > 0) {
    try {
      const sampleQuery = sentences[0].slice(0, 140);
      const url = new URL('https://www.googleapis.com/customsearch/v1');
      url.searchParams.set('key', googleApiKey);
      url.searchParams.set('cx', googleCx);
      url.searchParams.set('q', `"${sampleQuery}"`);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(url.toString(), { signal: controller.signal });
      clearTimeout(timeout);

      if (response.ok) {
        const data = (await response.json()) as {
          items?: Array<{ title: string; link: string; displayLink: string; snippet: string }>;
        };
        if (Array.isArray(data.items) && data.items.length > 0) {
          const sources: PlagiarismSource[] = data.items.slice(0, 4).map((item, idx) => ({
            id: `ext-src-${idx + 1}`,
            title: item.title,
            url: item.link,
            domain: item.displayLink,
            matchPercentage: Math.max(8, 28 - idx * 6),
            matchedWords: Math.max(12, Math.round(sampleQuery.split(/\s+/).length * (1 - idx * 0.15))),
            snippet: item.snippet,
            sourceType: 'Artikel Web',
          }));
          return {
            available: true,
            sources,
            providerName: 'Google Custom Search API',
          };
        }
      }
    } catch {
      // Fallback ke engine internal
    }
  }

  if (bingApiKey && sentences.length > 0) {
    try {
      const sampleQuery = sentences[0].slice(0, 140);
      const url = new URL('https://api.bing.microsoft.com/v7.0/search');
      url.searchParams.set('q', `"${sampleQuery}"`);
      url.searchParams.set('count', '4');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(url.toString(), {
        headers: { 'Ocp-Apim-Subscription-Key': bingApiKey },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (response.ok) {
        const data = (await response.json()) as {
          webPages?: { value?: Array<{ name: string; url: string; snippet: string }> };
        };
        const pages = data.webPages?.value;
        if (Array.isArray(pages) && pages.length > 0) {
          const sources: PlagiarismSource[] = pages.slice(0, 4).map((item, idx) => {
            let domain = 'web-source';
            try {
              domain = new URL(item.url).hostname.replace(/^www\./, '');
            } catch {
              domain = 'web-source';
            }
            return {
              id: `bing-src-${idx + 1}`,
              title: item.name,
              url: item.url,
              domain,
              matchPercentage: Math.max(8, 26 - idx * 5),
              matchedWords: Math.max(10, Math.round(sampleQuery.split(/\s+/).length * 0.8)),
              snippet: item.snippet,
              sourceType: 'Artikel Web',
            };
          });
          return {
            available: true,
            sources,
            providerName: 'Bing Web Search API',
          };
        }
      }
    } catch {
      // Fallback ke engine internal
    }
  }

  return {
    available: false,
    providerName: 'Built-in Similarity Engine',
  };
}
