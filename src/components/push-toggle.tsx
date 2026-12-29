import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { getPushPublicKey, savePushSubscription } from "@/lib/push.functions";

export function PushToggle() {
  const { tenantId } = useAuth();
  const [busy, setBusy] = useState(false);

  if (!tenantId) return null;

  async function enable() {
    setBusy(true);
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window))
        throw new Error("On iPhone, add the app to your Home Screen first, then open it there.");
      if ((await Notification.requestPermission()) !== "granted")
        throw new Error("Notifications are blocked. Allow them in your browser settings.");
      const key = await getPushPublicKey();
      if (!key) throw new Error("Push notifications are not set up on the server yet.");
      await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      const { keys } = sub.toJSON();
      await savePushSubscription({
        data: {
          tenantId: tenantId as string,
          endpoint: sub.endpoint,
          p256dh: keys?.["p256dh"] ?? "",
          auth: keys?.["auth"] ?? "",
        },
      });
      toast.success("This device will now get pop-up alerts.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not turn on notifications.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button size="sm" variant="outline" className="mb-2 w-full" disabled={busy} onClick={enable}>
      Get alerts on this device
    </Button>
  );
}
