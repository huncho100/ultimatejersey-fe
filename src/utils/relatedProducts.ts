import type { Product } from "../types/product";

/**
 * ===========================================
 * Related Products
 * ===========================================
 *
 * Which products to suggest on a product page, from
 * the catalog already in memory.
 *
 * Sharing a team matters most, then a league, then a
 * sport. Category is a weak signal on its own -- every
 * jersey shares one -- so it only breaks ties, and a
 * product that matches on none of team, league or sport
 * is not suggested at all.
 *
 * Products that can be bought come before those that
 * cannot, and the order is fully determined so the list
 * does not reshuffle between visits.
 */

const TEAM_WEIGHT = 100;
const LEAGUE_WEIGHT = 40;
const SPORT_WEIGHT = 10;
const CATEGORY_WEIGHT = 5;

function same(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  const left = a?.trim().toLowerCase();
  const right = b?.trim().toLowerCase();

  return Boolean(left) && left === right;
}

function available(product: Product): boolean {
  return (
    product.inStock !== false &&
    product.stockQuantity !== 0
  );
}

function relevance(
  product: Product,
  candidate: Product
): number {
  let score = 0;

  if (same(product.team, candidate.team)) {
    score += TEAM_WEIGHT;
  }

  if (same(product.league, candidate.league)) {
    score += LEAGUE_WEIGHT;
  }

  if (same(product.sport, candidate.sport)) {
    score += SPORT_WEIGHT;
  }

  if (score === 0) return 0;

  if (same(product.category, candidate.category)) {
    score += CATEGORY_WEIGHT;
  }

  return score;
}

export function rankRelatedProducts(
  product: Product,
  catalog: Product[],
  limit = 4
): Product[] {
  return catalog
    .filter((candidate) => candidate.id !== product.id)
    .map((candidate) => ({
      candidate,
      score: relevance(product, candidate),
    }))
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        Number(available(b.candidate)) -
          Number(available(a.candidate)) ||
        b.score - a.score ||
        Number(!!b.candidate.isBestSeller) -
          Number(!!a.candidate.isBestSeller) ||
        b.candidate.rating - a.candidate.rating ||
        b.candidate.id - a.candidate.id
    )
    .slice(0, limit)
    .map((entry) => entry.candidate);
}
