import React from "react";
import { cn } from "../../shared/cn.js";

export type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

export const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(
  ({ className, ...props }, ref) => {
    // Only hide from assistive tech when the caller did not supply an explicit accessible name/role
    const hasAccessibleSemantics =
      props["aria-label"] !== undefined ||
      props["aria-labelledby"] !== undefined ||
      props.role !== undefined;

    return (
      <div
        ref={ref}
        aria-hidden={hasAccessibleSemantics ? undefined : true}
        className={cn("bg-muted animate-pulse rounded-lg motion-reduce:animate-none", className)}
        {...props}
      />
    );
  },
);
Skeleton.displayName = "Skeleton";
