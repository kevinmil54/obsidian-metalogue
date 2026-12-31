import { Synthesizer } from '../../synthesis';
import { NOTES_BEGIN, NOTES_END, NOTES_HEADING, listedNotes, withTopics } from '../../synthesisCore';

jest.mock(
  'obsidian',
  () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const yaml = require('js-yaml');
    return {
      FuzzySuggestModal: class {},
      Notice: class {},
      TFile: class {},
      debounce: (fn: () => void) => fn,
      normalizePath: (p: string) => p,
      parseYaml: (s: string) => yaml.load(s),
      getFrontMatterInfo: (text: string) => {
        const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
        return { exists: !!m, frontmatter: m ? m[1] : '' };
      },
    };
  },
  { virtual: true }
);

/* eslint-disable @typescript-eslint/no-explicit-any */
const { TFile } = jest.requireMock('obsidian');
const yaml = jest.requireActual('js-yaml');

const SYNTHESIS = 'Synthesis notes/Synthesis - memory.md';
const permanent = (topics = '[memory]', title = '') =>
  `---\ntags: [permanent-note]\ntopics: ${topics}\n${title ? `title: ${title}\n` : ''}---\ntext\n`;
const synthesis = (items: string[], fm = 'topic: memory\ntopics: [memory]', own = 'My claim.') =>
  `---\ntype: synthesis\n${fm}\n---\n\n${own}\n\n${NOTES_HEADING}\n\n${[NOTES_BEGIN, ...items, NOTES_END].join('\n')}\n\n## Gaps\n- mine\n`;

// A vault whose index can differ from its files. `cached` replaces the indexed
// text of a note (null: the note has no index entry); `lost` notes are missing
// from Obsidian's file list too, though they are on disk.
function vault(
  disk: Record<string, string>,
  cached: Record<string, string | null> = {},
  lost: string[] = []
) {
  const files = new Map<string, any>();
  for (const path of Object.keys(disk)) {
    if (lost.includes(path)) continue;
    const f = new TFile();
    f.path = path;
    f.basename = path.split('/').pop()!.replace(/\.md$/, '');
    f.extension = 'md';
    files.set(path, f);
  }
  const app = {
    metadataCache: {
      getFileCache: (f: any) => {
        const text = f.path in cached ? cached[f.path] : disk[f.path];
        if (text === null) return null;
        const m = /^---\n([\s\S]*?)\n---/.exec(text);
        return { frontmatter: m ? yaml.load(m[1]) : undefined };
      },
    },
    vault: {
      getMarkdownFiles: () => Array.from(files.values()),
      getAbstractFileByPath: (p: string) => files.get(p) ?? null,
      read: async (f: any) => disk[f.path],
      process: async (f: any, fn: (t: string) => string) => (disk[f.path] = fn(disk[f.path])),
      create: async (p: string, body: string): Promise<string> => (disk[p] = body),
      createFolder: async (): Promise<void> => undefined,
      adapter: {
        exists: async (p: string) => p in disk,
        read: async (p: string) => disk[p],
      },
    },
  };
  const settings = {
    synthesisFolder: 'Synthesis notes',
    synthesisTemplatePath: '',
    synthesisMinNotes: 2,
    synthesisAutoCreate: true,
    newNoteFolder: 'Permanent notes',
  };
  const synth: any = new Synthesizer({ app } as any, () => settings, async () => undefined);
  return { synth, disk, app, settings };
}

const names = (text: string) => listedNotes(text).map((n) => n.name);
const A = 'Permanent notes/A.md';
const B = 'Permanent notes/B.md';

describe('a list is not emptied by an incomplete index', () => {
  const start = () => ({ [A]: permanent(), [B]: permanent(), [SYNTHESIS]: synthesis(['- [[A]]', '- [[B]]']) });

  test('notes with no index entry stay', async () => {
    const v = vault(start(), { [A]: null, [B]: null });
    const before = v.disk[SYNTHESIS];
    await v.synth.refreshAll();
    expect(v.disk[SYNTHESIS]).toBe(before);
  });
  test('notes missing from the file list stay', async () => {
    const v = vault(start(), {}, [A, B]);
    await v.synth.refreshAll();
    expect(names(v.disk[SYNTHESIS])).toEqual(['A', 'B']);
  });
  test('notes indexed with old properties stay', async () => {
    const v = vault(start(), { [A]: permanent('[other]') });
    await v.synth.refreshAll();
    expect(names(v.disk[SYNTHESIS])).toEqual(['A', 'B']);
  });
  test('a note whose properties cannot be read stays, with its title', async () => {
    const files = { ...start(), [A]: '---\ntopics: [memory\n---\n' };
    files[SYNTHESIS] = synthesis(['- [[A|Full title]]', '- [[B]]']);
    const v = vault(files, { [A]: null });
    await v.synth.refreshAll();
    expect(v.disk[SYNTHESIS]).toContain('- [[A|Full title]]\n- [[B]]');
  });
  test('a synthesis note indexed with an old topic waits', async () => {
    const files = start();
    const v = vault(files, { [SYNTHESIS]: synthesis([], 'topic: old') });
    const before = v.disk[SYNTHESIS];
    await v.synth.refreshAll();
    expect(v.disk[SYNTHESIS]).toBe(before);
  });
});

describe('notes that should leave the list still do', () => {
  test('cited, deleted, off-topic and untagged notes leave; new ones join', async () => {
    const v = vault({
      [A]: permanent(),
      [B]: permanent('[other]'),
      'Permanent notes/C.md': '---\ntopics: [memory]\n---\n',
      'Permanent notes/New.md': permanent(),
      [SYNTHESIS]: synthesis(
        ['- [[A]]', '- [[B]]', '- [[C]]', '- [[Deleted]]'],
        'topic: memory\ntopics: [memory]',
        'Claim [[A|a]].'
      ),
    });
    await v.synth.refreshAll();
    expect(names(v.disk[SYNTHESIS])).toEqual(['New']);
    expect(v.disk[SYNTHESIS]).toContain('- mine');
  });
  test('a cited note leaves even when the index has lost it', async () => {
    const v = vault(
      { [A]: permanent(), [SYNTHESIS]: synthesis(['- [[A]]'], 'topic: memory', '[[A]]') },
      { [A]: null }
    );
    await v.synth.refreshAll();
    expect(names(v.disk[SYNTHESIS])).toEqual([]);
  });
});

test('a change during a pass leads to another pass', async () => {
  const v = vault({ [A]: permanent(), [SYNTHESIS]: synthesis([]) });
  let passes = 0;
  v.synth.refreshAll = async () => {
    if (++passes === 1) await v.synth.runPass();
  };
  await v.synth.runPass();
  await new Promise((r) => setTimeout(r, 0));
  expect(passes).toBe(2);
});

describe('topics', () => {
  test('a new synthesis note gets topics', async () => {
    const v = vault({ [A]: permanent(), [B]: permanent() });
    await v.synth.createReady(null, false);
    expect(v.disk[SYNTHESIS]).toContain('topic: memory\ntopics: [memory]\n');
  });
  test('so does one made from a template with an empty topics line', async () => {
    const v = vault({
      [A]: permanent(),
      [B]: permanent(),
      'T.md': '---\ntype: synthesis\ntopic:\ntopics: []\n---\n',
    });
    v.settings.synthesisTemplatePath = 'T.md';
    await v.synth.createReady(null, false);
    expect(v.disk[SYNTHESIS]).toContain('topic: memory\ntopics: [memory]\n');
  });
  test('an existing one gets it on refresh, and a second refresh changes nothing', async () => {
    const v = vault({ [A]: permanent(), [SYNTHESIS]: synthesis(['- [[A]]'], 'topic: memory') });
    await v.synth.refreshAll();
    const once = v.disk[SYNTHESIS];
    expect(once).toBe(synthesis(['- [[A]]']));
    await v.synth.refreshAll();
    expect(v.disk[SYNTHESIS]).toBe(once);
  });
  test('a note without the marked block is left alone', async () => {
    const own = '---\ntype: synthesis\ntopic: memory\n---\nmine\n';
    const v = vault({ [A]: permanent(), [SYNTHESIS]: own });
    await v.synth.refreshAll();
    expect(v.disk[SYNTHESIS]).toBe(own);
  });

  const fm = (s: string) => `---\n${s}\n---\nbody\n`;
  test('a single value follows a renamed topic, in either list style', () => {
    const want = fm('topic: new\ntopics: [new]\nstatus: draft');
    expect(withTopics(fm('topic: new\ntopics: [old]\nstatus: draft'), 'new', ['old'])).toBe(want);
    expect(withTopics(fm('topic: new\ntopics:\n  - old\nstatus: draft'), 'new', ['old'])).toBe(want);
    expect(withTopics(fm('topic: new\ntopics:\n- old\nstatus: draft'), 'new', ['old'])).toBe(want);
  });
  test('a hand-written list keeps its values', () => {
    expect(withTopics(fm('topic: new\ntopics: [a, b]'), 'new', ['a', 'b'])).toBe(
      fm('topic: new\ntopics: [new, a, b]')
    );
    const has = fm('topic: New\ntopics: [a, new]');
    expect(withTopics(has, 'New', ['a', 'new'])).toBe(has);
  });
  test('Windows line endings are kept', () => {
    const crlf = (s: string) => s.replace(/\n/g, '\r\n');
    expect(withTopics(crlf(fm('topic: x')), 'x', undefined)).toBe(crlf(fm('topic: x\ntopics: [x]')));
    expect(withTopics(crlf(fm('topic: x\na: 1')), 'x', undefined)).toBe(
      crlf(fm('topic: x\ntopics: [x]\na: 1'))
    );
    expect(withTopics(crlf(fm('topic: x\ntopics: [y]')), 'x', ['y'])).toBe(
      crlf(fm('topic: x\ntopics: [x]'))
    );
  });
  test('a topic YAML would misread is quoted, and an unfindable property is left', () => {
    expect(withTopics(fm('topic: "a: b"'), 'a: b', undefined)).toContain('topics: ["a: b"]');
    const odd = fm('topic: x\n"topics": [y]');
    expect(withTopics(odd, 'x', ['y'])).toBe(odd);
  });
});
