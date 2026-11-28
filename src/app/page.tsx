import { redirect } from "next/navigation";
import { getMe, HOME } from "@/lib/session";
import Landing from "./(marketing)/Landing";

export default async function Home() {
  const me = await getMe().catch(() => null);
  if (me) {
    // New people (Google, phone, email link) pick their role first.
    if (!me.org_id && (!me.onboarded || me.requested_role)) redirect("/welcome");
    redirect(HOME[me.role]);
  }
  return <Landing />;
}
