import { getMe } from "@/lib/session";
import { redirect } from "next/navigation";
import ReportWizard from "./ReportWizard";

export const metadata = { title: "Report waste" };

export default async function NewReport() {
  if (!(await getMe())) redirect("/login");
  return <ReportWizard />;
}
