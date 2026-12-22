import type { MetadataRoute } from "next";

// Private app shared by URL only.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
