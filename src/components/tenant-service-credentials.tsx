import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getTenantServiceStatus,
  registerTenantC2bCallbacks,
  removeTenantServiceCredentials,
  saveTenantServiceCredentials,
} from "@/lib/tenant-service.functions";

const initialForm = {
  mpesaEnvironment: "sandbox" as "sandbox" | "production",
  mpesaMerchantType: "paybill" as "paybill" | "buygoods",
  mpesaBusinessShortcode: "",
  mpesaShortcode: "",
  mpesaConsumerKey: "",
  mpesaConsumerSecret: "",
  mpesaPasskey: "",
  mpesaInitiatorName: "",
  mpesaSecurityCredential: "",
  smsUsername: "",
  smsApiKey: "",
  smsSenderId: "",
};

export function TenantServiceCredentials() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(initialForm);
  const {
    data: status,
    isError: statusError,
    isLoading,
  } = useQuery({
    queryKey: ["tenant-service-status"],
    queryFn: () => getTenantServiceStatus(),
  });

  useEffect(() => {
    if (status) {
      setForm((current) => ({
        ...current,
        mpesaEnvironment: status.mpesaEnvironment,
        mpesaMerchantType: status.mpesaMerchantType,
      }));
    }
  }, [status]);

  const save = useMutation({
    mutationFn: () => {
      const credentialsEntered = Object.entries(form).some(
        ([field, value]) => field !== "mpesaEnvironment" && Boolean(value),
      );
      return saveTenantServiceCredentials({
        data: {
          ...form,
          ...(!credentialsEntered && status?.mpesaEnvironment === form.mpesaEnvironment
            ? { mpesaEnvironment: undefined }
            : {}),
        },
      });
    },
    onSuccess: (nextStatus) => {
      setForm({
        ...initialForm,
        mpesaEnvironment: nextStatus.mpesaEnvironment,
        mpesaMerchantType: nextStatus.mpesaMerchantType,
      });
      queryClient.setQueryData(["tenant-service-status"], nextStatus);
      toast.success("Service credentials saved securely.");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: () => removeTenantServiceCredentials(),
    onSuccess: (nextStatus) => {
      setForm({
        ...initialForm,
        mpesaEnvironment: nextStatus.mpesaEnvironment,
        mpesaMerchantType: nextStatus.mpesaMerchantType,
      });
      queryClient.setQueryData(["tenant-service-status"], nextStatus);
      toast.success("Saved service credentials removed.");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const registerC2b = useMutation({
    mutationFn: () => registerTenantC2bCallbacks(),
    onSuccess: ({ results }) => {
      const registered = results.filter((result) => result.registered);
      const failed = results.filter((result) => !result.registered);
      if (registered.length) {
        toast.success(
          `C2B callbacks registered for: ${registered.map((item) => item.shortcode).join(", ")}`,
        );
      }
      if (failed.length) {
        toast.error(
          failed
            .map((item) => `${item.shortcode}: ${item.reason ?? "Registration failed."}`)
            .join(" "),
          { duration: 15_000 },
        );
      }
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function field(
    key: keyof typeof initialForm,
    label: string,
    placeholder: string,
    secret = false,
  ) {
    return (
      <div>
        <Label htmlFor={key}>{label}</Label>
        <Input
          id={key}
          type={secret ? "password" : "text"}
          autoComplete="new-password"
          value={form[key]}
          placeholder={placeholder}
          onChange={(event) => setForm({ ...form, [key]: event.target.value })}
          className="mt-1"
        />
      </div>
    );
  }

  return (
    <section className="mt-8 rounded-xl border bg-card p-5">
      <div className="mb-5">
        <h2 className="text-lg font-semibold">API &amp; service credentials</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure your M-Pesa Daraja and SMS accounts here. Credentials are encrypted and never
          returned to the browser. Re-enter a value only when replacing it.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-lg border p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">M-Pesa Daraja</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Portal purchases use your PayBill or Buy Goods shortcode.
              </p>
            </div>
            <Badge variant={status?.mpesaConfigured ? "default" : "secondary"}>
              {isLoading
                ? "Checking"
                : statusError
                  ? "Status unavailable"
                  : status?.mpesaConfigured
                    ? "Configured"
                    : "Not configured"}
            </Badge>
          </div>
          {status?.shortcodeLast4 && (
            <p className="mb-3 text-xs text-muted-foreground">
              Saved merchant shortcode ending in {status.shortcodeLast4}
            </p>
          )}
          {form.mpesaMerchantType === "buygoods" && status?.businessShortcodeLast4 && (
            <p className="mb-3 text-xs text-muted-foreground">
              Saved STK business shortcode ending in {status.businessShortcodeLast4}
            </p>
          )}
          <div className="space-y-3">
            <div>
              <Label>M-Pesa environment</Label>
              <Select
                value={form.mpesaEnvironment}
                disabled={isLoading}
                onValueChange={(value: "sandbox" | "production") =>
                  setForm({ ...form, mpesaEnvironment: value })
                }
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sandbox">Sandbox</SelectItem>
                  <SelectItem value="production">Production</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Merchant type</Label>
              <Select
                value={form.mpesaMerchantType}
                disabled={isLoading}
                onValueChange={(value: "paybill" | "buygoods") =>
                  setForm({ ...form, mpesaMerchantType: value })
                }
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="paybill">PayBill</SelectItem>
                  <SelectItem value="buygoods">Buy Goods (Till)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {field(
              "mpesaShortcode",
              form.mpesaMerchantType === "buygoods"
                ? "Buy Goods Till shortcode"
                : "PayBill shortcode",
              "Your Daraja Business Shortcode",
            )}
            {form.mpesaMerchantType === "buygoods" && (
              <>
                {field(
                  "mpesaBusinessShortcode",
                  "Lipa na M-Pesa Online shortcode",
                  "Shortcode linked to the STK passkey",
                )}
                <p className="text-xs text-muted-foreground">
                  Use the shortcode associated with these STK credentials. The Till above is sent as
                  the receiving PartyB.
                </p>
              </>
            )}
            {field("mpesaConsumerKey", "Consumer key", "Enter to replace the saved key", true)}
            {field(
              "mpesaConsumerSecret",
              "Consumer secret",
              "Enter to replace the saved secret",
              true,
            )}
            {field(
              "mpesaPasskey",
              "Lipa na M-Pesa passkey (for STK shortcode)",
              "Enter to replace the saved passkey",
              true,
            )}
            <div className="rounded-md border bg-muted/30 p-3">
              <p className="text-sm font-medium">Manual PayBill / Buy Goods verification</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {status?.mpesaTransactionStatusConfigured
                  ? "Transaction Status verification is configured."
                  : "To verify manual payments automatically, add your Daraja initiator name and encrypted SecurityCredential. Generate the credential with Safaricom's certificate for the selected environment; do not enter the plaintext initiator password."}
              </p>
              <div className="mt-3 space-y-3">
                {field(
                  "mpesaInitiatorName",
                  "Daraja initiator name",
                  "Enter to replace the saved initiator",
                )}
                {field(
                  "mpesaSecurityCredential",
                  "Encrypted SecurityCredential",
                  "Enter to replace the saved credential",
                  true,
                )}
              </div>
              <a
                className="mt-2 inline-block text-xs underline"
                href="https://developer.safaricom.co.ke/apis/Security-Credentials"
                target="_blank"
                rel="noreferrer"
              >
                Safaricom Security Credentials guide
              </a>
            </div>
          </div>
        </div>

        <div className="rounded-lg border p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">SMS (Africa&apos;s Talking)</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Your account is charged for its messages.
              </p>
            </div>
            <Badge variant={status?.smsConfigured ? "default" : "secondary"}>
              {isLoading
                ? "Checking"
                : statusError
                  ? "Status unavailable"
                  : status?.smsConfigured
                    ? "Connected"
                    : "Not configured"}
            </Badge>
          </div>
          <div className="space-y-3">
            <label className="block space-y-1 text-sm font-medium">
              Provider
              <select
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                value={form.smsUsername === "mobilesasa" ? "mobilesasa" : "africastalking"}
                onChange={(e) =>
                  setForm({
                    ...form,
                    smsUsername: e.target.value === "mobilesasa" ? "mobilesasa" : "",
                  })
                }
              >
                <option value="africastalking">Africa’s Talking</option>
                <option value="mobilesasa">Mobilesasa</option>
              </select>
            </label>
            {form.smsUsername !== "mobilesasa" &&
              field("smsUsername", "Username", "Africa's Talking username")}
            {field("smsApiKey", "API key or token", "Enter to replace the saved key", true)}
            {field("smsSenderId", "Sender ID (optional)", "Approved sender ID")}
          </div>
        </div>
      </div>

      {status?.emailAddress && (
        <div className="mt-5 rounded-lg border bg-muted/30 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-sm">Tenant System Outgoing Email</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Invoices and system notices to customers originate from this address:
              </p>
            </div>
            <Badge variant="outline" className="font-mono text-xs bg-background px-2.5 py-1">
              {status.emailAddress}
            </Badge>
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save credentials"}
        </Button>
        <Button
          variant="outline"
          onClick={() => registerC2b.mutate()}
          disabled={!status?.mpesaConfigured || registerC2b.isPending}
        >
          {registerC2b.isPending ? "Registering callbacks…" : "Register direct-payment callbacks"}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            if (window.confirm("Remove all saved M-Pesa and SMS credentials for this tenant?")) {
              remove.mutate();
            }
          }}
          disabled={remove.isPending}
        >
          {remove.isPending ? "Removing…" : "Remove saved credentials"}
        </Button>
      </div>
      <p className="mt-3 max-w-3xl text-xs text-muted-foreground">
        Save your shortcode and Daraja credentials before registering callbacks. Incoming payments
        renew PPPoE automatically when the account number is the username and the amount is exact.
        Hotspot customers paste their M-Pesa code on the portal. Others wait for review. Direct Till
        callback availability depends on Safaricom supporting C2B URL registration for that
        shortcode.
      </p>
    </section>
  );
}
