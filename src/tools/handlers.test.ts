import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock pdf-service before importing handlers
vi.mock('../services/pdf-service.js', () => ({
  getSectionIndex: vi.fn(),
  getSectionContent: vi.fn(),
  searchSpec: vi.fn(),
  getRequirements: vi.fn(),
  getDefinitions: vi.fn(),
  getTables: vi.fn(),
}));

// Mock pdf-registry before importing handlers
vi.mock('../services/pdf-registry.js', () => ({
  ensureRegistryInitialized: vi.fn().mockResolvedValue(undefined),
  listSpecs: vi.fn().mockReturnValue([]),
  isSpecAvailable: vi.fn().mockReturnValue(true),
  getSpecInfo: vi.fn().mockReturnValue({
    id: 'iso32000-2',
    title: 'ISO 32000-2:2020 (PDF 2.0) with Errata Collection 2',
    category: 'standard',
  }),
  resolveSpecId: vi.fn((id?: string) => id || 'iso32000-2'),
  getUnrecognizedFiles: vi.fn().mockReturnValue([]),
}));

// Mock compare-service before importing handlers
vi.mock('../services/compare-service.js', () => ({
  compareVersions: vi.fn(),
}));

import { compareVersions } from '../services/compare-service.js';
import { isSpecAvailable, listSpecs } from '../services/pdf-registry.js';
import {
  getDefinitions,
  getRequirements,
  getSectionContent,
  getSectionIndex,
  getTables,
  searchSpec,
} from '../services/pdf-service.js';
import type {
  CompareVersionsResult,
  DefinitionsResult,
  ListSpecsResult,
  RequirementsResult,
  SearchHit,
  SectionIndex,
  SectionResult,
  SpecInfo,
  TablesResult,
} from '../types/index.js';
import { toolHandlers } from './handlers.js';

const mockGetSectionIndex = vi.mocked(getSectionIndex);
const mockGetSectionContent = vi.mocked(getSectionContent);
const mockSearchSpec = vi.mocked(searchSpec);
const mockGetRequirements = vi.mocked(getRequirements);
const mockGetDefinitions = vi.mocked(getDefinitions);
const mockGetTables = vi.mocked(getTables);
const mockListSpecs = vi.mocked(listSpecs);
const mockIsSpecAvailable = vi.mocked(isSpecAvailable);
const mockCompareVersions = vi.mocked(compareVersions);

describe('toolHandlers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Restore default mock behavior
    mockIsSpecAvailable.mockReturnValue(true);
  });

  it('has handlers for all eight tools', () => {
    expect(toolHandlers).toHaveProperty('get_structure');
    expect(toolHandlers).toHaveProperty('get_section');
    expect(toolHandlers).toHaveProperty('search_spec');
    expect(toolHandlers).toHaveProperty('get_requirements');
    expect(toolHandlers).toHaveProperty('get_definitions');
    expect(toolHandlers).toHaveProperty('get_tables');
    expect(toolHandlers).toHaveProperty('list_specs');
    expect(toolHandlers).toHaveProperty('compare_versions');
  });

  // ========================================
  // get_structure
  // ========================================

  describe('get_structure', () => {
    const mockIndex: SectionIndex = {
      tree: [
        {
          title: '7 Syntax',
          page: 50,
          sectionNumber: '7',
          children: [
            { title: '7.1 General', page: 50, sectionNumber: '7.1', children: [] },
            { title: '7.2 Lexical', page: 55, sectionNumber: '7.2', children: [] },
          ],
        },
        {
          title: '8 Graphics',
          page: 100,
          sectionNumber: '8',
          children: [],
        },
      ],
      sections: new Map(),
      flatOrder: [],
      totalPages: 1020,
    };

    beforeEach(() => {
      mockGetSectionIndex.mockResolvedValue(mockIndex);
    });

    it('returns full structure without max_depth', async () => {
      const result = await toolHandlers.get_structure({});
      expect(result).toHaveProperty('title');
      expect(result).toHaveProperty('totalPages', 1020);
      expect(result).toHaveProperty('sections');
    });

    it('prunes tree with max_depth=1', async () => {
      const result = (await toolHandlers.get_structure({ max_depth: 1 })) as {
        sections: Array<{ children: unknown[] }>;
      };
      for (const section of result.sections) {
        expect(section.children).toEqual([]);
      }
    });

    it('rejects invalid max_depth', async () => {
      await expect(toolHandlers.get_structure({ max_depth: 0 })).rejects.toThrow();
      await expect(toolHandlers.get_structure({ max_depth: 11 })).rejects.toThrow();
    });

    it('passes spec parameter to getSectionIndex', async () => {
      await toolHandlers.get_structure({ spec: 'ts32002' });
      expect(mockGetSectionIndex).toHaveBeenCalledWith('ts32002');
    });

    it('works without spec param (backward compatible)', async () => {
      await toolHandlers.get_structure({});
      expect(mockGetSectionIndex).toHaveBeenCalledWith(undefined);
    });
  });

  // ========================================
  // get_section
  // ========================================

  describe('get_section', () => {
    it('SPEC-PDFSPEC-GET-SECTION-001 returns section content', async () => {
      const mockResult: SectionResult = {
        sectionNumber: '7.3.4',
        title: 'String objects',
        pageRange: { start: 62, end: 66 },
        boundary: { start: 'heading', end: 'heading' },
        content: [{ type: 'paragraph', text: 'Test content' }],
      };
      mockGetSectionContent.mockResolvedValue(mockResult);

      const result = await toolHandlers.get_section({ section: '7.3.4' });
      // 0.14.0: the spec id comes first (SPEC-PDFSPEC-COMMON-OUTPUT-001)
      expect(result).toEqual({ spec: expect.any(String), ...mockResult });
      expect(mockGetSectionContent).toHaveBeenCalledWith('7.3.4', undefined);
    });

    it('SPEC-PDFSPEC-GET-SECTION-001 passes spec parameter', async () => {
      mockGetSectionContent.mockResolvedValue({
        sectionNumber: '5',
        title: 'Test',
        pageRange: { start: 1, end: 2 },
        boundary: { start: 'heading', end: 'document' },
        content: [],
      });
      await toolHandlers.get_section({ section: '5', spec: 'ts32002' });
      expect(mockGetSectionContent).toHaveBeenCalledWith('5', 'ts32002');
    });

    it('SPEC-PDFSPEC-GET-SECTION-002 rejects missing section parameter', async () => {
      await expect(toolHandlers.get_section({})).rejects.toThrow();
    });

    it('SPEC-PDFSPEC-GET-SECTION-002 rejects empty section string', async () => {
      await expect(toolHandlers.get_section({ section: '' })).rejects.toThrow('must not be empty');
    });
  });

  // ========================================
  // search_spec
  // ========================================

  describe('search_spec', () => {
    it('returns search results', async () => {
      const mockHits: SearchHit[] = [
        { section: '12.8.1', title: 'General', page: 592, snippet: '...digital...', score: 5 },
      ];
      mockSearchSpec.mockResolvedValue(mockHits);

      const result = (await toolHandlers.search_spec({ query: 'digital signature' })) as {
        query: string;
        totalResults: number;
        results: SearchHit[];
      };
      expect(result.query).toBe('digital signature');
      expect(result.totalResults).toBe(1);
      expect(result.results).toEqual(mockHits);
    });

    it('uses default max_results of 10', async () => {
      mockSearchSpec.mockResolvedValue([]);
      await toolHandlers.search_spec({ query: 'test' });
      expect(mockSearchSpec).toHaveBeenCalledWith('test', 10, undefined);
    });

    it('passes custom max_results', async () => {
      mockSearchSpec.mockResolvedValue([]);
      await toolHandlers.search_spec({ query: 'test', max_results: 5 });
      expect(mockSearchSpec).toHaveBeenCalledWith('test', 5, undefined);
    });

    it('passes spec parameter', async () => {
      mockSearchSpec.mockResolvedValue([]);
      await toolHandlers.search_spec({ query: 'test', spec: 'pdf17' });
      expect(mockSearchSpec).toHaveBeenCalledWith('test', 10, 'pdf17');
    });

    it('rejects missing query', async () => {
      await expect(toolHandlers.search_spec({})).rejects.toThrow();
    });

    it('rejects empty query', async () => {
      await expect(toolHandlers.search_spec({ query: '' })).rejects.toThrow('must not be empty');
    });
  });

  // ========================================
  // get_requirements
  // ========================================

  describe('get_requirements', () => {
    const mockResult: RequirementsResult = {
      filter: { section: '7.3', level: 'all' },
      totalRequirements: 2,
      sectionsCutByPage: [],
      note: 'ids',
      statistics: { shall: 1, may: 1 },
      requirements: [
        {
          id: 'R-7.3-1',
          level: 'shall',
          text: 'The value shall be positive.',
          section: '7.3',
          sectionTitle: 'Objects',
        },
        {
          id: 'R-7.3-2',
          level: 'may',
          text: 'The reader may cache.',
          section: '7.3',
          sectionTitle: 'Objects',
        },
      ],
    };

    it('SPEC-PDFSPEC-GET-REQUIREMENTS-003 returns requirements with section filter', async () => {
      mockGetRequirements.mockResolvedValue(mockResult);
      const result = await toolHandlers.get_requirements({ section: '7.3' });
      // 0.14.0: the spec id comes first (SPEC-PDFSPEC-COMMON-OUTPUT-001)
      expect(result).toEqual({ spec: expect.any(String), ...mockResult });
      expect(mockGetRequirements).toHaveBeenCalledWith('7.3', undefined, undefined);
    });

    it('SPEC-PDFSPEC-GET-REQUIREMENTS-003 passes level filter', async () => {
      mockGetRequirements.mockResolvedValue({ ...mockResult, totalRequirements: 1 });
      await toolHandlers.get_requirements({ section: '7.3', level: 'shall' });
      expect(mockGetRequirements).toHaveBeenCalledWith('7.3', 'shall', undefined);
    });

    it('SPEC-PDFSPEC-GET-REQUIREMENTS-003 works without any filters', async () => {
      mockGetRequirements.mockResolvedValue(mockResult);
      await toolHandlers.get_requirements({});
      expect(mockGetRequirements).toHaveBeenCalledWith(undefined, undefined, undefined);
    });

    it('SPEC-PDFSPEC-GET-REQUIREMENTS-003 passes spec parameter', async () => {
      mockGetRequirements.mockResolvedValue(mockResult);
      await toolHandlers.get_requirements({ spec: 'pdf17' });
      expect(mockGetRequirements).toHaveBeenCalledWith(undefined, undefined, 'pdf17');
    });

    it('SPEC-PDFSPEC-GET-REQUIREMENTS-003 rejects invalid level', async () => {
      await expect(toolHandlers.get_requirements({ level: 'invalid' })).rejects.toThrow(
        'Invalid requirement level',
      );
    });

    it('SPEC-PDFSPEC-GET-REQUIREMENTS-003 rejects empty section string', async () => {
      await expect(toolHandlers.get_requirements({ section: '' })).rejects.toThrow(
        'must not be empty',
      );
    });
  });

  // ========================================
  // get_definitions
  // ========================================

  describe('get_definitions', () => {
    const mockResult: DefinitionsResult = {
      totalDefinitions: 2,
      definitions: [
        { term: 'font', definition: 'A collection of glyphs.', section: '3.5' },
        { term: 'glyph', definition: 'A graphical shape.', section: '3.10' },
      ],
    };

    it('returns all definitions without term filter', async () => {
      mockGetDefinitions.mockResolvedValue(mockResult);
      const result = await toolHandlers.get_definitions({});
      // 0.14.0: the spec id comes first (SPEC-PDFSPEC-COMMON-OUTPUT-001)
      expect(result).toEqual({ spec: expect.any(String), ...mockResult });
      expect(mockGetDefinitions).toHaveBeenCalledWith(undefined, undefined);
    });

    it('passes term filter', async () => {
      mockGetDefinitions.mockResolvedValue({ ...mockResult, totalDefinitions: 1 });
      await toolHandlers.get_definitions({ term: 'font' });
      expect(mockGetDefinitions).toHaveBeenCalledWith('font', undefined);
    });

    it('passes spec parameter', async () => {
      mockGetDefinitions.mockResolvedValue(mockResult);
      await toolHandlers.get_definitions({ spec: 'pdf17' });
      expect(mockGetDefinitions).toHaveBeenCalledWith(undefined, 'pdf17');
    });

    it('rejects empty term string', async () => {
      await expect(toolHandlers.get_definitions({ term: '' })).rejects.toThrow('must not be empty');
    });
  });

  // ========================================
  // get_tables
  // ========================================

  describe('get_tables', () => {
    const mockResult: TablesResult = {
      section: '7.2.3',
      sectionTitle: 'White-space characters',
      pageRange: { start: 20, end: 20 },
      boundary: { start: 'heading', end: 'heading' },
      totalTables: 1,
      tables: [
        {
          index: 0,
          caption: 'Table 1 — White-space characters',
          headers: ['Code', 'Name'],
          rows: [['0x09', 'TAB']],
        },
      ],
    };

    it('SPEC-PDFSPEC-GET-TABLES-001 returns all tables in a section', async () => {
      mockGetTables.mockResolvedValue(mockResult);
      const result = await toolHandlers.get_tables({ section: '7.2.3' });
      // 0.14.0: the spec id comes first (SPEC-PDFSPEC-COMMON-OUTPUT-001)
      expect(result).toEqual({ spec: expect.any(String), ...mockResult });
      expect(mockGetTables).toHaveBeenCalledWith('7.2.3', undefined, undefined);
    });

    it('SPEC-PDFSPEC-GET-TABLES-001 passes table_index', async () => {
      mockGetTables.mockResolvedValue(mockResult);
      await toolHandlers.get_tables({ section: '7.2.3', table_index: 0 });
      expect(mockGetTables).toHaveBeenCalledWith('7.2.3', 0, undefined);
    });

    it('SPEC-PDFSPEC-GET-TABLES-001 passes spec parameter', async () => {
      mockGetTables.mockResolvedValue(mockResult);
      await toolHandlers.get_tables({ section: '7.2.3', spec: 'pdf17' });
      expect(mockGetTables).toHaveBeenCalledWith('7.2.3', undefined, 'pdf17');
    });

    it('SPEC-PDFSPEC-GET-TABLES-001 rejects missing section parameter', async () => {
      await expect(toolHandlers.get_tables({})).rejects.toThrow();
    });

    it('SPEC-PDFSPEC-GET-TABLES-001 rejects empty section string', async () => {
      await expect(toolHandlers.get_tables({ section: '' })).rejects.toThrow('must not be empty');
    });

    it('SPEC-PDFSPEC-GET-TABLES-001 rejects negative table_index', async () => {
      await expect(toolHandlers.get_tables({ section: '7.2.3', table_index: -1 })).rejects.toThrow(
        'non-negative integer',
      );
    });
  });

  // ========================================
  // list_specs
  // ========================================

  describe('list_specs', () => {
    const mockSpecs: SpecInfo[] = [
      {
        id: 'iso32000-2',
        title: 'ISO 32000-2:2020',
        filename: 'ISO_32000-2_sponsored-ec2.pdf',
        pages: 1020,
        category: 'standard',
        outlineEntries: 824,
        loaded: true,
        description: 'PDF 2.0',
      },
      {
        id: 'ts32002',
        title: 'ISO/TS 32002',
        filename: 'ISO_TS_32002.pdf',
        pages: 13,
        category: 'ts',
        outlineEntries: 15,
        loaded: true,
        description: 'ECC/PAdES',
      },
    ];

    it('returns all specs when no category', async () => {
      mockListSpecs.mockReturnValue(mockSpecs);
      const result = (await toolHandlers.list_specs({})) as { totalSpecs: number };
      expect(result.totalSpecs).toBe(2);
    });

    it('passes category filter', async () => {
      mockListSpecs.mockReturnValue([mockSpecs[1]]);
      const result = (await toolHandlers.list_specs({ category: 'ts' })) as { totalSpecs: number };
      expect(result.totalSpecs).toBe(1);
      expect(mockListSpecs).toHaveBeenCalledWith('ts');
    });

    // S-2: what the corpus cannot answer for.
    //
    // The danger this addresses is a false negative: search_spec("PDF/A conformance") returns
    // zero hits, which reads as "no such requirement" when it means "not in this corpus".
    // Since family 規約 §2.0 routes writer/verify design decisions through this server, that
    // misreading propagates. list_specs is where an agent starts, so the limits go here.
    it('declares the areas outside the corpus', async () => {
      mockListSpecs.mockReturnValue(mockSpecs);

      const result = (await toolHandlers.list_specs({})) as ListSpecsResult;

      expect(result.coverage.gaps.length).toBeGreaterThan(0);
      const areas = result.coverage.gaps.map((g) => g.area).join(' ');
      expect(areas).toContain('PDF/A');
      expect(areas).toContain('PAdES');
    });

    it('says what a gap means, not just that it exists', async () => {
      mockListSpecs.mockReturnValue(mockSpecs);

      const result = (await toolHandlers.list_specs({})) as ListSpecsResult;

      // "no hits" must be spelled out as "cannot answer" — naming the standard is not enough
      // to stop a caller concluding the requirement does not exist.
      expect(result.coverage.note).toMatch(/no such requirement|cannot answer/i);
      for (const gap of result.coverage.gaps) {
        expect(gap.standards.length, gap.area).toBeGreaterThan(0);
        expect(gap.consequence, gap.area).toBeTruthy();
      }
    });

    it('reports gaps even when a category filter is applied', async () => {
      // The gaps describe the corpus, not the query. A caller that filtered to "ts" is no
      // less likely to misread an empty PDF/A search.
      mockListSpecs.mockReturnValue([mockSpecs[1]]);

      const result = (await toolHandlers.list_specs({ category: 'ts' })) as ListSpecsResult;

      expect(result.coverage.gaps.length).toBeGreaterThan(0);
    });
  });

  // ========================================
  // compare_versions
  // ========================================

  describe('compare_versions', () => {
    const mockCompareResult: CompareVersionsResult = {
      totalMatched: 100,
      totalAdded: 20,
      totalRemoved: 10,
      matched: [],
      added: [],
      removed: [],
    };

    it('returns comparison result when both specs available', async () => {
      mockCompareVersions.mockResolvedValue(mockCompareResult);
      const result = await toolHandlers.compare_versions({});
      // 0.14.0: the two specs compared come first (SPEC-PDFSPEC-COMMON-OUTPUT-001)
      expect(result).toEqual({ specs: ['pdf17', 'iso32000-2'], ...mockCompareResult });
    });

    it('passes section filter', async () => {
      mockCompareVersions.mockResolvedValue(mockCompareResult);
      await toolHandlers.compare_versions({ section: '12.8' });
      expect(mockCompareVersions).toHaveBeenCalledWith('12.8');
    });

    it('throws if pdf17 is not available', async () => {
      mockIsSpecAvailable.mockImplementation((id: string) => id !== 'pdf17');
      await expect(toolHandlers.compare_versions({})).rejects.toThrow(
        'compare_versions requires PDF32000_2008.pdf',
      );
    });

    it('throws if iso32000-2 is not available', async () => {
      mockIsSpecAvailable.mockImplementation((id: string) => id !== 'iso32000-2');
      await expect(toolHandlers.compare_versions({})).rejects.toThrow(
        'compare_versions requires ISO_32000-2_sponsored-ec2.pdf',
      );
    });
  });
});
