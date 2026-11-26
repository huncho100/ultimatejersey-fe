/**
 * Mirrors the backend's product image path rules so an
 * administrator is told about a bad path before saving.
 * The backend remains the authority and re-checks every
 * path.
 */

export const PRODUCT_IMAGE_PREFIX = "/images/products/";

const EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
  "gif",
]);

export const MAX_IMAGE_PATH_LENGTH = 500;

/**
 * What is wrong with a path to add to a gallery, or null
 * when it is acceptable.
 */
export function productImagePathProblem(
  path: string,
  existing: readonly string[] = []
): string | null {
  if (!path) {
    return "Enter an image path.";
  }

  if (path.length > MAX_IMAGE_PATH_LENGTH) {
    return `Paths are limited to ${MAX_IMAGE_PATH_LENGTH} characters.`;
  }

  const extension = path.includes(".")
    ? path.slice(path.lastIndexOf(".") + 1).toLowerCase()
    : "";

  if (
    !path.startsWith(PRODUCT_IMAGE_PREFIX) ||
    /[?#\\]/.test(path) ||
    path.split("/").includes("..") ||
    !EXTENSIONS.has(extension)
  ) {
    return `Use a path under ${PRODUCT_IMAGE_PREFIX} ending in .jpg, .jpeg, .png, .webp, .avif or .gif.`;
  }

  if (existing.includes(path)) {
    return "That image is already in the gallery.";
  }

  return null;
}
