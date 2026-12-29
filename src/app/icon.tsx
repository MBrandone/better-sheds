import { ImageResponse } from "next/og";
import { appIconResponse } from "@/components/AppIcon";
import { Logo } from "@/components/Logo";

/**
 * 32 for the browser tab, too small for the name: just the logo.
 * 192 and 512 are what Android asks for in the web manifest (see manifest.ts).
 */
export function generateImageMetadata() {
  return [32, 192, 512].map((size) => ({ id: String(size), size: { width: size, height: size }, contentType: "image/png" }));
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const size = Number(await id);
  if (size === 32) return new ImageResponse(<Logo size={size} />, { width: size, height: size });
  return appIconResponse(size);
}
