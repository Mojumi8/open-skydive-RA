import { expect, it, vi } from 'vitest';
import { parseArxivFeed, searchLiterature, toBibtex } from '../../electron/services/literature';
it('uses publication dates, excludes media components and sends date filters to Crossref', async () => {
  const fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      message: {
        items: [
          { DOI: '10.1/component', type: 'component', title: ['Media'] },
          {
            DOI: '10.1/unknown',
            type: 'journal-article',
            title: ['Unknown publication year'],
            created: { 'date-parts': [[2026]] },
          },
          {
            DOI: '10.1/real',
            type: 'proceedings-article',
            title: ['Circuit paper'],
            issued: { 'date-parts': [[2025]] },
            link: [{ 'content-type': 'application/pdf', URL: 'https://example.org/paper.pdf' }],
          },
        ],
      },
    }),
  });
  vi.stubGlobal('fetch', fetch);
  try {
    const papers = await searchLiterature('circuits', 'Crossref', undefined, {
      fromYear: 2024,
      toYear: 2026,
    });
    expect(papers).toHaveLength(2);
    expect(papers[0].year).toBe(null);
    expect(papers[1].year).toBe(2025);
    expect(papers[1].pdfUrl).toBe('https://example.org/paper.pdf');
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get('filter')).toContain(
      'from-pub-date:2024-01-01',
    );
  } finally {
    vi.unstubAllGlobals();
  }
});
it('parses real Atom fields and preserves a PDF link without inventing it', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      text: async () =>
        `<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>https://arxiv.org/abs/2601.00001v1</id><title> A circuit\n paper </title><published>2026-01-01T00:00:00Z</published><author><name>A Researcher</name></author><summary>Evidence.</summary><link title="pdf" type="application/pdf" href="https://arxiv.org/pdf/2601.00001v1"/></entry></feed>`,
    }),
  );
  try {
    const [p] = await searchLiterature('circuits', 'arXiv', undefined, { fromYear: 2026 });
    expect(p.title).toBe('A circuit paper');
    expect(p.authors).toEqual(['A Researcher']);
    expect(p.pdfUrl).toBe('https://arxiv.org/pdf/2601.00001v1');
  } finally {
    vi.unstubAllGlobals();
  }
});
it('keeps citation keys stable when library ordering changes', async () => {
  const { toBibtex } = await import('../../electron/services/literature');
  const a = {
    id: 'doi:10.1/a',
    title: 'A',
    authors: ['Researcher A'],
    year: 2025,
    url: 'https://doi.org/10.1/a',
    source: 'Crossref' as const,
    publicationType: 'proceedings-article',
  };
  const b = { ...a, id: 'doi:10.1/b', title: 'B' };
  const key = (s: string) => s.match(/^@\w+\{([^,]+)/)![1];
  expect(key(toBibtex([a]))).toBe(key(toBibtex([a, b])));
  expect(toBibtex([a])).toContain('@inproceedings');
});
it('does not save an arXiv error feed as a paper', () => {
  expect(() =>
    parseArxivFeed(
      '<feed><entry><id>http://arxiv.org/api/errors#incorrect_id_format_for_1</id><title>Error</title><summary>Invalid identifier.</summary></entry></feed>',
    ),
  ).toThrow('Invalid identifier');
});
it('retains venue and author structure in citations without inventing a dissertation degree', () => {
  const p = {
    id: 'doi:10.1/journal',
    title: 'A CMOS circuit',
    authors: ['Jane van Example'],
    authorNames: [{ given: 'Jane', family: 'van Example' }],
    year: 2026,
    url: 'https://doi.org/10.1/journal',
    source: 'Crossref' as const,
    publicationType: 'journal-article',
    venue: 'Journal of circuits',
    volume: '12',
    issue: '3',
    pages: '10-20',
  };
  const bib = toBibtex([p]);
  expect(bib).toContain('journal = {Journal of circuits}');
  expect(bib).toContain('author = {van Example, Jane}');
  expect(bib).toContain('pages = {10--20}');
  expect(toBibtex([{ ...p, publicationType: 'dissertation' }])).toContain('@misc');
  expect(toBibtex([{ ...p, publicationType: 'dissertation' }])).not.toContain('@phdthesis');
});
