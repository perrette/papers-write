<script lang="ts">
  // Project Settings, over the top of the window like a macOS sheet (papers-review's info card): the project's name,
  // short name (the tile of the project bar, in place of the name), colour, main document, build folder, where the
  // suggestions are kept, what builds the Markdown (texmark or Quarto), library, notes, what Go to File and Find in
  // Project leave out, what is shown, what was found in the folder, and the folder; written on Done (write.toml, made
  // at the first change), dropped on Cancel or Esc.

  import { invoke } from "@tauri-apps/api/core";
  import { REVEAL } from "papers-write/editor";
  import { onMount } from "svelte";
  import { COLOURS, SHORT, initials, type Colour } from "papers-write/project";
  import "./card.css";
  import type { Card, Manifest } from "./projects";
  import { overPage } from "$lib/overlay.svelte";

  let { root, onclose }: { /** the project's folder */ root: string; onclose: () => void } = $props();

  /** the project as it is on disk */
  let card = $state<Card | null>(null);
  /** the fields, as edited */
  let name = $state("");
  let short = $state("");
  let colour = $state<Colour>("none");
  let main = $state("");
  let build = $state("");
  let engine = $state<"texmark" | "quarto">("texmark");
  /** where the suggestions and comments are kept */
  let reviewStore = $state<"notes" | "in-file">("notes");
  /** what Show Build and Show Review are when unset: off in a folder of notes (`kind = "notes"` in write.toml, from
   *  before they were settings of their own), else on */
  const shownByDefault = $derived(card?.manifest.kind !== "notes");
  let library = $state("");
  /** the project's notes file (View ▸ Show Notes): notes.md when blank */
  let notesFile = $state("");
  /** what Go to File and Find in Project leave out (exclude.rs): one pattern a line */
  let gitignore = $state(true);
  let hide = $state("");
  let show = $state("");
  /** View ▸ Show Build, Show Review */
  let showBuild = $state(true);
  let showReview = $state(true);
  type Found = { what: string; value: string; source: string };
  /** what the folder says of itself (detect.rs) */
  let found = $state.raw<Found[]>([]);
  /** the documents found to be main ones (a \documentclass, chapters:) */
  const foundMains = $derived(found.filter((f) => f.what === "main").map((f) => f.value));
  /** What each finding is, for the list. */
  const FOUND: Record<string, string> = {
    git: "Version control",
    settings: "Settings",
    quarto: "Quarto project",
    latexmk: "latexmk",
    main: "Main document",
    template: "Journal template",
    deck: "Slides",
    outputs: "Outputs",
    sources: "Sources folder",
    "outputs-folder": "Outputs folder",
    bibliography: "Bibliography",
  };
  let error = $state("");
  /** asked of the app, not yet answered */
  let busy = $state(false);

  const folder = $derived(root.slice(root.lastIndexOf("/") + 1));
  /** the documents to choose from: the main one, those found to be main ones, then the folder's */
  const documents = $derived(card ? [...new Set([...card.manifest.main.slice(0, 1), ...foundMains, ...card.documents])] : []);

  /** The patterns of a field, one a line. */
  const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

  /** Nothing but spaces: not set. */
  const blank = (text: string) => text.trim() || null;

  /** A field shown filled with what stands in for it when unset (the folder's name, the initials): unset still,
   *  unless changed. */
  const unless = (text: string, standIn: string, was: string | null) => (was === null && text.trim() === standIn ? null : blank(text));

  async function load() {
    try {
      const next = await invoke<Card>("project_card", { root });
      card = next;
      const m = next.manifest;
      name = m.name ?? folder;
      short = m.short ?? "";
      colour = m.colour ?? "none";
      build = m.build ?? "";
      engine = m.engine ?? "texmark";
      reviewStore = m.review ?? "notes";
      library = m.library ?? "";
      notesFile = m.notes ?? "";
      gitignore = m.gitignore ?? true;
      hide = (m.hide ?? []).join("\n");
      show = (m.show ?? []).join("\n");
      showBuild = m.show_build ?? m.kind !== "notes";
      showReview = m.show_review ?? m.kind !== "notes";
      // a project's main document is its own choice: none unless set
      main = m.main[0] ?? "";
      found = await invoke<Found[]>("project_found", { root }).catch(() => []);
    } catch (e) {
      error = String(e);
    }
  }

  /** What write.toml is to say. */
  function edited(c: Card): Manifest {
    const was = c.manifest;
    const shortName = Array.from(short.trim()).slice(0, SHORT).join("");
    return {
      name: unless(name, folder, was.name),
      short: blank(shortName),
      // no colour set and none chosen: unset still
      colour: was.colour === null && colour === "none" ? null : colour,
      main: [main, ...was.main.slice(1)].filter(Boolean),
      build: blank(build),
      // texmark and none set: unset still
      engine: was.engine === null && engine === "texmark" ? null : engine,
      // notes and none set: unset still
      review: was.review === null && reviewStore === "notes" ? null : reviewStore,
      library: blank(library),
      notes: blank(notesFile),
      profile: was.profile,
      // no longer chosen here: as it was
      kind: was.kind,
      gitignore: gitignore ? null : false,
      hide: lines(hide),
      show: lines(show),
      // as they stand unless changed: unset stays unset
      show_build: was.show_build === null && showBuild === shownByDefault ? null : showBuild,
      show_review: was.show_review === null && showReview === shownByDefault ? null : showReview,
    };
  }

  async function submit() {
    if (!card) return;
    const manifest = edited(card);
    busy = true;
    try {
      if (JSON.stringify(manifest) !== JSON.stringify(card.manifest)) await invoke("set_project_info", { root, manifest });
      onclose();
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }

  function cancel() {
    onclose();
  }

  async function chooseLibrary() {
    const chosen = await invoke<string | null>("choose_in_project", { root, what: "library" }).catch((e) => ((error = String(e)), null));
    if (chosen) library = chosen;
  }

  async function chooseNotes() {
    const chosen = await invoke<string | null>("choose_in_project", { root, what: "notes" }).catch((e) => ((error = String(e)), null));
    if (chosen) notesFile = chosen;
  }

  function focus(input: HTMLInputElement) {
    input.focus();
  }

  onMount(() => {
    load();
  });
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && cancel()} />

<div class="scrim" role="presentation" {@attach overPage}></div>
<form class="card" aria-label="Project Settings" onsubmit={(e) => (e.preventDefault(), submit())}>
  {#if card}
    <div class="grid">
      <label for="project-name">Name</label>
      <input id="project-name" bind:value={name} use:focus placeholder={folder} autocomplete="off" spellcheck="false" />

      <label for="project-short">Short name</label>
      <div class="row">
        <input id="project-short" class="short" bind:value={short} maxlength={SHORT} placeholder={`e.g. ${initials(name.trim() || folder)}`} autocomplete="off" spellcheck="false" />
        <span class="hint">on the project's tile in place of its name, when set</span>
      </div>

      <span class="label">Colour</span>
      <div class="row swatches">
        {#each COLOURS as c (c.colour)}
          <button
            type="button"
            class="swatch"
            class:none={c.css === null}
            class:on={c.colour === colour}
            style:background={c.css}
            title={c.name}
            aria-label={c.name}
            aria-pressed={c.colour === colour}
            onclick={() => (colour = c.colour)}
          ></button>
        {/each}
      </div>

      <label for="project-main">Main document</label>
      <div class="column">
        <select id="project-main" bind:value={main}>
          {#each documents as path (path)}<option value={path}>{path}</option>{/each}
          <option value="">None</option>
        </select>
        <span class="hint">opens first when the project has no tabs; its chapters and bibliography are the whole document's{#if foundMains.length} — found: {foundMains.join(", ")}{/if}</span>
      </div>

        <label for="project-build">Build folder</label>
        <input id="project-build" bind:value={build} placeholder="build" autocomplete="off" spellcheck="false" />

        <label for="project-review">Suggestions</label>
        <div class="row">
          <select id="project-review" bind:value={reviewStore}>
            <option value="notes">In review notes</option>
            <option value="in-file">In the text (CriticMarkup)</option>
          </select>
          <span class="hint">
            {reviewStore === "notes" ? "beside the documents, with authors, dates and replies" : "as {++ ++} {-- --} {~~ ~> ~~} marks, which texmark shows in the PDF"}
            {#if card && (card.manifest.review ?? "notes") !== reviewStore}
              — suggestions made so far stay where they are: File ▸ Exchange ▸ {reviewStore === "in-file" ? "Export as CriticMarkup… writes the review's notes as marks" : "Import Review… reads marks into the review's notes"}
            {/if}
          </span>
        </div>

        <label for="project-engine">Build with</label>
        <div class="row">
          <select id="project-engine" bind:value={engine}>
            <option value="texmark">texmark</option>
            <option value="quarto">Quarto</option>
          </select>
          <span class="hint">the Markdown documents; a .qmd is always built by Quarto</span>
        </div>

        <label for="project-library">Library</label>
        <div class="row">
          <input id="project-library" class="grow" bind:value={library} placeholder="The papers library" autocomplete="off" spellcheck="false" />
          <button type="button" onclick={chooseLibrary}>Choose…</button>
        </div>

        <label for="project-notes">Notes</label>
        <div class="row">
          <input id="project-notes" class="grow" bind:value={notesFile} placeholder="notes.md" autocomplete="off" spellcheck="false" />
          <button type="button" onclick={chooseNotes}>Choose…</button>
        </div>

        <span class="label">Go to File, Find in Project</span>
        <div class="search">
          <label class="check"><input type="checkbox" bind:checked={gitignore} /> Leave out what .gitignore ignores</label>
          <span class="hint">Hidden files and build*, _build, dist, node_modules, target, __pycache__, venv are left out too. One pattern a line, as in .gitignore: a name anywhere (*.log), a path from the folder (data/raw/).</span>
          <div class="patterns">
            <label>Also leave out <textarea bind:value={hide} rows="2" placeholder="data/raw/" spellcheck="false"></textarea></label>
            <label>Bring back <textarea bind:value={show} rows="2" placeholder="build-full/thesis.pdf" spellcheck="false"></textarea></label>
          </div>
        </div>

        <span class="label">Shown</span>
        <div class="row">
          <label class="check"><input type="checkbox" bind:checked={showBuild} /> Build</label>
          <label class="check"><input type="checkbox" bind:checked={showReview} /> Review</label>
          <span class="hint">as View ▸ Show Build and Show Review</span>
        </div>

        {#if found.length}
          <span class="label">Found in the folder</span>
          <ul class="found">
            {#each found as f (f.what + f.value + f.source)}
              <li><span class="what">{FOUND[f.what] ?? f.what}</span> {f.value}{#if f.source !== f.value && f.source !== "folder"} <span class="hint">({f.source})</span>{/if}</li>
            {/each}
          </ul>
        {/if}

        <span class="label">Folder</span>
        <div class="row">
          <span class="path" title={root}>{root.replace(/^\/Users\/[^/]+/, "~")}</span>
          <button type="button" onclick={() => invoke("reveal", { path: root }).catch((e) => (error = String(e)))}>{REVEAL}</button>
        </div>
    </div>
  {/if}
  {#if error}<p class="error">{error}</p>{/if}
  <footer>
    <button type="button" onclick={cancel} disabled={busy}>Cancel</button>
    <button type="submit" class="default" disabled={!card || busy}>Done</button>
  </footer>
</form>

<style>
  .found {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 12px;
    max-height: 9em;
    overflow: auto;
  }
  .found .what {
    color: var(--muted);
  }
  .search {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .check {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .patterns {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .patterns label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 12px;
    color: var(--muted);
  }
  .patterns textarea {
    font: 12px ui-monospace, monospace;
    padding: 4px 6px;
    color: var(--fg);
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 5px;
    resize: vertical;
  }
  .column {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .hint {
    color: var(--muted);
    font-size: 11px;
  }
  .grow {
    flex: 1;
  }
  .swatches {
    gap: 7px;
  }
  .swatch {
    flex: none;
    width: 20px;
    height: 20px;
    padding: 0;
    border-radius: 50%;
  }
  .swatch.none {
    background: linear-gradient(to top right, transparent calc(50% - 1px), var(--muted) 50%, transparent calc(50% + 1px));
  }
  .swatch.on {
    box-shadow:
      0 0 0 2px var(--bg),
      0 0 0 4px var(--accent);
  }
  .path {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--muted);
    font-size: 11px;
  }
</style>
