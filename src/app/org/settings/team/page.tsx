import ActionForm from "@/components/ActionForm";
import { changeRole, invite } from "../actions";
import { ROLE, ROLES, settingsContext } from "../data";

export const metadata = { title: "Team · Settings" };

export default async function Team() {
  const { me, db, sites } = await settingsContext();
  const { data: team } = await db.from("profiles").select("id, full_name, phone, role, site_id, avatar_url").eq("org_id", me.org_id!).order("full_name");
  const siteName = new Map(sites.map((s) => [s.id, s.name] as const));
  const siteOptions = sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>);
  const initials = (n: string | null) => (n ?? "?").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const byRole = ROLES.map((r) => [r, (team ?? []).filter((p) => p.role === r).length] as const).filter(([, n]) => n > 0);
  return (
    <>
      <section className="card st-sec">
        <div className="st-h"><h2>Team and access</h2><p>{(team ?? []).length} people · {byRole.map(([r, n]) => `${n} ${ROLE[r]?.[0].toLowerCase() ?? r}${n === 1 ? "" : "s"}`).join(", ")}</p></div>
        <ul className="st-team">
          {(team ?? []).map((p) => (
            <li key={p.id}>
              <span className="rc-av" aria-hidden="true">{initials(p.full_name)}</span>
              <div className="st-who"><b>{p.full_name ?? "Invited"}{p.id === me.id ? <span className="new-tag">You</span> : null}</b><span>{p.phone ? `+${p.phone}` : "No phone"} · {p.site_id ? siteName.get(p.site_id) : "All sites"}</span></div>
              <ActionForm action={changeRole} submit="Save" variant="secondary" className="st-role">
                <input type="hidden" name="id" value={p.id} />
                <select name="role" defaultValue={p.role} aria-label="Role">{ROLES.map((r) => <option key={r} value={r}>{ROLE[r][0]}</option>)}</select>
                <select name="site_id" defaultValue={p.site_id ?? ""} aria-label="Site"><option value="">All sites</option>{siteOptions}</select>
              </ActionForm>
            </li>
          ))}
        </ul>
      </section>
      <section className="card st-sec">
        <div className="st-h"><h2>Invite someone</h2><p>They get an email, or can sign in with their phone number straight away.</p></div>
        <ActionForm action={invite} submit="Send invite" className="grid-form">
          <label>Full name<input name="full_name" required /></label>
          <label>Email or phone<input name="contact" required placeholder="name@company.co.ke or 0712 345 678" /></label>
          <label>Role<select name="role" defaultValue="yard_operator">{ROLES.map((r) => <option key={r} value={r}>{ROLE[r][0]}</option>)}</select></label>
          <label>Site<select name="site_id"><option value="">All sites</option>{siteOptions}</select></label>
        </ActionForm>
      </section>
      <section className="card st-sec">
        <div className="st-h"><h2>What each role can do</h2></div>
        <dl className="st-rolelist">{ROLES.map((r) => <div key={r}><dt>{ROLE[r][0]}</dt><dd>{ROLE[r][1]}</dd></div>)}</dl>
      </section>
    </>
  );
}
