import type { MarkerCategory } from "@/types/db";

export function guessCategory(types: string[] | null | undefined): MarkerCategory {
  const t = new Set(types ?? []);
  if (["restaurant", "cafe", "bakery", "bar", "food", "meal_takeaway", "coffee_shop", "ramen_restaurant", "sushi_restaurant", "japanese_restaurant"].some((x) => t.has(x)))
    return "restaurant";
  if (["lodging", "hotel", "hostel", "resort_hotel", "guest_house", "motel"].some((x) => t.has(x))) return "hotel";
  if (["subway_station", "train_station", "light_rail_station", "transit_station"].some((x) => t.has(x))) return "subway";
  if (["bus_station", "bus_stop"].some((x) => t.has(x))) return "bus";
  if (["tourist_attraction", "museum", "park", "point_of_interest", "shopping_mall", "amusement_park", "art_gallery", "place_of_worship", "zoo", "aquarium"].some((x) => t.has(x)))
    return "spot";
  return "other";
}
