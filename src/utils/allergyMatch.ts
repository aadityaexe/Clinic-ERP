export interface AllergyMatchResult {
  allergen: string;
  medicineName: string;
  genericName: string;
  matchedField: 'brand' | 'generic' | 'both';
}

/**
 * Basic case-insensitive text match comparing prescribed brand/generic names
 * against recorded patient allergies.
 *
 * DISCLAIMER: This is a simple string match only — NOT a full drug-safety,
 * ingredient-class, or cross-reactivity screening engine.
 */
export function findAllergyMatches(
  allergies: string[],
  items: Array<{ brandName: string; genericName: string }>
): AllergyMatchResult[] {
  const normalizedAllergies = allergies
    .map((a) => a.trim())
    .filter((a) => a.length >= 2);

  if (normalizedAllergies.length === 0 || items.length === 0) return [];

  const matches: AllergyMatchResult[] = [];
  const seen = new Set<string>();

  for (const rawAllergen of normalizedAllergies) {
    const allergen = rawAllergen.toLowerCase();
    for (const item of items) {
      const brand = item.brandName.toLowerCase();
      const generic = item.genericName.toLowerCase();
      const brandHit = brand.includes(allergen) || (brand.length >= 3 && allergen.includes(brand));
      const genericHit =
        generic.includes(allergen) || (generic.length >= 3 && allergen.includes(generic));

      if (!brandHit && !genericHit) continue;
      const key = `${allergen}::${brand}::${generic}`;
      if (seen.has(key)) continue;
      seen.add(key);

      matches.push({
        allergen: rawAllergen,
        medicineName: item.brandName,
        genericName: item.genericName,
        matchedField: brandHit && genericHit ? 'both' : brandHit ? 'brand' : 'generic',
      });
    }
  }

  return matches;
}
