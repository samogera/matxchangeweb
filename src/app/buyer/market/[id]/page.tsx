import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kesPerKg, toCents } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import LotDetail, { type Journey } from "@/components/market/LotDetail";
import type { MarketLot } from "@/components/market/data";
import { rpc, type ActionState } from "@/lib/actions";

export const metadata = { title: "Lot" };

async function bid(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("place_bid", { p_batch: f.get("id"), p_cents_per_kg: toCents(f.get("price")), p_note: f.get("note") || null },
    "Offer sent to the seller. Accepted offers move to Orders & deliveries.", `/buyer/market/${f.get("id")}`);
}

export default async function BuyerLot({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePortal("/buyer");
  const { id } = await params;
  const db = await supabaseServer();
  const [{ data: lots }, { data: j }, { data: myBid }] = await Promise.all([
    db.rpc("market_lots"), db.rpc("lot_journey", { p_batch: id }),
    db.from("bids").select("cents_per_kg, status").eq("buyer_org_id", me.org_id!).eq("batch_id", id).maybeSingle(),
  ]);
  const l = ((lots ?? []) as MarketLot[]).find((x) => x.id === id);
  if (!l) return notFound();
  const actions = (
    <div className="lx-actions">
      {myBid && <p className={`mx-mine ${myBid.status}`}>Your offer: {kesPerKg(myBid.cents_per_kg)} · {myBid.status}</p>}
      {l.ask_cents_per_kg ? (
        <ActionForm action={bid} submit={`Buy at ${kesPerKg(l.ask_cents_per_kg)}`} className="lx-buyform">
          <input type="hidden" name="id" value={l.id} /><input type="hidden" name="price" value={Number(l.ask_cents_per_kg) / 100} />
          <input type="hidden" name="note" value="Accepting the asking price" />
        </ActionForm>
      ) : null}
      <details className="lot-offer" open={!l.ask_cents_per_kg}>
        <summary className="btn secondary">{myBid ? "Change your offer" : "Make an offer"}</summary>
        <ActionForm action={bid} submit="Send offer" className="grid-form">
          <input type="hidden" name="id" value={l.id} />
          <label>Price per kg (KES)<input name="price" inputMode="decimal" required placeholder={l.ask_cents_per_kg ? String(Number(l.ask_cents_per_kg) / 100) : "30"} /></label>
          <label>Collection date and terms<input name="note" placeholder="We collect Thursday with our truck" /></label>
        </ActionForm>
      </details>
    </div>
  );
  return <LotDetail l={l} j={j as Journey | null} base="/buyer/market" actions={actions} />;
}
