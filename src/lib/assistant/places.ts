// Libyan places the voice assistant may attach a field report to.
// Every point is checked against the bundled Libya polygon in places.test.ts.
export interface Place {
  name: string;
  ar: string;
  lat: number;
  lng: number;
}

export const libyanPlaces: Place[] = [
  { name: "Tripoli", ar: "طرابلس", lat: 32.8872, lng: 13.1913 },
  { name: "Benghazi", ar: "بنغازي", lat: 32.1194, lng: 20.0868 },
  { name: "Misrata", ar: "مصراتة", lat: 32.3754, lng: 15.0925 },
  { name: "Sabha", ar: "سبها", lat: 27.0377, lng: 14.4283 },
  { name: "Derna", ar: "درنة", lat: 32.767, lng: 22.6367 },
  { name: "Zawiya", ar: "الزاوية", lat: 32.7571, lng: 12.7276 },
  { name: "Sirte", ar: "سرت", lat: 31.2089, lng: 16.5887 },
  { name: "Tobruk", ar: "طبرق", lat: 32.0836, lng: 23.9764 },
  { name: "Kufra", ar: "الكفرة", lat: 24.1717, lng: 23.3139 },
  { name: "Bayda", ar: "البيضاء", lat: 32.7627, lng: 21.7551 },
  { name: "Ajdabiya", ar: "إجدابيا", lat: 30.7554, lng: 20.2263 },
  { name: "Zliten", ar: "زليتن", lat: 32.4674, lng: 14.5687 },
  { name: "Khoms", ar: "الخمس", lat: 32.6486, lng: 14.2619 },
  { name: "Gharyan", ar: "غريان", lat: 32.1722, lng: 13.0203 },
  { name: "Ubari", ar: "أوباري", lat: 26.5903, lng: 12.7751 },
  { name: "Murzuq", ar: "مرزق", lat: 25.9155, lng: 13.9184 },
  { name: "Al Marj", ar: "المرج", lat: 32.4935, lng: 20.8296 },
  { name: "Bani Walid", ar: "بني وليد", lat: 31.7566, lng: 13.9942 },
  { name: "Hun", ar: "هون", lat: 29.1268, lng: 15.9477 },
];

export const placeNames = libyanPlaces.map((p) => p.name) as [string, ...string[]];

export function findPlace(name: string): Place | undefined {
  const n = name.trim().toLowerCase();
  return libyanPlaces.find((p) => p.name.toLowerCase() === n || p.ar === name.trim());
}
