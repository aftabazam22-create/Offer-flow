export interface ColorSwatchPreset {
  name: string;
  hex: string;
}

export const PRESET_COLOR_SWATCHES: ColorSwatchPreset[] = [
  { name: 'Black', hex: '#111827' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Silver', hex: '#D1D5DB' },
  { name: 'Gray', hex: '#6B7280' },
  { name: 'Charcoal', hex: '#374151' },
  { name: 'Red', hex: '#EF4444' },
  { name: 'Maroon', hex: '#881337' },
  { name: 'Rose', hex: '#F43F5E' },
  { name: 'Pink', hex: '#EC4899' },
  { name: 'Orange', hex: '#F97316' },
  { name: 'Coral', hex: '#FB7185' },
  { name: 'Gold', hex: '#F59E0B' },
  { name: 'Yellow', hex: '#EAB308' },
  { name: 'Cream', hex: '#FEF3C7' },
  { name: 'Beige', hex: '#D6C7B2' },
  { name: 'Brown', hex: '#78350F' },
  { name: 'Green', hex: '#16A34A' },
  { name: 'Olive', hex: '#65A30D' },
  { name: 'Mint', hex: '#34D399' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Sky Blue', hex: '#38BDF8' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Navy', hex: '#1E3A8A' },
  { name: 'Purple', hex: '#9333EA' },
  { name: 'Lavender', hex: '#C084FC' },
];

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function findNearestColorName(hex: string): string {
  const target = hexToRgb(hex);
  if (!target) return hex;
  let bestName = hex.toUpperCase();
  let bestDist = Infinity;
  for (const preset of PRESET_COLOR_SWATCHES) {
    const rgb = hexToRgb(preset.hex);
    if (!rgb) continue;
    const dist =
      (target[0] - rgb[0]) ** 2 +
      (target[1] - rgb[1]) ** 2 +
      (target[2] - rgb[2]) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      bestName = preset.name;
    }
  }
  return bestName;
}

export function formatPinnedColorValue(hex: string, customName?: string): string {
  const normalizedHex = hex.trim().toUpperCase();
  const label = (customName || '').trim() || findNearestColorName(normalizedHex);
  return `${label} (${normalizedHex})`;
}

export interface ParsedColorOption {
  raw: string;
  displayLabel: string;
  hex: string | null;
}

export function parseColorOption(raw: string): ParsedColorOption {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { raw: '', displayLabel: '', hex: null };
  }

  // Matches "Name (#RRGGBB)"
  const parenMatch = trimmed.match(/^(.*?)\s*\((#[0-9a-fA-F]{6})\)$/);
  if (parenMatch) {
    const label = parenMatch[1].trim() || findNearestColorName(parenMatch[2]);
    return {
      raw: trimmed,
      displayLabel: label,
      hex: parenMatch[2].toUpperCase(),
    };
  }

  // Pure hex "#RRGGBB"
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return {
      raw: trimmed,
      displayLabel: findNearestColorName(trimmed),
      hex: trimmed.toUpperCase(),
    };
  }

  // Known color name lookup
  const lower = trimmed.toLowerCase();
  const exact = PRESET_COLOR_SWATCHES.find((p) => p.name.toLowerCase() === lower);
  if (exact) {
    return { raw: trimmed, displayLabel: trimmed, hex: exact.hex };
  }

  const partial = PRESET_COLOR_SWATCHES.find(
    (p) => lower.includes(p.name.toLowerCase())
  );
  return {
    raw: trimmed,
    displayLabel: trimmed,
    hex: partial ? partial.hex : null,
  };
}

export function getCategorySuggestedTags(categoryName: string, storeName = 'offer flow'): string[] {
  const raw = (categoryName || '').trim();
  const lower = raw.toLowerCase();

  const words = lower
    .split(/[\s&,/]+/)
    .map((w) => w.replace(/[^a-z0-9\u0980-\u09FF-]/gi, '').trim())
    .filter((w) => w.length >= 2 && w !== 'and');

  const domainExtras: string[] = [];
  if (lower.includes('fashion') || lower.includes('cloth') || lower.includes('apparel') || lower.includes('dress')) {
    domainExtras.push('fashion', 'trending', 'style');
  } else if (lower.includes('watch') || lower.includes('jewel')) {
    domainExtras.push('watches', 'luxury', 'accessories');
  } else if (lower.includes('home') || lower.includes('kitchen') || lower.includes('living')) {
    domainExtras.push('home', 'kitchen', 'daily needs');
  } else if (lower.includes('beauty') || lower.includes('skin') || lower.includes('cosmetic')) {
    domainExtras.push('beauty', 'skincare', 'authentic');
  } else if (lower.includes('bag') || lower.includes('shoe') || lower.includes('footwear')) {
    domainExtras.push('collection', 'premium', 'everyday');
  } else if (lower.includes('toy') || lower.includes('kid') || lower.includes('baby')) {
    domainExtras.push('kids', 'gift', 'educational');
  } else if (lower.includes('gadget') || lower.includes('tech') || lower.includes('electron')) {
    domainExtras.push('gadgets', 'smart tech', 'accessories');
  }

  const storeTag = storeName.trim().toLowerCase() || 'offer flow';
  const combined = [...words, ...domainExtras, 'best seller', 'new arrival', storeTag];

  return Array.from(new Set(combined)).slice(0, 8);
}
