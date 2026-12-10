'use client';
import { useState } from 'react';

export function SafeImg({
  src,
  fallbackSrc = '/images/farming/hero-farm.jpg',
  alt,
  className = '',
  style = {},
}) {
  const [imgSrc, setImgSrc] = useState(src || fallbackSrc);

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading="lazy"
      className={`safe-img ${className}`.trim()}
      style={style}
      onError={() => {
        if (imgSrc !== fallbackSrc) setImgSrc(fallbackSrc);
        else if (imgSrc !== '/leaf.webp') setImgSrc('/leaf.webp');
      }}
    />
  );
}
