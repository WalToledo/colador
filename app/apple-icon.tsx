import { ImageResponse } from "next/og";
import { Logo } from "./logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<Logo size={180} fondo="#0f120e" />, size);
}
