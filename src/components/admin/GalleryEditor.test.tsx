import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import GalleryEditor from "./GalleryEditor";

const a = "/images/products/football/a.webp";
const b = "/images/products/football/b.webp";
const c = "/images/products/football/c.webp";

function Harness({
  initial,
  onChange,
}: {
  initial: string[];
  onChange?: (next: string[]) => void;
}) {
  const [value, setValue] = useState(initial);

  return (
    <GalleryEditor
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

function paths() {
  return screen
    .getAllByRole("listitem")
    .map((item) => item.querySelector("p")!.textContent);
}

describe("GalleryEditor", () => {
  it("explains the placeholder when there are no images", () => {
    render(<Harness initial={[]} />);

    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByText(/No image/)).toBeInTheDocument();
  });

  it("marks the first image as primary", () => {
    render(<Harness initial={[a, b]} />);

    expect(paths()).toEqual([a, b]);
    expect(screen.getByText("Primary image")).toBeInTheDocument();
    expect(screen.getByText("Additional image 1")).toBeInTheDocument();
  });

  it("adds a valid path, trims it and clears the field", async () => {
    const onChange = vi.fn();
    render(<Harness initial={[a]} onChange={onChange} />);

    const input = screen.getByLabelText("Add image path");
    await userEvent.type(input, `  ${b}  `);
    await userEvent.click(screen.getByRole("button", { name: "Add image" }));

    expect(onChange).toHaveBeenLastCalledWith([a, b]);
    expect(input).toHaveValue("");
  });

  it("adds with Enter instead of submitting the surrounding form", async () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    const onChange = vi.fn();

    render(
      <form onSubmit={onSubmit}>
        <Harness initial={[]} onChange={onChange} />
      </form>
    );

    await userEvent.type(
      screen.getByLabelText("Add image path"),
      `${a}{Enter}`
    );

    expect(onChange).toHaveBeenCalledWith([a]);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("reports a bad or duplicate path and does not add it", async () => {
    const onChange = vi.fn();
    render(<Harness initial={[a]} onChange={onChange} />);

    const input = screen.getByLabelText("Add image path");

    await userEvent.type(input, "https://example.com/x.jpg");
    await userEvent.click(screen.getByRole("button", { name: "Add image" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "/images/products/"
    );

    await userEvent.clear(input);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await userEvent.type(input, a);
    await userEvent.click(screen.getByRole("button", { name: "Add image" }));
    expect(screen.getByRole("alert")).toHaveTextContent("already in the gallery");

    expect(onChange).not.toHaveBeenCalled();
  });

  it("makes an image primary by moving it to the front", async () => {
    const onChange = vi.fn();
    render(<Harness initial={[a, b, c]} onChange={onChange} />);

    await userEvent.click(
      screen.getByRole("button", { name: `Make ${c} the primary image` })
    );

    expect(onChange).toHaveBeenLastCalledWith([c, a, b]);
    expect(paths()).toEqual([c, a, b]);
  });

  it("reorders with up and down, which stop at the ends", async () => {
    render(<Harness initial={[a, b, c]} />);

    expect(
      screen.getByRole("button", { name: `Move ${a} up` })
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: `Move ${c} down` })
    ).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: `Move ${b} down` }));
    expect(paths()).toEqual([a, c, b]);

    await userEvent.click(screen.getByRole("button", { name: `Move ${b} up` }));
    expect(paths()).toEqual([a, b, c]);
  });

  it("removes an image, promoting the next to primary", async () => {
    render(<Harness initial={[a, b]} />);

    await userEvent.click(screen.getByRole("button", { name: `Remove ${a}` }));

    expect(paths()).toEqual([b]);
    expect(screen.getByText("Primary image")).toBeInTheDocument();
  });

  it("flags a thumbnail whose file does not load", () => {
    render(<Harness initial={[a]} />);

    fireEvent.error(document.querySelector("img")!);

    expect(screen.getByText("File not found")).toBeInTheDocument();
  });
});
