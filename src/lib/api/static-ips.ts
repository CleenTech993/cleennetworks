import {
  parseStaticIpAssignment,
  type StaticIpAssignment,
  type StaticIpCustomer,
} from "@cleennetworks/api-contracts/static-ips";
import { supabase } from "@/integrations/supabase/client";

// Signed-in console users go straight to Supabase, where row-level security limits them to their own
// tenant. The API Worker in apps/api is only needed for outside clients that use API keys.
const CUSTOMER_FIELDS = "id,full_name,phone,pppoe_username,status,static_ip";

export async function listStaticIpCustomers(): Promise<StaticIpCustomer[]> {
  const { data, error } = await supabase
    .from("customers")
    .select(CUSTOMER_FIELDS)
    .eq("customer_type", "pppoe")
    .order("full_name");
  if (error) throw new Error(error.message);
  return data as StaticIpCustomer[];
}

export async function saveStaticIpAssignment(
  customerId: string,
  assignment: StaticIpAssignment,
): Promise<StaticIpCustomer> {
  const valid = parseStaticIpAssignment(assignment);
  if (!valid) throw new Error("Provide a valid IPv4 address or remove it.");

  if (valid.staticIp) {
    const { data: conflicts, error } = await supabase
      .from("customers")
      .select("id")
      .eq("customer_type", "pppoe")
      .eq("static_ip", valid.staticIp)
      .neq("id", customerId)
      .limit(1);
    if (error) throw new Error(error.message);
    if (conflicts.length) throw new Error("That IP address is already assigned.");
  }

  const { data, error } = await supabase
    .from("customers")
    .update({ static_ip: valid.staticIp })
    .eq("id", customerId)
    .eq("customer_type", "pppoe")
    .select(CUSTOMER_FIELDS)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("PPPoE customer not found, or you don't have permission to edit it.");
  return data as StaticIpCustomer;
}
