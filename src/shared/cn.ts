import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Preserve Tailwind v3 bg-gradient-to-* utilities alongside bg-<color> while supporting Tailwind v4
const customTwMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "bg-image": [{ "bg-gradient-to": ["t", "tr", "r", "br", "b", "bl", "l", "tl"] }],
    },
  },
});

/** Merge Tailwind CSS classes with conflict resolution across Tailwind v3 and v4 consumers. */
export function cn(...inputs: ClassValue[]) {
  return customTwMerge(clsx(inputs));
}
