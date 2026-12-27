import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAal2 } from "@/lib/require-aal2";

async function requireSuperAdmin(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("user_id")
    .eq("user_id", userId)
    .eq("role", "super_admin")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Only platform admins can manage commission rates.");
}

export const getCommissionRates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .handler(async ({ context }) => {
    await requireSuperAdmin(context.userId);
    const { data, error } = await supabaseAdmin
      .from("platform_billing_config")
      .select("hotspot_commission_pct,pppoe_commission_pct")
      .eq("id", 1)
      .single();
    if (error) throw error;
    return {
      hotspot: Number(data.hotspot_commission_pct),
      pppoe: Number(data.pppoe_commission_pct),
    };
  });

const Rate = z.number().min(0).max(100).multipleOf(0.01);

export const saveCommissionRates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: { hotspot: number; pppoe: number }) =>
    z.object({ hotspot: Rate, pppoe: Rate }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context.userId);
    const { error } = await supabaseAdmin
      .from("platform_billing_config")
      .update({ hotspot_commission_pct: data.hotspot, pppoe_commission_pct: data.pppoe })
      .eq("id", 1)
      .select("id")
      .single();
    if (error) throw error;
  });
