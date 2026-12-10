import { ImageResponse } from "next/og";
import { Logo } from "./logo";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<Logo size={64} fondo="#0f120e" />, size);
}
