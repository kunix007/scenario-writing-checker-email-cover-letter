import type { PageImage } from "@/lib/content";
import imageManifest from "@/lib/image-manifest.json";

type ManifestEntry = { width: number; height: number; variants: { src: string; width: number; format: string }[] };
const manifest = imageManifest as Record<string, ManifestEntry>;
const PICTURE_SIZES = "(min-width: 760px) 660px, calc(100vw - 48px)";

/** A section's photograph from the plan's asset manifest: avif/webp variants
 *  with the original jpg as fallback, sized to the reading measure. Shared by
 *  every content page that renders section.image. */
export function SectionImage({ image }: { image: PageImage }) {
  const entry = manifest[image.src];
  if (!entry) return null;
  const srcSet = (format: string) =>
    entry.variants
      .filter((variant) => variant.format === format)
      .map((variant) => `${variant.src} ${variant.width}w`)
      .join(", ");
  return (
    <figure className="about-figure">
      <picture>
        {srcSet("avif") ? <source type="image/avif" srcSet={srcSet("avif")} sizes={PICTURE_SIZES} /> : null}
        {srcSet("webp") ? <source type="image/webp" srcSet={srcSet("webp")} sizes={PICTURE_SIZES} /> : null}
        <img src={image.src} alt={image.alt} width={entry.width} height={entry.height} loading="lazy" decoding="async" />
      </picture>
      {image.caption ? <figcaption>{image.caption}</figcaption> : null}
    </figure>
  );
}
