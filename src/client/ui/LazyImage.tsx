import React, { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "../../shared/cn.js";

export interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallback?: React.ReactNode;
  objectFit?: "cover" | "contain" | "contain-mobile";
  priority?: boolean; // LCP optimization: skip lazy loading and fade-in delay
  rootMargin?: string;
}

/**
 * Image component with intersection observer lazy loading and LCP optimization.
 */
export function LazyImage({
  src,
  alt,
  className,
  fallback,
  objectFit = "cover",
  priority = false,
  rootMargin = "200px",
  srcSet,
  sizes,
  style,
  onLoad,
  onError,
  ...props
}: LazyImageProps): React.ReactElement {
  const srcKey = `${src ?? ""}|${srcSet ?? ""}`;
  // Track loaded/error state keyed by srcKey so changing src resets state without an effect
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [observedInView, setObservedInView] = useState(priority);
  const containerRef = useRef<HTMLDivElement>(null);

  // Only eagerly reveal when IntersectionObserver is missing in a real browser (preserve SSR lazy behavior)
  const isInView =
    priority ||
    observedInView ||
    (typeof window !== "undefined" && typeof IntersectionObserver === "undefined");
  const isLoaded = loadedKey === srcKey;
  const hasError = errorKey === srcKey;
  // Priority images render immediately at opacity-100 so LCP is never delayed by fade-in transitions;
  // failed images without custom fallback also stay visible so native alt text remains readable.
  const isVisible = priority || isLoaded || hasError;

  // Detect images already satisfied from browser cache before onLoad fires
  const handleImgRef = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth > 0) {
        setLoadedKey(srcKey);
      }
    },
    [srcKey],
  );

  useEffect(() => {
    if (isInView) return;

    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setObservedInView(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [isInView, rootMargin]);

  if (hasError && fallback) return <>{fallback}</>;

  // Only pass fetchPriority when elevated so browsers use native default otherwise
  const priorityProps = priority ? { fetchPriority: "high" as const } : {};

  return (
    <div
      ref={containerRef}
      className={cn("bg-muted relative overflow-hidden", className)}
      style={style}
    >
      {isInView && (
        <img
          ref={handleImgRef}
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          alt={alt}
          {...priorityProps}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className={cn(
            "block w-full",
            !priority && "transition-opacity duration-500 motion-reduce:transition-none",
            style?.aspectRatio ? "h-full" : "h-auto",
            objectFit === "contain"
              ? "object-contain"
              : objectFit === "contain-mobile"
                ? "object-contain md:object-cover"
                : "object-cover",
            isVisible ? "opacity-100" : "opacity-0",
          )}
          {...props}
          // Compose consumer callbacks with internal state updates after spreading props
          onLoad={(e) => {
            setLoadedKey(srcKey);
            onLoad?.(e);
          }}
          onError={(e) => {
            setErrorKey(srcKey);
            onError?.(e);
          }}
        />
      )}
    </div>
  );
}
