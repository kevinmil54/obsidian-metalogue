// Author lookup for new literature notes, without AI or accounts.
//
// When a paper is imported, the lead author is looked up in free scholarly
// databases: OpenAlex (the paper and its authors), ORCID (the person's own
// record) and Wikidata (matched by ORCID or OpenAlex ID, never by name).
// Two fallbacks fill gaps: Semantic Scholar, for papers OpenAlex doesn't have
// and as a second record of the person, and Crossref (the publisher's record
// of the paper) for an ORCID iD OpenAlex lacks. Each author note also gets a
// link that searches Google Scholar for the name; Scholar itself is never
// contacted. Nothing here uses AI, and no account or key is needed. What
// they say fills the note's "## Author information" section, a short author
// note in the authors folder, and an "Author info: sources and confidence"
// callout with a confidence rating the student is asked to check.
//
// Confidence is rated from how many independent records identify the person:
//   High   — OpenAlex (or Semantic Scholar) matched the paper, and another
//            record (ORCID, Wikidata or Semantic Scholar) agrees
//   Medium — only one database matched the paper and its author
//   Low    — no database matched, or two of them disagree on the name
//
// This file has no Obsidian imports; the network and vault work is in
// authorLookup.ts. The same ideas live in the standalone add_author_info.py.

export const AUTHOR_HEADING = '## Author information';
export const CALLOUT_HEADER = '> [!info]- Author info: sources and confidence';
export const CHECK_LINE = "I've checked the author information in this note";
export const OWNED_START = '%% author-info start %%';
export const OWNED_END = '%% author-info end %%';
export const NO_DETAILS = '*No details found yet.*';

// GET a URL and parse its JSON. Resolves to null for 404; throws otherwise.
export type FetchJson = (
  url: string,
  headers?: Record<string, string>
) => Promise<any>;

export type Confidence = 'high' | 'medium' | 'low';

export interface ItemInfo {
  doi: string;
  title: string;
  year: number | null;
  authors: string[];
}

export interface LeadAuthor {
  name: string;
  rule: string;
  openalexId: string; // A123…
  orcid: string; // 0000-0000-0000-0000
  institutions: string[]; // on this paper
  foundBy: 'DOI' | 'title' | '';
  // Which database matched the paper: OpenAlex, or Semantic Scholar when
  // OpenAlex has no record of it.
  matchedIn?: 'OpenAlex' | 'Semantic Scholar';
  s2Id?: string;
}

export interface S2Author {
  id: string;
  name: string;
  url: string;
  affiliations: string[];
  orcid: string;
}

export interface CrossrefAuthor {
  name: string;
  orcid: string;
  affiliations: string[];
  record?: string; // the Crossref record's URL
}

export interface OrcidFacts {
  id: string;
  name: string;
  // The record's legal name and its credit name ("Peggy Kern"), when both exist.
  names: string[];
  employer: string;
}

export interface WikidataFacts {
  qid: string;
  matchedBy: string;
  about: string;
  born: string;
  died: string;
  bornIso: string;
  diedIso: string;
  wikipedia: string;
  image: string;
}

export interface PhotoFacts {
  url: string;
  page: string;
  credit: string;
}

export interface AuthorFacts {
  openalex?: {
    id: string;
    name: string;
    latestAffiliation: string;
    field: string;
    topic: string;
  };
  orcid?: OrcidFacts;
  s2?: S2Author;
  crossref?: CrossrefAuthor;
  wikidata?: WikidataFacts;
  photo?: PhotoFacts;
  errors: string[];
}

export interface Rating {
  level: Confidence;
  why: string;
}

// ------------------------------------------------------------------ the item

function clean(s: unknown): string {
  return typeof s === 'string' ? s.trim() : '';
}

export function creatorName(c: Record<string, unknown>): string {
  if (clean(c.name)) return clean(c.name);
  return [clean(c.firstName), clean(c.lastName)].filter(Boolean).join(' ');
}

export function itemInfo(item: Record<string, any>): ItemInfo {
  let doi = clean(item.DOI);
  if (!doi) {
    const m = /^DOI:\s*(\S+)/im.exec(clean(item.extra));
    if (m) doi = m[1];
  }
  doi = doi.replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:)/i, '');

  const creators: Record<string, unknown>[] = Array.isArray(item.creators)
    ? item.creators
    : [];
  const byType = (t: string) =>
    creators
      .filter((c) => c.creatorType === t)
      .map(creatorName)
      .filter(Boolean);
  const authors = byType('author').length ? byType('author') : byType('editor');

  let year: number | null = null;
  const parts = item.issued?.['date-parts']?.[0]?.[0];
  if (parts && !isNaN(Number(parts))) year = Number(parts);
  if (year === null) {
    const d = item.date;
    const s =
      d && typeof d === 'object' && typeof d.format === 'function'
        ? d.format('YYYY')
        : String(d ?? '');
    const m = /\b(1[5-9]\d\d|20\d\d)\b/.exec(s);
    if (m) year = Number(m[1]);
  }

  return { doi, title: clean(item.title), year, authors };
}

// ------------------------------------------------------------------ names

export function normTitle(s: string): string {
  return (s || '')
    .replace(/<[^>]+>/g, '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function nameParts(name: string): { last: string; first: string } {
  const toks = (name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/,?\s+(jr|sr|ii|iii|iv)\.?$/i, '')
    .split(/[\s.]+/)
    .map((t) => t.toLowerCase().replace(/[^a-z-]/g, ''))
    .filter(Boolean);
  if (!toks.length) return { last: '', first: '' };
  return { last: toks[toks.length - 1], first: toks[0][0] };
}

export function surname(name: string): string {
  return nameParts(name).last;
}

// Same surname and same first initial: "R. E. Nisbett" and "Richard Nisbett".
export function namesAgree(a: string, b: string): boolean {
  const x = nameParts(a);
  const y = nameParts(b);
  return !!x.last && x.last === y.last && x.first === y.first;
}

export function safeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|#^[\]]+/g, '').trim() || 'author';
}

function ordinal(n: number): string {
  const s =
    n % 100 >= 10 && n % 100 <= 20
      ? 'th'
      : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th';
  return `${n}${s}`;
}

const tail = (s: unknown) => clean(s).split('/').pop() || '';

// ------------------------------------------------------------------ OpenAlex

const OPENALEX = 'https://api.openalex.org/';

// The paper's OpenAlex record: by DOI, or by an exact title match with the
// year within one and the same first-author surname.
export async function findWork(
  info: ItemInfo,
  fetchJson: FetchJson
): Promise<{ work: any; foundBy: 'DOI' | 'title' | '' }> {
  if (info.doi) {
    const work = await fetchJson(
      OPENALEX +
        'works/https://doi.org/' +
        encodeURI(info.doi).replace(/[?#]/g, encodeURIComponent)
    );
    if (work) return { work, foundBy: 'DOI' };
  }
  const first = surname(info.authors[0] || '');
  if (!info.title || !info.year || !first) return { work: null, foundBy: '' };
  const q = new URLSearchParams({
    search: info.title,
    filter: `publication_year:${info.year - 1}-${info.year + 1}`,
    'per-page': '10',
  });
  const res = await fetchJson(OPENALEX + 'works?' + q.toString());
  const want = normTitle(info.title);
  for (const w of res?.results || []) {
    if (normTitle(w.title || w.display_name || '') !== want) continue;
    const ships = w.authorships || [];
    if (
      ships.length &&
      surname(ships[0]?.author?.display_name || '') === first
    ) {
      return { work: w, foundBy: 'title' };
    }
  }
  return { work: null, foundBy: '' };
}

// The corresponding author when OpenAlex records one, otherwise the first.
export function pickLead(
  info: ItemInfo,
  work: any,
  foundBy: 'DOI' | 'title' | ''
): LeadAuthor {
  const ships: any[] = work?.authorships || [];
  const by =
    foundBy === 'title' ? '; paper found in OpenAlex by its title' : '';
  const fromShip = (a: any, rule: string): LeadAuthor => ({
    name: clean(a?.author?.display_name) || info.authors[0] || '?',
    rule: rule + by,
    openalexId: tail(a?.author?.id),
    orcid: tail(a?.author?.orcid),
    institutions: (a?.institutions || [])
      .map((i: any) => clean(i?.display_name))
      .filter(Boolean),
    foundBy,
  });

  const corr = ships.filter((a) => a?.is_corresponding);
  if (corr.length) {
    const pos = ships.indexOf(corr[0]) + 1;
    let rule =
      ships.length > 1
        ? `corresponding author per OpenAlex; ${ordinal(pos)} of ${
            ships.length
          } authors`
        : 'only author';
    const others = corr
      .slice(1)
      .map((c) => clean(c?.author?.display_name))
      .filter(Boolean);
    if (others.length) rule += '; also corresponding: ' + others.join(', ');
    return fromShip(corr[0], rule);
  }
  if (ships.length) {
    return fromShip(
      ships[0],
      ships.length > 1
        ? `first author; OpenAlex lists no corresponding author; 1 of ${ships.length}`
        : 'only author'
    );
  }
  const n = info.authors.length;
  return {
    name: info.authors[0] || '',
    rule:
      n > 1
        ? `first author in Zotero; 1 of ${n}`
        : n === 1
        ? 'only author'
        : '',
    openalexId: '',
    orcid: '',
    institutions: [],
    foundBy: '',
  };
}

export function otherAuthors(
  info: ItemInfo,
  work: any,
  lead: LeadAuthor
): string[] {
  const ships: any[] = work?.authorships || [];
  const names = ships.length
    ? ships.map((a) => clean(a?.author?.display_name)).filter(Boolean)
    : info.authors;
  return names.filter(
    (n) => n !== lead.name && !(n && namesAgree(n, lead.name))
  );
}

async function openalexAuthor(id: string, fetchJson: FetchJson) {
  const a = await fetchJson(OPENALEX + 'authors/' + encodeURIComponent(id));
  if (!a) return undefined;
  const inst = (a.last_known_institutions || [])[0] || a.last_known_institution;
  const topic = (a.topics || [])[0];
  return {
    id,
    name: clean(a.display_name),
    latestAffiliation: clean(inst?.display_name),
    field: clean(topic?.field?.display_name),
    topic: clean(topic?.display_name),
    orcid: tail(a.orcid),
  };
}

// ------------------------------------------------------------------ ORCID

export function orcidFromRecord(id: string, rec: any): OrcidFacts {
  const nm = rec?.person?.name || {};
  const credit = clean(nm['credit-name']?.value);
  const legal = [
    clean(nm['given-names']?.value),
    clean(nm['family-name']?.value),
  ]
    .filter(Boolean)
    .join(' ');
  const name = credit || legal;
  const names = [legal, credit].filter(Boolean);
  let employer = '';
  const groups =
    rec?.['activities-summary']?.employments?.['affiliation-group'] || [];
  for (const g of groups) {
    for (const s of g?.summaries || []) {
      const e = s?.['employment-summary'];
      if (e && !e['end-date'] && clean(e.organization?.name)) {
        employer = clean(e.organization.name);
        break;
      }
    }
    if (employer) break;
  }
  return { id, name, names, employer };
}

async function orcidRecord(
  id: string,
  fetchJson: FetchJson
): Promise<OrcidFacts | undefined> {
  const rec = await fetchJson(
    `https://pub.orcid.org/v3.0/${encodeURIComponent(id)}/record`,
    {
      Accept: 'application/json',
    }
  );
  return rec ? orcidFromRecord(id, rec) : undefined;
}

// ------------------------------------------------------------------ Wikidata

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' '
  );

export function wikidataDate(v: any): { text: string; iso: string } {
  const m = /^([+-])(\d+)-(\d\d)-(\d\d)/.exec(v?.time || '');
  if (!m) return { text: '', iso: '' };
  const y = Number(m[2]);
  const mo = Number(m[3]);
  const d = Number(m[4]);
  const bce = m[1] === '-';
  const year = bce ? `${y} BCE` : String(y);
  const p = v.precision ?? 11;
  const text =
    p >= 11 && mo && d
      ? `${d} ${MONTHS[mo - 1]} ${year}`
      : p === 10 && mo
      ? `${MONTHS[mo - 1]} ${year}`
      : year;
  const iso = bce
    ? ''
    : p >= 11
    ? `${String(y).padStart(4, '0')}-${m[3]}-${m[4]}`
    : String(y);
  return { text, iso };
}

function claim(ent: any, prop: string): any {
  for (const c of ent?.claims?.[prop] || []) {
    const v = c?.mainsnak?.datavalue?.value;
    if (v !== undefined && c.rank !== 'deprecated') return v;
  }
  return undefined;
}

let openalexProp: string | null = null;

async function sparql(q: string, fetchJson: FetchJson): Promise<any[]> {
  const url =
    'https://query.wikidata.org/sparql?' +
    new URLSearchParams({ query: q, format: 'json' });
  return (
    (await fetchJson(url, { Accept: 'application/sparql-results+json' }))
      ?.results?.bindings || []
  );
}

const qidOf = (row: any) => tail(row?.item?.value);
const idSafe = (s: string) => s.replace(/[^\w-]/g, '');

async function wikidataQid(
  orcid: string,
  openalexId: string,
  fetchJson: FetchJson
): Promise<{ qid: string; matchedBy: string }> {
  if (orcid) {
    const rows = await sparql(
      `SELECT ?item WHERE { ?item wdt:P496 "${idSafe(orcid)}" . } LIMIT 2`,
      fetchJson
    );
    if (rows.length === 1) return { qid: qidOf(rows[0]), matchedBy: 'ORCID' };
  }
  if (openalexId) {
    if (openalexProp === null) {
      const rows = await sparql(
        'SELECT ?p WHERE { ?p a wikibase:Property; rdfs:label "OpenAlex ID"@en . } LIMIT 1',
        fetchJson
      );
      openalexProp = rows.length ? tail(rows[0]?.p?.value) : '';
    }
    if (openalexProp) {
      const id = idSafe(openalexId);
      const rows = await sparql(
        `SELECT ?item WHERE { VALUES ?id { "${id}" "${id.toLowerCase()}" } ?item wdt:${openalexProp} ?id . } LIMIT 2`,
        fetchJson
      );
      if (rows.length === 1)
        return { qid: qidOf(rows[0]), matchedBy: 'OpenAlex ID' };
    }
  }
  return { qid: '', matchedBy: '' };
}

async function wikidataDetails(
  qid: string,
  matchedBy: string,
  fetchJson: FetchJson
) {
  const q = new URLSearchParams({
    action: 'wbgetentities',
    ids: qid,
    props: 'claims|descriptions|sitelinks/urls',
    languages: 'en',
    sitefilter: 'enwiki',
    format: 'json',
  });
  const ent =
    (await fetchJson('https://www.wikidata.org/w/api.php?' + q))?.entities?.[
      qid
    ] || {};
  const born = wikidataDate(claim(ent, 'P569'));
  const died = wikidataDate(claim(ent, 'P570'));
  return {
    qid,
    matchedBy,
    about: clean(ent?.descriptions?.en?.value),
    born: born.text,
    died: died.text,
    bornIso: born.iso,
    diedIso: died.iso,
    wikipedia: clean(ent?.sitelinks?.enwiki?.url),
    image: typeof claim(ent, 'P18') === 'string' ? claim(ent, 'P18') : '',
  };
}

function stripHtml(s: string): string {
  return (s || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function commonsImage(
  file: string,
  fetchJson: FetchJson
): Promise<PhotoFacts | undefined> {
  const q = new URLSearchParams({
    action: 'query',
    titles: 'File:' + file,
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '300',
    format: 'json',
  });
  const pages = (
    await fetchJson('https://commons.wikimedia.org/w/api.php?' + q)
  )?.query?.pages;
  for (const p of Object.values<any>(pages || {})) {
    const info = (p?.imageinfo || [])[0] || {};
    const meta = info.extmetadata || {};
    const url = info.thumburl || info.url;
    if (!url) return undefined;
    const credit = [
      stripHtml(meta.Artist?.value),
      stripHtml(meta.LicenseShortName?.value),
    ]
      .filter(Boolean)
      .join(', ');
    return { url, page: clean(info.descriptionurl), credit };
  }
  return undefined;
}

// ------------------------------------------------------------------ lookup

export interface LookupResult {
  info: ItemInfo;
  lead: LeadAuthor;
  others: string[];
  facts: AuthorFacts;
}

// Every lookup that fails is noted in facts.errors and skipped; the result
// always has at least the names from Zotero.
// ------------------------------------------------------------------ fallbacks

const S2 = 'https://api.semanticscholar.org/graph/v1/';
const S2_AUTHOR_FIELDS = 'authorId,name,url,affiliations,externalIds';

function s2Author(a: any): S2Author {
  return {
    id: clean(a?.authorId),
    name: clean(a?.name),
    url:
      clean(a?.url) ||
      (a?.authorId
        ? `https://www.semanticscholar.org/author/${a.authorId}`
        : ''),
    affiliations: (a?.affiliations || []).map(clean).filter(Boolean),
    orcid: tail(a?.externalIds?.ORCID),
  };
}

// The paper's authors in Semantic Scholar, by DOI.
export async function s2PaperAuthors(
  doi: string,
  fetchJson: FetchJson
): Promise<S2Author[] | null> {
  if (!doi) return null;
  const fields = S2_AUTHOR_FIELDS.split(',')
    .map((f) => 'authors.' + f)
    .join(',');
  const paper = await fetchJson(
    `${S2}paper/DOI:${encodeURIComponent(doi)}?fields=title,${fields}`
  );
  if (!paper) return null;
  return (paper.authors || []).map(s2Author).filter((a: S2Author) => a.name);
}

// The paper's authors as the publisher registered them with Crossref.
export async function crossrefAuthors(
  doi: string,
  fetchJson: FetchJson
): Promise<CrossrefAuthor[] | null> {
  if (!doi) return null;
  const res = await fetchJson(
    'https://api.crossref.org/works/' + encodeURIComponent(doi)
  );
  if (!res) return null;
  return (res.message?.author || []).map((a: any) => ({
    name:
      clean(a?.name) ||
      [clean(a?.given), clean(a?.family)].filter(Boolean).join(' '),
    orcid: tail(a?.ORCID),
    affiliations: (a?.affiliation || [])
      .map((x: any) => clean(x?.name))
      .filter(Boolean),
  }));
}

// The entry for the lead author in another database's author list: the one
// with the same surname, if there is exactly one.
export function sameAuthor<T extends { name: string }>(
  list: T[],
  name: string
): T | undefined {
  const hits = list.filter((a) => a.name && surname(a.name) === surname(name));
  return hits.length === 1 ? hits[0] : undefined;
}

export function scholarSearchUrl(name: string): string {
  return (
    'https://scholar.google.com/citations?view_op=search_authors&mauthors=' +
    encodeURIComponent(name).replace(/\(/g, '%28').replace(/\)/g, '%29')
  );
}

// ------------------------------------------------------------------ lookup

export interface LookupResult {
  info: ItemInfo;
  lead: LeadAuthor;
  others: string[];
  facts: AuthorFacts;
}

// Every lookup that fails is noted in facts.errors and skipped; the result
// always has at least the names from Zotero.
export async function lookUpAuthor(
  item: Record<string, any>,
  fetchJson: FetchJson,
  opts: { photos: boolean }
): Promise<LookupResult> {
  const info = itemInfo(item);
  const facts: AuthorFacts = { errors: [] };
  let work: any = null;
  let foundBy: 'DOI' | 'title' | '' = '';
  try {
    ({ work, foundBy } = await findWork(info, fetchJson));
  } catch (e) {
    facts.errors.push('OpenAlex could not be reached');
  }
  const lead = pickLead(info, work, foundBy);
  let others = otherAuthors(info, work, lead);
  if (work) lead.matchedIn = 'OpenAlex';

  // Fallback 1: a paper OpenAlex doesn't have may be in Semantic Scholar.
  let s2List: S2Author[] | null | undefined;
  const s2 = async () => {
    if (s2List === undefined) {
      try {
        s2List = await s2PaperAuthors(info.doi, fetchJson);
      } catch {
        s2List = null;
        facts.errors.push('Semantic Scholar could not be reached');
      }
    }
    return s2List || [];
  };
  if (!work && info.doi) {
    const list = await s2();
    if (list.length) {
      const first = list[0];
      const n = list.length;
      lead.name = first.name;
      lead.rule =
        n > 1 ? `first author per Semantic Scholar; 1 of ${n}` : 'only author';
      lead.foundBy = 'DOI';
      lead.matchedIn = 'Semantic Scholar';
      lead.s2Id = first.id;
      lead.orcid = first.orcid;
      lead.institutions = first.affiliations;
      facts.s2 = first;
      others = list.slice(1).map((a) => a.name);
    }
  }

  if (lead.openalexId) {
    try {
      const a = await openalexAuthor(lead.openalexId, fetchJson);
      if (a) {
        facts.openalex = a;
        if (!lead.orcid && a.orcid) lead.orcid = a.orcid;
      }
    } catch {
      facts.errors.push('the OpenAlex author record could not be read');
    }
  }

  // Fallback 2: the publisher's Crossref record may carry the ORCID iD.
  if (!lead.orcid && info.doi && lead.name) {
    try {
      const list = await crossrefAuthors(info.doi, fetchJson);
      const hit = list && sameAuthor(list, lead.name);
      if (hit) {
        facts.crossref = {
          ...hit,
          record:
            'https://api.crossref.org/works/' + encodeURIComponent(info.doi),
        };
        if (hit.orcid) lead.orcid = hit.orcid;
      }
    } catch {
      facts.errors.push('Crossref could not be reached');
    }
  }

  if (lead.orcid) {
    try {
      facts.orcid = await orcidRecord(lead.orcid, fetchJson);
    } catch {
      facts.errors.push('ORCID could not be reached');
    }
  }
  if (lead.orcid || lead.openalexId) {
    try {
      const { qid, matchedBy } = await wikidataQid(
        lead.orcid,
        lead.openalexId,
        fetchJson
      );
      if (qid)
        facts.wikidata = await wikidataDetails(qid, matchedBy, fetchJson);
      if (opts.photos && facts.wikidata?.image) {
        facts.photo = await commonsImage(facts.wikidata.image, fetchJson);
      }
    } catch {
      facts.errors.push('Wikidata could not be reached');
    }
  }

  // Fallback 3: with nothing else to confirm the person, Semantic Scholar's
  // record of the same paper can.
  if (
    lead.matchedIn === 'OpenAlex' &&
    info.doi &&
    !facts.wikidata &&
    !(facts.orcid?.name && rate(lead, facts).level === 'high')
  ) {
    const hit = sameAuthor(await s2(), lead.name);
    if (hit) {
      facts.s2 = hit;
      lead.s2Id = hit.id;
    }
  }
  return { info, lead, others, facts };
}

// ------------------------------------------------------------------ rating

export function rate(lead: LeadAuthor, facts: AuthorFacts): Rating {
  if (!lead.name)
    return { level: 'low', why: 'Zotero lists no authors for this item.' };
  if (!lead.matchedIn) {
    const why = facts.errors.length
      ? `The lookup failed (${facts.errors[0]}), so only the name from Zotero is shown.`
      : 'No database has a match for this paper, so only the name from Zotero is shown.';
    return { level: 'low', why };
  }
  const db = lead.matchedIn;
  // ORCID is reached through an ID another database gives, so its name is a
  // check that the ID is right: the surname has to match (first names may be
  // nicknames, as with Peggy and Margaret).
  const dbName = facts.openalex?.name || lead.name;
  if (
    facts.orcid?.name &&
    !facts.orcid.names.some((n) => surname(n) === surname(dbName))
  ) {
    return {
      level: 'low',
      why: `${db} and ORCID disagree on the name (${dbName} / ${facts.orcid.name}); this may be the wrong person.`,
    };
  }
  const agree: string[] = [];
  if (facts.orcid?.name) agree.push('ORCID');
  if (facts.wikidata)
    agree.push(`Wikidata (matched by ${facts.wikidata.matchedBy})`);
  if (facts.s2 && db !== 'Semantic Scholar') agree.push('Semantic Scholar');
  const how =
    lead.foundBy === 'title' ? 'its title, year and first author' : 'its DOI';
  const via = facts.crossref?.orcid ? ' (ORCID iD from Crossref)' : '';
  if (agree.length) {
    return {
      level: 'high',
      why: `${db} found the paper by ${how}, and ${agree.join(' and ')} agree${
        agree.length === 1 ? 's' : ''
      } on the person${via}.`,
    };
  }
  return {
    level: 'medium',
    why: `${db} found the paper by ${how}; no second database confirms the person.`,
  };
}

// ------------------------------------------------------------------ text

export function sourceLinks(lead: LeadAuthor, facts: AuthorFacts): string[] {
  const out: string[] = [];
  if (lead.openalexId)
    out.push(`[OpenAlex](https://openalex.org/${lead.openalexId})`);
  if (facts.orcid) out.push(`[ORCID](https://orcid.org/${facts.orcid.id})`);
  if (facts.wikidata)
    out.push(`[Wikidata](https://www.wikidata.org/wiki/${facts.wikidata.qid})`);
  if (facts.wikidata?.wikipedia)
    out.push(`[Wikipedia](${facts.wikidata.wikipedia})`);
  if (facts.s2?.url) out.push(`[Semantic Scholar](${facts.s2.url})`);
  if (facts.crossref?.record) out.push(`[Crossref](${facts.crossref.record})`);
  return out;
}

export function callout(
  lead: LeadAuthor,
  facts: AuthorFacts,
  rating: Rating,
  today: string
) {
  const src = sourceLinks(lead, facts);
  return [
    CALLOUT_HEADER,
    `> - **Sources:** ${src.length ? src.join(', ') : 'Zotero only'}`,
    `> - **Confidence:** ${
      rating.level[0].toUpperCase() + rating.level.slice(1)
    }. ${rating.why}`,
    `> - **Gathered by:** Metalogue, ${today}, from free scholarly databases (no AI).`,
    `> - [ ] ${CHECK_LINE}`,
  ].join('\n');
}

// The lines that replace an empty Author information section's body.
export function literatureSection(
  r: LookupResult,
  link: string | null,
  rating: Rating,
  today: string
): string {
  const { lead, others, facts } = r;
  const rule = lead.rule ? ` (${lead.rule})` : '';
  const who = link ? `[[${link}|${lead.name}]]` : lead.name;
  const lines = [`- **Lead author:** ${who}${rule}`];
  if (others.length) lines.push(`- **Other authors:** ${others.join(', ')}`);
  if (lead.institutions.length)
    lines.push(
      `- **Affiliation on this paper:** ${lead.institutions.join('; ')}`
    );
  if (link) lines.push('', `![[${link}#About]]`);
  lines.push('', callout(lead, facts, rating, today));
  return lines.join('\n');
}

// The person's current affiliation, and which database says so.
export function latestAffiliation(facts: AuthorFacts): [string, string] {
  if (facts.orcid?.employer) return [facts.orcid.employer, 'ORCID'];
  if (facts.openalex?.latestAffiliation)
    return [facts.openalex.latestAffiliation, 'OpenAlex'];
  if (facts.s2?.affiliations.length)
    return [facts.s2.affiliations.join('; '), 'Semantic Scholar'];
  return ['', ''];
}

export function ownedBlock(
  r: LookupResult,
  photoPath: string,
  today: string
): string {
  const { lead, facts } = r;
  const lines = [OWNED_START];
  const wd = facts.wikidata;
  if (facts.photo && photoPath) {
    lines.push(
      `![[${photoPath}|200]]`,
      `*Photo: ${
        facts.photo.credit ? facts.photo.credit + ', ' : ''
      }via [Wikimedia Commons](${facts.photo.page})*`,
      ''
    );
  }
  if (wd?.about) lines.push(`- **About (Wikidata):** ${wd.about}`);
  if (wd?.died) lines.push(`- **Born–died:** ${wd.born || '?'} – ${wd.died}`);
  else if (wd?.born) lines.push(`- **Born:** ${wd.born}`);
  const [aff, from] = latestAffiliation(facts);
  if (aff) {
    lines.push(
      `- **Latest affiliation:** ${aff} *(${from}, ${today}; people move, so confirm on their page)*`
    );
  }
  if (facts.openalex?.field) {
    const t = facts.openalex.topic
      ? ` (most works on ${facts.openalex.topic})`
      : '';
    lines.push(`- **Field (OpenAlex):** ${facts.openalex.field}${t}`);
  }
  const links: string[] = [];
  if (lead.orcid) links.push(`[ORCID](https://orcid.org/${lead.orcid})`);
  if (lead.openalexId)
    links.push(`[OpenAlex profile](https://openalex.org/${lead.openalexId})`);
  if (wd?.wikipedia) links.push(`[Wikipedia](${wd.wikipedia})`);
  if (wd) links.push(`[Wikidata](https://www.wikidata.org/wiki/${wd.qid})`);
  if (facts.s2?.url) links.push(`[Semantic Scholar](${facts.s2.url})`);
  if (lead.name)
    links.push(`[Google Scholar search](${scholarSearchUrl(lead.name)})`);
  if (links.length) lines.push('- **Links:** ' + links.join(' · '));
  if (lines.length === 1) lines.push(NO_DETAILS);
  lines.push(OWNED_END);
  return lines.join('\n');
}

export function authorIds(
  r: LookupResult
): Record<'orcid' | 'openalex' | 'wikidata', string> {
  return {
    orcid: r.lead.orcid,
    openalex: r.lead.openalexId,
    wikidata: r.facts.wikidata?.qid || '',
  };
}

const yamlString = (s: string) => JSON.stringify(s);

export function newAuthorNote(
  r: LookupResult,
  rating: Rating,
  photoPath: string,
  today: string
): string {
  const props = [`type: author`, `name: ${yamlString(r.lead.name)}`];
  for (const [k, v] of Object.entries(authorIds(r)))
    if (v) props.push(`${k}: ${v}`);
  const [aff] = latestAffiliation(r.facts);
  if (aff)
    props.push(
      `affiliation: ${yamlString(aff)}`,
      `affiliation-checked: ${today}`
    );
  if (r.facts.wikidata?.bornIso)
    props.push(`born: ${r.facts.wikidata.bornIso}`);
  if (r.facts.wikidata?.diedIso)
    props.push(`died: ${r.facts.wikidata.diedIso}`);
  props.push(
    'tags: [author]',
    `confidence: ${rating.level}`,
    'verified: false'
  );
  return (
    `---\n${props.join('\n')}\n---\n# ${r.lead.name}\n\n## About\n` +
    `${ownedBlock(r, photoPath, today)}\n\n## Notes\n\n`
  );
}

// ------------------------------------------------------------------ notes

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)/;

export function frontmatterValue(text: string, key: string): string {
  const fm = FRONTMATTER.exec(text)?.[1] || '';
  const m = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(fm);
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
}

export function frontmatterAliases(text: string): string[] {
  const fm = FRONTMATTER.exec(text)?.[1] || '';
  const inline = /^aliases:[ \t]*\[(.*)\][ \t]*$/m.exec(fm);
  if (inline) {
    return inline[1]
      .split(',')
      .map((a) => a.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);
  }
  const block = /^aliases:[ \t]*\r?\n((?:[ \t]*-.*\r?\n?)+)/m.exec(fm);
  if (!block) return [];
  return block[1]
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/^[ \t]*-[ \t]*/, '')
        .trim()
        .replace(/^["']|["']$/g, '')
    )
    .filter(Boolean);
}

// Set a property in the note's front matter, adding it at the end if missing.
export function setProperty(text: string, key: string, value: string): string {
  const m = FRONTMATTER.exec(text);
  if (!m) return text;
  let fm = m[1];
  const line = `${key}: ${value}`;
  const re = new RegExp(`^${key}:.*$`, 'm');
  fm = re.test(fm) ? fm.replace(re, line) : fm + '\n' + line;
  return `---\n${fm}\n---${m[2] || '\n'}` + text.slice(m[0].length);
}

// Add ID properties the note doesn't have yet; never change existing ones.
export function addMissingIds(
  text: string,
  ids: Record<string, string>
): string {
  let out = text;
  for (const [k, v] of Object.entries(ids)) {
    if (v && !frontmatterValue(out, k)) out = setProperty(out, k, v);
  }
  return out;
}

// An existing author note gets the new details only if it is still a stub.
export function updateAuthorNote(
  text: string,
  r: LookupResult,
  photoPath: string,
  today: string
) {
  let out = text;
  const owned = new RegExp(
    `${OWNED_START.replace(
      /[.*+?^${}()|[\]\\]/g,
      '\\$&'
    )}[\\s\\S]*?${OWNED_END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`
  );
  const m = owned.exec(out);
  if (m && m[0].includes(NO_DETAILS)) {
    const block = ownedBlock(r, photoPath, today);
    if (!block.includes(NO_DETAILS)) out = out.replace(owned, () => block);
  }
  return addMissingIds(out, authorIds(r));
}

const PROMPT_LINE = /^[ \t]*\*[^*\n].*\*[ \t]*$/;

// Where the Author information section's body is, and whether it holds only
// the template's italic prompt and empty bullets.
export function emptyAuthorSection(
  text: string
): { start: number; end: number; prompt: string } | null {
  const h = new RegExp(`^${AUTHOR_HEADING}[ \\t]*$`, 'm').exec(text);
  if (!h) return null;
  const start = h.index + h[0].length;
  const rest = text.slice(start);
  const next = /^#{1,2}\s/m.exec(rest);
  const end = start + (next ? next.index : rest.length);
  const prompt: string[] = [];
  for (const line of text.slice(start, end).split(/\r?\n/)) {
    if (PROMPT_LINE.test(line)) prompt.push(line.trim());
    else if (!/^[ \t]*-?[ \t]*$/.test(line)) return null;
  }
  return { start, end, prompt: prompt.join('\n') };
}

export function fillAuthorSection(
  text: string,
  body: string,
  rating: Rating
): string {
  const sec = emptyAuthorSection(text);
  if (!sec) return text;
  const inner = (sec.prompt ? `\n${sec.prompt}\n\n` : '\n\n') + body + '\n\n';
  const out = text.slice(0, sec.start) + inner + text.slice(sec.end);
  if (!FRONTMATTER.test(out)) return out;
  return setProperty(
    setProperty(out, 'author-confidence', rating.level),
    'author-checked',
    'false'
  );
}

// Whether the callout's "I've checked" box is ticked; null with no callout.
export function authorCheckedBox(text: string): boolean | null {
  const m = /^>[ \t]*- \[(.)\] I've checked the author information/m.exec(text);
  return m ? m[1] !== ' ' : null;
}
