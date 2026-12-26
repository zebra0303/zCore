import React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../../shared/cn.js";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  /** Override outer wrapper classes (e.g. width/margin constraints) */
  wrapperClassName?: string;
}

/**
 * Reusable select component with custom styling and vertically centered Chevron icon.
 */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, wrapperClassName, children, multiple, ...props }, ref) => {
    return (
      <div className={cn("relative inline-block w-full", wrapperClassName)}>
        <select
          multiple={multiple}
          className={cn(
            // Reserve pr-9 on single selects so long option labels never overlap the chevron icon
            "border-input bg-background text-foreground focus-visible:ring-primary flex h-10 w-full appearance-none rounded-md border py-2 pl-3 text-sm focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
            multiple ? "h-auto pr-3" : "pr-9",
            className,
          )}
          ref={ref}
          {...props}
        >
          {children}
        </select>
        {!multiple && (
          /* Vertically center chevron dynamically so custom select heights remain aligned */
          <ChevronDown
            aria-hidden="true"
            className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 opacity-70"
          />
        )}
      </div>
    );
  },
);
Select.displayName = "Select";
