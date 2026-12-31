# Metalogue

An Obsidian plugin for the path from reading to writing: build your own
database of readings, take literature notes, turn them into permanent and
synthesis notes, and keep a log of your writing process. One plugin covers
the whole loop:

- **Import a paper from Zotero** into a structured literature note (title,
  authors, citekey, APA reference).
- **Look up who wrote it.** A new note's Author information section is
  filled from free scholarly databases (OpenAlex, ORCID, Wikidata, with
  Semantic Scholar and Crossref as fallbacks): the lead
  author, their affiliation and links, a note for the author, and a
  confidence rating with a box to tick once you've checked it. No account
  or AI is needed.
- **Sync highlights while you type.** Read in Zotero's PDF reader with the
  note open beside it; click the highlighter button at the top-right of the
  note (also in the left ribbon), or run
  **"Sync highlights into current note"**, and every new highlight and
  comment lands under "Quotes worth keeping" with its printed page number —
  without touching anything typed in the note.
- **Progress-colored syllabus links.** Links to literature notes show
  whether the student has made the note, synced highlights into it, or
  written in it.
- **"open pdf" that works for every student.** A class copy of the
  instructor's syllabus links each reading through the student's own
  literature note to their own copy of the PDF.
- **Package a week's notes for upload.** A link under each week of the
  class copy of the syllabus zips the student's literature notes for that
  week (one file per reading, the student's name in the zip's name) and
  shows the zip, ready for Canvas.
- **Promote candidates.** Checking a box under `## Permanent note candidates`
  in a note tagged `literature-note` creates a permanent note from a
  template and turns the line into a link to it.
- **Synthesis notes.** A synthesis note collects all the permanent notes on
  a given topic, which can then be organized to create a note containing
  what you know on that topic.
- **Projects.** A **New project** command asks for a category and a name and
  makes the project's folder, its project note and a metalogue (a dated
  conversation about your work, written to your instructor or an imagined
  reader). **▶️ Start** and **🛑 Stop** links in the metalogue time each writing session and
  keep a log you can open in a spreadsheet.

## Why "Metalogue"?

The name comes from the anthropologist and systems thinker Gregory Bateson
(1904–1980). His 1972 book *Steps to an Ecology of Mind* opens with a series
of "metalogues." These are short conversations between a father and his
daughter about questions like why things get in a muddle or why things have
outlines. What made them metalogues, not just dialogues, is that each
conversation acts out the problem it discusses. In Bateson's words, "the
structure of the conversation as a whole is also relevant" to its subject.

Metalogue borrows that idea for reading and writing. Each literature note is
one side of a conversation with a reading: the author's words, with page
numbers, next to your responses. Permanent and synthesis notes carry that
conversation across readings. Each writing project also keeps a metalogue: a
running dialogue, with your instructor or an imagined reader, about the writing
as you do it. Because it is itself writing about writing, the conversation
takes part in the problem it discusses, as Bateson's metalogues did.

Bateson, G. (1972). *Steps to an ecology of mind*. Chandler. (Reissued 2000,
University of Chicago Press.)

## Guides

Try it first: the [Metalogue sample vault](https://github.com/kevinmil54/metalogue-sample-vault)
is a ready-made vault with a four-week sample course, eight openly licensed
readings and their Zotero collection, and Metalogue already installed.

Students' setup instructions: [STUDENT-SETUP-GUIDE.md](STUDENT-SETUP-GUIDE.md).
Upgrading from Writer's Cabin, Second Reader or the 1.x plugins:
[UPDATING.md](UPDATING.md).

Desktop only (macOS, Windows, Linux) — Zotero import talks to the Zotero
desktop app and runs a PDF helper, which Obsidian mobile can't do.

## Install

1. In Obsidian, open Settings → Community plugins and turn off Restricted
   mode if it's on.
2. Click Browse, search for "Metalogue", and click Install.
3. Click Enable.
4. Open Settings → Metalogue and click the download button next to
   "PDF Utility". Highlight sync and PDF import need it.

Requires Zotero 7 with the Better BibTeX plugin, and Zotero's "Allow other
applications to communicate with Zotero" setting turned on.

### Installing through BRAT

To install the latest release before it reaches the community directory,
use BRAT instead of steps 1–3:

1. Install the **BRAT** community plugin (Settings → Community plugins →
   Browse → search "BRAT").
2. Command Palette → **"BRAT: Add a beta plugin for testing."**
3. Paste this repo: `kevinmil54/obsidian-metalogue`
4. Enable **"Metalogue"** in Settings → Community plugins.

If you installed it through BRAT and it's now in the directory, open BRAT's
settings and remove `kevinmil54/obsidian-metalogue` from its list
of beta plugins, leaving Metalogue installed. Obsidian then updates it
from the community directory. The plugin ID is the same in both places, so
your settings carry over.

## Keeping figures and tables

To keep a figure or table, draw a box around it with the select-area tool in
Zotero's PDF reader, then sync highlights. The image comes into the note
under "Quotes worth keeping" with its page number. To add a screenshot from
somewhere else, put it in the note's "Figures & images" section with
`![[filename]]`.

## Network use and access outside your vault

Metalogue works with the Zotero desktop app and a small PDF utility, so it
does a few things beyond reading and writing notes in your vault.

### Network use

- **Zotero on your own computer.** The plugin talks to Zotero's Better BibTeX
  plugin at `http://127.0.0.1` (port 23119 for Zotero, 24119 for Juris-M, or a
  port you set). This is how it looks up citations, imports papers, and reads
  your highlights. The connection stays on your computer.
- **Downloading the PDF utility from GitHub.** Highlight sync and PDF import use
  [pdfannots2json](https://github.com/mgmeyers/pdfannots2json), a program by
  mgmeyers that reads annotations out of PDF files. Metalogue downloads the
  version for your operating system from that project's GitHub releases page.
  The first download happens when you click the download button next to
  "PDF Utility" in the plugin's settings. After a Metalogue update that
  needs a newer version of the utility, the plugin downloads it again when
  Obsidian starts. To manage the utility yourself, enter the path to your own
  copy under "PDF Utility Path Override" in the settings, and Metalogue
  will never download it. Before anything is installed, the download is checked
  against a SHA-256 checksum built into the plugin, and a file that does not
  match is discarded.

- **Author lookup in free scholarly databases.** When a paper is imported
  into a new note, Metalogue looks up its lead author (see
  [Author lookup](#author-lookup)). It sends the paper's DOI (or, without
  one, its title and year) to [OpenAlex](https://openalex.org), and the
  author's ORCID or OpenAlex ID to [ORCID](https://orcid.org) and
  [Wikidata](https://www.wikidata.org); with photos on, it downloads the
  author's photo from Wikimedia Commons. As fallbacks, it sends the DOI to
  [Semantic Scholar](https://www.semanticscholar.org) and
  [Crossref](https://www.crossref.org). It never contacts Google Scholar,
  and no AI service is used. No account or key is used, and nothing from
  your notes is sent. Turn it off under Settings → Metalogue →
  "Look up author information for new notes", or with
  `{#- author-info: none -#}` in the template.

The plugin makes no other network connections. It does not send your notes,
highlights or reading activity anywhere, and it collects no usage data.

### Files and programs outside your vault

- **Zotero attachments.** To import highlights and images, the plugin reads PDF
  files and image files from Zotero's storage folder and copies the images it
  needs into your vault.
- **Running the PDF utility.** The plugin runs pdfannots2json on the PDF you're
  importing from. It also runs Tesseract, if you've installed it and turned on
  "Image OCR" in the settings.
- **Showing a week's package.** Packaging a week's notes makes a zip file in the
  vault's `Uploads` folder and then opens Finder (or Explorer) to show it.

No account or payment is needed. Metalogue is free and open source under
the GPL-3.0 license.

## Upgrading from Writer's Cabin (3.0) or Second Reader (2.x)

Metalogue is the new name of the plugin previously called **Writer's Cabin**
and, before that, **Second Reader**. It is published under a new plugin id
(`metalogue`). Install Metalogue (steps above); on first start it imports all
of your settings from the old install and shows a reminder until the old
plugin is turned off and uninstalled. Nothing in your notes needs to change:
old `obsidian://writers-cabin` and `obsidian://second-reader` links, the
`#sr-candidate` tag, and metalogues and project letters written by earlier
versions all keep working. If you override the progress colors in a CSS
snippet, rename `--cabin-lit-…` (or `--sr-lit-…`) variables to the
`--metalogue-lit-…` names.

## Upgrading from 1.x (Promote Candidates + Zotero Integration)

On first start with no settings of its own, the plugin copies the import
formats and other settings from the community **Zotero Integration** plugin
(`obsidian-zotero-desktop-connector`), then shows a reminder until that
plugin is turned off. Commands are renamed from "Zotero Integration: …" to
"Metalogue: …".

## For instructors: preparing a class

Students get the readings as a Zotero RDF file and the syllabus as an
Obsidian note. Each student's notes are built from *their own* Zotero copy
of each reading, so highlight sync and "open pdf" work on their machine and
their highlights stay private.

**1. Export the readings from Zotero.** Right-click the course collection →
**Export Collection…** → Format **Zotero RDF**:
- check **Export Files** (so the PDFs are included);
- uncheck **Export Notes** (your Zotero notes stay yours);
- if **Include Annotations** appears, leave it **unchecked** — otherwise
  your highlights are written into the students' PDFs.

Zip the exported folder (the `.rdf` file plus its `files` folder) and post
it on Canvas. Students import it per the setup guide (step 3b). For readings
added later, export just those into a new file.

Item IDs and citekeys are not preserved by an import — each student's Zotero
assigns its own — which is why the syllabus can't link straight to PDFs and
uses the student's literature note instead (below).

**2. Make the students' copy of the syllabus.** Keep one master syllabus in
your own vault, with your own `zotero://open-pdf/...` links (they work only
on your computer). Open it and run **"Metalogue: Make class copy of
syllabus."** It writes `<syllabus name> - student copy.md` next to it, with
every Zotero link rewritten to
`obsidian://metalogue?open-pdf=<literature note title>` — the literature
note named on the same line (the link after "Literature note:", else the
line's first `[[link]]`). On a student's computer that opens *their* copy:
the note's `pdf:` property, or, for notes made before 2.2, the PDF found in
Zotero by the note's citekey (then saved into the note). Zotero links with no
note on their line become plain text and are listed in the notice.
Literature-note links are also pointed at the name each student's import
will give the note — computed from the linked note's `title` with the
import's file-name rules — when that differs from your note's name (e.g. a
Zotero title ending in a period); they keep displaying as written
(`[[Student name|Your name]]`). Re-run
the command after every syllabus edit; the copy carries a do-not-edit banner.

Literature-note links in the syllabus only resolve if students keep the
note names the import produces, so the output path template should name
notes the way the syllabus links do (e.g. `Literature notes/{{title}}.md`).

**Packaging links.** The class copy also gets a line under every `Week N`
heading (any heading level) whose section links to a note:
`[Package my Week N literature notes for upload](obsidian://metalogue?package-week=N&syllabus=<copy name>)`.
On a student's computer it collects the literature notes linked in that
week's section that the student has made, writes
`Uploads/<course> Week NN literature notes - <student name>.zip` (the notes
sit in a folder of that name inside the zip, with any embedded images under
`attachments/`), and shows the zip in Finder or Explorer. `<course>` comes
from the syllabus's `course` property ("ED 336/536 & …" → "ED 336"). The
notes are copied only into the zip, never into the vault, so they can't make
`[[links]]` ambiguous. Readings without a note, and notes that are still blank (nothing but
template text, as for link colors), are skipped and named in the notice. The student's name is asked for once and stored in the plugin
settings.

**3. Link colors.** Any link to a literature note (frontmatter `citekey` or
tag `literature-note`) is colored by the student's progress, in reading view
and the editor: no class while the note doesn't exist (Obsidian's unresolved
style), `metalogue-lit-untouched`, `metalogue-lit-highlights`, `metalogue-lit-worked`. Colors are
the CSS variables `--metalogue-lit-highlights-color` and `--metalogue-lit-worked-color`
(yellow and green by default) — override them in a CSS snippet. "Worked"
means any body line that isn't template text (`src/litNoteState.ts`; the
import formats' own template files count as template text too);
frontmatter and synced quotes don't count.

## Going to the next class session

In a long syllabus, run **Metalogue: Go to the next class session in this syllabus** (assign a hotkey under Settings > Hotkeys) to scroll to the week the class meets next. It reads the `Week N (Month day)` headings and picks the earliest week whose date is today or later, so on a class day it goes to today's class and in between classes to the next one. Before the course starts it goes to the first week, after the last class to the last. It scrolls in editing or reading view and never changes the note.

## Zotero links in handed-out notes

Literature notes from early course packages have an empty `zotero:` property and no "Open PDF · Open in Zotero" line under the title. Metalogue fills these in when Obsidian starts, when the student clicks "open pdf" for that reading, and when they sync highlights into the note; **Metalogue: Fill in Zotero links in literature notes** does it for every note at once. Only those lines change (and a `pdf:` property is added if missing), so nothing a student has written is touched (`src/zoteroLinks.ts`).

## Course updates

To send students new or revised literature notes partway through a term, give them a folder that holds `Literature notes/` (and, if needed, `Attachments/` and `Templates/`). Students put the whole folder anywhere in their vault and run **Metalogue: Bring in course update (new literature notes)** from the command palette. For each note in the update:

- if the student has no note with that name, it's added to `Literature notes/`;
- if the student's note is still blank (only template text), it's replaced with the new version;
- if the student has written anything in it or synced highlights into it, it's left alone.

Images and other files are added only where nothing with that name exists, and the update's templates replace the vault's. The update folder then goes to the trash, so no note name appears twice. A message lists the notes that were kept.

## Templates

- **Literature Note Template - Zotero Import.md** — set as the template of
  an Import Format (plugin settings → Zotero import & highlight sync → Import
  Formats). Sync uses the format whose template path contains "Literature
  Note" (else the first format).
- The title of a new permanent, synthesis or project note goes in its
  `title:` property. Obsidian shows the note's name above the text, so a
  `# {{title}}` heading in a template (or `# <% tp.file.title %>`) is left
  out of the notes made from it.
- **Permanent Note Template.md** — filled in when a candidate is promoted.
  Supports `{{title}}`, `{{date}}`, `{{source}}`, `{{tags}}`, `{{topics}}`,
  `{{details}}`. `{{topics}}` is the literature note's `topics:` property
  (list or comma-separated text), so a paper's topics become the starting
  topics of each permanent note promoted from it; edit them on the permanent
  note when one idea belongs to a different topic. A template with no
  `{{topics}}` and no `topics:` line gets a `topics: [...]` line added to the
  note being made (never to the template) when the literature note has topics.

## Promoting candidates

- Checking a box under `## Permanent note candidates` in a literature note
  creates a permanent note in the permanent-note folder (default
  `Permanent notes`) and turns the line into a link to it. Lines indented
  under the candidate carry over as `{{details}}`.
- A line that is already a link to a promoted note is never promoted again.
  Text typed after that link is added to the linked note under
  `## Core idea`, and the line goes back to being just the link. A done date
  added by the Tasks plugin is ignored. A candidate with a link in the middle
  of it is skipped.

## Projects

- **New project** (command, or a link `obsidian://metalogue?new-project=1`
  anywhere in the vault) asks for a category, then a name. It makes a folder
  for the project, a project note from the category's template, and
  `<name> - metalogue.md` from the metalogue template, then opens the
  project note. The category is saved in the project note's `category:`
  property, so it can change later without moving anything. A template that
  uses Templater is run through Templater, with the name, category and output
  type in `window.metalogueNewProject` so it can skip its own prompts.
- **The metalogue** is a dated log of your work on the project. Its
  **▶️ Start** link (`obsidian://metalogue?project-timer=start`) starts a
  session and adds a timed entry for today. **🛑 Stop**
  (`…?project-timer=stop`) ends it and shows the session's length and the
  project's total; pressing Stop again shows the last session. A session left
  open more than four hours asks whether to count it. The commands **Start a
  session in this metalogue** and **Stop the session in this metalogue** do the
  same, and **Add or update Start/Stop links in this metalogue** adds the links
  to a metalogue made without them (project letters made by earlier versions
  included — they keep working as metalogues).
- Each session is a row in a CSV file (default
  `Projects/project-time-log.csv`): project, category, letter (the metalogue's
  path), start, end and
  minutes, in local time.
- Settings: Projects (categories, one per line as `Name` or
  `Name | folder | template`; projects folder; project note and metalogue
  templates; time log path). The default categories are Talks, Academic
  writing, Substack posts, Programming, Other academic and Personal.

The logic is in `src/projectsCore.ts` (covered by `projects.test.ts`);
`src/projects.ts` does the vault work.

## Synthesis notes

A synthesis note collects all the permanent notes on a given topic, which
can then be organized to create a note containing what you know on that
topic. Metalogue creates the note and keeps one list in it:
the permanent notes on the topic that the note does not link to yet. As you
cite a permanent note in your own writing, it leaves the list. Metalogue also
keeps the note's `topics:` property matching its `topic:`. Everything else in
the note is yours and is never changed or reordered.

- A permanent note is one tagged `permanent-note`; its topics are its
  `topics:` property (a list, or comma-separated text).
- When a topic reaches the minimum number of permanent notes (default 4) and
  no synthesis note has that topic, a note is created in the synthesis folder
  (default `Synthesis notes`) and a notice says so. This happens when a
  permanent note that lists the topic is added or edited. It does not run at
  startup, and a note you delete is not made again automatically.
- A synthesis note is any note in the synthesis folder, or with
  `type: synthesis`, whose `topic:` property names the topic (case ignored).
- The note's `topics:` property is kept matching `topic:`, so the note shows
  up when you filter by `topics`. If `topics:` is missing or has one value, it
  is set to the topic. If you have listed several, the topic is added when it
  isn't there and yours are kept. Topics are not copied from the permanent
  notes. This happens when the list below is refreshed.
- New notes use the template at the synthesis template path (default
  `Templates/Synthesis Note Template.md`). `{{title}}`, `{{date}}` and
  `{{topic}}` are filled in, as are the Templater title, date and topic
  prompt used in the instructor template, and the topic is written to the
  `topic:` property. A template with any other Templater expression falls
  back to a built-in note. A Dataview query under "Permanent notes not yet
  used" is replaced by the plugin's list so the notes aren't shown twice.
- The list lives between `%% begin synthesis-notes %%` and
  `%% end synthesis-notes %%` under the "Permanent notes not yet used"
  heading (2.11 called it "Permanent notes on this topic"; the old heading is
  renamed on the next refresh). It is refreshed when permanent notes are
  added, edited, renamed or deleted, and a few seconds after you stop editing
  the synthesis note, since a note you link there leaves the list. Any link
  to the permanent note counts, whether plain, aliased or to a heading.
  Only notes that already have the markers are refreshed on their own; a
  synthesis note you wrote yourself is left alone.
- A permanent note leaves the list only when you link it, or when its own file
  shows that it was deleted, no longer has the topic or is no longer tagged
  `permanent-note`. If Obsidian's index is incomplete, which can happen when
  another program changes many files, the list keeps its entries.
- Each entry is shown with the permanent note's full `title:` as the link
  text, so a long claim whose file name was shortened is still readable.
- Commands: **Create synthesis notes for topics with enough permanent notes**
  (all topics, including ones made before the plugin was updated) and **Add or
  refresh the permanent-notes list in this synthesis note**.
- **Cite a permanent note here** (in a synthesis or project note): opens a
  search box of the permanent notes that the note does not link to yet. In a
  synthesis note these are the permanent notes on its topic; in a project note
  (`type: project`) they are all permanent notes, with those that share a
  topic with the project's `synthesis:` notes listed first. The search box
  shows full titles and inserts a link at the cursor. With text selected, the
  selection becomes the link text; otherwise the title is inserted and
  selected so you can type your own words over it. A note you have linked is
  no longer offered. Assign a hotkey under Settings > Hotkeys.
- Settings: Synthesis notes (automatic creation on or off, minimum notes,
  folder, template path).

The logic is in `src/synthesisCore.ts` (no Obsidian imports, covered by
`synthesis.test.ts`); `src/synthesis.ts` does the vault work.

### Template settings

The literature-note template starts with a few settings, written as template comments so they never appear in notes:

```
{#- Metalogue settings. These lines never appear in your notes. -#}
{#- reference-style: apa -#}
{#- author-info: photos -#}
```

- **reference-style** is the Zotero style used for `{{bibliography}}`, the "Reference" line. Use the style's ID as Zotero knows it, for example `apa`, `chicago-author-date` or `modern-language-association`; the style must be installed in Zotero. It takes priority over the import format's Bibliography Style. If you change it, also change the "(APA)" in the template's **Reference (APA):** label.
- **author-info** decides what the [author lookup](#author-lookup) adds to a new note: `none` adds nothing, `basic` adds the lead author's name, affiliation and links, and `photos` also adds a photo from Wikimedia Commons. Without the setting, `basic` is used when the template has an "## Author information" section. The standalone `add_author_info.py` reads the same setting.
- **author-notes** is the folder for author notes, if not `Authors`, for example `{#- author-notes: People/Authors -#}`.

Keep the dashes inside `{#-` and `-#}`; they stop the comments from leaving blank lines above the note's properties.

## Author lookup

When a paper is imported into a **new** note whose template has an empty
`## Author information` section, Metalogue looks up the lead author before
it creates the note. It uses only free databases that need no account, and
**no AI at any point**: every line comes from a database record, copied as
it is.

1. **OpenAlex** finds the paper by its DOI. Without a DOI it searches by
   title, and accepts a match only when the title is the same, the year is
   within one and the first author's surname matches. The lead author is the
   corresponding author when OpenAlex records one, otherwise the first
   author. OpenAlex also gives the author's latest affiliation and field.
2. **ORCID** is read through the ORCID iD that OpenAlex lists, for the
   person's name and current employer.
3. **Wikidata** is matched by ORCID iD or OpenAlex ID, never by name alone,
   for a one-line description, dates, Wikipedia page and (with
   `author-info: photos`) a photo.
4. **Fallbacks.** If OpenAlex has no record of the paper, **Semantic
   Scholar** is asked for it by DOI, and its first author becomes the lead
   author. If no ORCID iD has turned up, the publisher's **Crossref** record
   of the paper is checked for one (only for an author with the same
   surname). If nothing else has confirmed the person, Semantic Scholar's
   record of the same paper can.
5. **Google Scholar** has no public API and asks that automated tools
   respect its robots.txt, so Metalogue never contacts it. Each author note
   instead gets a "Google Scholar search" link that opens Scholar's author
   search for the name, so the student can find the profile themselves.

The section gets the lead author (linked to their author note), the other
authors, the affiliation on the paper, an embed of the author note's
"About" section, and a folded callout:

```
> [!info]- Author info: sources and confidence
> - **Sources:** [OpenAlex](…), [ORCID](…), [Wikidata](…)
> - **Confidence:** High. OpenAlex found the paper by the paper's DOI, and ORCID agrees on the person.
> - **Gathered by:** Metalogue, 2026-12-21, from free scholarly databases (no AI).
> - [ ] I've checked the author information in this note
```

Confidence is rated from how many independent records identify the person:

| Rating | When |
|---|---|
| High | OpenAlex (or, failing that, Semantic Scholar) matched the paper, and another record (ORCID, Wikidata or Semantic Scholar) agrees on the person |
| Medium | Only one database matched the paper and its author |
| Low | No database matched (only the name from Zotero is shown), the lookup failed, or ORCID's surname differs from the database's |

The rating is also written to the note's `author-confidence` property, with
`author-checked: false`, so a Bases or Dataview table can list the notes
still to check. Ticking or unticking the box updates `author-checked`. Databases make mistakes, especially with common names, so
the box asks the student to look.

Author notes go in `Authors/` (or the template's `author-notes` folder), one
per person, matched by ORCID, OpenAlex or Wikidata ID and then by name or
alias. A new author note has the IDs, `affiliation`, `confidence` and
`verified: false` as properties, and the details between
`%% author-info start %%` and `%% author-info end %%`. An existing author
note is only completed: if it still says *No details found yet.*, that
block is filled, and missing ID properties are added. Nothing else in it is
changed.

The lookup never edits a note that already exists, and leaves an Author
information section alone once anything is written in it. If the network
is down, the note still gets the lead author's name from Zotero, rated Low.
Each request gives up after 12 seconds. The generated lines don't count as
the student's own writing for the progress colors on syllabus links; a
ticked box does.

The logic is in `src/authorLookupCore.ts` (no Obsidian imports, covered by
`authorLookup.test.ts`); `src/authorLookup.ts` does the network and vault
work.

## Template upgrades

The current literature-note template ships inside the plugin (esbuild text
loader; `jest.text-transform.js` does the same for tests). If an import
format points at a Metalogue literature-note template that predates
highlight import (no `newAnnotations`) or the PDF link (no `pdfURI`), the
plugin offers to upgrade it: at
startup (until declined for that plugin version), before a sync (only if
highlight import is missing — the sync would add nothing, so it's blocked if
declined), before an import (optional), and via
**"Update literature-note template."** Only the `## Quotes worth keeping`
section and the `pdf:` / Open PDF lines are patched, so other customizations
survive; the old file is first
saved as `… (before Metalogue update).md`. The upgrade also adds a
`topics: []` line after `tags:` when the template has none. Templates without that heading
are never touched (`src/templateUpgrade.ts`).

## How highlight sync works

Quotes live in a plugin-owned block (`%% begin annotations %% … %% end
annotations %%`, hidden in Live Preview). Sync and re-import touch only that
block, through the live editor when the note is open, so typed text, cursor,
undo history, and unsaved keystrokes are preserved; if a student edits a
quote while Zotero is being queried, their edit wins and new quotes are
appended after it. Each quote carries a block id `^nb-<Zotero annotation
key>`; a highlight is added only if its id isn't already anywhere in the
note, so edited, trimmed, or moved quotes are never duplicated (and can be
linked to: `[[smith2023#^nb-ABCD1234]]`). Re-importing an existing note
never overwrites it. Page numbers use Zotero's page label (the printed page)
and fall back to the PDF page.

Template variables added for this: `newAnnotations` (annotations not yet in
the note) and `a.nbId` (the block-id-safe annotation id).

## Development

The Zotero import code is a fork of
[obsidian-zotero-integration](https://github.com/mgmeyers/obsidian-zotero-integration)
v3.2.1 by mgmeyers, which is GPL-3.0; this plugin is therefore distributed
under GPL-3.0 ([LICENSE.md](LICENSE.md)). Changes from upstream: highlight
sync and merge-instead-of-overwrite (`src/bbt/sync.ts`, `src/bbt/export.ts`),
the promote feature (`src/promote.ts`), a one-time settings import from the
upstream plugin, the PDF helper stored in this plugin's own folder instead of
upstream's hardcoded one, and a fix for first-page highlights getting no page
number.

```sh
npm install
npm test         # one known upstream failure: "sanely handles new lines"
npm run build    # produces main.js
```

**Changing the literature-note template:** before committing a change to
`Templates/Literature Note Template - Zotero Import.md`, append the outgoing
version to `src/pastLiteratureTemplates.md`, followed by a line containing
only `<<<SECOND-READER-TEMPLATE-VERSION>>>`. That file is how the link colors
recognize template text in notes students made with older templates;
without it, an untouched old note would show as "worked." The tests render
every past version and check that it reads as untouched and upgrades
cleanly. The current template is bundled into `main.js`, so template changes
ship with a plugin release.

**Releasing:** bump `version` in `manifest.json` and `package.json`, add it
to `versions.json`, build, then create a GitHub release tagged with the
version (no `v` prefix) with `main.js`, `manifest.json`, and `styles.css`
attached. `main.js` is build output and isn't committed.
