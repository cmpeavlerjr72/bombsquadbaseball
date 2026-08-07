import Image from "next/image";
import { site } from "@/content/site.config";

/**
 * LOGO — the real Bomb Squad marks.
 *
 * Source artwork lives in /website/logos (the originals the client supplied);
 * the processed, background-removed PNGs used here are in /public/brand.
 * To swap a mark site-wide, replace the file in /public/brand and keep the
 * filename — nothing else needs to change.
 *
 * Three variants, because one mark does not suit every surface:
 *
 *   "lockup"   the full bomb + BOMB SQUAD BASEBALL badge. The default. Reads
 *              on both light and dark grounds because the type is white with a
 *              dark outline.
 *   "wordmark" the script wordmark alone. Wider and shorter, so it suits
 *              headers and footers where vertical space is tight. Pass
 *              `onDark` to get the light-ink version.
 *   "monogram" the script B on its own, for tight square spaces.
 *
 * All three are transparent PNGs, so they sit on any background.
 */

type Variant = "lockup" | "wordmark" | "monogram";

/** Intrinsic sizes of the processed files, needed by next/image. */
const SOURCES: Record<
  Variant,
  { light: string; dark: string; width: number; height: number }
> = {
  lockup: {
    light: "/brand/logo-primary.png",
    dark: "/brand/logo-primary.png",
    width: 317,
    height: 164,
  },
  wordmark: {
    light: "/brand/wordmark-on-light.png",
    dark: "/brand/wordmark-on-dark.png",
    width: 478,
    height: 126,
  },
  monogram: {
    light: "/brand/monogram-b.png",
    dark: "/brand/monogram-b.png",
    width: 512,
    height: 613,
  },
};

export function Logo({
  variant = "lockup",
  onDark = false,
  /** Rendered height in pixels; width follows the artwork's aspect ratio. */
  height = 40,
  className = "",
  priority = false,
}: {
  variant?: Variant;
  onDark?: boolean;
  height?: number;
  className?: string;
  priority?: boolean;
}) {
  const source = SOURCES[variant];
  const src = onDark ? source.dark : source.light;
  const width = Math.round((source.width / source.height) * height);

  return (
    <Image
      src={src}
      alt={site.name}
      width={width}
      height={height}
      priority={priority}
      className={`h-auto w-auto object-contain ${className}`}
      style={{ height, width }}
    />
  );
}
