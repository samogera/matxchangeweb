import { redirect } from "next/navigation";
import { getMe, HOME } from "@/lib/session";

export default async function Home() {
  const me = await getMe();
  if (!me) redirect("/login");
  if (!me.org_id && me.role !== "super_admin" && me.role !== "collector") {
    return (
      <main>
        <div className="card">
          <h1>Almost there</h1>
          <p>Your account is not linked to an organization yet. Ask your organization admin to invite you.</p>
        </div>
      </main>
    );
  }
  redirect(HOME[me.role]);
}
