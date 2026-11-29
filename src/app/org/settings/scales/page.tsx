import ActionForm from "@/components/ActionForm";
import { when } from "@/lib/format";
import { addScale, revealSecret } from "../actions";
import { settingsContext } from "../data";

export const metadata = { title: "Scales · Settings" };

export default async function Scales() {
  const { me, db, sites } = await settingsContext();
  const { data: scales } = await db.from("scales").select("id, name, site_id, last_seen_at, active").eq("org_id", me.org_id!).order("name");
  const siteName = new Map(sites.map((s) => [s.id, s.name] as const));
  return (
    <>
      <section className="card st-sec">
        <div className="st-h"><h2>Two ways to read weights automatically</h2></div>
        <div className="st-two">
          <div><h3>Plugged into the weigh-in computer</h3><p className="form-note">USB or RS-232 scales connect from the Weigh-in page with Connect scale, in Chrome or Edge. Weights are added when the scale is steady. Speed and auto-add are set there, per computer.</p></div>
          <div><h3>Networked scales</h3><p className="form-note">For scales that send readings over the internet through the MatXchange bridge. Add the scale below, then copy its ID and secret into the bridge.</p></div>
        </div>
      </section>
      <section className="card st-sec">
        <div className="st-h"><h2>Networked scales</h2></div>
        <ul className="st-list">
          {(scales ?? []).map((x) => (
            <li key={x.id}>
              <b>{x.name}</b><span>{siteName.get(x.site_id)} · last reading {when(x.last_seen_at)} · ID {x.id.slice(0, 8)}…</span>
              <span className="st-acts">
                <ActionForm action={revealSecret} submit="Show secret" variant="secondary"><input type="hidden" name="id" value={x.id} /></ActionForm>
                <ActionForm action={revealSecret} submit="New secret" variant="danger" confirm="Make a new secret? The bridge stops working until you update it."><input type="hidden" name="id" value={x.id} /><input type="hidden" name="rotate" value="1" /></ActionForm>
              </span>
            </li>
          ))}
          {!(scales ?? []).length && <li className="muted">No networked scales.</li>}
        </ul>
        <ActionForm action={addScale} submit="Add networked scale" className="grid-form">
          <input type="hidden" name="org_id" value={me.org_id!} />
          <label>Name<input name="name" required placeholder="Platform scale 1" /></label>
          <label>Site<select name="site_id" required>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>Capacity (kg) <span className="opt">optional</span><input name="capacity" inputMode="numeric" /></label>
        </ActionForm>
      </section>
    </>
  );
}
