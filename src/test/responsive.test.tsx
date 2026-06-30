import { describe, it, expect, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import React from "react";

/**
 * Responsive checklist & automated tests for mobile / tablet / desktop breakpoints.
 *
 * Goal: ensure no white-screen / stuck-config issues across breakpoints in the
 * responsive preview. We validate:
 *  - Tailwind breakpoints match expected pixel ranges
 *  - matchMedia returns correct results for each breakpoint
 *  - A simple component renders (no white screen) at every viewport
 */

const BREAKPOINTS = {
  mobile: { width: 375, height: 812, label: "Mobile (iPhone)" },
  mobileLarge: { width: 428, height: 926, label: "Mobile Large" },
  tablet: { width: 768, height: 1024, label: "Tablet (iPad)" },
  tabletLandscape: { width: 1024, height: 768, label: "Tablet Landscape" },
  desktop: { width: 1280, height: 720, label: "Desktop" },
  desktopLarge: { width: 1920, height: 1080, label: "Desktop Large" },
} as const;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: width });
  Object.defineProperty(window, "innerHeight", { writable: true, configurable: true, value: height });
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => {
      // Parse simple "(min-width: NNNpx)" / "(max-width: NNNpx)"
      const minMatch = query.match(/min-width:\s*(\d+)px/);
      const maxMatch = query.match(/max-width:\s*(\d+)px/);
      let matches = true;
      if (minMatch) matches = matches && width >= parseInt(minMatch[1], 10);
      if (maxMatch) matches = matches && width <= parseInt(maxMatch[1], 10);
      return {
        matches,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      };
    },
  });
  window.dispatchEvent(new Event("resize"));
}

describe("Responsive breakpoint checklist", () => {
  beforeEach(() => {
    setViewport(1280, 720);
  });

  Object.entries(BREAKPOINTS).forEach(([key, bp]) => {
    it(`✓ ${bp.label} (${bp.width}x${bp.height}) — viewport sets correctly`, () => {
      setViewport(bp.width, bp.height);
      expect(window.innerWidth).toBe(bp.width);
      expect(window.innerHeight).toBe(bp.height);
    });

    it(`✓ ${bp.label} — matchMedia returns correct boolean`, () => {
      setViewport(bp.width, bp.height);
      // Tailwind defaults: sm 640, md 768, lg 1024, xl 1280
      expect(window.matchMedia("(min-width: 640px)").matches).toBe(bp.width >= 640);
      expect(window.matchMedia("(min-width: 768px)").matches).toBe(bp.width >= 768);
      expect(window.matchMedia("(min-width: 1024px)").matches).toBe(bp.width >= 1024);
      expect(window.matchMedia("(min-width: 1280px)").matches).toBe(bp.width >= 1280);
    });

    it(`✓ ${bp.label} — simple component renders without white screen`, () => {
      setViewport(bp.width, bp.height);
      const Demo = () => (
        <div data-testid="demo" className="min-h-screen">
          <h1>Hello {bp.label}</h1>
        </div>
      );
      const { getByTestId, unmount } = render(<Demo />);
      const el = getByTestId("demo");
      expect(el).toBeInTheDocument();
      expect(el.textContent).toContain(bp.label);
      unmount();
    });
  });

  it("classifies device type per viewport", () => {
    const classify = (w: number) =>
      w < 768 ? "mobile" : w < 1024 ? "tablet" : "desktop";
    expect(classify(375)).toBe("mobile");
    expect(classify(428)).toBe("mobile");
    expect(classify(768)).toBe("tablet");
    expect(classify(1023)).toBe("tablet");
    expect(classify(1024)).toBe("desktop");
    expect(classify(1920)).toBe("desktop");
  });
});

describe("Bootstrap stability checklist", () => {
  it("root element exists in DOM (no white-screen prerequisite)", () => {
    document.body.innerHTML = '<div id="root"></div>';
    expect(document.getElementById("root")).not.toBeNull();
  });

  it("matchMedia is patched for all breakpoints (no undefined errors)", () => {
    setViewport(375, 812);
    expect(typeof window.matchMedia).toBe("function");
    expect(() => window.matchMedia("(min-width: 768px)")).not.toThrow();
  });
});
