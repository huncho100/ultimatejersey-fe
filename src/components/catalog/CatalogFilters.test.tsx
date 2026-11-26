import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import CatalogPage from "./CatalogPage";

import type { Product } from "../../types/product";

vi.mock("../products/ProductCard", () => ({
  default: ({ product }: { product: Product }) => (
    <article>{product.name}</article>
  ),
}));

const products: Product[] = [
  {
    id: 1,
    name: "Arsenal Home",
    sport: "Football",
    category: "Jerseys",
    team: "Arsenal",
    price: 100,
    rating: 0,
    inStock: true,
  },
  {
    id: 2,
    name: "Chelsea Home",
    sport: "Football",
    category: "Jerseys",
    team: "Chelsea",
    price: 120,
    rating: 0,
    inStock: true,
  },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <CatalogPage
        title="Products"
        subtitle="All jerseys"
        products={products}
        loading={false}
        error={null}
        onRetry={() => undefined}
      />
    </MemoryRouter>
  );
}

function toggle() {
  return screen.getByRole("button", {
    name: /^(Show|Hide)$/,
  });
}

function panel() {
  return document.getElementById("catalog-filter-panel")!;
}

describe("retractable catalog filters", () => {
  it("starts retracted with every product on show", () => {
    renderPage();

    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveTextContent("Show");
    expect(panel()).not.toBeVisible();
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("opens and retracts from the same control", () => {
    renderPage();

    fireEvent.click(toggle());

    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(toggle()).toHaveTextContent("Hide");
    expect(panel()).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Arsenal" })
    ).toBeVisible();

    fireEvent.click(toggle());

    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(panel()).not.toBeVisible();
  });

  it("gives the panel's column to the products only while retracted", () => {
    const { container } = renderPage();

    const grid = container.querySelector(".gap-10")!;

    expect(grid.className).not.toContain("lg:grid-cols-");

    fireEvent.click(toggle());

    expect(grid.className).toContain("lg:grid-cols-[280px_1fr]");
  });

  it("keeps selected filters working after being retracted", () => {
    renderPage();

    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole("button", { name: "Arsenal" }));
    fireEvent.click(toggle());

    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText("Arsenal Home")).toBeInTheDocument();
    // The count stays visible so a hidden filter is not forgotten.
    expect(screen.getByText("1", { selector: "span" })).toBeInTheDocument();
  });
});
