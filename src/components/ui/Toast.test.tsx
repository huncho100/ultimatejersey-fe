import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ToastProvider, useToast } from "./Toast";

function Trigger() {
  const toast = useToast();

  return (
    <>
      <button onClick={() => toast.success("Saved to your wishlist.")}>
        success
      </button>
      <button onClick={() => toast.error("Could not save.")}>
        error
      </button>
    </>
  );
}

function renderToasts() {
  return render(
    <ToastProvider>
      <Trigger />
    </ToastProvider>
  );
}

describe("toast placement", () => {
  it("sits at the top right, clear of the sticky header", () => {
    renderToasts();

    fireEvent.click(screen.getByText("success"));

    const viewport = screen.getByRole("status").parentElement!;

    expect(viewport).toHaveClass("fixed", "top-24", "sm:right-6");
    expect(viewport.className).not.toContain("bottom-");
  });

  it("is above the header's stacking layer", () => {
    renderToasts();

    fireEvent.click(screen.getByText("success"));

    // The header is z-50.
    expect(screen.getByRole("status").parentElement).toHaveClass(
      "z-[60]"
    );
  });

  it("places errors in the same spot and keeps them dismissable", () => {
    renderToasts();

    fireEvent.click(screen.getByText("error"));

    const alert = screen.getByRole("alert");

    expect(alert.parentElement).toHaveClass("top-24");

    act(() => {
      fireEvent.click(
        screen.getByRole("button", { name: "Dismiss notification" })
      );
    });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
