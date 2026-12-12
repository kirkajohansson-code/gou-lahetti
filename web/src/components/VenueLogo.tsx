"use client";

import React, { useState } from "react";

interface VenueLogoProps {
  src?: string | null;
  alt: string;
  className?: string;
}

/**
 * Renders an official, unaltered venue logo.
 * Automatically hides itself if the remote image fails to load (hotlink block / 404)
 * so a broken image icon never appears anywhere in Ovikko.
 */
export function VenueLogo({ src, alt, className = "" }: VenueLogoProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) return null;

  return (
    <div className={className}>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        onLoad={(e) => {
          const img = e.currentTarget;
          // Hide tiny 1x1 tracking pixels or 16x16 generic globe favicons
          if (img.naturalWidth < 24 || img.naturalHeight < 24) {
            setFailed(true);
          }
        }}
        className="max-h-full max-w-full object-contain"
      />
    </div>
  );
}
