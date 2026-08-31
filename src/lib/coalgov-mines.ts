export type PriorityLevel = "low" | "watch" | "critical";

export type MapMine = {
  id: string;
  name: string;
  district: string;
  state: string;
  operator: string;
  lat: number;
  lng: number;
  /** Dispatch priority score 0-100 — how urgently inspector attention is needed. */
  priority: number;
};

/** 12 coal mines at real coalfield locations across the eastern/central belt. */
export const MAP_MINES: MapMine[] = [
  {
    id: "JH-JHR-01",
    name: "Jharia Deep Seam Colliery",
    district: "Dhanbad",
    state: "Jharkhand",
    operator: "Bharat Coking Coal Ltd",
    lat: 23.7402,
    lng: 86.4166,
    priority: 88,
  },
  {
    id: "JH-BOK-02",
    name: "Bokaro West Opencast",
    district: "Bokaro",
    state: "Jharkhand",
    operator: "Central Coalfields Ltd",
    lat: 23.7869,
    lng: 85.9560,
    priority: 41,
  },
  {
    id: "JH-RAM-03",
    name: "Ramgarh Rajrappa Block",
    district: "Ramgarh",
    state: "Jharkhand",
    operator: "Central Coalfields Ltd",
    lat: 23.6307,
    lng: 85.5155,
    priority: 72,
  },
  {
    id: "OD-TAL-04",
    name: "Talcher Bharatpur Expansion",
    district: "Angul",
    state: "Odisha",
    operator: "Mahanadi Coalfields Ltd",
    lat: 20.9490,
    lng: 85.2330,
    priority: 66,
  },
  {
    id: "OD-IB-05",
    name: "Ib Valley Lakhanpur Pit",
    district: "Jharsuguda",
    state: "Odisha",
    operator: "Mahanadi Coalfields Ltd",
    lat: 21.8560,
    lng: 83.9060,
    priority: 34,
  },
  {
    id: "OD-SUN-06",
    name: "Sundargarh Hemgir Colliery",
    district: "Sundargarh",
    state: "Odisha",
    operator: "Mahanadi Coalfields Ltd",
    lat: 21.9200,
    lng: 83.7500,
    priority: 22,
  },
  {
    id: "CG-KOR-07",
    name: "Korba Gevra North Block",
    district: "Korba",
    state: "Chhattisgarh",
    operator: "South Eastern Coalfields Ltd",
    lat: 22.3595,
    lng: 82.7501,
    priority: 79,
  },
  {
    id: "CG-RAI-08",
    name: "Raigarh Mand Basin Mine",
    district: "Raigarh",
    state: "Chhattisgarh",
    operator: "South Eastern Coalfields Ltd",
    lat: 21.8974,
    lng: 83.3950,
    priority: 52,
  },
  {
    id: "CG-SUR-09",
    name: "Surguja Bishrampur Seam",
    district: "Surajpur",
    state: "Chhattisgarh",
    operator: "South Eastern Coalfields Ltd",
    lat: 23.1970,
    lng: 82.9260,
    priority: 27,
  },
  {
    id: "MP-SIN-10",
    name: "Singrauli Jayant Opencast",
    district: "Singrauli",
    state: "Madhya Pradesh",
    operator: "Northern Coalfields Ltd",
    lat: 24.1002,
    lng: 82.6688,
    priority: 91,
  },
  {
    id: "MP-CHH-11",
    name: "Pench Kanhan Underground",
    district: "Chhindwara",
    state: "Madhya Pradesh",
    operator: "Western Coalfields Ltd",
    lat: 22.0574,
    lng: 78.9382,
    priority: 45,
  },
  {
    id: "WB-RAN-12",
    name: "Raniganj Kunustoria Colliery",
    district: "Paschim Bardhaman",
    state: "West Bengal",
    operator: "Eastern Coalfields Ltd",
    lat: 23.6167,
    lng: 87.1167,
    priority: 18,
  },
];

export function priorityLevel(score: number): PriorityLevel {
  if (score > 65) return "critical";
  if (score >= 30) return "watch";
  return "low";
}

export const PRIORITY_HEX: Record<PriorityLevel, string> = {
  low: "#4CAF6D",
  watch: "#F2A93B",
  critical: "#FF7B63",
};

export const PRIORITY_LABEL: Record<PriorityLevel, string> = {
  low: "Routine",
  watch: "Watchlist",
  critical: "Dispatch now",
};

/** Marker radius in px, scaled by priority. */
export function priorityRadius(score: number): number {
  return 7 + (score / 100) * 13;
}
