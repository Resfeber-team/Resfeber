export type MarkerCategory = "spot" | "restaurant" | "hotel" | "subway" | "bus" | "other";

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  email: string | null;
}

export interface Trip {
  id: string;
  name: string;
  destination: string | null;
  start_date: string;
  end_date: string;
  invite_code: string;
  created_by: string | null;
  created_at: string;
  dest_lat: number | null;
  dest_lng: number | null;
  currency: string;
}

export interface TripMember {
  trip_id: string;
  user_id: string;
  role: "owner" | "member";
  joined_at: string;
  profile?: Profile | null;
}

export interface Marker {
  id: string;
  trip_id: string;
  created_by: string | null;
  name: string;
  category: MarkerCategory;
  lat: number;
  lng: number;
  place_id: string | null;
  memo: string | null;
  date_tag: string | null;
  order_index: number;
  created_at: string;
  address: string | null;
}

export interface MarkerComment {
  id: string;
  marker_id: string;
  user_id: string;
  content: string;
  created_at: string;
}

export interface Flight {
  id: string;
  trip_id: string;
  user_id: string;
  airline: string | null;
  flight_number: string;
  departure_airport: string;
  arrival_airport: string;
  departure_time: string;
  arrival_time: string;
  created_at: string;
}

export type ScheduleType = "spot" | "flight" | "checkin" | "breakfast" | "lunch" | "dinner";

export interface ScheduleItem {
  id: string;
  trip_id: string;
  date: string;
  time: string | null;
  marker_id: string | null;
  flight_id: string | null;
  title: string | null;
  type: ScheduleType;
  tabelog_url: string | null;
  tabelog_score: number | null;
  tabelog_budget: string | null;
  order_index: number;
}
