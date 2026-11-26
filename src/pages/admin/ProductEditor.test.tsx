import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

import AdminProductEditor from "./ProductEditor";
import { adminService } from "../../services/adminService";

import type { ApiProduct } from "../../services/productServices";

vi.mock("../../context/ProductsContext", () => ({
  useProducts: () => ({ reload: vi.fn() }),
}));
vi.mock("../../components/ui/Toast", () => ({
  useToast: () => ({ success: vi.fn() }),
}));

const front = "/images/products/football/chelsea-front.webp";
const back = "/images/products/football/chelsea-back.webp";

const product: ApiProduct = {
  id: 9,
  name: "Chelsea Home Jersey",
  sport: "Football",
  category: "Jerseys",
  team: "Chelsea",
  league: "Premier League",
  brand: "Nike",
  description: null,
  price: "25000.00",
  old_price: null,
  rating: 4.6,
  development_placeholder: false,
  image: front,
  gallery: [front, back],
  stock_quantity: 5,
  is_featured: false,
  is_new: false,
  is_best_seller: false,
  in_stock: true,
  created_at: "2026-10-20T12:00:00Z",
  updated_at: "2026-10-20T12:00:00Z",
};

function renderEditor(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/products/new" element={<AdminProductEditor />} />
        <Route path="/admin/products/:id" element={<AdminProductEditor />} />
      </Routes>
    </MemoryRouter>
  );
}

let save: MockInstance<typeof adminService.saveProduct>;

beforeEach(() => {
  vi.restoreAllMocks();
  save = vi
    .spyOn(adminService, "saveProduct")
    .mockResolvedValue(product);
});

// Pasting is much faster than typing character by character.
async function fill(label: string, text: string) {
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.paste(text);
}

async function fillRequired() {
  await fill("Product name *", "New kit");
  await fill("Sport *", "Football");
  await fill("Category *", "Jerseys");
  await fill("Selling price (NGN) *", "15000");
}

async function submit() {
  await userEvent.click(screen.getByRole("button", { name: "Save product" }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce(), { timeout: 5000 });

  const [payload, id] = save.mock.calls[0];

  return [payload as unknown as Record<string, unknown>, id] as const;
}

describe("product editor gallery", () => {
  it("loads an existing gallery in order and saves it unchanged", async () => {
    vi.spyOn(adminService, "product").mockResolvedValue(product);
    renderEditor("/admin/products/9");

    await screen.findByDisplayValue("Chelsea Home Jersey");
    expect(screen.getByText(front)).toBeInTheDocument();

    const [payload, id] = await submit();

    expect(id).toBe(9);
    expect(payload.image).toBe(front);
    expect(payload.gallery).toEqual([front, back]);
    expect(payload.price).toBe("25000.00");
  });

  it("saves a new primary image first and keeps the others", async () => {
    vi.spyOn(adminService, "product").mockResolvedValue(product);
    renderEditor("/admin/products/9");
    await screen.findByDisplayValue("Chelsea Home Jersey");

    await userEvent.click(
      screen.getByRole("button", { name: `Make ${back} the primary image` })
    );

    const [payload] = await submit();

    expect(payload.image).toBe(back);
    expect(payload.gallery).toEqual([back, front]);
  });

  it("clears the primary image when every image is removed", async () => {
    vi.spyOn(adminService, "product").mockResolvedValue(product);
    renderEditor("/admin/products/9");
    await screen.findByDisplayValue("Chelsea Home Jersey");

    await userEvent.click(screen.getByRole("button", { name: `Remove ${front}` }));
    await userEvent.click(screen.getByRole("button", { name: `Remove ${back}` }));

    const [payload] = await submit();

    expect(payload.image).toBeNull();
    expect(payload.gallery).toEqual([]);
  });

  it("falls back to the primary image for a product with no gallery list", async () => {
    vi.spyOn(adminService, "product").mockResolvedValue({
      ...product,
      gallery: [],
    });
    renderEditor("/admin/products/9");
    await screen.findByDisplayValue("Chelsea Home Jersey");

    const [payload] = await submit();

    expect(payload.image).toBe(front);
    expect(payload.gallery).toEqual([front]);
  });

  it("creates a product with images added in the editor", async () => {
    renderEditor("/admin/products/new");
    await screen.findByRole("button", { name: "Save product" });

    await fillRequired();
    await fill("Add image path", front);
    await userEvent.keyboard("{Enter}");
    await fill("Add image path", back);
    await userEvent.keyboard("{Enter}");

    const [payload, id] = await submit();

    expect(id).toBeUndefined();
    expect(payload.image).toBe(front);
    expect(payload.gallery).toEqual([front, back]);
  });

  it("creates a product with no images and shows the placeholder note", async () => {
    renderEditor("/admin/products/new");
    await screen.findByRole("button", { name: "Save product" });

    expect(screen.getByText(/No images yet/)).toBeInTheDocument();

    await fillRequired();

    const [payload] = await submit();

    expect(payload.image).toBeNull();
    expect(payload.gallery).toEqual([]);
  });
});
