import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { queryDarajaStkPush } from "@/lib/daraja.server";
import { isFinalStkFailure, stkFailureReason } from "@/lib/stk-result";
import { markPaymentFailed, settlePayment } from "@/lib/payment-settle.server";
import { rateLimit } from "@/lib/rate-limit.server";
import { authorizeUnifiGuest } from "@/lib/unifi.server";
import { processOmadaAuthorization } from "@/lib/omada-authorization.server";
import { isHotspotPackageKind } from "@/lib/devices";
import { getTenantManualPaymentDetails } from "@/lib/daraja.server";

const STK_RESULT_GRACE_MS = 2 * 60_000;
const STK_PENDING_TIMEOUT_MS = 10 * 60_000;

export const Route = createFileRoute("/api/public/portal/$slug/payment-status")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const url = new URL(request.url);
        const id = url.searchParams.get("id");
        const statusToken = request.headers.get("x-payment-status-token")?.trim();
        if (!id || !statusToken || statusToken.length > 256)
          return Response.json({ error: "not found" }, { status: 404 });

        const { data: tenant, error: tenantError } = await supabaseAdmin
          .from("tenants")
          .select("id")
          .eq("slug", params.slug)
          .maybeSingle();
        if (tenantError) {
          console.error("Could not load tenant for payment status", tenantError);
          return Response.json({ error: "Could not check payment status" }, { status: 500 });
        }
        if (!tenant) return new Response("Not found", { status: 404 });

        const { data: pay, error: paymentError } = await supabaseAdmin
          .from("payments")
          .select(
            "id,status,provider,checkout_request_id,customer_id,package_id,phone,amount,tv_device_id,expires_at,created_at,mpesa_receipt,voucher_code,bound_mac,router_id,manual_mpesa_receipt,manual_verification_status,manual_verification_error,raw_callback",
          )
          .eq("id", id)
          .eq("tenant_id", tenant.id)
          .eq("checkout_request_id", statusToken)
          .maybeSingle();
        if (paymentError) {
          console.error("Could not load payment status", paymentError);
          return Response.json({ error: "Could not check payment status" }, { status: 500 });
        }
        if (!pay) return Response.json({ error: "not found" }, { status: 404 });

        let currentStatus = pay.status;
        let currentReceipt = pay.mpesa_receipt;
        let currentVoucher = pay.voucher_code;
        let confirmedAwaitingReceipt = false;
        let currentRaw: unknown = pay.raw_callback;
        if (pay.status === "pending" && pay.provider === "daraja" && pay.checkout_request_id) {
          const canReconcile = rateLimit(`payment-reconcile:${tenant.id}:${pay.id}`, 1, 15_000);
          let reconcileFailed = false;
          if (canReconcile) {
            try {
              const verification = await queryDarajaStkPush(tenant.id, pay.checkout_request_id);
              if (verification.resultCode === "0") {
                let needsHotspotReceipt = false;
                if (pay.package_id) {
                  const { data: pkg, error: packageError } = await supabaseAdmin
                    .from("packages")
                    .select("kind")
                    .eq("id", pay.package_id)
                    .eq("tenant_id", tenant.id)
                    .maybeSingle();
                  if (packageError || !pkg) {
                    if (packageError)
                      console.error("Could not check the paid package kind", packageError);
                    throw new Error(
                      "Could not determine whether the payment needs an M-Pesa receipt.",
                    );
                  }
                  const { data: omadaJob, error: omadaJobError } = await supabaseAdmin
                    .from("omada_authorization_jobs")
                    .select("id")
                    .eq("payment_id", pay.id)
                    .eq("tenant_id", tenant.id)
                    .maybeSingle();
                  if (omadaJobError) {
                    console.error("Could not check the Omada payment context", omadaJobError);
                    throw new Error("Could not determine the payment access method.");
                  }
                  needsHotspotReceipt =
                    isHotspotPackageKind(pkg.kind) && !omadaJob && !pay.bound_mac;
                }
                if (needsHotspotReceipt) {
                  confirmedAwaitingReceipt = true;
                } else {
                  await settlePayment({
                    payment: {
                      id: pay.id,
                      tenant_id: tenant.id,
                      customer_id: pay.customer_id,
                      package_id: pay.package_id,
                      phone: pay.phone,
                      tv_device_id: pay.tv_device_id,
                      expires_at: pay.expires_at,
                    },
                    receipt: null,
                    raw: {
                      source: "daraja_stk_query",
                      resultDescription: verification.resultDescription,
                    },
                  });
                }
              } else if (
                verification.resultCode !== null &&
                (isFinalStkFailure(verification.resultCode) ||
                  Date.now() - Date.parse(pay.created_at) >= STK_RESULT_GRACE_MS)
              ) {
                await markPaymentFailed(pay.id, {
                  source: "daraja_stk_query",
                  resultCode: verification.resultCode,
                  resultDescription: verification.resultDescription,
                });
              }
            } catch (error) {
              console.warn("Could not reconcile pending Daraja payment with Daraja API", error);
              reconcileFailed = true;
            }
          }

          const isStale = Date.now() - Date.parse(pay.created_at) >= STK_PENDING_TIMEOUT_MS;
          if (isStale && canReconcile && !confirmedAwaitingReceipt && !reconcileFailed) {
            try {
              await markPaymentFailed(pay.id, { source: "stk_pending_timeout" });
            } catch (error) {
              console.error("Could not expire stale pending STK payment", error);
              return Response.json({ error: "Could not check payment status" }, { status: 500 });
            }
          }
          if (reconcileFailed) {
            return Response.json({ error: "Could not check payment status" }, { status: 502 });
          }

          if (canReconcile) {
            const { data: refreshed, error: refreshError } = await supabaseAdmin
              .from("payments")
              .select("status,mpesa_receipt,voucher_code,raw_callback")
              .eq("id", pay.id)
              .eq("tenant_id", tenant.id)
              .maybeSingle();
            if (refreshError) {
              console.error("Could not refresh reconciled payment status", refreshError);
              return Response.json({ error: "Could not check payment status" }, { status: 500 });
            }
            if (refreshed) {
              currentStatus = refreshed.status;
              currentReceipt = refreshed.mpesa_receipt;
              currentVoucher = refreshed.voucher_code;
              currentRaw = refreshed.raw_callback;
            }
          }
        }

        let omadaAuthorization:
          Awaited<ReturnType<typeof processOmadaAuthorization>> | { status: "not_required" } = {
          status: "not_required",
        };
        if (currentStatus === "success") {
          try {
            omadaAuthorization = await processOmadaAuthorization(pay.id, tenant.id);
          } catch (error) {
            console.error("Could not process Omada client authorization", error);
            return Response.json(
              { error: "Could not check device authorization." },
              { status: 500 },
            );
          }
        }

        // UniFi: open the device once its payment has settled. The next poll retries a failure.
        if (currentStatus === "success" && pay.bound_mac && pay.router_id) {
          try {
            await authorizeUnifiGuest(pay.router_id, pay.bound_mac);
          } catch (error) {
            console.error("Could not authorize the UniFi guest", error);
            return Response.json({ error: "Could not connect your device yet." }, { status: 502 });
          }
        }

        let manualPayment: {
          merchantType: "paybill" | "buygoods";
          shortcode: string;
          amount: number;
          accountReference: string | null;
          verificationConfigured: boolean;
        } | null = null;
        let manualPaymentDetailsUnavailable = false;
        if (currentStatus === "failed" && pay.provider === "daraja" && pay.package_id) {
          try {
            const details = await getTenantManualPaymentDetails(tenant.id);
            if (details) {
              manualPayment = {
                ...details,
                amount: pay.amount,
                accountReference: details.merchantType === "paybill" ? pay.phone : null,
              };
            }
          } catch (error) {
            console.error("Could not load manual payment instructions", error);
            manualPaymentDetailsUnavailable = true;
          }
        }

        return Response.json(
          {
            id: pay.id,
            status: currentStatus,
            failureReason: currentStatus === "failed" ? stkFailureReason(currentRaw) : null,
            mpesa_receipt: currentReceipt,
            voucher_code: currentVoucher,
            receipt_pending: confirmedAwaitingReceipt && !currentReceipt,
            omadaAuthorization,
            manualPayment,
            manualPaymentDetailsUnavailable,
            manualVerification: {
              status: pay.manual_verification_status,
              receipt: pay.manual_mpesa_receipt,
              error: pay.manual_verification_error,
            },
          },
          { headers: { "cache-control": "no-store" } },
        );
      },
    },
  },
});
