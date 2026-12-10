import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

function readStyle(file) {
  return readFileSync(new URL(`../src/styles/${file}`, import.meta.url), 'utf8');
}

const tokens = readStyle('tokens.css');
const theme = readStyle('theme.css');
const layout = readStyle('layout.css');
const controls = readStyle('controls.css');
const surfaces = readStyle('surfaces.css');
const motion = readStyle('motion.css');

test('preserves the approved primary brand color', () => {
  assert.match(tokens, /--vv-primary:\s*#4338ca;/);
});

test('preserves the approved secondary brand color', () => {
  assert.match(tokens, /--vv-secondary:\s*#0f766e;/);
});

test('preserves the approved accent color', () => {
  assert.match(tokens, /--vv-accent:\s*#f59e0b;/);
});

test('defines bounded desktop content', () => {
  assert.match(tokens, /--vv-content-width:\s*1200px;/);
  assert.match(layout, /max-width:\s*var\(--vv-content-width\)/);
});

test('defines bounded authentication forms', () => {
  assert.match(tokens, /--vv-form-width:\s*480px;/);
  assert.match(layout, /max-width:\s*var\(--vv-form-width\)/);
});

test('defines touch-friendly control sizing', () => {
  assert.match(tokens, /--vv-touch-height:\s*44px;/);
  assert.match(tokens, /@media \(pointer: coarse\)/);
});

test('exposes all shared styles through the theme', () => {
  for (const file of ['tokens', 'typography', 'layout', 'controls', 'surfaces', 'motion']) {
    assert.ok(theme.includes(`@import './${file}.css';`), `Missing shared stylesheet: ${file}`);
  }
});

test('supports disabled button states', () => {
  assert.match(controls, /\.vv-button:disabled/);
  assert.match(controls, /cursor:\s*not-allowed/);
});

test('supports invalid form field states', () => {
  assert.match(controls, /\.vv-input\[aria-invalid='true'\]/);
});

test('defines responsive dialog boundaries', () => {
  assert.match(surfaces, /max-width:\s*var\(--vv-dialog-width,\s*440px\)/);

  assert.match(surfaces, /max-height:\s*calc\(100dvh\s*-\s*48px\)/);

  assert.match(surfaces, /@media\s*\(max-width:\s*640px\)/);

  assert.match(surfaces, /max-width:\s*100%;/);

  assert.match(surfaces, /max-height:\s*calc\(100dvh\s*-\s*24px\)/);

  assert.match(surfaces, /overflow:\s*auto;/);
});

test('supports reduced motion preferences', () => {
  assert.match(motion, /prefers-reduced-motion:\s*reduce/);

  assert.match(motion, /animation:\s*none/);
});

test('provides visible keyboard focus', () => {
  assert.match(theme, /:focus-visible/);
  assert.match(theme, /outline:\s*2px solid/);
});
