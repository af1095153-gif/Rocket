import assert from 'node:assert/strict';
import test from 'node:test';
import { encodeBase64Utf8 } from './githubApi';
import {
  bakeThemeIntoFiles,
  createNewProject,
  createProjectCheckpoint,
  deleteProjectFileInList,
  deleteProjectFromList,
  duplicateProjectInList,
  generateProjectReadme,
  renameProjectInList,
  sanitizeSlug,
  updateProjectFileInList,
} from './projectHelpers';

test('project creation, duplication, renaming, and deletion', () => {
  const p1 = createNewProject('First Site');
  const dup = duplicateProjectInList([p1], p1.id);
  assert.equal(dup.projects.length, 2);
  assert.equal(dup.duplicated?.name, 'First Site (Copy)');

  const renamed = renameProjectInList(dup.projects, p1.id, 'Renamed Site');
  assert.equal(renamed.find((p) => p.id === p1.id)?.name, 'Renamed Site');

  const afterDelete = deleteProjectFromList(renamed, p1.id, p1.id);
  assert.equal(afterDelete.projects.length, 1);
  assert.equal(afterDelete.nextActiveId, dup.duplicated?.id);
});

test('multi-file update, deletion, and index.html protection', () => {
  const p = createNewProject('Multi');
  let list = updateProjectFileInList([p], p.id, 'pricing.html', '<h1>Pricing</h1>');
  assert.equal(list[0].files['pricing.html'], '<h1>Pricing</h1>');

  list = deleteProjectFileInList(list, p.id, 'pricing.html');
  assert.equal('pricing.html' in list[0].files, false);

  // index.html cannot be deleted
  list = deleteProjectFileInList(list, p.id, 'index.html');
  assert.equal('index.html' in list[0].files, true);
});

test('bakeThemeIntoFiles writes CSS variables and Google Font link', () => {
  const p = createNewProject('Themed');
  const baked = bakeThemeIntoFiles(p.files, {
    accentColor: '#8b5cf6',
    fontFamily: 'Space Grotesk',
    borderRadius: '12px',
  });

  assert.match(baked['styles.css'], /--accent-color: #8b5cf6/);
  assert.match(baked['styles.css'], /--site-radius: 12px/);
  assert.match(baked['index.html'], /Space\+Grotesk/);
});

test('checkpoint creation, README generation, slug sanitization, and UTF-8 base64', () => {
  const p = createNewProject('Studio Audio', 'minimaxai/minimax-m3.1-flash');
  const cp = createProjectCheckpoint(p, 'Added hero section');
  assert.equal(cp.projectId, p.id);
  assert.equal(cp.prompt, 'Added hero section');

  assert.equal(sanitizeSlug('  My Cool SaaS App!  '), 'my-cool-saas-app');
  assert.match(generateProjectReadme(p), /`index\.html`/);

  const encoded = encodeBase64Utf8('NimForge — ✨');
  assert.equal(Buffer.from(encoded, 'base64').toString('utf8'), 'NimForge — ✨');
});
