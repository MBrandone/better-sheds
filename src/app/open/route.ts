import { cookies } from "next/headers";
import { LAST_BAND_COOKIE } from "@/lib/band";

/**
 * Where the home-screen app starts (start_url in manifest.ts): the band last
 * used on this phone, or the landing page if there is none.
 */
export async function GET(request: Request) {
  const slug = (await cookies()).get(LAST_BAND_COOKIE)?.value;
  const target = slug && /^[a-z0-9-]+$/.test(slug) ? `/${slug}` : "/";
  return Response.redirect(new URL(target, request.url), 307);
}
