import { readFileSync } from 'fs';
import { resolve } from 'path';
import type { Answers } from '../api';
import { ARTICLES, matchingArticles } from './articles';
import { draftArticles } from './draftArticles';

const reviewCatalog = [...ARTICLES, ...draftArticles];
const originalIds = ['healthy-sleep', 'nutrition', 'physical-activity', 'understanding-stress'];

test('all twelve IDs are stable and every mapping points to an actual Concern question', () => {
  const definition = readFileSync(resolve(__dirname,
    '../../../backend/src/main/java/com/welllive/backend/assessment/AssessmentDefinition.java'), 'utf8');
  const questions = new Set(Array.from(definition.matchAll(/concerns\("([^"]+)"/g), match => match[1]));
  const expected = [...originalIds, 'fiber-and-digestion', 'everyday-hydration', 'meal-preparation',
    'healthy-relationships', 'social-connection', 'caregiver-support', 'healthcare-cost-support', 'meaning-and-purpose'];
  expect(reviewCatalog.map(article => article.id)).toEqual(expected);
  reviewCatalog.forEach(article => {
    expect(article.concernIds.length).toBeGreaterThan(0);
    article.concernIds.forEach(id => expect(questions.has(id)).toBe(true));
  });
});

test.each([
  ['development', 'true', 12], ['development', 'false', 4], ['production', 'true', 4], ['test', 'true', 4],
] as const)('catalog selection for %s and preview %s', (mode, flag, count) => {
  const env = process.env;
  try {
    process.env = { ...env, NODE_ENV: mode, REACT_APP_ARTICLE_PREVIEW: flag };
    jest.isolateModules(() => {
      const { ARTICLES: catalog } = jest.requireActual<typeof import('./articles')>('./articles');
      expect(catalog.map(article => article.id)).toEqual(reviewCatalog.slice(0, count).map(article => article.id));
    });
  } finally {
    process.env = env;
  }
});

test('match each article once, allow one answer to match several, preserve catalog order', () => {
  const answers: Answers = { partner: { status: 'CONCERN' }, friends: { status: 'CONCERN' },
    diet_and_nutrition: { status: 'CONCERN' } };
  expect(matchingArticles(answers, reviewCatalog).map(article => article.id))
    .toEqual(['nutrition', 'meal-preparation', 'healthy-relationships']);
  expect(matchingArticles({ sleep_problems: { status: 'CONCERN' } }).map(article => article.id))
    .toEqual(['healthy-sleep']);
});

test('only explicit mapped concerns count, regardless of free text or demographics', () => {
  const cases: Answers[] = [{}, { sleep_problems: {} }, { sleep_problems: { status: 'NO_CONCERN' } },
    { sleep_problems: { status: 'SKIPPED' } }, { sleep_problems: { status: 'OTHER', value: 'sleep' } },
    { age: { value: '42' } }, { unknown: { status: 'CONCERN' } },
    { additional_lifestyle_needs: { value: 'exercise sleep nutrition' } },
    { partner: { followUpText: 'friends' } }, { tired_or_exhausted: { status: 'CONCERN' } }];
  cases.forEach(answers => expect(matchingArticles(answers, reviewCatalog)).toEqual([]));
});

test('each overview credits a publisher and uses a fixed clean HTTPS link', () => {
  const hosts = ['medlineplus.gov', 'www.niddk.nih.gov', 'www.cdc.gov', 'newsinhealth.nih.gov', 'www.va.gov'];
  reviewCatalog.forEach(article => {
    const url = new URL(article.sourceUrl);
    expect(url.protocol).toBe('https:');
    expect(hosts).toContain(url.hostname);
    expect(url.search + url.hash + url.username + url.password).toBe('');
    expect(article.sourceName).not.toBe('');
    expect(article.sections.length).toBeGreaterThan(0);
  });
});
