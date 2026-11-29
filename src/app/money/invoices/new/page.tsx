import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import InvoiceForm from "./InvoiceForm";

export const metadata = { title: "New invoice" };

export default async function NewInvoice({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const me = await requirePortal("/money");
  const { client } = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("pickup_clients").select("id, name, email, contact_phone, address, ward, fee_cents, fee_period").eq("org_id", me.org_id!).eq("active", true).order("name");
  return (
    <>
      <div className="crumbs"><Link href="/money/invoices">Client invoices</Link><span>›</span><span>New</span></div>
      <header className="page-head"><div className="titles"><h1>New invoice</h1><p>Bill a business, a household or anyone else. Totals add up as you type.</p></div></header>
      <InvoiceForm orgId={me.org_id!} clients={data ?? []} pick={client} />
    </>
  );
}
