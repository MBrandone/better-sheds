/**
 * Where home-screen apps installed before start_url became "/" (manifest.ts)
 * still start. Sends them to the band's page.
 */
export function GET(request: Request) {
  return Response.redirect(new URL("/", request.url), 307);
}
