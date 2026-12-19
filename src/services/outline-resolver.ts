/**
 * Outline Resolver
 * Builds section index from PDF outline tree
 */

import type { OutlineEntry, SectionIndex, SectionInfo } from '../types/index.js';

/**
 * Build a section index from outline entries
 * Creates both a flat lookup map and preserves the tree structure
 */
export function buildSectionIndex(outline: OutlineEntry[], totalPages: number): SectionIndex {
  const sections = new Map<string, SectionInfo>();
  const flatOrder: SectionInfo[] = [];

  // Flatten in DFS order
  function flatten(entries: OutlineEntry[], depth: number, parent: string | null): void {
    for (const entry of entries) {
      const key = entry.sectionNumber || entry.title;
      if (entry.page < 1) continue; // skip unresolvable entries

      const info: SectionInfo = {
        sectionNumber: key,
        title: extractTitle(entry.title, entry.sectionNumber),
        page: entry.page,
        endPage: -1, // calculated below
        depth,
        parent,
        children: entry.children.filter((c) => c.page >= 1).map((c) => c.sectionNumber || c.title),
      };

      sections.set(key, info);
      // Also register lowercase key for case-insensitive lookup
      const lowerKey = key.toLowerCase();
      if (lowerKey !== key && !sections.has(lowerKey)) {
        sections.set(lowerKey, info);
      }
      flatOrder.push(info);

      flatten(entry.children, depth + 1, key);
    }
  }

  flatten(outline, 0, null);

  // Calculate endPage: next entry's page - 1
  for (let i = 0; i < flatOrder.length; i++) {
    if (i + 1 < flatOrder.length) {
      flatOrder[i].endPage = Math.min(
        totalPages,
        Math.max(flatOrder[i].page, flatOrder[i + 1].page - 1),
      );
    } else {
      flatOrder[i].endPage = totalPages;
    }
  }

  return { tree: outline, sections, flatOrder, totalPages };
}

/**
 * Extract the title text after the section number
 * e.g., "7.3.4 String objects" -> "String objects"
 */
function extractTitle(fullTitle: string, sectionNumber: string | null): string {
  if (!sectionNumber) return fullTitle;

  // Remove section number prefix
  const numPattern = fullTitle.match(/^(?:\d+(?:\.\d+)*|Annex\s+[A-Z](?:\.\d+)*)\s+/i);
  if (numPattern) {
    let title = fullTitle.substring(numPattern[0].length);
    // Remove normative/informative annotation from Annex titles
    title = title.replace(/^\((?:normative|informative)\)\s*/i, '');
    return title;
  }
  return fullTitle;
}

/**
 * A section and all its descendants, in document order (SV-1).
 *
 * Resolved through the outline's children links, NOT by string prefix: Annex subsections
 * carry no section number, so their keys are full titles ("A.1 General") that no prefix
 * of "Annex A" would ever match. flatOrder filtering keeps document order.
 */
export function collectSubtree(index: SectionIndex, rootKey: string): SectionInfo[] {
  const root = index.sections.get(rootKey);
  if (!root) return [];

  const keys = new Set<string>();
  const walk = (info: SectionInfo): void => {
    if (keys.has(info.sectionNumber)) return;
    keys.add(info.sectionNumber);
    for (const childKey of info.children) {
      const child = index.sections.get(childKey);
      if (child) walk(child);
    }
  };
  walk(root);

  return index.flatOrder.filter((s) => keys.has(s.sectionNumber));
}

/** An Annex subsection number on its own: one capital letter, then `.n` repeated (`F.1`, `F.3.7`). */
const ANNEX_CHILD_NUMBER = /^[A-Z](\.\d+)+$/;

/**
 * The sections an Annex subsection number alone may mean (SPEC-PDFSPEC-GET-SECTION-014・#37).
 *
 * The outline gives Annex subsections no number of their own, so their key is the whole
 * title (`F.1 General`, pitfall 2b). A key is a candidate only when it starts with the
 * number followed by a space, so `A.1` never reaches `A.10 Details`. Empty unless `query`
 * has the shape of an Annex subsection number.
 */
export function annexChildMatches(index: SectionIndex, query: string): SectionInfo[] {
  if (!ANNEX_CHILD_NUMBER.test(query)) return [];
  const prefix = `${query} `;
  // The map holds each section under more than one key (also lower-cased), so collect the
  // distinct sections, in document order.
  return [...new Set(index.flatOrder)].filter((s) => s.sectionNumber.startsWith(prefix));
}

/**
 * Find a section by flexible matching
 */
export function findSection(index: SectionIndex, query: string): SectionInfo | undefined {
  // Exact match
  const exact = index.sections.get(query);
  if (exact) return exact;

  // Case-insensitive match
  const lower = index.sections.get(query.toLowerCase());
  if (lower) return lower;

  // Partial match: try "Annex X" for just "X"
  if (/^[A-Z]$/i.test(query)) {
    const annex = index.sections.get(`Annex ${query.toUpperCase()}`);
    if (annex) return annex;
  }

  // An Annex subsection by its number alone (`F.1` for the key `F.1 General`). Only when the
  // number names exactly one key: callers report two or more as ambiguous.
  const annexChildren = annexChildMatches(index, query);
  if (annexChildren.length === 1) return annexChildren[0];

  return undefined;
}
