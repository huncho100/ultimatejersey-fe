import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import ProductGallery from "./ProductGallery";
import { PLACEHOLDER_IMAGE } from "../../utils/catalog";

describe("ProductGallery", () => {
  it("renders the primary image and switches to a selected thumbnail", () => {
    render(
      <ProductGallery
        image="/images/products/football/arsenal-home.jpg"
        gallery={[
          "/images/products/football/arsenal-home.jpg",
          "/images/products/football/liverpool-home.jpg",
        ]}
        name="Test Jersey"
      />
    );

    const mainImage = screen.getByRole("img", {
      name: "Test Jersey",
    });
    expect(mainImage).toHaveAttribute(
      "src",
      "/images/products/football/arsenal-home.jpg"
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Show image 2 of Test Jersey",
      })
    );

    expect(mainImage).toHaveAttribute(
      "src",
      "/images/products/football/liverpool-home.jpg"
    );
  });

  it("uses the placeholder and reports a failed image path", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ProductGallery
        image="/images/products/football/missing.jpg"
        name="Missing Jersey"
      />
    );

    const mainImage = screen.getByRole("img", {
      name: "Missing Jersey",
    });
    fireEvent.error(mainImage);

    expect(mainImage).toHaveAttribute("src", PLACEHOLDER_IMAGE);
    expect(error).toHaveBeenCalledWith(
      "Product image failed to load:",
      "/images/products/football/missing.jpg"
    );
    error.mockRestore();
  });

  it("shows the placeholder, and no thumbnails, for an empty gallery and no image", () => {
    render(<ProductGallery name="Empty" image={null} gallery={[]} />);

    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Empty" })).toHaveAttribute(
      "src",
      PLACEHOLDER_IMAGE
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("falls back to the primary image when the gallery is empty", () => {
    render(
      <ProductGallery
        name="Solo"
        image="/images/products/football/solo.jpg"
        gallery={[]}
      />
    );

    expect(screen.getByRole("img", { name: "Solo" })).toHaveAttribute(
      "src",
      "/images/products/football/solo.jpg"
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("ignores blank and repeated gallery entries", () => {
    render(
      <ProductGallery
        name="Dupes"
        image="/images/products/football/a.jpg"
        gallery={[
          "/images/products/football/a.jpg",
          "",
          "/images/products/football/a.jpg",
          "/images/products/football/b.jpg",
        ]}
      />
    );

    expect(screen.getAllByRole("button")).toHaveLength(2);
  });

  it("keeps the chosen photograph when the page re-renders with the same gallery", () => {
    const gallery = [
      "/images/products/football/a.jpg",
      "/images/products/football/b.jpg",
    ];

    const { rerender } = render(
      <ProductGallery name="Kit" image={gallery[0]} gallery={gallery} />
    );

    fireEvent.click(screen.getAllByRole("button")[1]);
    rerender(
      <ProductGallery name="Kit" image={gallery[0]} gallery={gallery} />
    );

    expect(screen.getAllByRole("img")[0]).toHaveAttribute("src", gallery[1]);
  });

  it("replaces only the thumbnail that fails to load", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ProductGallery
        name="Kit"
        image="/images/products/football/a.jpg"
        gallery={[
          "/images/products/football/a.jpg",
          "/images/products/football/missing.jpg",
        ]}
      />
    );

    const thumbnails = screen
      .getAllByRole("button")
      .map((button) => button.querySelector("img")!);

    fireEvent.error(thumbnails[1]);

    expect(thumbnails[1]).toHaveAttribute("src", PLACEHOLDER_IMAGE);
    expect(thumbnails[0]).toHaveAttribute(
      "src",
      "/images/products/football/a.jpg"
    );
    error.mockRestore();
  });
});
