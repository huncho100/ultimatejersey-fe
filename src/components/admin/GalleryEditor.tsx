import { useState, type KeyboardEvent } from "react";

import Button from "../ui/Button";
import { inputClass } from "./AdminShared";
import { PLACEHOLDER_IMAGE } from "../../utils/catalog";
import {
  PRODUCT_IMAGE_PREFIX,
  productImagePathProblem,
} from "../../utils/productImagePath";

interface GalleryEditorProps {
  /** Ordered image paths. The first is the primary image. */
  value: string[];

  onChange: (next: string[]) => void;
}

function Thumbnail({ path }: { path: string }) {
  const [broken, setBroken] = useState(false);

  return (
    <div className="flex w-24 shrink-0 flex-col items-center gap-1">
      <img
        src={broken ? PLACEHOLDER_IMAGE : path}
        alt=""
        onError={() => setBroken(true)}
        className="h-20 w-20 rounded-lg border border-slate-200 bg-white object-contain"
      />

      {broken && (
        <p className="text-center text-xs text-amber-800">
          File not found
        </p>
      )}
    </div>
  );
}

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);

  next.splice(to, 0, item);

  return next;
}

/**
 * Edits a product's photographs: add by path, reorder,
 * choose the primary image (always the first) and remove.
 * There is no upload here -- the files themselves are put
 * in the frontend's public/images/products folder, as
 * described in docs/product-images.md.
 */
export default function GalleryEditor({
  value,
  onChange,
}: GalleryEditorProps) {
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function add() {
    const path = draft.trim();

    const found = productImagePathProblem(path, value);

    if (found) {
      setProblem(found);
      return;
    }

    onChange([...value, path]);
    setDraft("");
    setProblem(null);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter adds the image; it must not submit the product.
    if (event.key === "Enter") {
      event.preventDefault();
      add();
    }
  }

  return (
    <fieldset className="space-y-4">
      <legend className="font-semibold">Product images</legend>

      {value.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600">
          No images yet. Customers will see a "No image"
          placeholder for this product.
        </p>
      ) : (
        <ol className="space-y-3">
          {value.map((path, index) => (
            <li
              key={path}
              className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-3"
            >
              <Thumbnail path={path} />

              <div className="min-w-0 flex-1">
                <p className="break-all text-sm text-slate-900">
                  {path}
                </p>

                {index === 0 ? (
                  <p className="mt-1 text-xs font-semibold text-blue-700">
                    Primary image
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    Additional image {index}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {index > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={`Make ${path} the primary image`}
                    onClick={() =>
                      onChange(move(value, index, 0))
                    }
                  >
                    Make primary
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={index === 0}
                  aria-label={`Move ${path} up`}
                  onClick={() =>
                    onChange(move(value, index, index - 1))
                  }
                >
                  Up
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={index === value.length - 1}
                  aria-label={`Move ${path} down`}
                  onClick={() =>
                    onChange(move(value, index, index + 1))
                  }
                >
                  Down
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={`Remove ${path}`}
                  onClick={() =>
                    onChange(
                      value.filter((_, at) => at !== index)
                    )
                  }
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-start gap-3">
        <label className="block min-w-0 flex-1 font-semibold">
          Add image path
          <input
            className={`${inputClass} mt-1`}
            maxLength={500}
            placeholder={`${PRODUCT_IMAGE_PREFIX}football/example.webp`}
            value={draft}
            aria-invalid={problem !== null}
            onChange={(event) => {
              setDraft(event.target.value);
              setProblem(null);
            }}
            onKeyDown={handleKeyDown}
          />
        </label>

        <Button
          type="button"
          variant="outline"
          className="mt-7"
          onClick={add}
        >
          Add image
        </Button>
      </div>

      {problem && (
        <p role="alert" className="text-sm text-red-700">
          {problem}
        </p>
      )}

      <p className="text-sm text-slate-600">
        The first image is the primary image shown on product
        cards and first on the product page. Files must already
        be in the frontend's public images folder; the preview
        shows "File not found" when one is missing. Removing
        every image returns the product to the placeholder.
      </p>
    </fieldset>
  );
}
