// The icons of the file tree's files (src/lib/project/fileIcons.ts).

import { strict as assert } from "node:assert";
import { test } from "node:test";
import { FILE_ICONS, fileIcon } from "../src/lib/project/fileIcons.ts";

test("a file's icon comes from its extension, whatever its case, else from its name", () => {
  assert.equal(fileIcon("paper.md"), "writing");
  assert.equal(fileIcon("Main.TEX"), "latex");
  assert.equal(fileIcon("references.bib"), "bib");
  assert.equal(fileIcon("requirements.txt"), "text");
  assert.equal(fileIcon("article.pdf"), "pdf");
  assert.equal(fileIcon("Makefile"), "config");
  assert.equal(fileIcon("run.sh"), "shell");
  assert.equal(fileIcon("write.toml"), "config");
});

test("a file of no known kind, or a name that is only an extension, has the plain page", () => {
  assert.equal(fileIcon("S0012821X05005996.xyz"), "other");
  assert.equal(fileIcon(".md"), "other");
  assert.equal(fileIcon("notes"), "other");
});

test("every icon has a drawing", () => {
  for (const drawing of Object.values(FILE_ICONS)) assert.match(drawing, /<path|<rect|<circle/);
});
