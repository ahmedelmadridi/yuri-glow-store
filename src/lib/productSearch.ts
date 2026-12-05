import { SKIN_CONCERNS } from '../data/concerns';
import productTranslations from '../data/productTranslations.json';

export interface SearchableProduct {
  id: number;
  name: string;
  name_en?: string | null;
  category?: string | null;
  category_en?: string | null;
  description?: string | null;
  description_en?: string | null;
  features?: string | null;
  features_en?: string | null;
  ingredients?: string | null;
  ingredients_en?: string | null;
  usage_instructions?: string | null;
  usage_instructions_en?: string | null;
}

type MatchMode = 'substring' | 'wordPrefix' | 'exactWord';

interface SearchTerm {
  value: string;
  mode: MatchMode;
}

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;
const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;
const SEPARATORS_REGEX = /[&\-_/+.,()'"’–—:|\\]+/g;

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

const STOP_WORDS = new Set([
  'في', 'من', 'على', 'الي', 'عن', 'مع', 'او', 'و', 'لل', 'ال', 'هذا', 'هذه',
  'for', 'the', 'and', 'with', 'of', 'in', 'to', 'a', 'an',
]);

// Multi-word Arabic phrases mapped to canonical search tokens (normalized keys)
const PHRASE_ALIASES: Array<[string, string]> = [
  ['ماري اند ماي', 'mary may'],
  ['ميري اند ماي', 'mary may'],
  ['ماري ماي', 'mary may'],
  ['ميري ماي', 'mary may'],
  ['ذا اورديناري', 'ordinary'],
  ['ذا اوردناري', 'ordinary'],
  ['اكسيس واي', 'axis'],
  ['اكسيز واي', 'axis'],
  ['اكسس واي', 'axis'],
  ['دكتور الثيا', 'althea'],
  ['دكتور التيا', 'althea'],
  ['د الثيا', 'althea'],
  ['دكتور ميلاكسين', 'melaxin'],
  ['سكين 1004', 'skin1004'],
  ['سكن 1004', 'skin1004'],
  ['سيول 1988', 'seoul 1988'],
  ['سول 1988', 'seoul 1988'],
  ['هيفي بلو', 'heveblue'],
  ['هيف بلو', 'heveblue'],
  ['ديبي وايت', 'depiwhite'],
  ['ايه سي ام', 'acm'],
  ['واقي شمس', 'واقي'],
  ['واقي الشمس', 'واقي'],
  ['صن بلوك', 'واقي'],
  ['صن سكرين', 'واقي'],
  ['حمايه من الشمس', 'واقي'],
  ['فيتامين سي', 'vitamin c'],
  ['فيتامين ج', 'vitamin c'],
  ['هيالورونيك اسيد', 'هيالورونيك'],
  ['حمض الهيالورونيك', 'هيالورونيك'],
  ['حمض الجليكوليك', 'جليكوليك'],
  ['حمض الساليسيليك', 'ساليسيليك'],
  ['حمض الازيلايك', 'ازيلايك'],
  ['حمض الازيليك', 'ازيلايك'],
  ['حمض الترانيكساميك', 'ترانيكساميك'],
  ['حمض الكوجيك', 'كوجيك'],
  ['رووس سوداء', 'blackhead'],
  ['الرووس السوداء', 'blackhead'],
  ['هالات سوداء', 'عين'],
  ['تحت العين', 'عين'],
  ['محيط العين', 'عين'],
  ['حول العين', 'عين'],
  ['مرطب شفايف', 'شفايف'],
  ['مرطب شفاه', 'شفايف'],
  ['بلسم شفايف', 'شفايف'],
  ['ليب بالم', 'شفايف'],
  ['شاي اخضر', 'ماتشا'],
  ['اكليل الجبل', 'روزماري'],
  ['حصي اللبان', 'روزماري'],
  ['احماض الفواكه', 'مقشر'],
  ['حاجز البشره', 'حاجز'],
  ['مزيل مكياج', 'غسول'],
  ['بي دي ار ان', 'pdrn'],
  ['تون اب', 'tone up'],
];

// Single-token Arabic synonyms -> English/canonical search equivalents (normalized keys)
const ARABIC_SYNONYM_MAP: Record<string, string[]> = {
  // Brands
  كارسيل: ['karseell'],
  كارسل: ['karseell'],
  كرسيل: ['karseell'],
  انوا: ['anua'],
  انووا: ['anua'],
  انوه: ['anua'],
  كوسركس: ['cosrx'],
  كوزركس: ['cosrx'],
  كوساركس: ['cosrx'],
  كوزاركس: ['cosrx'],
  اورديناري: ['ordinary'],
  اوردينري: ['ordinary'],
  اوردناري: ['ordinary'],
  ميديكيوب: ['medicube'],
  مديكيوب: ['medicube'],
  سليمكس: ['celimax'],
  سيليماكس: ['celimax'],
  سيليمكس: ['celimax'],
  سليماكس: ['celimax'],
  الثيا: ['althea'],
  التيا: ['althea'],
  نومبوزين: ['numbuzin'],
  نمبوزين: ['numbuzin'],
  نومبوزن: ['numbuzin'],
  نمبوزن: ['numbuzin'],
  ارنسيا: ['arencia'],
  ارينسيا: ['arencia'],
  ارنشيا: ['arencia'],
  فينو: ['fino'],
  بوريتو: ['purito'],
  بيوريتو: ['purito'],
  اروماتيكا: ['aromatica'],
  ميلاكسين: ['melaxin'],
  ميلاكسن: ['melaxin'],
  امبريوليس: ['embryolisse'],
  امبريوليز: ['embryolisse'],
  توريدن: ['torriden'],
  توريدين: ['torriden'],
  ميكسون: ['mixsoon'],
  مكسون: ['mixsoon'],
  ابيب: ['abib'],
  تينزيرو: ['tenzero'],
  تنزيرو: ['tenzero'],
  اورين: ['orien'],
  سيول: ['seoul'],
  سول: ['seoul'],
  ديبيوايت: ['depiwhite'],
  ماري: ['mary'],
  ميري: ['mary'],
  ايبي: ['epii'],
  ايبيي: ['epii'],
  سكين: ['skin1004', 'skin'],
  سكن: ['skin1004', 'skin'],

  // Product types & categories
  كريم: ['cream', 'creams', 'creme', 'balm'],
  كريمات: ['cream', 'creams', 'creme', 'balm'],
  لوشن: ['lotion', 'cream', 'lait'],
  سيروم: ['serum', 'serums', 'ampoule', 'essence', 'shot'],
  سيرم: ['serum', 'serums', 'ampoule', 'essence', 'shot'],
  سيرومات: ['serum', 'serums', 'ampoule', 'essence', 'shot'],
  امبول: ['ampoule', 'ampoules', 'serum'],
  امبوله: ['ampoule', 'ampoules', 'serum'],
  امبولات: ['ampoule', 'ampoules', 'serum'],
  ايسنس: ['essence'],
  اسنس: ['essence'],
  جل: ['gel'],
  بالم: ['balm'],
  ستيك: ['stick'],
  غسول: ['cleanser', 'cleansing', 'foam', 'wash'],
  غسولات: ['cleanser', 'cleansing', 'foam', 'wash'],
  منظف: ['cleanser', 'cleansing', 'foam'],
  فوم: ['foam', 'cleanser'],
  رغوه: ['foam', 'cleanser'],
  تونر: ['toner', 'pad', 'pads'],
  تونيك: ['toner'],
  تونك: ['toner'],
  باد: ['pad', 'pads'],
  بادز: ['pad', 'pads'],
  مسحات: ['pad', 'pads'],
  مرطب: ['cream', 'moisturizer', 'moisturizing', 'hydrating', 'relief', 'barrier', 'panthenol', 'hyaluronic', 'balm'],
  ترطيب: ['hydrating', 'hydration', 'moisturizing', 'hyaluronic', 'panthenol', 'cream', 'mist'],
  مقشر: ['peeling', 'exfoliating', 'glycolic', 'aha', 'bha', 'salicylic'],
  تقشير: ['peeling', 'exfoliating', 'glycolic', 'aha', 'bha'],
  بيلينج: ['peeling'],
  ماسك: ['mask', 'masks', 'mud'],
  ماسكات: ['mask', 'masks', 'mud'],
  قناع: ['mask', 'masks', 'mud'],
  طمي: ['mud', 'mask'],
  طين: ['mud', 'mask'],
  شامبو: ['shampoo'],
  شامبوهات: ['shampoo'],
  بلسم: ['conditioner', 'balm', 'repair'],
  كونديشنر: ['conditioner'],
  ميست: ['mist', 'mists'],
  رذاذ: ['mist'],
  بخاخ: ['mist'],
  سبراي: ['mist'],
  زيت: ['oil', 'oils'],
  زيوت: ['oil', 'oils'],
  شمس: ['sun', 'sunscreen', 'spf'],
  واقي: ['sun', 'sunscreen', 'spf'],
  صن: ['sun', 'sunscreen', 'spf'],
  عين: ['eye', 'eyes'],
  عيون: ['eye', 'eyes'],
  شفايف: ['lip', 'lips'],
  شفاه: ['lip', 'lips'],
  ميني: ['mini', 'travel'],
  سفر: ['travel', 'mini'],
  مجموعه: ['bundle', 'set', 'sets', 'kit', 'kits'],
  باكدج: ['bundle', 'set', 'kit'],
  باندل: ['bundle', 'set', 'kit'],
  طقم: ['bundle', 'set', 'kit'],
  ست: ['set', 'kit'],
  مكياج: ['makeup', 'cleansing', 'tone'],
  كوري: ['korean', 'seoul', 'cosrx', 'anua', 'skin1004', 'numbuzin', 'celimax', 'althea', 'medicube', 'axis', 'purito', 'torriden', 'mixsoon'],
  كوريه: ['korean', 'seoul', 'cosrx', 'anua', 'skin1004', 'numbuzin', 'celimax', 'althea', 'medicube', 'axis', 'purito', 'torriden', 'mixsoon'],

  // Ingredients & Concerns
  فيتامين: ['vitamin', 'vita'],
  نياسيناميد: ['niacinamide'],
  ناياسيناميد: ['niacinamide'],
  هيالورونيك: ['hyaluronic', 'hyalu'],
  هالورونيك: ['hyaluronic', 'hyalu'],
  ريتينول: ['retinol', 'retinal'],
  رتينول: ['retinol', 'retinal'],
  ريتينال: ['retinal', 'retinol'],
  رتينال: ['retinal', 'retinol'],
  كولاجين: ['collagen'],
  حلزون: ['snail', 'mucin'],
  سنايل: ['snail', 'mucin'],
  سنتيلا: ['centella', 'cica'],
  سيكا: ['cica', 'centella'],
  مدغشقر: ['madagascar'],
  ساليسيليك: ['salicylic', 'bha'],
  سالسليك: ['salicylic', 'bha'],
  جليكوليك: ['glycolic'],
  غليكوليك: ['glycolic'],
  ازيلايك: ['azelaic'],
  ازيليك: ['azelaic'],
  ازليك: ['azelaic'],
  ترانيكساميك: ['tranexamic', 'txa'],
  ترانيكسامك: ['tranexamic', 'txa'],
  جلوتاثيون: ['glutathion', 'glutathione'],
  غلوتاثيون: ['glutathion', 'glutathione'],
  كوجيك: ['kojic'],
  كركم: ['turmeric'],
  ارز: ['rice', 'mochi'],
  رز: ['rice', 'mochi'],
  موتشي: ['mochi', 'rice'],
  ببتيد: ['peptide', 'peptides'],
  ببتيدات: ['peptides', 'peptide'],
  بيبتيد: ['peptide', 'peptides'],
  بيبتيدات: ['peptides', 'peptide'],
  بانثينول: ['panthenol'],
  بنثينول: ['panthenol'],
  روزماري: ['rosemary'],
  زنك: ['zinc'],
  ماتشا: ['matcha'],
  كالسيوم: ['calcium'],
  سيراميد: ['ceramide'],
  جينسنغ: ['ginseng'],
  جنسنج: ['ginseng'],
  بامبو: ['bamboo'],
  خيزران: ['bamboo'],
  ماكا: ['maca'],
  هالات: ['eye', 'eyes', 'dark'],
  سواد: ['eye', 'dark'],
  داكنه: ['dark', 'spot', 'spots'],
  سوداء: ['blackhead', 'blackheads', 'dark'],
  حبوب: ['acne', 'blemish', 'spot', 'spots', 'salicylic', 'tea', 'azelaic'],
  بثور: ['blemish', 'acne', 'spot', 'spots'],
  مسام: ['pore', 'pores', 'poremizing', 'niacinamide', 'mud'],
  تصبغات: ['brightening', 'spot', 'spots', 'glow', 'txa', 'tranexamic', 'kojic', 'vitamin', 'niacinamide', 'depiwhite'],
  بقع: ['spot', 'spots', 'brightening', 'dark', 'txa', 'kojic', 'depiwhite'],
  تفتيح: ['brightening', 'tone', 'glow', 'txa', 'tranexamic', 'kojic', 'vitamin', 'niacinamide', 'depiwhite'],
  نضاره: ['glow', 'brightening', 'vitamin', 'snail'],
  اشراقه: ['glow', 'brightening', 'dewy'],
  اثار: ['spot', 'spots', 'blemish', 'txa', 'niacinamide', 'snail'],
  تجاعيد: ['anti', 'aging', 'firming', 'lifting', 'tightening', 'retinol', 'retinal', 'collagen', 'peptide', 'peptides', 'nad'],
  شد: ['lifting', 'tightening', 'firming', 'collagen', 'retinal'],
  خطوط: ['retinol', 'retinal', 'peptide', 'peptides', 'collagen', 'eye'],
  شيخوخه: ['aging', 'retinol', 'retinal', 'nad', 'peptide', 'peptides'],
  جفاف: ['barrier', 'hydrating', 'hydration', 'hyaluronic', 'panthenol', 'relief', 'dry'],
  جافه: ['dry', 'hydrating', 'barrier', 'moisturizing'],
  حاجز: ['barrier'],
  احمرار: ['soothing', 'relief', 'redness', 'azelaic', 'centella', 'cica'],
  حساسه: ['soothing', 'relief', 'centella', 'gentle', 'sensitive'],
  تهديه: ['soothing', 'relief', 'calm', 'centella'],
  دهنيه: ['oily', 'pore', 'pores', 'bha', 'salicylic', 'zinc', 'niacinamide'],
  مختلطه: ['combination', 'pore', 'pores', 'niacinamide'],
  بشره: ['skin', 'skincare', 'face'],
  وجه: ['face', 'skin'],
  شعر: ['hair', 'haircare', 'shampoo', 'conditioner', 'fino', 'karseell', 'rosemary', 'root'],
  تساقط: ['rosemary', 'root', 'hair'],
  هيشان: ['fino', 'karseell', 'hair', 'oil', 'mask'],
  تالف: ['repair', 'fino', 'karseell', 'hair'],
};

const SYNONYM_KEYS = Object.keys(ARABIC_SYNONYM_MAP);

/**
 * Normalizes Arabic and English text for search matching:
 * - Converts Arabic-Indic digits to ASCII digits
 * - Removes Arabic diacritics and tatweel
 * - Normalizes أ/إ/آ -> ا, ة -> ه, ى -> ي, ئ -> ي, ؤ -> و
 * - Lowercases and replaces punctuation separators with spaces
 */
export function normalizeSearchText(input: string): string {
  if (!input) return '';

  return input
    .toLowerCase()
    .replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGIT_MAP[d] ?? d)
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ئ/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(SEPARATORS_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getArabicTokenVariants(token: string): string[] {
  const variants = new Set<string>([token]);

  // Handle "لل..." (e.g. للحبوب -> الحبوب -> حبوب, للبشره -> بشره)
  if (token.startsWith('لل') && token.length >= 5) {
    const withoutLal = token.slice(2);
    variants.add(withoutLal);
    variants.add(`ال${withoutLal}`);
  }

  // Handle "ال..." definite prefix (e.g. الحلزون -> حلزون)
  if (token.startsWith('ال') && token.length >= 4) {
    variants.add(token.slice(2));
  }

  // Handle leading conjunction "و" (e.g. والدهون -> دهون)
  if (token.startsWith('و') && token.length >= 4) {
    const withoutWaw = token.slice(1);
    variants.add(withoutWaw);
    if (withoutWaw.startsWith('ال') && withoutWaw.length >= 4) {
      variants.add(withoutWaw.slice(2));
    }
  }

  return Array.from(variants);
}

function createRawTokenTerm(token: string): SearchTerm {
  if (/^\d+$/.test(token)) {
    return {
      value: token,
      mode: token.length <= 2 ? 'exactWord' : 'substring',
    };
  }
  if (ARABIC_CHAR_REGEX.test(token)) {
    return { value: token, mode: 'substring' };
  }
  return {
    value: token,
    mode: token.length <= 2 ? 'exactWord' : 'wordPrefix',
  };
}

function createMappedTerm(term: string): SearchTerm {
  const normalized = normalizeSearchText(term);
  if (!normalized) return { value: '', mode: 'exactWord' };
  if (/^\d+$/.test(normalized)) {
    return { value: normalized, mode: normalized.length <= 2 ? 'exactWord' : 'substring' };
  }
  // Short English synonyms (<= 5 chars, e.g. sun, tea, set, rice, pore) require exact word boundaries
  // so "tea" does not match "treatment" and "sun" does not match "sunflower".
  if (normalized.length <= 5 && !ARABIC_CHAR_REGEX.test(normalized)) {
    return { value: normalized, mode: 'exactWord' };
  }
  return { value: normalized, mode: 'wordPrefix' };
}

function expandTokenToSearchTerms(token: string): SearchTerm[] {
  const termsMap = new Map<string, SearchTerm>();
  const addTerm = (term: SearchTerm) => {
    if (!term.value) return;
    const key = `${term.mode}:${term.value}`;
    if (!termsMap.has(key)) {
      termsMap.set(key, term);
    }
  };

  const arabicVariants = getArabicTokenVariants(token);

  for (const variant of arabicVariants) {
    addTerm(createRawTokenTerm(variant));

    const exactMapped = ARABIC_SYNONYM_MAP[variant];
    if (exactMapped) {
      for (const mappedTerm of exactMapped) {
        addTerm(createMappedTerm(mappedTerm));
      }
      continue;
    }

    // Prefix support while user is typing (3+ chars), e.g. "كارس" -> "كارسيل" -> "karseell"
    if (variant.length >= 3 && ARABIC_CHAR_REGEX.test(variant)) {
      for (const key of SYNONYM_KEYS) {
        if (key.startsWith(variant)) {
          for (const mappedTerm of ARABIC_SYNONYM_MAP[key]) {
            addTerm(createMappedTerm(mappedTerm));
          }
        }
      }
    }
  }

  return Array.from(termsMap.values());
}

function buildQueryTermGroups(rawQuery: string): {
  normalizedPhrase: string;
  groups: SearchTerm[][];
} {
  let normalized = normalizeSearchText(rawQuery);
  if (!normalized) {
    return { normalizedPhrase: '', groups: [] };
  }

  for (const [phrase, replacement] of PHRASE_ALIASES) {
    if (` ${normalized} `.includes(` ${phrase} `)) {
      normalized = ` ${normalized} `
        .split(` ${phrase} `)
        .join(` ${replacement} `)
        .replace(/\s+/g, ' ')
        .trim();
    }
  }

  const rawTokens = normalized.split(' ').filter(Boolean);
  const meaningfulTokens = rawTokens.filter((token) => {
    if (STOP_WORDS.has(token)) return false;
    return token.length >= 2 || /^\d+$/.test(token);
  });

  const activeTokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;
  const groups = activeTokens.map(expandTokenToSearchTerms).filter((g) => g.length > 0);

  return { normalizedPhrase: normalized, groups };
}

function matchesTerm(paddedText: string, term: SearchTerm): boolean {
  if (!term.value) return false;
  switch (term.mode) {
    case 'exactWord':
      return paddedText.includes(` ${term.value} `);
    case 'wordPrefix':
      return paddedText.includes(` ${term.value}`);
    case 'substring':
      return paddedText.includes(term.value);
  }
}

function getSearchableCorpus(product: SearchableProduct): {
  paddedTitle: string;
  paddedMeta: string;
  paddedBody: string;
} {
  const translation = (productTranslations as Record<string, Partial<SearchableProduct>>)[product.id] || {};
  const matchingConcerns = SKIN_CONCERNS.filter((c) => c.productIds.includes(product.id));

  const titleText = normalizeSearchText(
    [product.name, product.name_en, translation.name_en].filter(Boolean).join(' ')
  );

  const metaText = normalizeSearchText(
    [
      product.category,
      product.category_en,
      translation.category_en,
      ...matchingConcerns.flatMap((c) => [c.title, c.title_en, c.subtitle, c.subtitle_en]),
    ]
      .filter(Boolean)
      .join(' ')
  );

  const bodyText = normalizeSearchText(
    [
      product.description,
      product.description_en,
      translation.description_en,
      product.features,
      product.features_en,
      translation.features_en,
      product.ingredients,
      product.ingredients_en,
      translation.ingredients_en,
    ]
      .filter(Boolean)
      .join(' ')
  );

  return {
    paddedTitle: ` ${titleText} `,
    paddedMeta: ` ${metaText} `,
    paddedBody: ` ${bodyText} `,
  };
}

/**
 * Filters and ranks products for both Arabic and English queries,
 * even when product titles are written in English only.
 */
export function filterAndRankProducts<T extends SearchableProduct>(
  products: T[],
  rawQuery: string
): T[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return products;

  const { normalizedPhrase, groups } = buildQueryTermGroups(trimmed);
  if (groups.length === 0) return products;

  const minPartialMatches = groups.length >= 3 ? Math.ceil(groups.length * 0.6) : groups.length;
  const fullMatches: Array<{ product: T; score: number }> = [];
  const partialMatches: Array<{ product: T; score: number }> = [];

  for (const product of products) {
    const { paddedTitle, paddedMeta, paddedBody } = getSearchableCorpus(product);
    let matchedGroups = 0;
    let score = 0;

    if (normalizedPhrase && paddedTitle.includes(` ${normalizedPhrase}`)) {
      score += 120;
    } else if (
      normalizedPhrase &&
      (paddedMeta.includes(` ${normalizedPhrase}`) || paddedBody.includes(` ${normalizedPhrase}`))
    ) {
      score += 40;
    }

    for (const terms of groups) {
      if (terms.some((term) => matchesTerm(paddedTitle, term))) {
        matchedGroups++;
        score += 30;
      } else if (terms.some((term) => matchesTerm(paddedMeta, term))) {
        matchedGroups++;
        score += 18;
      } else if (terms.some((term) => matchesTerm(paddedBody, term))) {
        matchedGroups++;
        score += 8;
      }
    }

    if (matchedGroups === groups.length) {
      fullMatches.push({ product, score: score + 100 });
    } else if (groups.length >= 3 && matchedGroups >= minPartialMatches) {
      partialMatches.push({ product, score });
    }
  }

  const results = fullMatches.length > 0 ? fullMatches : partialMatches;
  results.sort((a, b) => b.score - a.score || a.product.id - b.product.id);
  return results.map((entry) => entry.product);
}
