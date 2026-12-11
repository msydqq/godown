"use client";

import { ImageIcon, ZoomIn } from "lucide-react";

interface ItemThumbnailProps {
  src?: string;
  alt: string;
  size?: "sm" | "md" | "lg";
  onPreview?: (src: string, alt: string) => void;
}

const SIZE_CLASSES = {
  sm: "h-9 w-9 rounded-lg",
  md: "h-11 w-11 rounded-xl",
  lg: "h-12 w-12 rounded-xl",
};

export function ItemThumbnail({
  src,
  alt,
  size = "md",
  onPreview,
}: ItemThumbnailProps) {
  const sizeClass = SIZE_CLASSES[size];

  if (!src) {
    return (
      <div
        className={`${sizeClass} flex shrink-0 items-center justify-center border border-slate-200/80 bg-slate-100 text-slate-400`}
        title="暂未上传图片"
      >
        <ImageIcon className="h-4 w-4" />
      </div>
    );
  }

  if (onPreview) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onPreview(src, alt);
        }}
        className={`${sizeClass} group relative shrink-0 overflow-hidden border border-slate-200 bg-white shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500`}
        title="点击查看大图"
        aria-label={`查看 ${alt} 大图`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
        />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/0 text-white opacity-0 transition group-hover:bg-slate-900/35 group-hover:opacity-100">
          <ZoomIn className="h-4 w-4" />
        </span>
      </button>
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 overflow-hidden border border-slate-200 bg-white`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className="h-full w-full object-cover"
      />
    </div>
  );
}
