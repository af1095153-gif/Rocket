import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSrcDoc, parseGeneratedResponse, parseSseBuffer } from './codeParser';

test('parseGeneratedResponse extracts multi-page files and explanation', () => {
  const markdown = [
    'Built a multi-page SaaS site with a dedicated architecture page.',
    '',
    '```html:index.html',
    '<!DOCTYPE html><html><head><link rel="stylesheet" href="styles.css" /></head><body><h1>Home</h1><a href="about.html">About</a><script src="script.js"></script></body></html>',
    '```',
    '',
    '```html:about.html',
    '<!DOCTYPE html><html><head></head><body><h1>About</h1></body></html>',
    '```',
    '',
    '```css:styles.css',
    'body { color: white; }',
    '```',
    '',
    '```javascript:script.js',
    'console.log("ready");',
    '```',
  ].join('\n');

  const parsed = parseGeneratedResponse(markdown);
  assert.equal(parsed.explanation, 'Built a multi-page SaaS site with a dedicated architecture page.');
  assert.deepEqual(parsed.updatedFiles, ['index.html', 'about.html', 'styles.css', 'script.js']);
  assert.match(parsed.files['index.html'], /<h1>Home<\/h1>/);
  assert.match(parsed.files['about.html'], /<h1>About<\/h1>/);
  assert.equal(parsed.files['styles.css'], 'body { color: white; }');
  assert.equal(parsed.files['script.js'], 'console.log("ready");');
});

test('parseGeneratedResponse handles streaming unclosed fence and reports activeStreamingFile', () => {
  const streamingMarkdown = [
    'Updating styles now.',
    '',
    '```css:styles.css',
    '.btn { background: #10b981; }',
  ].join('\n');

  const parsed = parseGeneratedResponse(streamingMarkdown, {
    'index.html': '<h1>Existing</h1>',
    'styles.css': '.old {}',
    'script.js': 'const x = 1;',
  });

  assert.equal(parsed.activeStreamingFile, 'styles.css');
  assert.equal(parsed.files['styles.css'], '.btn { background: #10b981; }');
  assert.equal(parsed.files['index.html'], '<h1>Existing</h1>');
});

test('buildSrcDoc renders activePage, injects CSS/JS/theme, and includes preview bridge', () => {
  const doc = buildSrcDoc(
    {
      'index.html': '<html><head><link rel="stylesheet" href="styles.css" /></head><body><h1>Home</h1></body></html>',
      'about.html': '<html><head></head><body><h1>About Us</h1><script src="script.js"></script></body></html>',
      'styles.css': 'h1 { color: #10b981; }',
      'script.js': 'console.log("hi");',
    },
    {
      activePage: 'about.html',
      theme: { accentColor: '#8b5cf6', fontFamily: 'Space Grotesk', borderRadius: '12px' },
      includeBridge: true,
    }
  );

  assert.equal(doc.includes('<h1>About Us</h1>'), true);
  assert.equal(doc.includes('href="styles.css"'), false);
  assert.equal(doc.includes('src="script.js"'), false);
  assert.equal(doc.includes('--accent-color: #8b5cf6'), true);
  assert.equal(doc.includes('nimforge:element-selected'), true);
  assert.equal(doc.includes('nimforge:console'), true);
});

test('parseSseBuffer parses NVIDIA NIM delta chunks', () => {
  const raw = [
    'data: {"choices":[{"delta":{"content":"Hello "}}]}',
    'data: {"choices":[{"delta":{"content":"world"}}]}',
    'data: [DONE]',
    '',
  ].join('\n');

  const res = parseSseBuffer(raw);
  assert.equal(res.tokens, 'Hello world');
  assert.equal(res.done, true);
});
