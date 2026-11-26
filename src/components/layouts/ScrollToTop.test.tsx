import { act, render } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ScrollToTop from "./ScrollToTop";

let navigate: ReturnType<typeof useNavigate>;

function Capture() {
  navigate = useNavigate();

  return null;
}

function mount(initial: string) {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <ScrollToTop />
      <Capture />
    </MemoryRouter>
  );
}

async function go(to: string | number) {
  await act(async () => {
    navigate(to as string);
  });
}

const scrollTo = vi.fn();

beforeEach(() => {
  scrollTo.mockClear();
  window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
});

describe("ScrollToTop", () => {
  it("does not move the page on the first render", () => {
    mount("/products");

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("scrolls to the top when the path changes", async () => {
    mount("/products");

    await go("/products/7");

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("scrolls when one product page links to another", async () => {
    mount("/products/7");

    await go("/products/8");

    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("leaves the page alone when only the query string changes", async () => {
    mount("/products");

    await go("/products?team=Arsenal");

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("leaves anchor links to the anchor", async () => {
    mount("/help");

    await go("/about#team");

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("leaves back and forward navigation to the browser", async () => {
    mount("/products");

    await go("/products/7");
    scrollTo.mockClear();

    await go(-1);

    expect(scrollTo).not.toHaveBeenCalled();
  });
});
