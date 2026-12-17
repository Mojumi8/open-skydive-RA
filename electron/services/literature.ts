import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import { literatureFiltersSchema, type LiteratureFilters, type Paper } from '../../shared/types';
import { fetchJson } from '../core/network';
export async function searchLiterature(
  query: string,
  source: 'Crossref' | 'arXiv',
  signal?: AbortSignal,
  options: LiteratureFilters = {},
): Promise<Paper[]> {
  const filters = literatureFiltersSchema.parse(options);
  if (filters.fromYear && filters.toYear && filters.fromYear > filters.toYear)
    throw new Error('The start year must not exceed the end year.');
  if (query.length < 2 || query.length > 1000)
    throw new Error('Enter a search between 2 and 1000 characters.');
  if (source === 'Crossref') {
    const url = new URL('https://api.crossref.org/works');
    url.searchParams.set('query', query);
    url.searchParams.set('rows', String(filters.limit));
    const dates = [
      filters.fromYear ? `from-pub-date:${filters.fromYear}-01-01` : '',
      filters.toYear ? `until-pub-date:${filters.toYear}-12-31` : '',
    ].filter(Boolean);
    if (dates.length) url.searchParams.set('filter', dates.join(','));
    const data = await fetchJson(
      url.toString(),
      { headers: { 'User-Agent': 'open-skydive-RA/0.1.0 (research literature assistant)' } },
      signal,
    );
    return (data.message?.items || [])
      .filter((p: any) => p.type !== 'component')
      .map((p: any) => ({
        id: `doi:${p.DOI}`,
        title: p.title?.[0] || 'Untitled',
        authors: (p.author || []).map((a: any) => [a.given, a.family].filter(Boolean).join(' ')),
        year:
          (p.published || p['published-print'] || p['published-online'] || p.issued)?.[
            'date-parts'
          ]?.[0]?.[0] || null,
        publicationType: p.type,
        pdfUrl: p.link?.find((l: any) => l['content-type'] === 'application/pdf')?.URL,
        doi: p.DOI,
        url: p.URL || `https://doi.org/${p.DOI}`,
        abstract: p.abstract?.replace(/<[^>]*>/g, ''),
        source: 'Crossref',
      }));
  }
  const url = new URL('https://export.arxiv.org/api/query');
  const dateFilter =
    filters.fromYear || filters.toYear
      ? ` AND submittedDate:[${filters.fromYear || 1800}01010000 TO ${filters.toYear || 2100}12312359]`
      : '';
  url.searchParams.set('search_query', `all:${JSON.stringify(query)}${dateFilter}`);
  url.searchParams.set('max_results', String(filters.limit));
  url.searchParams.set('sortBy', 'relevance');
  const response = await fetch(url, {
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`arXiv API ${response.status}`);
  const xml = new XMLParser({ ignoreAttributes: false }).parse(await response.text());
  const entries = xml.feed?.entry;
  if (!entries) return [];
  return (Array.isArray(entries) ? entries : [entries])
    .filter((p: any) => p.title)
    .map((p: any) => ({
      id: p.id,
      title: String(p.title).replace(/\s+/g, ' ').trim(),
      authors: (Array.isArray(p.author) ? p.author : [p.author])
        .map((a: any) => a?.name || '')
        .filter(Boolean),
      year: Number(String(p.published).slice(0, 4)) || null,
      url: p.id,
      doi: p['arxiv:doi'],
      publicationType: 'preprint',
      pdfUrl: (Array.isArray(p.link) ? p.link : [p.link]).find(
        (l: any) => l?.['@_type'] === 'application/pdf' || l?.['@_title'] === 'pdf',
      )?.['@_href'],
      abstract: String(p.summary || '')
        .replace(/\s+/g, ' ')
        .trim(),
      source: 'arXiv',
    }));
}
function bibEscape(s: string) {
  return s.replace(/[{}\\%&_$#]/g, (c) => '\\' + c).replace(/\s+/g, ' ');
}
export function toBibtex(papers: Paper[]) {
  return papers
    .map(
      (p) =>
        `@${p.publicationType === 'proceedings-article' ? 'inproceedings' : p.publicationType === 'dissertation' ? 'phdthesis' : p.publicationType === 'book' || p.publicationType === 'monograph' ? 'book' : p.publicationType === 'book-chapter' ? 'incollection' : p.source === 'arXiv' ? 'misc' : 'article'}{ra${p.year || 'nd'}_${createHash('sha256').update(p.id).digest('hex').slice(0, 10)},\n  title = {${bibEscape(p.title)}},\n  author = {${p.authors.map(bibEscape).join(' and ')}},\n${p.year ? `  year = {${p.year}},\n` : ''}${p.doi ? `  doi = {${bibEscape(p.doi)}},\n` : ''}  url = {${bibEscape(p.url)}},\n  note = {Metadata retrieved from ${p.source}; verify against the publication}\n}`,
    )
    .join('\n\n');
}
