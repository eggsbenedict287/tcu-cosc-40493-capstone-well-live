export type HeightUnit = 'in' | 'cm';

export interface Height {
  hundredths: number;
  unit: HeightUnit;
}

// Match the server's positive decimal, including scientific notation and trailing zeros.
// Working in hundredths keeps all conversion numerators within safe integer precision.
export function readHeight(value?: string, unit?: string): Height | undefined {
  if (!value || (unit !== 'in' && unit !== 'cm')) return;
  const text = value.trim();
  if (text.length > 500) return;
  const parts = /^\+?(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text);
  if (!parts) return;
  const fraction = parts[2] ?? '';
  const digits = (parts[1] + fraction).replace(/^0+/, '');
  const significant = digits.replace(/0+$/, '');
  const power = Number(parts[3] ?? 0) - fraction.length + digits.length - significant.length + 2;
  if (!significant || power < 0 || significant.length + power > 12) return;
  return { hundredths: Number(significant) * 10 ** power, unit };
}

export function convertHeight(height: Height, unit: HeightUnit) {
  const { hundredths } = height;
  let numerator = hundredths;
  let denominator = 1;
  if (height.unit !== unit) {
    // 100 inches = 254 centimeters, exactly.
    numerator *= unit === 'cm' ? 254 : 100;
    denominator = unit === 'cm' ? 100 : 254;
  }
  return {
    hundredths: Math.round(numerator / denominator),
    exact: numerator % denominator === 0,
    // Four decimals show even the smallest supported cm value meaningfully in inches.
    displayValue: String(Math.round(numerator / denominator * 100) / 10000),
  };
}

export function heightPreview(height: Height): string {
  const inches = convertHeight(height, 'in');
  const cm = convertHeight(height, 'cm');
  const feet = Math.floor(inches.hundredths / 1200);
  const remainder = (inches.hundredths % 1200) / 100;
  const imperial = inches.hundredths === 0 ? 'Less than 0.01 in'
    : `${inches.exact ? '' : 'About '}${feet} ft ${remainder} in`;
  return `${imperial} · ${cm.exact ? '' : 'about '}${cm.hundredths / 100} cm`;
}
