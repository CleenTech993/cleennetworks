import { describe, expect, it } from "vitest";
import { isLikelyTv } from "@/lib/tv-detect";

describe("isLikelyTv", () => {
  it("recognises common TV hostnames", () => {
    for (const name of ["LGwebOSTV", "Samsung-TV", "BRAVIA-4K", "Vitron", "Living room TV"])
      expect(isLikelyTv(name)).toBe(true);
  });
  it("leaves phones and laptops out", () => {
    for (const name of ["iPhone", "DESKTOP-A1B2", "Galaxy-A15", "", null])
      expect(isLikelyTv(name)).toBe(false);
  });
});
