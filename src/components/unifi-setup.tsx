import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveUnifiIntegration } from "@/lib/unifi.functions";

const FIELDS = [
  ["consoleId", "Console ID (from the unifi.ui.com address)", "text"],
  ["siteName", "Site name", "text"],
  ["apiKey", "Site Manager API key", "password"],
] as const;

export function UnifiSetup({ routerId }: { routerId: string }) {
  const [form, setForm] = useState({ consoleId: "", siteName: "Default", apiKey: "" });
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const { devices } = await saveUnifiIntegration({ data: { routerId, ...form } });
      toast.success(`UniFi connected. Found ${devices} device(s).`);
      setForm((f) => ({ ...f, apiKey: "" }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not connect to UniFi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="mt-4 rounded-lg border p-3">
      <summary className="cursor-pointer text-sm font-semibold">UniFi connection</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {FIELDS.map(([key, label, type]) => (
          <div key={key} className="space-y-1">
            <Label htmlFor={`${routerId}-${key}`}>{label}</Label>
            <Input
              id={`${routerId}-${key}`}
              type={type}
              autoComplete="off"
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <Button className="mt-3" size="sm" disabled={busy} onClick={save}>
        {busy ? "Connecting…" : "Test and save"}
      </Button>
    </details>
  );
}
