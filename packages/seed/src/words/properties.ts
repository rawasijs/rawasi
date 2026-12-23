/**
 * What is sold and let, and its name in English: its space in square metres, its rooms, and what a metre of it sells for in
 * riyals, each from and to. No rooms: land, a shop.
 */
export const PROPERTIES: readonly (readonly [
  kind: string,
  kindEn: string,
  area: readonly [from: number, to: number],
  rooms: readonly [from: number, to: number],
  metre: readonly [from: number, to: number],
])[] = [
  ['شقة', 'Apartment', [90, 220], [2, 5], [3500, 7500]],
  ['فيلا', 'Villa', [250, 600], [4, 8], [4000, 9000]],
  ['دور', 'Floor', [180, 350], [3, 6], [3500, 7000]],
  ['دوبلكس', 'Duplex', [220, 380], [4, 6], [4000, 8000]],
  ['استوديو', 'Studio', [35, 65], [1, 1], [4000, 8000]],
  ['عمارة', 'Building', [400, 1200], [12, 36], [3500, 7500]],
  ['مكتب', 'Office', [40, 300], [1, 6], [5000, 11_000]],
  ['محل', 'Shop', [30, 200], [0, 0], [5000, 12_000]],
  ['مستودع', 'Warehouse', [300, 2000], [0, 0], [1200, 3000]],
  ['استراحة', 'Rest House', [400, 1500], [2, 4], [1200, 3500]],
  ['أرض', 'Land', [300, 1200], [0, 0], [1500, 6000]],
];
