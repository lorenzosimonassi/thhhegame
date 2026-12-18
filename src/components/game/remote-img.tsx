"use client";

/* eslint-disable @next/next/no-img-element -- imagens do WWE.com, servidas direto de lá */
import { useState, type ImgHTMLAttributes } from "react";

/**
 * Imagem externa (WWE.com) com plano B: se não carregar, mostra `fallback`
 * (o desenho do Figma) ou nada.
 */
export function RemoteImg({
  src,
  fallback,
  alt,
  ...props
}: Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt"> & {
  src: string | null;
  alt: string;
  fallback?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = src && failed !== src ? src : fallback;
  if (!url) return null;
  return (
    <img
      {...props}
      alt={alt}
      src={url}
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => src && setFailed(src)}
    />
  );
}
