import { toast } from "sonner";

const AP_STEPS = [
  "Set the device to Access Point mode and turn off its DHCP server and its own guest portal.",
  "Give it a fixed address on the MikroTik’s customer network, for example 10.5.50.250 with gateway 10.5.50.1.",
  "Cable it to a customer (LAN) port on the MikroTik, never the internet port.",
  "Use an open Wi-Fi network, so customers sign in only once on your portal.",
  "In NetGrid, choose Edit topology, set the MikroTik as parent and enter the device’s MAC and IP address.",
];

const GUIDES: Record<string, string[]> = {
  mikrotik: [
    "Connect the internet cable to ether1 and connect your computer to another port.",
    "In NetGrid, click Setup on this card and copy the command.",
    "In Winbox, open New Terminal, paste the command and press Enter.",
    "Wait about two minutes until this card shows Online.",
    "Connect a phone to the Wi-Fi and check that your payment page opens.",
  ],
  ubiquiti: [
    "You need a UniFi console that appears online on unifi.ui.com.",
    "Create a Site Manager API key, then open UniFi connection on this card and click Test and save.",
    "In UniFi, turn on the guest hotspot and choose External Portal Server, using your NetGrid web address.",
    "Allow your NetGrid web address before sign-in.",
    "Test with your cheapest package.",
  ],
  tp_link_omada: [
    "You need an Omada Controller (version 5.0.15 to 6.2.0) with a public host name and a trusted certificate.",
    "In the controller, create a hotspot operator account.",
    "In NetGrid, click Controller API on this card, enter the controller details and test the connection.",
    "Click Portal URL, copy it and set it as the External Portal Server for your Wi-Fi network.",
    "Allow your NetGrid web address before sign-in, then test with your cheapest package.",
  ],
  ruijie_reyee: [
    "Check that your model and firmware offer WiFiDog external authentication.",
    "In Ruijie Cloud, add a captive portal with policy mode External and protocol WiFiDog.",
    "Enter the portal server URL shown on this card.",
    "Allow your NetGrid web address before sign-in, then test with your cheapest package.",
  ],
};

const NAMES: Record<string, string> = {
  mikrotik: "MikroTik",
  ubiquiti: "UniFi (without a MikroTik)",
  tp_link_omada: "TP-Link Omada",
  ruijie_reyee: "Ruijie / Reyee",
};

function Steps({ title, steps, open }: { title: string; steps: string[]; open?: boolean }) {
  return (
    <details open={open} className="rounded-lg border px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">{title}</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </details>
  );
}

export function DevicePortalUrl({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
      <span className="font-medium">Portal URL</span>
      <code className="min-w-0 flex-1 break-all text-xs">{url}</code>
      <button
        type="button"
        className="text-sm underline"
        onClick={() =>
          navigator.clipboard
            .writeText(url)
            .then(() => toast.success("Portal URL copied"))
            .catch(() => toast.error("Could not copy. Select the address instead."))
        }
      >
        Copy
      </button>
    </div>
  );
}

export function SetupGuide({
  vendor,
  behindRouter,
  open,
}: {
  vendor: string;
  behindRouter: boolean;
  open?: boolean;
}) {
  const own = GUIDES[vendor];
  return (
    <div className="mt-4 space-y-2">
      {own && !behindRouter && (
        <Steps open={open} title={`How to set up ${NAMES[vendor]}`} steps={own} />
      )}
      {vendor !== "mikrotik" && (
        <Steps
          open={open && behindRouter}
          title="How to use it as an access point behind a MikroTik"
          steps={AP_STEPS}
        />
      )}
    </div>
  );
}
