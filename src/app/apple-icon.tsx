import { appIconResponse } from "@/components/AppIcon";

/** Used by iOS for "Add to Home Screen". */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return appIconResponse(size.width);
}
