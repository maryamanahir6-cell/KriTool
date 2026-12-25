import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './GaleriePhotos.css';

export type PhotoEntree = string | { url: string; alt?: string };

type Props = {
  photos: PhotoEntree[];
  alt: string;
  className?: string;
  compact?: boolean;
  autoPlayMs?: number;
  activeIndex?: number;
  onIndexChange?: (index: number) => void;
  onImageClick?: (index: number) => void;
  fallback?: ReactNode;
  onImageError?: (src: string) => string | undefined;
};

export function extrairePhotosObjet(item: {
  photos?: unknown;
  photo_url?: string | null;
  image_url?: string | null;
  image?: string | null;
}): string[] {
  const liste = Array.isArray(item.photos)
    ? item.photos
        .map((entry) => {
          if (typeof entry === 'string') return entry;
          if (entry && typeof entry === 'object' && 'url' in entry && typeof entry.url === 'string') {
            return entry.url;
          }
          return '';
        })
        .filter((url) => url.trim().length > 0)
    : [];

  if (liste.length > 0) return liste;
  const unique = item.image_url || item.photo_url || item.image;
  return unique && typeof unique === 'string' && unique.trim() ? [unique] : [];
}

export default function GaleriePhotos({
  photos,
  alt,
  className = '',
  compact = false,
  autoPlayMs = 4000,
  activeIndex,
  onIndexChange,
  onImageClick,
  fallback = null,
  onImageError,
}: Props) {
  const [internalIndex, setInternalIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const items = photos
    .map((entry) => (typeof entry === 'string' ? { url: entry, alt } : { url: entry.url, alt: entry.alt || alt }))
    .filter((entry) => Boolean(entry.url));

  const count = items.length;
  const rawIndex = typeof activeIndex === 'number' ? activeIndex : internalIndex;
  const currentIndex = count > 0 ? Math.min(Math.max(0, rawIndex), count - 1) : 0;

  useEffect(() => {
    if (typeof activeIndex !== 'number' && internalIndex >= count && count > 0) {
      setInternalIndex(count - 1);
    }
  }, [activeIndex, count, internalIndex]);

  useEffect(() => {
    if (count <= 1 || paused || autoPlayMs <= 0) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      const next = (currentIndex + 1) % count;
      if (typeof activeIndex !== 'number') {
        setInternalIndex(next);
      }
      onIndexChange?.(next);
    }, autoPlayMs);

    return () => window.clearTimeout(timer);
  }, [activeIndex, autoPlayMs, count, currentIndex, onIndexChange, paused]);

  if (count === 0) {
    return fallback ? <>{fallback}</> : null;
  }

  const setIndex = (next: number) => {
    const wrapped = (next + count) % count;
    if (typeof activeIndex !== 'number') {
      setInternalIndex(wrapped);
    }
    onIndexChange?.(wrapped);
  };

  const handleNav = (event: MouseEvent, delta: number) => {
    event.preventDefault();
    event.stopPropagation();
    setIndex(currentIndex + delta);
  };

  return (
    <div
      className={`galerie-photos${compact ? ' galerie-photos--compact' : ''}${className ? ` ${className}` : ''}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        className="galerie-photos__track"
        style={{ transform: `translateX(-${currentIndex * 100}%)` }}
      >
        {items.map((item, idx) => {
          const image = (
            <img
              src={item.url}
              alt={count > 1 ? `${item.alt} (${idx + 1}/${count})` : item.alt}
              loading={idx === 0 ? 'eager' : 'lazy'}
              onError={(event) => {
                if (!onImageError) return;
                const target = event.currentTarget;
                if (target.dataset.fallbackApplied === '1') return;
                const fallbackUrl = onImageError(item.url);
                if (fallbackUrl) {
                  target.dataset.fallbackApplied = '1';
                  target.src = fallbackUrl;
                }
              }}
            />
          );

          return (
            <div className="galerie-photos__slide" key={`${item.url}-${idx}`}>
              {onImageClick ? (
                <button
                  type="button"
                  className="galerie-photos__zoom"
                  aria-label={`Agrandir ${item.alt}`}
                  onClick={() => onImageClick(idx)}
                >
                  {image}
                </button>
              ) : image}
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            className="galerie-photos__nav galerie-photos__nav--prev"
            aria-label="Image précédente"
            onClick={(event) => handleNav(event, -1)}
          >
            <ChevronLeft size={compact ? 16 : 20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="galerie-photos__nav galerie-photos__nav--next"
            aria-label="Image suivante"
            onClick={(event) => handleNav(event, 1)}
          >
            <ChevronRight size={compact ? 16 : 20} aria-hidden="true" />
          </button>
          <span className="galerie-photos__counter" aria-hidden="true">
            {currentIndex + 1} / {count}
          </span>
          <div className="galerie-photos__dots" role="tablist" aria-label="Sélectionner une image">
            {items.map((_, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={idx === currentIndex}
                aria-label={`Image ${idx + 1} sur ${count}`}
                className={`galerie-photos__dot${idx === currentIndex ? ' is-active' : ''}`}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setIndex(idx);
                }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
