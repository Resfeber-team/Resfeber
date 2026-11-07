"use client";

import { Chip } from "@/components/ui/chip";
import { CATEGORIES, CATEGORY_META } from "@/lib/constants";
import type { MarkerCategory } from "@/types/db";

export function CategoryPicker({ value, onChange }: { value: MarkerCategory; onChange: (c: MarkerCategory) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {CATEGORIES.map((c) => (
        <Chip key={c} selected={value === c} color={CATEGORY_META[c].color} onClick={() => onChange(c)}>
          {(() => {
            const Icon = CATEGORY_META[c].icon;
            return <Icon weight={value === c ? "fill" : "duotone"} style={value === c ? undefined : { color: CATEGORY_META[c].color }} />;
          })()}
          {CATEGORY_META[c].label}
        </Chip>
      ))}
    </div>
  );
}
