export type MarkerCategory = "spot" | "restaurant" | "hotel" | "subway" | "bus" | "other";

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  email: string | null;
  toss_id?: string | null;
  toss_bank?: string | null;
  toss_account?: string | null;
  kakaopay_code?: string | null;
  /** 토스뱅크 외화통장 받기 번호 (숫자만) */
  tossbank_fx_phone?: string | null;
  kb_fx_account?: string | null;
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
  meal_slots_enabled?: boolean;
  meal_slots?: ("breakfast" | "lunch" | "dinner")[];
  /** 날짜별 식사 슬롯 (있는 날은 기본값 대신 사용) */
  meal_slots_by_day?: Record<string, ("breakfast" | "lunch" | "dinner")[]> | null;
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
  passenger_name?: string | null;
  booking_ref?: string | null;
  seat?: string | null;
  cabin?: string | null;
  barcode_text?: string | null;
  barcode_format?: BarcodeFormat | null;
  /** 원본 JSON. 반드시 statusOf()/parseFlightStatus() 로 읽는다 */
  status_json?: unknown;
  status_checked_at?: string | null;
}

export type BarcodeFormat = "pdf417" | "aztec" | "qrcode" | "datamatrix";

export type FlightStatusEndpoint = {
  iata?: string | null;
  airport?: string | null;
  timezone?: string | null;
  terminal: string | null;
  gate: string | null;
  delay: number | null;
  /** UTC ISO */
  scheduled?: string | null;
  estimated: string | null;
  actual: string | null;
};

/** /api/flight-status 응답의 운항 상태 */
export type FlightStatus = {
  status: string;
  flight_date?: string | null;
  airline?: string | null;
  departure: FlightStatusEndpoint;
  arrival: FlightStatusEndpoint & { baggage: string | null };
};

/** flights.status_json 에 저장되는 형태 (게이트 변경 이력 포함) */
export type StoredFlightStatus = FlightStatus & {
  prev_gate?: string | null;
  gate_changed_at?: string | null;
};

export type ScheduleType = "spot" | "flight" | "checkin" | "checkout" | "flight_checkin" | "flight_arrival" | "breakfast" | "lunch" | "dinner";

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

export type ExpenseCategory = "food" | "transport" | "ticket" | "shopping" | "other";

export interface ExpenseSplit {
  expense_id: string;
  user_id: string;
  amount: number;
  settled: boolean;
  /** 비율 분배일 때의 몫 (v2) */
  weight?: number | null;
}

export type ExpenseSplitType = "equal" | "custom" | "ratio" | "itemized";

/** 영수증 항목. price 는 수량을 반영한 줄 합계 */
export interface ReceiptItem {
  name: string;
  name_ko?: string | null;
  price: number;
  qty: number;
  /** 항목별 나누기에서 이 항목을 나눠 낼 사람 */
  user_ids?: string[];
}

export interface ExpenseReceipt {
  merchant?: string | null;
  items: ReceiptItem[];
}

export interface Expense {
  id: string;
  trip_id: string;
  paid_by: string;
  amount: number;
  currency: string;
  amount_krw: number | null;
  category: ExpenseCategory;
  description: string | null;
  marker_id: string | null;
  split_type: ExpenseSplitType;
  created_at: string;
  created_by: string | null;
  /** 사용 날짜 YYYY-MM-DD (v2, 없으면 created_at 기준) */
  spent_at?: string | null;
  receipt?: ExpenseReceipt | null;
  expense_splits?: ExpenseSplit[];
}

export interface Settlement {
  id: string;
  trip_id: string;
  from_user: string;
  to_user: string;
  amount_krw: number;
  created_at: string;
}

export interface PollOption {
  id: string;
  poll_id: string;
  marker_id: string | null;
  label: string;
  created_at: string;
  poll_votes?: { user_id: string }[];
}

export interface Poll {
  id: string;
  trip_id: string;
  created_by: string;
  question: string;
  type: "single" | "multiple";
  deadline: string | null;
  closed: boolean;
  created_at: string;
  schedule_item_id: string | null;
  poll_options?: PollOption[];
}

export interface Checklist {
  id: string;
  trip_id: string;
  user_id: string | null;
  title: string;
  created_at: string;
  checklist_items?: ChecklistItem[];
}

export interface ChecklistItem {
  id: string;
  checklist_id: string;
  content: string;
  checked: boolean;
  checked_by: string | null;
  order_index: number;
}

export type TravelMode = "walk" | "transit" | "taxi";

export interface TransportLeg {
  fare?: import("@/lib/transport-fares").Fare;
  pricingVersion?: number;
  routeAvailable?: boolean;
  steps?: {mode:string;line:string|null;distanceM:number;fare:import("@/lib/transport-fares").Fare}[];
  from: { name: string; lat: number; lng: number };
  to: { name: string; lat: number; lng: number };
  mode: TravelMode;
  durationMin: number;
  distanceM: number;
  cost: number | null;
  transfers: number;
  lines: string[];
  alternatives: { mode: TravelMode; durationMin: number; cost: number | null; fare?:import("@/lib/transport-fares").Fare }[];
  estimated: boolean;
}

export interface PassComparison {
  name: string;
  price: number;
  currency: string;
  note: string;
  saving: number;
}

export interface TransportRoute {
  signature?: string;
  fareModel?: string;
  preferredMode?: TravelMode;
  pricingVersion?: number;
  unknownFares?: boolean;
  legs: TransportLeg[];
  totalDurationMin: number;
  summary: string;
  passes: PassComparison[];
}

export interface TransportSummary {
  id: string;
  trip_id: string;
  date: string;
  route_json: TransportRoute | null;
  total_cost: number | null;
  currency: string;
  created_at: string;
}

export interface MeetingPoint {
  trip_id: string;
  lat: number;
  lng: number;
  label: string | null;
  meet_at: string | null;
  created_by: string | null;
  created_at: string;
}

/** 여행방 사진 (앨범 + 마커 사진) */
export interface MarkerPhoto {
  id: string;
  marker_id: string | null;
  trip_id: string;
  user_id: string;
  path: string;
  created_at: string;
  taken_at: string | null;
  lat: number | null;
  lng: number | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  thumb_path: string | null;
}
