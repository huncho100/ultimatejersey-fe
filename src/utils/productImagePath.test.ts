import { describe, expect, it } from "vitest";

import { productImagePathProblem } from "./productImagePath";

describe("productImagePathProblem", () => {
  it.each([
    "/images/products/football/arsenal-home.jpg",
    "/images/products/retro/old.JPEG",
    "/images/products/national-teams/nigeria.webp",
    "/images/products/generic/a.avif",
    "/images/products/a.png",
    "/images/products/a.gif",
  ])("accepts %s", (path) => {
    expect(productImagePathProblem(path)).toBeNull();
  });

  it.each([
    ["", "Enter an image path."],
    ["/images/football/a.jpg", "under /images/products/"],
    ["https://example.com/images/products/a.jpg", "under /images/products/"],
    ["//evil.example/images/products/a.jpg", "under /images/products/"],
    ["/images/products/../secret.jpg", "under /images/products/"],
    ["/images/products/a.jpg?x=1", "under /images/products/"],
    ["/images/products/a.jpg#top", "under /images/products/"],
    ["/images/products/a\\b.jpg", "under /images/products/"],
    ["/images/products/a.svg", "under /images/products/"],
    ["/images/products/noextension", "under /images/products/"],
    [`/images/products/${"a".repeat(500)}.jpg`, "limited to 500"],
  ])("rejects %s", (path, message) => {
    expect(productImagePathProblem(path)).toContain(message);
  });

  it("rejects a path already in the gallery", () => {
    const path = "/images/products/football/a.jpg";

    expect(productImagePathProblem(path, [path])).toBe(
      "That image is already in the gallery."
    );
  });
});
