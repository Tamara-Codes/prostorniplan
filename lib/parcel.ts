/**
 * Client-safe parcel types and helpers.
 *
 * Keep this file free of Node-only imports (fs, path, etc.) so it can be
 * imported from "use client" components. Server-only code lives in wfs.ts.
 */

import type { Feature, Polygon } from "geojson";

export type ParcelProperties = {
  ko: string;
  broj: string;
  area: number | null;
  reference: string;
};

export type ParcelFeature = Feature<Polygon, ParcelProperties>;

export function centroidOf(feature: Feature<Polygon>): [number, number] {
  const ring = feature.geometry.coordinates[0];
  let sumLat = 0;
  let sumLng = 0;
  for (const [lng, lat] of ring) {
    sumLat += lat;
    sumLng += lng;
  }
  const n = ring.length;
  return [sumLat / n, sumLng / n];
}

export const DEFAULT_CENTER: [number, number] = [45.3271, 14.4422]; // Rijeka centar
