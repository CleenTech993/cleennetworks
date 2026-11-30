import { describe, expect, it } from "vitest";
import {
  formatShopKes,
  isSafeShopImageUrl,
  mapPublicShopProducts,
  SHOP_CATEGORY_LABELS,
  SHOP_CATEGORY_ORDER,
} from "../src/lib/device-shop-catalog";

describe("device shop catalog helpers", () => {
  it("projects stock rows into public catalog records without internal stock fields", () => {
    const projected = mapPublicShopProducts([
      {
        id: "11111111-1111-1111-1111-111111111111",
        sku: "RB750GR3",
        category: "router",
        name: "MikroTik hEX",
        description: "5-port Gigabit router",
        image_url: null,
        price_kes: 7500,
        stock_on_hand: 10,
        stock_reserved: 3,
      },
      {
        id: "22222222-2222-2222-2222-222222222222",
        sku: "ONT-AC1200",
        category: "ont",
        name: "Dual-band GPON ONT",
        description: "",
        image_url: "https://cdn.example.com/ont.webp",
        price_kes: 4200,
        stock_on_hand: 2,
        stock_reserved: 5,
      },
    ]);

    expect(projected).toEqual([
      {
        id: "11111111-1111-1111-1111-111111111111",
        sku: "RB750GR3",
        category: "router",
        name: "MikroTik hEX",
        description: "5-port Gigabit router",
        image_url: null,
        price_kes: 7500,
        available_stock: 7,
      },
      {
        id: "22222222-2222-2222-2222-222222222222",
        sku: "ONT-AC1200",
        category: "ont",
        name: "Dual-band GPON ONT",
        description: "",
        image_url: "https://cdn.example.com/ont.webp",
        price_kes: 4200,
        available_stock: 0,
      },
    ]);
    expect("stock_on_hand" in projected[0]!).toBe(false);
    expect("stock_reserved" in projected[0]!).toBe(false);
  });

  it("formats KES prices without decimals and labels every category", () => {
    expect(formatShopKes(7500)).toContain("7,500");
    for (const category of SHOP_CATEGORY_ORDER) {
      expect(SHOP_CATEGORY_LABELS[category]).toBeTruthy();
    }
  });

  it("accepts HTTPS and app-hosted shop images without allowing insecure URLs", () => {
    expect(isSafeShopImageUrl("https://cdn.example.com/router.jpg")).toBe(true);
    expect(isSafeShopImageUrl("/api/public/shop-image?path=products/router.jpg")).toBe(true);
    expect(isSafeShopImageUrl("http://cdn.example.com/router.jpg")).toBe(false);
    expect(isSafeShopImageUrl("https://user:password@cdn.example.com/router.jpg")).toBe(false);
  });
});
