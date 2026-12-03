export interface BusCategorySpec {
  id: string;
  label: string;
  placeholder: string;
  isDefault: boolean;
}

export const BUS_CATEGORIES: BusCategorySpec[] = [
  { id: 'boy', label: 'ولد', placeholder: 'اسم ولد...', isDefault: true },
  { id: 'girl', label: 'بنت', placeholder: 'اسم بنت...', isDefault: true },
  { id: 'animal', label: 'حيوان', placeholder: 'اسم حيوان...', isDefault: true },
  { id: 'plant', label: 'نبات', placeholder: 'فاكهة أو خضار أو شجر...', isDefault: true },
  { id: 'inanimate', label: 'جماد', placeholder: 'شيء جامد...', isDefault: true },
  { id: 'country', label: 'بلد', placeholder: 'دولة أو مدينة...', isDefault: true },
  { id: 'profession', label: 'مهنة', placeholder: 'وظيفة أو حرفة...', isDefault: false },
  { id: 'food', label: 'أكلة', placeholder: 'أكلة أو مشروب...', isDefault: false },
  { id: 'celebrity', label: 'مشهور', placeholder: 'فنان أو رياضي...', isDefault: false },
];

export const DEFAULT_BUS_CATEGORY_IDS = BUS_CATEGORIES.filter((c) => c.isDefault).map(
  (c) => c.id
);

export function getBusCategoryLabel(id: string): string {
  return BUS_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}
