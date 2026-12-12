import angleGrinder from '../../assets/angle-grinder.webp';
import circularSaw from '../../assets/circular-saw.webp';
import diy from '../../assets/diy.webp';
import drill from '../../assets/drill.webp';
import garden from '../../assets/garden.webp';
import hammer from '../../assets/hammer.webp';
import handSaw from '../../assets/hand-saw.webp';
import logo from '../../assets/logo.webp';
import logoKritool from '../../assets/logoKritool.webp?no-inline';
import measuringTape from '../../assets/measuring-tape.webp';
import orbitalSander from '../../assets/orbital-sander.webp';
import outils from '../../assets/outils.webp';
import pliers from '../../assets/pliers.webp';
import repair from '../../assets/repair.webp';
import screwdriverFlathead from '../../assets/screwdriver-flathead.webp';
import screwdriverPhillips from '../../assets/screwdriver-phillips.webp';
import spiritLevel from '../../assets/spirit-level.webp';
import workshop from '../../assets/workshop.webp';
import wrench from '../../assets/wrench.webp';
import favoriteDrill from '../../assets/favorites/drill.webp?no-inline';
import favoriteCircularSaw from '../../assets/favorites/circular-saw.webp?no-inline';
import favoriteAngleGrinder from '../../assets/favorites/angle-grinder.webp?no-inline';
import favoriteGarden from '../../assets/favorites/garden.webp?no-inline';
import favoriteOrbitalSander from '../../assets/favorites/orbital-sander.webp?no-inline';
import favoriteSpiritLevel from '../../assets/favorites/spirit-level.webp?no-inline';

export type Language = 'fr' | 'en' | 'ar';
export type Copy = readonly [string, string, string];
export type Category = 'diy' | 'repair' | 'garden';

export const localize = (value: Copy, lang: Language) => value[{ fr: 0, en: 1, ar: 2 }[lang]];

const assets: Record<string, string> = {
  'angle-grinder': angleGrinder,
  'circular-saw': circularSaw,
  diy,
  drill,
  garden,
  hammer,
  'hand-saw': handSaw,
  logo,
  logoKritool,
  'measuring-tape': measuringTape,
  'orbital-sander': orbitalSander,
  outils,
  pliers,
  repair,
  'screwdriver-flathead': screwdriverFlathead,
  'screwdriver-phillips': screwdriverPhillips,
  'spirit-level': spiritLevel,
  workshop,
  wrench,
};

const favoriteAssets: Record<string, string> = {
  drill: favoriteDrill,
  'circular-saw': favoriteCircularSaw,
  'angle-grinder': favoriteAngleGrinder,
  garden: favoriteGarden,
  'orbital-sander': favoriteOrbitalSander,
  'spirit-level': favoriteSpiritLevel,
};

export const asset = (name: string) => assets[name] ?? wrench;
export const favoriteAsset = (name: string) => favoriteAssets[name] ?? asset(name);

export const categories = [
  { id: 'diy', title: ['Bricolage', 'DIY', 'الأشغال اليدوية'], detail: ['Percez, coupez et assemblez.', 'Drill, cut and assemble.', 'احفر واقطع وركّب.'] },
  { id: 'repair', title: ['Réparation', 'Repair', 'الإصلاح'], detail: ['Entretenez et réparez votre matériel.', 'Maintain and fix your equipment.', 'اعتنِ بمعداتك وأصلحها.'] },
  { id: 'garden', title: ['Jardinage', 'Gardening', 'البستنة'], detail: ['Taillez et entretenez vos espaces verts.', 'Trim and maintain your outdoor space.', 'اعتنِ بحديقتك ومساحاتك الخضراء.'] },
] as const;

export const cities = {
  tetouan: ['Tétouan', 'Tetouan', 'تطوان'],
  tanger: ['Tanger', 'Tangier', 'طنجة'],
  rabat: ['Rabat', 'Rabat', 'الرباط'],
  agadir: ['Agadir', 'Agadir', 'أكادير'],
} as const;
export type City = keyof typeof cities;

export interface Tool {
  id: string;
  name: Copy;
  brand: string;
  category: Category;
  city: City;
  price: number;
  rating: number;
  image: string;
  description: Copy;
}

export const tools: Tool[] = [
  { id: 'perceuse', name: ['Perceuse-visseuse 18 V', '18V cordless drill', 'مثقاب لاسلكي 18 فولت'], brand: 'DeWalt', category: 'diy', city: 'tetouan', price: 75, rating: 4.9, image: 'drill', description: ['Percez le bois et le métal et vissez avec précision. Batterie et chargeur inclus.', 'Drill wood and metal and drive screws precisely. Battery and charger included.', 'لثقب الخشب والمعادن وربط البراغي بدقة. البطارية والشاحن مرفقان.'] },
  { id: 'scie', name: ['Scie circulaire 165 mm', '165 mm circular saw', 'منشار دائري 165 مم'], brand: 'Makita', category: 'diy', city: 'tanger', price: 110, rating: 4.8, image: 'circular-saw', description: ['Découpez panneaux, liteaux et planches avec une profondeur de coupe réglable.', 'Cut panels and boards with adjustable cutting depth.', 'لقطع الألواح والخشب مع إمكانية ضبط عمق القطع.'] },
  { id: 'meuleuse', name: ['Meuleuse d’angle 125 mm', '125 mm angle grinder', 'جلاخة زاوية 125 مم'], brand: 'Bosch', category: 'repair', city: 'rabat', price: 85, rating: 4.9, image: 'angle-grinder', description: ['Adaptée à la découpe et à l’ébarbage du métal avec le disque approprié.', 'For cutting and deburring metal with a suitable disc.', 'لقطع المعادن وإزالة الحواف باستخدام القرص المناسب.'] },
  { id: 'taille-haie', name: ['Taille-haie sur batterie', 'Cordless hedge trimmer', 'مقص سياج لاسلكي'], brand: 'Ryobi', category: 'garden', city: 'agadir', price: 95, rating: 4.8, image: 'garden', description: ['Taillez les haies et arbustes avec un outil léger pour vos travaux extérieurs.', 'A lightweight tool for trimming hedges and shrubs.', 'أداة خفيفة لتقليم الأسيجة والشجيرات.'] },
  { id: 'ponceuse', name: ['Ponceuse orbitale 125 mm', '125 mm orbital sander', 'صنفرة مدارية 125 مم'], brand: 'DeWalt', category: 'repair', city: 'tetouan', price: 65, rating: 4.7, image: 'orbital-sander', description: ['Préparez vos surfaces en bois avant la finition ou la peinture.', 'Prepare wooden surfaces for finishing or painting.', 'لتهيئة الأسطح الخشبية قبل التشطيب أو الطلاء.'] },
  { id: 'niveau', name: ['Niveau à bulle 60 cm', '60 cm spirit level', 'ميزان استواء 60 سم'], brand: 'Stanley', category: 'diy', city: 'rabat', price: 30, rating: 4.8, image: 'spirit-level', description: ['Vérifiez l’alignement horizontal et vertical de vos installations.', 'Check the horizontal and vertical alignment of installations.', 'للتحقق من الاستواء الأفقي والعمودي.'] },
];

export const heroTools = [
  { image: 'hammer', start: [18, 21, -23], mobile: [32, 12], end: [63, 35, 0], size: 12 },
  { image: 'wrench', start: [31, 12, 66], mobile: [47, 9], end: [68, 36, 0], size: 10 },
  { image: 'pliers', start: [77, 18, 29], mobile: [63, 12], end: [75, 36, 0], size: 9 },
  { image: 'screwdriver-flathead', start: [89, 16, 53], mobile: [78, 10], end: [81, 36, 0], size: 7 },
  { image: 'screwdriver-phillips', start: [93, 33, -54], mobile: [92, 13], end: [85, 36, 0], size: 7 },
  { image: 'measuring-tape', start: [63, 10, 14], mobile: [64, 87], end: [90, 40, 0], size: 9 },
  { image: 'drill', start: [7, 38, -17], mobile: [11, 23], end: [39, 27, 0], size: 13 },
  { image: 'circular-saw', start: [90, 45, 13], mobile: [90, 25], end: [50, 26, 0], size: 12 },
  { image: 'angle-grinder', start: [12, 62, -19], mobile: [14, 80], end: [41, 46, 0], size: 14 },
  { image: 'orbital-sander', start: [91, 65, 12], mobile: [88, 80], end: [52, 45, 0], size: 10 },
  { image: 'spirit-level', start: [25, 78, -10], mobile: [36, 89], end: [55, 60, 0], size: 17 },
  { image: 'hand-saw', start: [77, 78, 8], mobile: [80, 91], end: [77, 59, 0], size: 17 },
];
