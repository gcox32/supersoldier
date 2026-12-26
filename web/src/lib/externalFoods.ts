import type { FoodItem } from '@supersoldier/shared';

interface OffNutriments {
  'energy-kcal_100g'?: number;
  'energy-kcal'?: number;
  proteins_100g?: number;
  carbohydrates_100g?: number;
  fat_100g?: number;
  fiber_100g?: number;
}

interface OffProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  image_small_url?: string;
  nutriments?: OffNutriments;
}

function normalizeOffProduct(product: OffProduct): FoodItem | null {
  const name = (product.product_name ?? '').trim();
  const n = product.nutriments;
  if (!name || !n) return null;

  const kcal = Number(n['energy-kcal_100g'] ?? n['energy-kcal'] ?? 0);
  const protein = Number(n.proteins_100g ?? 0);
  const carbs = Number(n.carbohydrates_100g ?? 0);
  const fat = Number(n.fat_100g ?? 0);
  const fiber = Number(n.fiber_100g ?? 0);

  if (kcal <= 0 && protein + carbs + fat <= 0) return null;

  const code = (product.code ?? '').trim();
  const id = code ? `food-off-${code}` : `food-off-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const nowIso = new Date().toISOString();

  const rawServingQty = Number(product.serving_quantity ?? 0);
  const servingGrams = Number.isFinite(rawServingQty) && rawServingQty >= 5 && rawServingQty <= 1000 ? rawServingQty : 100;
  const servingLabel = product.serving_size?.trim()
    ? `${product.serving_size.trim()} (${Math.round(servingGrams)}g)`
    : `${Math.round(servingGrams)}g serving`;

  return {
    id,
    name,
    aliases: [],
    brand: product.brands?.split(',')[0]?.trim() || null,
    category: 'other',
    prepState: 'prepared',
    barcode: code || null,
    photoUrl: product.image_small_url ?? null,
    source: 'open_food_facts',
    externalId: code || null,
    kcalPer100g: Math.round(kcal),
    proteinPer100g: Number(protein.toFixed(1)),
    carbsPer100g: Number(carbs.toFixed(1)),
    fatPer100g: Number(fat.toFixed(1)),
    fiberPer100g: Number(fiber.toFixed(1)),
    isFavorite: false,
    useCount: 0,
    lastUsedAt: null,
    servings: [
      {
        id: `${id}-srv-1`,
        foodId: id,
        label: servingLabel,
        gramWeight: Number(servingGrams.toFixed(1)),
        isDefault: true,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Checks local personal DB by barcode first; falls back to Open Food Facts API v2.
 */
export async function lookupBarcodeOpenFoodFacts(
  barcode: string,
  existingFoods: FoodItem[]
): Promise<{ food: FoodItem; fromCache: boolean } | null> {
  const clean = barcode.replace(/\D/g, '');
  if (!clean) return null;

  const local = existingFoods.find((f) => f.barcode === clean);
  if (local) return { food: local, fromCache: true };

  const resp = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json?fields=code,product_name,brands,serving_size,serving_quantity,image_small_url,nutriments`
  );
  if (!resp.ok) return null;
  const json = (await resp.json()) as { status?: number; product?: OffProduct };
  if (json.status !== 1 || !json.product) return null;
  const normalized = normalizeOffProduct({ ...json.product, code: json.product.code || clean });
  return normalized ? { food: normalized, fromCache: false } : null;
}

/**
 * Searches Open Food Facts by keyword or barcode and normalizes results to FoodItem[].
 */
export async function searchOpenFoodFacts(
  query: string,
  existingFoods: FoodItem[],
  limit = 8
): Promise<FoodItem[]> {
  const q = query.trim();
  if (!q) return [];

  // If the query looks like a UPC/EAN barcode (8-14 digits), use direct barcode lookup first
  if (/^\d{8,14}$/.test(q)) {
    const hit = await lookupBarcodeOpenFoodFacts(q, existingFoods);
    return hit ? [hit.food] : [];
  }

  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=${limit}&fields=code,product_name,brands,serving_size,serving_quantity,image_small_url,nutriments`;
  const resp = await fetch(url);
  if (!resp.ok) return [];
  const json = (await resp.json()) as { products?: OffProduct[] };
  return (json.products ?? [])
    .map(normalizeOffProduct)
    .filter((x): x is FoodItem => x !== null);
}
