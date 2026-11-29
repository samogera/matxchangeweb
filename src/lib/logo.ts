import { SUPABASE_URL } from "@/lib/env";

/** Public address of an organization's logo in the org-logos bucket. */
export const logoUrl = (path: string) => `${SUPABASE_URL}/storage/v1/object/public/org-logos/${path.split("/").map(encodeURIComponent).join("/")}`;
