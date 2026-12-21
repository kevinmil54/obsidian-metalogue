// Vault and network side of the author lookup (see authorLookupCore.ts).
import { TFile, TFolder, normalizePath, requestUrl } from 'obsidian';

import { getApp } from './appRef';
import {
  FetchJson,
  LookupResult,
  authorIds,
  emptyAuthorSection,
  fillAuthorSection,
  frontmatterAliases,
  frontmatterValue,
  literatureSection,
  lookUpAuthor,
  newAuthorNote,
  normTitle,
  rate,
  safeFilename,
  updateAuthorNote,
} from './authorLookupCore';
import { moment } from './moment';
import type { TemplateSettings } from './templateSettings';

const USER_AGENT =
  'Metalogue Obsidian plugin (https://github.com/kevinmil54/obsidian-metalogue)';
const TIMEOUT_MS = 12000;
const PHOTO_FOLDER = 'Attachments/Authors';

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error('timed out')), ms);
    p.then(
      (v) => {
        window.clearTimeout(t);
        resolve(v);
      },
      (e) => {
        window.clearTimeout(t);
        reject(e);
      }
    );
  });
}

const fetchJson: FetchJson = async (url, headers) => {
  const res = await withTimeout(
    requestUrl({
      url,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
        ...(headers || {}),
      },
      throw: false,
    }),
    TIMEOUT_MS
  );
  if (res.status === 404) return null;
  if (res.status < 200 || res.status >= 300)
    throw new Error(`HTTP ${res.status}`);
  return res.json;
};

type Ids = Record<'orcid' | 'openalex' | 'wikidata', string>;

// Finds the author's existing note: by ORCID, OpenAlex or Wikidata ID, then
// by exact name or alias. A note with the same name but different IDs is
// someone else, so the new note gets the ID in its name.
async function findAuthorNote(
  folder: string,
  name: string,
  ids: Ids
): Promise<{ path: string; file: TFile | null }> {
  const vault = getApp().vault;
  const dir = vault.getAbstractFileByPath(folder);
  const files =
    dir instanceof TFolder
      ? dir.children.filter(
          (f): f is TFile => f instanceof TFile && f.extension === 'md'
        )
      : [];
  const want = normTitle(name);
  let byName: { file: TFile; text: string } | null = null;
  for (const f of files) {
    const text = await vault.cachedRead(f);
    for (const k of Object.keys(ids) as (keyof Ids)[]) {
      const v = frontmatterValue(text, k);
      if (ids[k] && v && v.toLowerCase() === ids[k].toLowerCase())
        return { path: f.path, file: f };
    }
    if (
      !byName &&
      (normTitle(f.basename) === want ||
        normTitle(frontmatterValue(text, 'name')) === want ||
        frontmatterAliases(text).some((a) => normTitle(a) === want))
    ) {
      byName = { file: f, text };
    }
  }
  const stem = safeFilename(name);
  if (byName) {
    const existing = byName.text;
    const clash = (Object.keys(ids) as (keyof Ids)[]).some((k) => {
      const v = frontmatterValue(existing, k);
      return ids[k] && v && v.toLowerCase() !== ids[k].toLowerCase();
    });
    if (!clash) return { path: byName.file.path, file: byName.file };
    const tag = ids.orcid || ids.openalex || ids.wikidata;
    return { path: normalizePath(`${folder}/${stem} (${tag}).md`), file: null };
  }
  return { path: normalizePath(`${folder}/${stem}.md`), file: null };
}

async function ensureFolder(path: string) {
  const vault = getApp().vault;
  if (!path || vault.getAbstractFileByPath(path)) return;
  await vault.createFolder(path).catch(() => undefined);
}

async function savePhoto(r: LookupResult): Promise<string> {
  const photo = r.facts.photo;
  if (!photo) return '';
  const vault = getApp().vault;
  const ext = (
    /\.(jpe?g|png|gif|webp|svg)(?:$|\?)/i.exec(photo.url)?.[1] || 'jpg'
  ).toLowerCase();
  const path = normalizePath(
    `${PHOTO_FOLDER}/${safeFilename(r.lead.name)}.${ext}`
  );
  if (vault.getAbstractFileByPath(path)) return path;
  try {
    const res = await withTimeout(
      requestUrl({
        url: photo.url,
        headers: { 'User-Agent': USER_AGENT },
        throw: false,
      }),
      TIMEOUT_MS
    );
    if (res.status < 200 || res.status >= 300) return '';
    await ensureFolder(PHOTO_FOLDER);
    await vault.createBinary(path, res.arrayBuffer);
    return path;
  } catch {
    return '';
  }
}

export interface AuthorLookupOptions {
  enabled: boolean;
  template: TemplateSettings;
}

// Fills the Author information section of a note that is about to be
// created, and creates or completes the lead author's note. Returns the
// note's text, unchanged when there is nothing to fill or lookup is off.
export async function addAuthorInfo(
  rendered: string,
  item: Record<string, any>,
  opts: AuthorLookupOptions
): Promise<string> {
  const mode = opts.template.authorInfo;
  if (!opts.enabled || mode === 'none' || !emptyAuthorSection(rendered))
    return rendered;
  try {
    const today = moment().format('YYYY-MM-DD');
    const r = await lookUpAuthor(item, fetchJson, {
      photos: mode === 'photos',
    });
    if (!r.lead.name) return rendered;
    const rating = rate(r.lead, r.facts);

    const folder = normalizePath(opts.template.authorNotes || 'Authors');
    const vault = getApp().vault;
    const found = await findAuthorNote(folder, r.lead.name, authorIds(r));
    const photoPath = await savePhoto(r);
    if (found.file) {
      const file = found.file;
      await vault.process(file, (old) =>
        updateAuthorNote(old, r, photoPath, today)
      );
    } else {
      await ensureFolder(folder);
      await vault.create(
        found.path,
        newAuthorNote(r, rating, photoPath, today)
      );
    }
    const link = found.path.replace(/\.md$/, '');
    return fillAuthorSection(
      rendered,
      literatureSection(r, link, rating, today),
      rating
    );
  } catch (e) {
    console.error('Metalogue: author lookup failed', e);
    return rendered;
  }
}
