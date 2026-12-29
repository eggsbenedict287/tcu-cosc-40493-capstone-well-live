import type { AssessmentItem, AssessmentSection } from './api';

// Last item before a page break. Content, ordering and controls come from the form.
const breakAfter: Record<string, string[]> = {
  review_of_systems: ['biological_sex'],
  physical_concerns: ['sensory_reactivity', 'swelling', 'nausea_or_vomiting',
    'vision_hearing_or_taste_changes', 'lesions_lumps_or_abscesses'],
  practical_concerns: ['shopping'],
  emotional_concerns: ['hopelessness'],
  spiritual_religious_concerns: ['overcoming_fear'],
  lifestyle_information_needs: ['hydration', 'sexual_protection'],
};

export interface AssessmentPage {
  section: AssessmentSection;
  sectionIndex: number;
  number: number;
  total: number;
  items: AssessmentItem[];
}

export function assessmentPages(sections: AssessmentSection[]): AssessmentPage[] {
  const pages: AssessmentPage[] = [];
  sections.forEach((section, sectionIndex) => {
    const groups: AssessmentItem[][] = [[]];
    section.items.forEach((item, index) => {
      groups[groups.length - 1].push(item);
      if (index < section.items.length - 1 && breakAfter[section.id]?.includes(item.id)) {
        groups.push([]);
      }
    });
    groups.forEach((items, index) => pages.push({
      section, sectionIndex, items, number: index + 1, total: groups.length,
    }));
  });
  return pages;
}
