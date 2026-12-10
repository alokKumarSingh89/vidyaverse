import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const read = (file) => readFileSync(new URL(`../src/styles/${file}`, import.meta.url), 'utf8');

const marketing = read('marketing.css');
const theme = read('theme.css');

test('exposes marketing styles through the shared theme', () => {
  assert.ok(theme.includes("@import './marketing.css';"));
});

test('uses independent marketing layout tokens', () => {
  assert.match(marketing, /--vv-marketing-width:\s*1280px;/);
  assert.doesNotMatch(marketing, /--vv-content-width:\s*/);
});

test('defines responsive marketing typography', () => {
  assert.match(marketing, /--vv-marketing-hero-size:\s*clamp\(/);
  assert.match(marketing, /--vv-marketing-heading-size:\s*clamp\(/);
});

test('provides touch-friendly marketing controls', () => {
  assert.match(marketing, /--vv-marketing-control-height:\s*48px;/);
});

test('supports native horizontal carousel scrolling', () => {
  assert.match(marketing, /overflow-x:\s*auto;/);
  assert.match(marketing, /scroll-snap-type:\s*x mandatory;/);
  assert.match(marketing, /scroll-snap-align:\s*start;/);
});

test('defines selected tab appearance', () => {
  assert.ok(marketing.includes(".vv-tab[aria-selected='true']"));
});

test('preserves global brand colors', () => {
  assert.doesNotMatch(marketing, /--vv-primary:\s*/);
  assert.doesNotMatch(marketing, /--vv-secondary:\s*/);
});

test('does not contain escaped newlines before CSS at-rules', () => {
  for (const stylesheet of [marketing, theme]) {
    assert.doesNotMatch(stylesheet, /\\n(?=\s*@(import|layer)\b)/);
  }
});
