export interface TrackPoint {
  lat: number;
  lng: number;
  ele?: number;
  time?: string;
}

export interface Waypoint {
  lat: number;
  lng: number;
  name: string;
  sym?: string;
  desc?: string;
}

export interface Route {
  track: TrackPoint[];
  waypoints: Waypoint[];
}
