import { assessmentPages } from './assessmentPages';
import type { AssessmentItem, AssessmentSection } from './api';

function section(id: string, ids: string[]): AssessmentSection {
  return { id, title: id, followUpPrompt: null, items: ids.map((itemId): AssessmentItem => ({
    id: itemId, question: itemId, inputType: 'CONCERN', options: [], units: [], followUpPrompt: null, validationHint: null,
  })) };
}

test('breaks pages at item IDs while keeping every supplied item in section order', () => {
  const sections = [
    section('review_of_systems', ['height', 'weight', 'biological_sex', 'ethnicity', 'age', 'education_level', 'language']),
    section('physical_concerns', ['memory_difficulties', 'sensory_reactivity', 'tremors', 'swelling', 'skin_or_nail_changes']),
    section('family_relationship_concerns', ['partner', 'children', 'relatives', 'friends', 'coworkers', 'teachers', 'neighbor']),
  ];
  const pages = assessmentPages(sections);
  expect(pages.map(page => [page.sectionIndex, page.number, page.total, page.items.length])).toEqual([
    [0, 1, 2, 3], [0, 2, 2, 4], [1, 1, 3, 2], [1, 2, 3, 2], [1, 3, 3, 1], [2, 1, 1, 7],
  ]);
  expect(pages.flatMap(page => page.items)).toEqual(sections.flatMap(group => group.items));
});

test('a boundary at the end of a shorter form creates no extra page', () => {
  const pages = assessmentPages([section('physical_concerns', ['tremors', 'swelling'])]);
  expect(pages).toHaveLength(1);
  expect(pages[0].total).toBe(1);
});
