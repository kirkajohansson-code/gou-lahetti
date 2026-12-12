export type VenueType =
  | "restaurant"
  | "cafe"
  | "bakery"
  | "grocery"
  | "pharmacy"
  | "fast_food"
  | "beauty"
  | "pets"
  | "electronics"
  | "toys"
  | "home"
  | "flowers"
  | "fashion";

export type VatRate = 13.5 | 25.5 | 14.0 | 10.0;

export interface CourierProfile {
  id: string;
  fullName: string;
  businessId: string; // Y-tunnus, e.g. 3124567-8
  vatRegistered: boolean; // true = ALV 25.5%, false = ALV 0% (alle 20 000 € pienyrittäjä)
  vehicle: "bike" | "scooter" | "car";
  city: string;
}

export type DietaryTag = "G" | "L" | "M" | "V" | "VEG" | "PÄHKINÄTÖN";

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface OpeningHourEntry {
  day: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
  open: string;
  close: string;
  closed: boolean;
}

export interface OptionChoice {
  id: string;
  nameFi: string;
  nameEn: string;
  priceDeltaCents: number;
  isDefault: boolean;
}

export interface OptionGroup {
  id: string;
  nameFi: string;
  nameEn: string;
  minSelect: number;
  maxSelect: number;
  options: OptionChoice[];
}

export interface MenuItem {
  id: string;
  nameFi: string;
  nameEn: string;
  descriptionFi: string;
  descriptionEn: string;
  priceCents: number;
  vatRate: VatRate;
  imageSearchQuery: string;
  imageUrl?: string | null;
  dietaryTags: DietaryTag[];
  isPopular: boolean;
  isAvailable: boolean;
  optionGroups: OptionGroup[];
}

export interface MenuCategory {
  id: string;
  nameFi: string;
  nameEn: string;
  descriptionFi?: string | null;
  sortOrder: number;
  items: MenuItem[];
}

export interface Venue {
  id: string;
  slug: string;
  osmId?: string | null;
  name: string;
  venueType: VenueType;
  descriptionFi: string;
  descriptionEn: string;
  cuisines: string[];
  address: string;
  postalCode: string;
  city: string;
  coordinates: Coordinates;
  website?: string | null;
  businessId?: string | null;
  legalName?: string | null;
  logoUrl?: string | null;
  menuSource?: string | null;
  auditContradiction?: string | null;
  coverImageUrl?: string | null;
  coverImageSearchQuery?: string | null;
  rating: number;
  reviewCount: number;
  deliveryFeeCents: number;
  minOrderCents: number;
  estimatedDeliveryMin: number;
  estimatedDeliveryMax: number;
  priceRange: number;
  openingHoursRaw?: string | null;
  openingHours: OpeningHourEntry[];
  isOpen: boolean;
  categories: MenuCategory[];
  dataSource: "osm+crawl" | "osm+generated";
  updatedAt: string;
  woltStatus?: "not_on_wolt" | "wolt_and_own_site" | "wolt_only" | "unknown";
  woltCheckMethod?: string | null;
  woltUrl?: string | null;
  hasOwnOrdering?: boolean;
}

export interface SelectedOption {
  groupId: string;
  groupNameFi: string;
  choiceId: string;
  choiceNameFi: string;
  priceDeltaCents: number;
}

export interface CartItem {
  cartKey: string;
  venueId: string;
  venueName: string;
  item: MenuItem;
  quantity: number;
  selectedOptions: SelectedOption[];
  unitPriceCents: number;
}

export interface Order {
  id?: string;
  userId?: string | null;
  venueId: string;
  venueName: string;
  items: {
    itemId: string;
    nameFi: string;
    quantity: number;
    unitPriceCents: number;
    vatRate: VatRate;
    selectedOptions: SelectedOption[];
  }[];
  subtotalCents: number;
  deliveryFeeCents: number;
  serviceFeeCents: number;
  totalCents: number;
  deliveryAddress: string;
  deliveryNotes: string;
  paymentMethod: "card" | "apple_pay" | "mobilepay";
  status: "received" | "preparing" | "delivering" | "delivered";
  createdAt: string;
}
