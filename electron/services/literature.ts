import { XMLParser } from 'fast-xml-parser';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { literatureFiltersSchema, type LiteratureFilters, type Paper } from '../../shared/types';
import { fetchJson } from '../core/network';
let nextArxivRequestAt = 0;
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
      .filter((p: any) => p.type !== 'component' && typeof p.DOI === 'string')
      .map((p: any) => ({
        id: `doi:${p.DOI}`,
        title: p.title?.[0] || 'Untitled',
        authors: (p.author || []).map(
          (a: any) => a.name || [a.given, a.family].filter(Boolean).join(' '),
        ),
        authorNames: (p.author || []).map((a: any) => ({
          given: a.given,
          family: a.family,
          literal: a.name,
        })),
        year:
          (p.published || p['published-print'] || p['published-online'] || p.issued)?.[
            'date-parts'
          ]?.[0]?.[0] || null,
        publicationType: p.type,
        venue: p['container-title']?.[0],
        volume: p.volume,
        issue: p.issue,
        pages: p.page,
        publisher: p.publisher,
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
  const scheduledAt = Math.max(Date.now(), nextArxivRequestAt);
  nextArxivRequestAt = scheduledAt + 3100;
  if (scheduledAt > Date.now()) await delay(scheduledAt - Date.now(), undefined, { signal });
  const response = await fetch(url, {
    headers: { 'User-Agent': 'open-skydive-RA/0.1.0 research assistant' },
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`arXiv API ${response.status}`);
  return parseArxivFeed(await response.text());
}
export function parseArxivFeed(text: string): Paper[] {
  const xml = new XMLParser({ ignoreAttributes: false }).parse(text);
  if (!xml.feed) throw new Error('arXiv returned an invalid Atom feed.');
  const entries = xml.feed.entry;
  if (!entries) return [];
  const list = Array.isArray(entries) ? entries : [entries];
  const error = list.find((p: any) => String(p.id).includes('/api/errors'));
  if (error) throw new Error('arXiv query error: ' + String(error.summary || error.title).slice(0, 500));
  return list
    .filter((p: any) => p.title && p.id)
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
    .map((p) => {
      const type =
        p.publicationType === 'journal-article'
          ? 'article'
          : p.publicationType === 'proceedings-article'
            ? 'inproceedings'
            : ['book', 'monograph', 'edited-book', 'reference-book'].includes(p.publicationType || '')
              ? 'book'
              : p.publicationType === 'book-chapter'
                ? 'incollection'
                : 'misc';
      const fields: [string, string][] = [];
      const authors =
        p.authorNames?.length === p.authors.length
          ? p.authorNames.map((a) =>
              a.literal
                ? '{' + bibEscape(a.literal) + '}'
                : a.family
                  ? [a.family, a.given]
                      .filter((v): v is string => !!v)
                      .map(bibEscape)
                      .join(', ')
                  : bibEscape(a.given || ''),
            )
          : p.authors.map(bibEscape);
      const lines = [`  title = {{${bibEscape(p.title)}}}`, `  author = {${authors.join(' and ')}}`];
      if (p.year) fields.push(['year', String(p.year)]);
      if (p.venue && type === 'article') fields.push(['journal', p.venue]);
      if (p.venue && ['inproceedings', 'incollection'].includes(type))
        fields.push(['booktitle', p.venue]);
      if (p.volume) fields.push(['volume', p.volume]);
      if (p.issue) fields.push(['number', p.issue]);
      if (p.pages) fields.push(['pages', p.pages.replace(/(?<=\d)-(?=\d)/g, '--')]);
      if (p.publisher) fields.push(['publisher', p.publisher]);
      if (p.doi) fields.push(['doi', p.doi]);
      if (p.source === 'arXiv') {
        const id = p.url.split('/abs/')[1];
        if (id) fields.push(['eprint', id], ['archivePrefix', 'arXiv']);
      }
      fields.push(
        ['url', p.url],
        ['note', `Metadata retrieved from ${p.source}; verify against the publication`],
      );
      lines.push(...fields.map(([k, v]) => `  ${k} = {${bibEscape(v)}}`));
      const key = `ra${p.year || 'nd'}_${createHash('sha256').update(p.id).digest('hex').slice(0, 10)}`;
      return `@${type}{${key},\n${lines.join(',\n')}\n}`;
    })
    .join('\n\n');
}
