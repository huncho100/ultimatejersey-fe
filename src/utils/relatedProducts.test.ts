import { describe, expect, it } from "vitest";

import { rankRelatedProducts } from "./relatedProducts";

import type { Product } from "../types/product";

function product(
  id: number,
  overrides: Partial<Product> = {}
): Product {
  return {
    id,
    name: `Product ${id}`,
    sport: "Football",
    category: "Jerseys",
    price: 100,
    rating: 0,
    inStock: true,
    ...overrides,
  };
}

const arsenalHome = product(1, {
  team: "Arsenal",
  league: "Premier League",
});

describe("rankRelatedProducts", () => {
  it("never suggests the product itself", () => {
    const related = rankRelatedProducts(arsenalHome, [
      arsenalHome,
      product(2, { team: "Arsenal" }),
    ]);

    expect(related.map((item) => item.id)).toEqual([2]);
  });

  it("ranks the same team ahead of the same league ahead of the same sport", () => {
    const sameSport = product(2, { team: "Roma", league: "Serie A" });
    const sameLeague = product(3, {
      team: "Chelsea",
      league: "Premier League",
    });
    const sameTeam = product(4, {
      team: "Arsenal",
      league: "Retro",
    });

    const related = rankRelatedProducts(arsenalHome, [
      sameSport,
      sameLeague,
      sameTeam,
    ]);

    expect(related.map((item) => item.id)).toEqual([4, 3, 2]);
  });

  it("does not treat a shared category alone as related", () => {
    const basketball = product(2, {
      sport: "Basketball",
      team: "Lakers",
      league: "NBA",
    });

    expect(
      rankRelatedProducts(arsenalHome, [basketball])
    ).toEqual([]);
  });

  it("matches case-insensitively and ignores blank values", () => {
    const loose = product(2, { team: " arsenal " });
    const blankTeams = product(3, {
      sport: "Basketball",
      team: "",
      league: null,
    });
    const blankSource = product(4, {
      sport: "Basketball",
      team: "",
    });

    expect(
      rankRelatedProducts(arsenalHome, [loose, blankTeams]).map(
        (item) => item.id
      )
    ).toEqual([2]);

    expect(
      rankRelatedProducts(blankSource, [blankTeams]).map(
        (item) => item.id
      )
    ).toEqual([3]);
  });

  it("puts products that can be bought before those that cannot", () => {
    const soldOut = product(2, {
      team: "Arsenal",
      league: "Premier League",
      inStock: false,
    });
    const emptyStock = product(3, {
      team: "Arsenal",
      stockQuantity: 0,
    });
    const available = product(4, { league: "Premier League" });

    expect(
      rankRelatedProducts(arsenalHome, [
        soldOut,
        emptyStock,
        available,
      ]).map((item) => item.id)
    ).toEqual([4, 2, 3]);
  });

  it("orders ties by best seller, then rating, then newest and is stable", () => {
    const plain = product(2, { team: "Arsenal", rating: 4 });
    const rated = product(3, { team: "Arsenal", rating: 5 });
    const bestSeller = product(4, {
      team: "Arsenal",
      rating: 1,
      isBestSeller: true,
    });
    const newer = product(5, { team: "Arsenal", rating: 4 });

    const first = rankRelatedProducts(arsenalHome, [
      plain,
      rated,
      bestSeller,
      newer,
    ]);
    const second = rankRelatedProducts(arsenalHome, [
      newer,
      bestSeller,
      rated,
      plain,
    ]);

    expect(first.map((item) => item.id)).toEqual([4, 3, 5, 2]);
    expect(second.map((item) => item.id)).toEqual([4, 3, 5, 2]);
  });

  it("returns at most the requested number", () => {
    const catalog = [2, 3, 4, 5, 6, 7].map((id) =>
      product(id, { team: "Arsenal" })
    );

    expect(
      rankRelatedProducts(arsenalHome, catalog)
    ).toHaveLength(4);

    expect(
      rankRelatedProducts(arsenalHome, catalog, 2)
    ).toHaveLength(2);
  });
});
