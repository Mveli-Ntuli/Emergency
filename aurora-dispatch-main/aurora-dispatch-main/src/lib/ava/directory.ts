import type { AvaCategory } from "@/lib/ava/auth";

export type HotelBrand = {
  id: string;
  name: string;
  tagline: string;
  branches: string[];
};

export const HOTEL_BRANDS: HotelBrand[] = [
  {
    id: "town-lodge",
    name: "Town Lodge",
    tagline: "Business-friendly city stays",
    branches: ["Gqeberha Boardwalk", "Cape Town Waterfront", "Rosebank Sandton", "Umhlanga Ridge"],
  },
  {
    id: "city-lodge",
    name: "City Lodge Hotels",
    tagline: "Metropolitan comfort",
    branches: ["OR Tambo Airport", "V&A Waterfront", "Bloemfontein CBD", "Pretoria Hatfield"],
  },
  {
    id: "boutique",
    name: "Boutique Guest Houses",
    tagline: "Curated independent stays",
    branches: ["Camps Bay Retreat", "Franschhoek Manor", "Ballito Cove", "Clarens Highlands"],
  },
];

export const CATEGORY_META: Record<AvaCategory, { label: string; emoji: string; sisterText: string }> = {
  hotel: {
    label: "Hotels & Lodges",
    emoji: "🏨",
    sisterText:
      "Direct room service & maintenance requests for Town Lodge, City Lodge, and boutique stays.",
  },
  restaurant: {
    label: "Restaurants & Dining",
    emoji: "🍽️",
    sisterText: "Live interactive ordering, table requests, and waiter messaging.",
  },
  landlord: {
    label: "Landlord & Property",
    emoji: "🏠",
    sisterText: "Instant tenant issue tracking and maintenance dockets.",
  },
};
