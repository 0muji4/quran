import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// Every string the user reads comes from the message catalogs, so the
// Arabic pages can show it in Arabic (#694). This test fails when a
// component writes copy into its markup: text between tags, or a string
// literal in an attribute that the user reads or hears.
// Vitest gives each test file its own __dirname.
const appRoot = join(__dirname, '..', 'app');

const COPY_ATTRIBUTES = new Set([
  'alt',
  'aria-description',
  'aria-label',
  'helper',
  'helperText',
  'label',
  'placeholder',
  'title'
]);

// Two letters in a row: copy, not punctuation such as "·" or "—".
const HAS_WORD = /\p{L}{2}/u;

const components = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : components(path);
    return name.endsWith('.tsx') ? [path] : [];
  });

const hardcodedCopy = (path: string): string[] => {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const found: string[] = [];
  const report = (node: ts.Node, text: string): void => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart());
    found.push(`${relative(appRoot, path)}:${line + 1} ${text.trim()}`);
  };
  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node) && HAS_WORD.test(node.text)) report(node, node.text);
    if (
      ts.isJsxAttribute(node) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer) &&
      COPY_ATTRIBUTES.has(node.name.getText()) &&
      HAS_WORD.test(node.initializer.text)
    ) {
      report(node, node.getText());
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
};

describe('hard-coded copy', () => {
  it('finds none in the components', () => {
    const files = components(appRoot);
    expect(files.length).toBeGreaterThan(0);
    expect(files.flatMap(hardcodedCopy)).toEqual([]);
  });

  it('catches text between tags and in a copy attribute', () => {
    const offending = join(__dirname, 'fixtures', 'hardcoded-copy.tsx');
    expect(hardcodedCopy(offending)).toHaveLength(2);
  });
});
