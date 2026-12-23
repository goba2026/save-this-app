"use client";

/* eslint-disable @next/next/no-img-element -- images come from arbitrary websites */

/** An image from another website that reports when it fails to load. */
export function RemoteImage({
  src,
  className,
  onFail,
}: {
  src: string;
  className?: string;
  onFail: () => void;
}) {
  return (
    <img
      src={src}
      alt=""
      className={className}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      ref={(img) => {
        // The image may have failed before React attached onError (server-rendered pages).
        if (img?.complete && img.naturalWidth === 0) onFail();
      }}
      onError={onFail}
      onLoad={(e) => e.currentTarget.naturalWidth < 2 && onFail()}
    />
  );
}
