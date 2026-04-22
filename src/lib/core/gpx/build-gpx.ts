import { buildGPX, BaseBuilder } from 'gpx-builder';
import type { Route } from './types';

const { Point, Track, Segment } = BaseBuilder.MODELS;

export function buildGpx(route: Route): string {
  const builder = new BaseBuilder();

  // Build track points
  const trackPoints = route.track.map((tp) => {
    return new Point(tp.lat, tp.lng, {
      ele: tp.ele,
    });
  });

  // Set track (single segment with all points)
  if (trackPoints.length > 0) {
    const segment = new Segment(trackPoints);
    const track = new Track([segment]);
    builder.setTracks([track]);
  } else {
    builder.setTracks([]);
  }

  // Build waypoints
  const wayPoints = route.waypoints.map((wp) => {
    return new Point(wp.lat, wp.lng, {
      name: wp.name,
      sym: wp.sym,
    });
  });

  if (wayPoints.length > 0) {
    builder.setWayPoints(wayPoints);
  }

  return buildGPX(builder.toObject());
}
