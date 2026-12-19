/**
 * list_specs が、認識しなかったファイルを名指すこと（list-specs。pdf-spec-mcp#32・F-27）。
 *
 * 仕様書の PDF は中身を読まない（ファイル名でパターンに当てるだけ）ので、空のファイルで組む。
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NullIndexStore } from './services/index-store.js';
import type { PDFDocumentProxy } from './services/pdf-loader.js';
import { RegistryService } from './services/pdf-registry.js';
import { PDFSpecService } from './services/pdf-service.js';
import { toolHandlers } from './tools/handlers.js';

let mixed: string;
let clean: string;
let two: string;
const originalEnv = process.env.PDF_SPEC_DIR;

beforeAll(async () => {
  mixed = await mkdtemp(join(tmpdir(), 'pdf-spec-list-mixed-'));
  for (const f of ['ISO_32000-2_sponsored-ec2.pdf', 'notes-2026.pdf', 'readme.txt']) {
    await writeFile(join(mixed, f), '');
  }
  clean = await mkdtemp(join(tmpdir(), 'pdf-spec-list-clean-'));
  await writeFile(join(clean, 'ISO_32000-2_sponsored-ec2.pdf'), '');
  two = await mkdtemp(join(tmpdir(), 'pdf-spec-list-two-'));
  for (const f of ['ISO_32000-2_sponsored-ec2.pdf', 'PDF32000_2008.pdf']) {
    await writeFile(join(two, f), '');
  }
});

afterAll(async () => {
  process.env.PDF_SPEC_DIR = originalEnv;
  await rm(mixed, { recursive: true, force: true });
  await rm(clean, { recursive: true, force: true });
  await rm(two, { recursive: true, force: true });
});

describe('SPEC-PDFSPEC-LIST-SPECS-001 認識しなかったファイルの名前を返す', () => {
  it('SPEC-PDFSPEC-LIST-SPECS-001 パターンに無い PDF がある', async () => {
    process.env.PDF_SPEC_DIR = mixed;
    const result = (await toolHandlers.list_specs({})) as unknown as {
      unrecognizedFiles?: string[];
      specs: { filename: string }[];
    };
    expect(result.unrecognizedFiles).toEqual(['notes-2026.pdf']);
    expect(result.specs.map((s) => s.filename)).not.toContain('notes-2026.pdf');
  });

  it('SPEC-PDFSPEC-LIST-SPECS-001 すべて認識した', async () => {
    const registry = new RegistryService();
    process.env.PDF_SPEC_DIR = clean;
    await registry.ensureInitialized();
    expect(
      (registry as unknown as { getUnrecognizedFiles?: () => string[] }).getUnrecognizedFiles?.(),
    ).toEqual([]);
  });
});

describe('SPEC-PDFSPEC-LIST-SPECS-002 pages が null の理由を loaded で返す', () => {
  /** 1 ページ・見出し 1 つの偽の文書（中身は読まない。開いたことだけを起こす） */
  const fakeDoc = {
    numPages: 3,
    getPage: async () => ({
      getStructTree: async () => ({ role: 'Document', children: [] }),
      getTextContent: async () => ({ items: [], styles: {} }),
    }),
  } as unknown as PDFDocumentProxy;

  async function setUp() {
    process.env.PDF_SPEC_DIR = two;
    const registry = new RegistryService();
    await registry.ensureInitialized();
    const loader = {
      loadDocument: async () => fakeDoc,
      reloadDocument: async () => fakeDoc,
      getOutlineWithPages: async () => [
        { title: '1 Scope', page: 1, sectionNumber: '1', children: [] },
      ],
      evictDocument: () => {},
    };
    return { registry, service: new PDFSpecService(registry, loader, new NullIndexStore()) };
  }

  it('SPEC-PDFSPEC-LIST-SPECS-002 最初の呼び出し', async () => {
    const { registry } = await setUp();
    const specs = registry.listSpecs();
    expect(specs.length).toBe(2);
    for (const spec of specs) {
      expect(spec.loaded).toBe(false);
      expect(spec.pages).toBeNull();
      expect(spec.outlineEntries).toBeNull();
    }
  });

  it('SPEC-PDFSPEC-LIST-SPECS-002 1 つを開いた後', async () => {
    const { registry, service } = await setUp();
    await service.getSectionContent('1', 'pdf17');
    const byId = new Map(registry.listSpecs().map((s) => [s.id, s]));
    expect(byId.get('pdf17')?.loaded).toBe(true);
    expect(byId.get('pdf17')?.pages).toBe(3);
    expect(byId.get('iso32000-2')?.loaded).toBe(false);
    expect(byId.get('iso32000-2')?.pages).toBeNull();
  });

  it('SPEC-PDFSPEC-LIST-SPECS-002 list_specs の応答にも loaded がある', async () => {
    process.env.PDF_SPEC_DIR = two;
    const result = (await toolHandlers.list_specs({})) as unknown as {
      specs: { id: string; loaded?: boolean }[];
    };
    for (const spec of result.specs) expect(typeof spec.loaded).toBe('boolean');
  });
});
