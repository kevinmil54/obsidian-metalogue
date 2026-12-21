import { readFileSync } from 'fs';
import moment from 'moment';
import path from 'path';

import {
  FetchJson,
  authorCheckedBox,
  emptyAuthorSection,
  fillAuthorSection,
  itemInfo,
  literatureSection,
  lookUpAuthor,
  namesAgree,
  newAuthorNote,
  rate,
  scholarSearchUrl,
  updateAuthorNote,
  wikidataDate,
} from '../../authorLookupCore';
import { buildBoilerplate, literatureNoteState } from '../../litNoteState';
import { PersistExtension, renderTemplate } from '../template.env';

jest.mock('obsidian', () => ({ moment: require('moment') }), { virtual: true });

const ROOT = path.resolve(__dirname, '../../..');
const TEMPLATE = readFileSync(
  path.join(ROOT, 'Templates/Literature Note Template - Zotero Import.md'),
  'utf8'
);
const TODAY = '2026-12-21';

const ITEM = {
  title: 'A multidimensional approach to measuring well-being in students',
  DOI: 'https://doi.org/10.1080/17439760.2014.936962',
  date: moment('2015-05-01'),
  creators: [
    { creatorType: 'author', firstName: 'Margaret L.', lastName: 'Kern' },
    { creatorType: 'author', firstName: 'Lea E.', lastName: 'Waters' },
  ],
};

const WORK = {
  title: ITEM.title,
  authorships: [
    {
      author: {
        id: 'https://openalex.org/A111',
        display_name: 'Margaret L. Kern',
        orcid: 'https://orcid.org/0000-0003-4300-5329',
      },
      institutions: [{ display_name: 'University of Melbourne' }],
      is_corresponding: true,
    },
    {
      author: { id: 'https://openalex.org/A222', display_name: 'Lea Waters' },
      institutions: [] as unknown[],
    },
  ],
};

const AUTHOR = {
  display_name: 'Margaret L. Kern',
  last_known_institutions: [{ display_name: 'University of Melbourne' }],
  topics: [
    {
      display_name: 'Positive Psychology and Well-being',
      field: { display_name: 'Psychology' },
    },
  ],
};

const ORCID = (given: string, family: string) => ({
  person: {
    name: { 'given-names': { value: given }, 'family-name': { value: family } },
  },
  'activities-summary': {
    employments: {
      'affiliation-group': [
        {
          summaries: [
            {
              'employment-summary': {
                organization: { name: 'The University of Melbourne' },
                'end-date': null as string | null,
              },
            },
          ],
        },
      ],
    },
  },
});

function fakeFetch(
  routes: Record<string, unknown>
): FetchJson & { calls: string[] } {
  const calls: string[] = [];
  const f = (async (url: string) => {
    calls.push(url);
    for (const [k, v] of Object.entries(routes)) {
      if (url.includes(k)) {
        if (v instanceof Error) throw v;
        return v;
      }
    }
    return null;
  }) as FetchJson & { calls: string[] };
  f.calls = calls;
  return f;
}

describe('item details from Zotero', () => {
  test('DOI without its prefix, authors, year', () => {
    expect(itemInfo(ITEM)).toEqual({
      doi: '10.1080/17439760.2014.936962',
      title: ITEM.title,
      year: 2015,
      authors: ['Margaret L. Kern', 'Lea E. Waters'],
    });
  });
  test('DOI from Extra, editors when there are no authors', () => {
    const info = itemInfo({
      extra: 'tex.x: y\nDOI: 10.1/abc',
      creators: [{ creatorType: 'editor', name: 'Some Group' }],
      date: '2001',
    });
    expect(info.doi).toBe('10.1/abc');
    expect(info.authors).toEqual(['Some Group']);
    expect(info.year).toBe(2001);
  });
  test('names agree on surname and first initial', () => {
    expect(namesAgree('R. E. Nisbett', 'Richard Nisbett')).toBe(true);
    expect(namesAgree('Peggy Kern', 'Margaret L. Kern')).toBe(false);
    expect(namesAgree('José Álvarez', 'Jose Alvarez')).toBe(true);
  });
  test('Wikidata dates', () => {
    expect(
      wikidataDate({ time: '+1951-03-05T00:00:00Z', precision: 11 })
    ).toEqual({
      text: '5 March 1951',
      iso: '1951-03-05',
    });
    expect(
      wikidataDate({ time: '+1951-00-00T00:00:00Z', precision: 9 }).text
    ).toBe('1951');
  });
});

describe('lookup and confidence', () => {
  const routes = {
    'works/https://doi.org/10.1080': WORK,
    'authors/A111': AUTHOR,
    'pub.orcid.org': ORCID('Margaret L.', 'Kern'),
  };

  test('OpenAlex and ORCID agree: high', async () => {
    const r = await lookUpAuthor(ITEM, fakeFetch(routes), { photos: false });
    expect(r.lead.name).toBe('Margaret L. Kern');
    expect(r.lead.rule).toBe(
      'corresponding author per OpenAlex; 1st of 2 authors'
    );
    expect(r.others).toEqual(['Lea Waters']);
    expect(r.facts.orcid?.employer).toBe('The University of Melbourne');
    expect(rate(r.lead, r.facts).level).toBe('high');
  });

  test('ORCID under a nickname still agrees', async () => {
    const rec = ORCID('Margaret L.', 'Kern') as any;
    rec.person.name['credit-name'] = { value: 'Peggy Kern' };
    const r = await lookUpAuthor(
      ITEM,
      fakeFetch({ ...routes, 'pub.orcid.org': rec }),
      {
        photos: false,
      }
    );
    expect(r.facts.orcid?.name).toBe('Peggy Kern');
    expect(rate(r.lead, r.facts).level).toBe('high');
  });

  test('a surname ORCID disagrees with: low', async () => {
    const r = await lookUpAuthor(
      ITEM,
      fakeFetch({ ...routes, 'pub.orcid.org': ORCID('Margaret', 'Smith') }),
      { photos: false }
    );
    expect(rate(r.lead, r.facts)).toMatchObject({ level: 'low' });
  });

  test('OpenAlex alone: medium', async () => {
    const r = await lookUpAuthor(
      ITEM,
      fakeFetch({
        'works/https://doi.org/10.1080': WORK,
        'authors/A111': AUTHOR,
      }),
      { photos: false }
    );
    // ORCID wasn't reachable (null), Wikidata had nothing
    expect(rate(r.lead, r.facts).level).toBe('medium');
  });

  test('offline: the Zotero names, low', async () => {
    const r = await lookUpAuthor(
      ITEM,
      fakeFetch({ openalex: new Error('offline') }),
      {
        photos: false,
      }
    );
    expect(r.lead.name).toBe('Margaret L. Kern');
    expect(r.lead.rule).toBe('first author in Zotero; 1 of 2');
    const rating = rate(r.lead, r.facts);
    expect(rating.level).toBe('low');
    expect(rating.why).toMatch(/lookup failed/);
  });

  test('no DOI: an exact title match only', async () => {
    const noDoi = { ...ITEM, DOI: '' };
    const near = { ...WORK, title: ITEM.title + ': a follow-up' };
    let r = await lookUpAuthor(
      noDoi,
      fakeFetch({ 'works?': { results: [near] } }),
      {
        photos: false,
      }
    );
    expect(r.lead.openalexId).toBe('');
    r = await lookUpAuthor(
      noDoi,
      fakeFetch({ 'works?': { results: [near, WORK] } }),
      {
        photos: false,
      }
    );
    expect(r.lead.openalexId).toBe('A111');
    expect(r.lead.rule).toMatch(/found in OpenAlex by its title/);
  });

  test('Wikidata is matched by ORCID, never by name', async () => {
    const f = fakeFetch({
      ...routes,
      'query.wikidata.org': {
        results: {
          bindings: [{ item: { value: 'http://www.wikidata.org/entity/Q42' } }],
        },
      },
      wbgetentities: {
        entities: {
          Q42: {
            descriptions: { en: { value: 'Australian psychologist' } },
            claims: {},
            sitelinks: {},
          },
        },
      },
    });
    const r = await lookUpAuthor(ITEM, f, { photos: false });
    expect(r.facts.wikidata?.matchedBy).toBe('ORCID');
    expect(f.calls.find((u) => u.includes('sparql'))).toContain('P496');
    expect(
      f.calls.some((u) => u.includes('sparql') && u.includes('Kern'))
    ).toBe(false);
  });
});

describe('notes', () => {
  async function render() {
    return renderTemplate(
      '',
      TEMPLATE,
      PersistExtension.prepareTemplateData(
        {
          ...ITEM,
          authors: 'Margaret L. Kern, Lea E. Waters',
          citekey: 'kern2015',
          desktopURI: 'zotero://select/library/items/5WJ6YE84',
          bibliography:
            'Kern, M. L., & Waters, L. E. (2015). A multidimensional approach…',
          attachments: [],
        },
        ''
      )
    );
  }

  test('fills an empty Author information section and sets the properties', async () => {
    const note = await render();
    expect(emptyAuthorSection(note)).not.toBeNull();
    const r = await lookUpAuthor(
      ITEM,
      fakeFetch({
        'works/https://doi.org/10.1080': WORK,
        'authors/A111': AUTHOR,
        'pub.orcid.org': ORCID('Margaret L.', 'Kern'),
      }),
      { photos: false }
    );
    const rating = rate(r.lead, r.facts);
    const out = fillAuthorSection(
      note,
      literatureSection(r, 'Authors/Margaret L. Kern', rating, TODAY),
      rating
    );
    expect(out).toContain(
      '- **Lead author:** [[Authors/Margaret L. Kern|Margaret L. Kern]] (corresponding author per OpenAlex; 1st of 2 authors)'
    );
    expect(out).toContain(
      '- **Affiliation on this paper:** University of Melbourne'
    );
    expect(out).toContain('![[Authors/Margaret L. Kern#About]]');
    expect(out).toContain('> [!info]- Author info: sources and confidence');
    expect(out).toContain(
      "> - [ ] I've checked the author information in this note"
    );
    expect(out).toMatch(/^author-confidence: high$/m);
    expect(out).toMatch(/^author-checked: false$/m);
    // the template's prompt stays; the next section is untouched
    expect(out).toMatch(
      /## Author information\n\*Filled in automatically[^\n]*\*\n\n- \*\*Lead/
    );
    expect(out).toContain("## Why I'm reading this");
    // generated lines are not the student's work
    const bpT = buildBoilerplate([TEMPLATE]);
    expect(literatureNoteState(note, bpT)).toBe('untouched');
    expect(literatureNoteState(out, bpT)).toBe('untouched');
    // a ticked box is
    expect(
      literatureNoteState(
        out.replace('> - [ ] I', '> - [x] I'),
        buildBoilerplate([TEMPLATE])
      )
    ).toBe('worked');
    // a filled section is never filled again
    expect(emptyAuthorSection(out)).toBeNull();
  });

  test('a section the student wrote in is left alone', async () => {
    const note = (await render()).replace(
      /(## Author information\n[^\n]*\n\n)- /,
      '$1- My notes on her'
    );
    expect(emptyAuthorSection(note)).toBeNull();
  });

  test('author notes: new, and completing a stub', async () => {
    const r = await lookUpAuthor(
      ITEM,
      fakeFetch({
        'works/https://doi.org/10.1080': WORK,
        'authors/A111': AUTHOR,
        'pub.orcid.org': ORCID('Margaret L.', 'Kern'),
      }),
      { photos: false }
    );
    const rating = rate(r.lead, r.facts);
    const note = newAuthorNote(r, rating, '', TODAY);
    expect(note).toContain('orcid: 0000-0003-4300-5329\nopenalex: A111');
    expect(note).toContain('affiliation: "The University of Melbourne"');
    expect(note).toContain('confidence: high\nverified: false');
    expect(note).toContain('- **Field (OpenAlex):** Psychology');
    expect(note).toContain(
      '- **Links:** [ORCID](https://orcid.org/0000-0003-4300-5329) · [OpenAlex profile](https://openalex.org/A111)'
    );

    const stub =
      '---\ntype: author\nname: "Margaret L. Kern"\ntags: [author]\nverified: false\n---\n# Margaret L. Kern\n\n' +
      '## About\n%% author-info start %%\n*No details found yet.*\n%% author-info end %%\n\nMy own bio.\n\n## Notes\n';
    const updated = updateAuthorNote(stub, r, '', TODAY);
    expect(updated).not.toContain('No details found yet');
    expect(updated).toContain('My own bio.');
    expect(updated).toMatch(/^openalex: A111$/m);
    // a note with details already is not rewritten, only given missing IDs
    expect(
      updateAuthorNote(updated.replace('Psychology', 'Kept'), r, '', TODAY)
    ).toContain('Kept');
  });
});

describe('the check box', () => {
  test('ticked, unticked, absent', () => {
    expect(
      authorCheckedBox(
        "> - [x] I've checked the author information in this note"
      )
    ).toBe(true);
    expect(
      authorCheckedBox(
        "> - [ ] I've checked the author information in this note"
      )
    ).toBe(false);
    expect(authorCheckedBox('- [x] Read in full')).toBeNull();
  });
});

describe('fallback sources', () => {
  const S2_PAPER = {
    title: ITEM.title,
    authors: [
      {
        authorId: '2264',
        name: 'M. Kern',
        url: 'https://www.semanticscholar.org/author/2264',
        affiliations: [] as string[],
        externalIds: { ORCID: '0000-0003-4300-5329' },
      },
      { authorId: '99', name: 'L. Waters', affiliations: [] as string[] },
    ],
  };

  test('Semantic Scholar stands in when OpenAlex has no record', async () => {
    const r = await lookUpAuthor(
      ITEM,
      fakeFetch({
        'api.semanticscholar.org/graph/v1/paper/DOI:10.1080': S2_PAPER,
        'pub.orcid.org': ORCID('Margaret L.', 'Kern'),
      }),
      { photos: false }
    );
    expect(r.lead.matchedIn).toBe('Semantic Scholar');
    expect(r.lead.name).toBe('M. Kern');
    expect(r.lead.rule).toBe('first author per Semantic Scholar; 1 of 2');
    expect(r.others).toEqual(['L. Waters']);
    const rating = rate(r.lead, r.facts);
    expect(rating.level).toBe('high');
    expect(rating.why).toMatch(
      /^Semantic Scholar found the paper by its DOI, and ORCID agrees/
    );
  });

  test('Crossref supplies an ORCID iD OpenAlex lacks', async () => {
    const noOrcid = JSON.parse(JSON.stringify(WORK));
    delete noOrcid.authorships[0].author.orcid;
    const f = fakeFetch({
      'works/https://doi.org/10.1080': noOrcid,
      'authors/A111': AUTHOR,
      'api.crossref.org/works/': {
        message: {
          author: [
            {
              given: 'Margaret L.',
              family: 'Kern',
              ORCID: 'http://orcid.org/0000-0003-4300-5329',
            },
            { given: 'Lea E.', family: 'Waters' },
          ],
        },
      },
      'pub.orcid.org': ORCID('Margaret L.', 'Kern'),
    });
    const r = await lookUpAuthor(ITEM, f, { photos: false });
    expect(r.lead.orcid).toBe('0000-0003-4300-5329');
    const rating = rate(r.lead, r.facts);
    expect(rating.level).toBe('high');
    expect(rating.why).toMatch(/ORCID iD from Crossref/);
    // Semantic Scholar isn't asked once ORCID confirms the person
    expect(f.calls.some((u) => u.includes('semanticscholar'))).toBe(false);
  });

  test('Semantic Scholar confirms the person when nothing else does', async () => {
    const r = await lookUpAuthor(
      ITEM,
      fakeFetch({
        'works/https://doi.org/10.1080': {
          ...WORK,
          authorships: WORK.authorships.map((a: any) => ({
            ...a,
            author: { ...a.author, orcid: undefined },
          })),
        },
        'authors/A111': AUTHOR,
        'api.semanticscholar.org': {
          ...S2_PAPER,
          authors: S2_PAPER.authors.map((a) => ({ ...a, externalIds: {} })),
        },
      }),
      { photos: false }
    );
    expect(r.facts.s2?.id).toBe('2264');
    expect(rate(r.lead, r.facts)).toMatchObject({ level: 'high' });
    expect(
      r.facts.s2 && newAuthorNote(r, rate(r.lead, r.facts), '', TODAY)
    ).toContain(
      '[Semantic Scholar](https://www.semanticscholar.org/author/2264)'
    );
  });

  test('a Google Scholar search link, never a lookup', async () => {
    const f = fakeFetch({});
    const r = await lookUpAuthor(ITEM, f, { photos: false });
    expect(f.calls.some((u) => u.includes('scholar.google'))).toBe(false);
    expect(newAuthorNote(r, rate(r.lead, r.facts), '', TODAY)).toContain(
      '[Google Scholar search](https://scholar.google.com/citations?view_op=search_authors&mauthors=Margaret%20L.%20Kern)'
    );
    expect(scholarSearchUrl('Hao-Ping (Hank) Lee')).not.toMatch(/[()]/);
  });
});
