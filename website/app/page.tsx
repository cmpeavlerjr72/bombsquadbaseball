import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";

/**
 * The site is a members portal, so the root is a signpost rather than a page:
 * signed-in users go to their dashboard, everyone else to the sign-in screen.
 * The public marketing pages (sponsors, media) are linked from there.
 */
export default async function HomePage() {
  const profile = await getProfile();
  redirect(profile ? "/dashboard" : "/login");
}
