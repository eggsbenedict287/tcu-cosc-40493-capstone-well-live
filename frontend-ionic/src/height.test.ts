import { convertHeight, heightPreview, readHeight } from './height';

function validHeight(value: string, unit: 'cm' | 'in') {
  const height = readHeight(value, unit);
  if (!height) throw new Error('Expected a valid height');
  return height;
}

test('60 inches has an exact feet, inches and centimeter representation', () => {
  const height = validHeight('60', 'in');
  expect(heightPreview(height)).toBe('5 ft 0 in · 152.4 cm');
  expect(convertHeight(height, 'cm')).toMatchObject({ exact: true, displayValue: '152.4' });
  expect(convertHeight(validHeight('152.4', 'cm'), 'in')).toMatchObject({ exact: true, displayValue: '60' });
});

test('only rounded parts of the preview are approximate', () => {
  expect(heightPreview(validHeight('60.25', 'in'))).toBe('5 ft 0.25 in · about 153.04 cm');
  expect(heightPreview(validHeight('160', 'cm'))).toBe('About 5 ft 2.99 in · 160 cm');
  expect(heightPreview(validHeight('0.01', 'cm'))).toBe('Less than 0.01 in · 0.01 cm');
  expect(readHeight('1.2300e2', 'cm')).toEqual({ hundredths: 12300, unit: 'cm' });
  expect(readHeight('9999999999.99', 'cm')?.hundredths).toBe(999999999999);
});

test.each(['', ' ', 'NaN', 'Infinity', '-1', '0', '.', '1.001', '1.00000000000000001',
  '1e10', '1e-500', '5cm', '0x20'])('rejects invalid height %p', value => {
  expect(readHeight(value, 'cm')).toBeUndefined();
});

test('a number alone does not identify a physical height', () => {
  expect(readHeight('60', '')).toBeUndefined();
  expect(readHeight('60', 'ft')).toBeUndefined();
});
