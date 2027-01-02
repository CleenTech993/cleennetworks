import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeDb } from "./helpers/fake-supabase";
import { h } from "./helpers/setup";

vi.mock("@/integrations/supabase/client.server", () => ({
  get supabaseAdmin() {
    return h.db;
  },
}));
vi.mock("@/lib/platform-billing.server", () => ({
  tenantServiceRestriction: vi.fn(async () => null),
}));

import { autoApprovePppoePayment, redeemDirectHotspotPayment } from "@/lib/direct-payment.server";

const TENANT = "tenant-1";
const RECEIPT = "SFE1A2B3CD";
const calls: string[] = [];

function seed(amount: number, status = "received", time = new Date().toISOString()) {
  calls.length = 0;
  h.db = new FakeDb()
    .seed("direct_mpesa_transactions", [
      {
        id: "tx-1",
        tenant_id: TENANT,
        transaction_id: RECEIPT,
        amount,
        status,
        phone: null,
        bill_ref_number: "john",
        transaction_time: time,
      },
    ])
    .seed("customers", [
      {
        id: "customer-1",
        tenant_id: TENANT,
        customer_type: "pppoe",
        pppoe_username: "john",
        package_id: "home",
        expires_at: null,
      },
    ])
    .seed("packages", [
      {
        id: "home",
        tenant_id: TENANT,
        kind: "pppoe",
        active: true,
        price: 1500,
        duration_value: 1,
        duration_unit: "months",
      },
      {
        id: "hour",
        tenant_id: TENANT,
        kind: "hotspot",
        active: true,
        price: 10,
        duration_value: 1,
        duration_unit: "hours",
      },
    ])
    .seed("payments", [])
    .seed("customer_invoices", []);
  for (const name of ["approve_direct_mpesa_transaction", "redeem_direct_hotspot_payment"]) {
    h.db.rpcs[name] = () => {
      calls.push(name);
      return { data: "payment-1" };
    };
  }
}

const redeem = () =>
  redeemDirectHotspotPayment({ tenantId: TENANT, receipt: RECEIPT, routerId: null });

describe("automatic PPPoE approval", () => {
  it("renews on an exact amount", async () => {
    seed(1500);
    expect(await autoApprovePppoePayment(TENANT, RECEIPT)).toBe(true);
    expect(calls).toEqual(["approve_direct_mpesa_transaction"]);
  });

  it("leaves a wrong amount for review", async () => {
    seed(1400);
    expect(await autoApprovePppoePayment(TENANT, RECEIPT)).toBe(false);
    expect(calls).toEqual([]);
  });
});

describe("hotspot code redemption", () => {
  beforeEach(() => seed(10));

  it("redeems a captured payment that matches one package", async () => {
    expect(await redeem()).toEqual({ redeemed: true });
    expect(calls).toEqual(["redeem_direct_hotspot_payment"]);
  });

  it("ignores a code that was already used or never received", async () => {
    seed(10, "approved");
    expect(await redeem()).toBeNull();
    expect(
      await redeemDirectHotspotPayment({ tenantId: TENANT, receipt: "FAKECODE99", routerId: null }),
    ).toBeNull();
    expect(calls).toEqual([]);
  });

  it("refuses wrong amounts and old payments", async () => {
    seed(7);
    expect(await redeem()).toMatchObject({ redeemed: false });
    seed(10, "received", new Date(Date.now() - 25 * 3_600_000).toISOString());
    expect(await redeem()).toMatchObject({ redeemed: false });
    expect(calls).toEqual([]);
  });
});
