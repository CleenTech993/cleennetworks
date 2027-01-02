import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/dashboard-shell";
import { AlertsTab } from "@/components/inventory-alerts";
import { PushToggle } from "@/components/push-toggle";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/tenant/sms")({ component: Notifications });

function Notifications() {
  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Choose who gets alerts and see what has been sent."
      />
      <div className="mb-6 grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Pop-up alerts</h2>
          <p className="mb-4 mt-2 text-sm text-muted-foreground">
            Get alerts on this phone or computer, even when the dashboard is closed. On iPhone, add
            the app to your Home Screen first.
          </p>
          <PushToggle />
        </section>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">SMS account</h2>
          <p className="mb-4 mt-2 text-sm text-muted-foreground">
            Add your SMS provider details under Settings, in the Payments &amp; SMS tab.
          </p>
          <Button asChild variant="outline">
            <Link to="/tenant/settings">Open Settings</Link>
          </Button>
        </section>
      </div>
      <h2 className="mb-3 font-semibold">Alerts and SMS history</h2>
      <AlertsTab canManage />
    </div>
  );
}
