import type { SourceCategory } from '../../src/types/analysis.ts';

export interface LiveReferenceDocument {
  id: string;
  title: string;
  url: string;
  domain: string;
  sourceType: SourceCategory;
  content: string;
}

const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'pada', 'dalam', 'untuk', 'dengan', 'adalah',
  'ini', 'itu', 'atau', 'juga', 'oleh', 'sebagai', 'bahwa', 'tersebut', 'akan',
  'dapat', 'bisa', 'telah', 'sudah', 'karena', 'sehingga', 'namun', 'tetapi',
  'tidak', 'bukan', 'ada', 'secara', 'lebih', 'sangat', 'bagi', 'antara', 'saat',
  'the', 'and', 'of', 'to', 'in', 'a', 'is', 'that', 'for', 'it', 'as', 'was',
  'with', 'be', 'by', 'on', 'not', 'are', 'this', 'from', 'or', 'an', 'which',
]);

function extractSearchQuery(sentence: string): string {
  const words = sentence
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));

  return words.slice(0, 6).join(' ');
}

function selectRepresentativeQueries(text: string): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length >= 5);

  if (sentences.length === 0) {
    const fallback = extractSearchQuery(text);
    return fallback ? [fallback] : [];
  }

  // Ambil maksimal 3 kalimat representatif (awal, tengah, dan kalimat terpanjang)
  const picks = new Set<string>();
  picks.add(sentences[0]);
  if (sentences.length >= 3) {
    picks.add(sentences[Math.floor(sentences.length / 2)]);
  }
  const longest = [...sentences].sort((a, b) => b.length - a.length)[0];
  if (longest) picks.add(longest);

  const queries: string[] = [];
  const seen = new Set<string>();
  for (const s of picks) {
    const q = extractSearchQuery(s);
    if (q && !seen.has(q)) {
      seen.add(q);
      queries.push(q);
    }
  }
  return queries.slice(0, 3);
}

function reconstructAbstract(invertedIndex: Record<string, number[]> | null | undefined): string {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  const positioned: Array<[number, string]> = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      positioned.push([pos, word]);
    }
  }
  positioned.sort((a, b) => a[0] - b[0]);
  return positioned.map((item) => item[1]).join(' ');
}

async function fetchWikipediaDocs(
  lang: 'id' | 'en',
  query: string
): Promise<LiveReferenceDocument[]> {
  try {
    const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    url.searchParams.set('action', 'query');
    url.searchParams.set('generator', 'search');
    url.searchParams.set('gsrsearch', query);
    url.searchParams.set('gsrlimit', '3');
    url.searchParams.set('prop', 'extracts|info');
    url.searchParams.set('exintro', '1');
    url.searchParams.set('explaintext', '1');
    url.searchParams.set('exchars', '2200');
    url.searchParams.set('inprop', 'url');
    url.searchParams.set('format', 'json');

    const response = await fetch(url.toString(), {
      headers: { 'User-Agent': 'VeriText/1.0 (Academic Originality Checker)' },
      signal: AbortSignal.timeout(3500),
    });

    if (!response.ok) return [];
    const data = (await response.json()) as {
      query?: {
        pages?: Record<
          string,
          { pageid?: number; title?: string; fullurl?: string; extract?: string }
        >;
      };
    };

    const pages = Object.values(data?.query?.pages ?? {});
    return pages
      .filter((p) => p.title && p.fullurl && p.extract && p.extract.trim().length > 40)
      .map((p) => ({
        id: `wiki-${lang}-${p.pageid ?? encodeURIComponent(p.title ?? '')}`,
        title: p.title!,
        url: p.fullurl!,
        domain: `${lang}.wikipedia.org`,
        sourceType: 'Ensiklopedia' as SourceCategory,
        content: p.extract!.trim(),
      }));
  } catch {
    return [];
  }
}

async function fetchOpenAlexDocs(query: string): Promise<LiveReferenceDocument[]> {
  try {
    const url = new URL('https://api.openalex.org/works');
    url.searchParams.set('search', query);
    url.searchParams.set('per-page', '3');
    url.searchParams.set(
      'select',
      'id,doi,title,abstract_inverted_index,primary_location'
    );

    const response = await fetch(url.toString(), {
      headers: { 'User-Agent': 'VeriText/1.0 (Academic Originality Checker)' },
      signal: AbortSignal.timeout(3500),
    });

    if (!response.ok) return [];
    const data = (await response.json()) as {
      results?: Array<{
        id?: string;
        doi?: string | null;
        title?: string | null;
        abstract_inverted_index?: Record<string, number[]> | null;
        primary_location?: { landing_page_url?: string | null } | null;
      }>;
    };

    const docs: LiveReferenceDocument[] = [];
    for (const work of data.results ?? []) {
      const abstractText = reconstructAbstract(work.abstract_inverted_index);
      const docUrl =
        work.primary_location?.landing_page_url || work.doi || work.id;
      if (!work.title || !docUrl) continue;

      let domain = 'openalex.org';
      try {
        domain = new URL(docUrl).hostname.replace(/^www\./, '');
      } catch {
        domain = 'openalex.org';
      }

      const combinedContent = abstractText
        ? `${work.title}. ${abstractText}`
        : work.title;

      docs.push({
        id: `openalex-${encodeURIComponent(work.id ?? work.title).slice(0, 32)}`,
        title: work.title,
        url: docUrl,
        domain,
        sourceType: 'Jurnal Akademik',
        content: combinedContent,
      });
    }
    return docs;
  } catch {
    return [];
  }
}

export async function searchLiveReferenceCorpus(
  text: string
): Promise<LiveReferenceDocument[]> {
  const queries = selectRepresentativeQueries(text);
  if (queries.length === 0) return [];

  const isMostlyEnglish =
    (text.match(/\b(the|and|with|that|from|which|however|therefore)\b/gi)?.length ?? 0) >= 3;

  const tasks: Array<Promise<LiveReferenceDocument[]>> = [];

  for (const query of queries) {
    tasks.push(fetchWikipediaDocs('id', query));
    if (isMostlyEnglish) {
      tasks.push(fetchWikipediaDocs('en', query));
    }
  }
  // Gunakan query terkuat pertama untuk pencarian jurnal akademik OpenAlex
  tasks.push(fetchOpenAlexDocs(queries[0]));
  if (queries.length > 1) {
    tasks.push(fetchOpenAlexDocs(queries[1]));
  }

  const settled = await Promise.all(tasks);
  const deduped = new Map<string, LiveReferenceDocument>();
  for (const list of settled) {
    for (const doc of list) {
      if (!deduped.has(doc.url)) {
        deduped.set(doc.url, doc);
      }
    }
  }

  return Array.from(deduped.values()).slice(0, 12);
}
