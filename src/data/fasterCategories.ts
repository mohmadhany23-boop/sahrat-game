export interface FasterCategory {
  id: string;
  name: string;
  examplesHint: string;
}

export const FASTER_CATEGORIES: FasterCategory[] = [
  { id: 'fruits', name: 'الفواكه', examplesHint: 'مثل: تفاح، مانجا، برتقال' },
  { id: 'actors', name: 'الممثلين', examplesHint: 'مثل: عادل إمام، أحمد حلمي، منى زكي' },
  { id: 'inanimate', name: 'الجمادات', examplesHint: 'مثل: قلم، كرسي، مفتاح' },
  { id: 'cars', name: 'السيارات', examplesHint: 'مثل: مرسيدس، تويوتا، هيونداي' },
  { id: 'professions', name: 'المهن', examplesHint: 'مثل: مهندس، طبيب، نجار' },
  { id: 'animals', name: 'الحيوانات', examplesHint: 'مثل: أسد، غزال، نسر' },
  { id: 'egyptian_food', name: 'الأكلات المصرية', examplesHint: 'مثل: كشري، ملوخية، حواوشي' },
  { id: 'celebrities', name: 'المشاهير', examplesHint: 'مثل: محمد صلاح، عمرو دياب، مجدي يعقوب' },
  { id: 'clothes', name: 'الملابس', examplesHint: 'مثل: قميص، جلابية، جاكيت' },
  { id: 'places', name: 'الأماكن والمعالم', examplesHint: 'مثل: إسكندرية، المعادي، الأهرامات' },
  { id: 'countries', name: 'الدول والعواصم', examplesHint: 'مثل: مصر، المغرب، اليابان' },
  { id: 'sports', name: 'الرياضة والأندية', examplesHint: 'مثل: كرة قدم، سباحة، الأهلي' },
  { id: 'household', name: 'أدوات المنزل', examplesHint: 'مثل: ثلاجة، كنكة، مروحة' },
  { id: 'movies_series', name: 'أفلام ومسلسلات', examplesHint: 'مثل: عسل أسود، الكبير أوي، الناظر' },
  { id: 'singers_songs', name: 'مطربون وأغاني', examplesHint: 'مثل: أم كلثوم، حماقي، تملي معاك' },
  { id: 'apps_tech', name: 'تطبيقات ومواقع', examplesHint: 'مثل: واتساب، تيك توك، يوتيوب' },
  { id: 'egyptian_districts', name: 'أحياء ومناطق مصرية', examplesHint: 'مثل: شبرا، الزمالك، مدينة نصر' },
  { id: 'kitchen_items', name: 'في المطبخ', examplesHint: 'مثل: حلة، شوكة، بهارات' },
  { id: 'cartoons', name: 'شخصيات الكرتون والأنمي', examplesHint: 'مثل: بكار، سبونج بوب، ناروتو' },
  { id: 'drinks_sweets', name: 'مشروبات وحلويات', examplesHint: 'مثل: سحلب، كنافة، عصير قصب' },
  { id: 'sea_birds', name: 'طيور وكائنات بحرية', examplesHint: 'مثل: صقر، دولفين، جمبري' },
  { id: 'school_office', name: 'أدوات المدرسة والمكتب', examplesHint: 'مثل: مسطرة، كراسة، دباسة' },
  { id: 'travel_sea', name: 'حاجات في السفر والبحر', examplesHint: 'مثل: شنطة، مايوه، جواز سفر' },
  { id: 'boys_girls_names', name: 'أسماء أولاد وبنات', examplesHint: 'مثل: سارة، يوسف، ملك' },
];

// Full Arabic alphabet letters suitable for fast word association
export const ARABIC_LETTERS: string[] = [
  'أ', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر',
  'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف',
  'ق', 'ك', 'ل', 'م', 'ن', 'هـ', 'و', 'ي',
];
