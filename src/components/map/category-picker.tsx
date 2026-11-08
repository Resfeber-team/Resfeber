"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { Chip } from "@/components/ui/chip";
import { CATEGORIES, CATEGORY_META } from "@/lib/constants";
import type { MarkerCategory } from "@/types/db";
export function CategoryPicker({ value, onChange }: {
    value: MarkerCategory;
    onChange: (c: MarkerCategory) => void;
}) {
    const translateUI = useTranslation();
    return (<div className="flex flex-wrap gap-2">
      {translateUI(CATEGORIES.map((c) => (<Chip key={c} selected={value === c} color={CATEGORY_META[c].color} onClick={() => onChange(c)}>
          {translateUI((() => {
                const Icon = CATEGORY_META[c].icon;
                return <Icon weight={value === c ? "fill" : "duotone"} style={value === c ? undefined : { color: CATEGORY_META[c].color }}/>;
            })())}
          {translateUI(CATEGORY_META[c].label)}
        </Chip>)))}
    </div>);
}
