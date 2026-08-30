import Image from "next/image";

/**
 * Renders a species illustration.
 *
 * The artwork is SVG, which Next's image optimiser refuses to process (it would
 * return 400 and the image would silently disappear). Optimising it would be
 * pointless anyway — these files are a few kilobytes and scale losslessly — and
 * skipping the pipeline saves a Raspberry Pi from rasterising them on every
 * request. Hence `unoptimized`, in one place rather than at seven call sites.
 */
interface SpeciesImageProps {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  /** Fill the nearest positioned ancestor instead of using intrinsic size. */
  fill?: boolean;
  sizes?: string;
  width?: number;
  height?: number;
}

export function SpeciesImage({
  src,
  alt,
  className,
  priority,
  fill,
  sizes,
  width = 480,
  height = 320,
}: SpeciesImageProps) {
  if (fill) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized
        sizes={sizes}
        priority={priority}
        className={className}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      unoptimized
      sizes={sizes}
      priority={priority}
      className={className}
    />
  );
}
