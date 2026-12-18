"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, GeoJSON, useMap } from "react-leaflet";
import type { Feature, Polygon } from "geojson";
import { useEffect, useMemo } from "react";
// @ts-expect-error esri-leaflet v3 ships its own types but they aren't picked up cleanly
import * as esri from "esri-leaflet";
import {
  GUP_IMAGE_SERVER,
  GUP_LAYERS,
  type GupLayerId,
  type GupLayerState,
} from "@/lib/map-layers";

/**
 * react-leaflet's MapContainer treats `center`/`zoom` as initial-only.
 * When the parent re-renders with a different parcel, the map keeps its
 * old view. This child hook syncs the map view to the latest center/zoom
 * on every change without remounting, and also tells Leaflet to recompute
 * its size in case the container was resized (e.g. the legend pushed the
 * page around) after the map was first initialized.
 */
function SyncView({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  const [lat, lng] = center;

  useEffect(() => {
    // Two RAFs let the browser finish any pending layout before we measure.
    let cancelled = false;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        if (cancelled) return;
        safeInvalidate(map);
        safeSetView(map, [lat, lng], zoom);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
    };
  }, [map, lat, lng, zoom]);

  // Listen for container resizes so the map stays in sync if the legend
  // below it grows/shrinks or the window changes size. The observer fires
  // an initial callback on observe(); we defer the actual invalidateSize
  // to a RAF and guard against teardown so a stale map (HMR / unmount)
  // doesn't crash by walking removed panes.
  useEffect(() => {
    const container = map.getContainer();
    let cancelled = false;
    let rafId: number | null = null;
    const observer = new ResizeObserver(() => {
      if (cancelled || rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (cancelled) return;
        safeInvalidate(map);
      });
    });
    observer.observe(container);
    return () => {
      cancelled = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [map]);

  return null;
}

// Leaflet's _mapPane is created during init and removed during remove().
// If invalidateSize fires in between (HMR, fast unmount), it dereferences
// a missing pane and throws `_leaflet_pos`. Bail out cleanly instead.
function safeInvalidate(map: ReturnType<typeof useMap>) {
  // Cast to any: Leaflet's internal `_mapPane` field isn't in the public types.
  const pane = (map as unknown as { _mapPane?: HTMLElement })._mapPane;
  if (!pane) return;
  try {
    map.invalidateSize({ animate: false });
  } catch {
    // map was torn down between the check and the call — ignore
  }
}

function safeSetView(
  map: ReturnType<typeof useMap>,
  latlng: [number, number],
  zoom: number
) {
  const pane = (map as unknown as { _mapPane?: HTMLElement })._mapPane;
  if (!pane) return;
  try {
    map.setView(latlng, zoom, { animate: false });
  } catch {
    // map was torn down — ignore
  }
}

type Props = {
  parcel: Feature<Polygon> | null;
  center: [number, number];
  /** Visibility + opacity per GUP raster layer. Missing entries are hidden. */
  layers: Partial<Record<GupLayerId, GupLayerState>>;
};

// Stacked outline: white halo underneath, dark navy line on top.
// The halo lifts the parcel off any zone color (especially the red
// D-zones, where a single coral line vanishes). Both layers have
// fillOpacity 0 so the GUP raster underneath stays readable.
const PARCEL_HALO_STYLE = {
  color: "#ffffff",
  weight: 7,
  opacity: 0.95,
  fillOpacity: 0,
} as const;

const PARCEL_LINE_STYLE = {
  color: "#0a1733", // navy-900
  weight: 3,
  fillOpacity: 0,
} as const;

function GupRasterOverlay({
  rasterIds,
  opacity,
  pane,
  zIndex,
}: {
  rasterIds: readonly number[];
  opacity: number;
  pane: string;
  zIndex: number;
}) {
  const map = useMap();

  // Hide the raster the instant a zoom starts and fade it back in after
  // the new image arrives. The ImageServer reissues an export request on
  // every zoomend, and the brief gap before the new image lands is what
  // reads as a flicker. A controlled hide + fade is calmer than the raw
  // swap.
  useEffect(() => {
    // Each GUP layer gets its own pane with a fixed z-index so the stacking
    // order stays the same no matter which checkbox was ticked last. Panes
    // sit between the base tiles (200) and the overlay pane (400) where the
    // parcel outline lives, so the outline is always drawn on top.
    if (!map.getPane(pane)) {
      map.createPane(pane).style.zIndex = String(zIndex);
    }
    const layer = esri.imageMapLayer({
      url: GUP_IMAGE_SERVER,
      pane,
      opacity,
      mosaicRule: {
        mosaicMethod: "esriMosaicLockRaster",
        lockRasterIds: rasterIds,
      },
      attribution: "GUP Rijeke © Zavod za prostorno uređenje PGŽ",
    });
    layer.addTo(map);

    let fadeRaf: number | null = null;
    let revealTimer: number | null = null;
    let revealed = true;

    const cancelFade = () => {
      if (fadeRaf !== null) {
        cancelAnimationFrame(fadeRaf);
        fadeRaf = null;
      }
    };

    const fadeTo = (target: number, duration = 250) => {
      cancelFade();
      const from = layer.getOpacity();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        layer.setOpacity(from + (target - from) * t);
        if (t < 1) {
          fadeRaf = requestAnimationFrame(tick);
        } else {
          fadeRaf = null;
        }
      };
      fadeRaf = requestAnimationFrame(tick);
    };

    const onZoomStart = () => {
      revealed = false;
      cancelFade();
      if (revealTimer !== null) {
        window.clearTimeout(revealTimer);
        revealTimer = null;
      }
      layer.setOpacity(0);
    };

    const reveal = () => {
      if (revealed) return;
      revealed = true;
      if (revealTimer !== null) {
        window.clearTimeout(revealTimer);
        revealTimer = null;
      }
      layer.off("load", reveal);
      fadeTo(opacity);
    };

    const onZoomEnd = () => {
      // Whichever happens first — image finished loading or 1.5s fallback —
      // triggers the fade-in. The fallback keeps the layer from staying
      // hidden if a load event is missed.
      layer.once("load", reveal);
      revealTimer = window.setTimeout(reveal, 1500);
    };

    map.on("zoomstart", onZoomStart);
    map.on("zoomend", onZoomEnd);

    return () => {
      map.off("zoomstart", onZoomStart);
      map.off("zoomend", onZoomEnd);
      layer.off("load", reveal);
      cancelFade();
      if (revealTimer !== null) window.clearTimeout(revealTimer);
      map.removeLayer(layer);
    };
  }, [map, opacity, rasterIds, pane, zIndex]);
  return null;
}

export default function ParcelMap({
  parcel,
  center,
  layers,
}: Props) {
  const parcelKey = useMemo(
    () => (parcel ? JSON.stringify(parcel.geometry.coordinates[0][0]) : "none"),
    [parcel]
  );

  // Zoom 16 shows a wider area than the natural parcel-detail zoom (18).
  // GUP zone labels are drawn once per zone polygon, not per parcel; at
  // zoom 16 the label is usually on-screen so the user can read the zone
  // code directly from the raster. User can scroll-zoom in for detail.
  const zoom = parcel ? 16 : 14;

  return (
    <MapContainer
      center={center}
      zoom={zoom}
      scrollWheelZoom
      className="h-full w-full"
      attributionControl
    >
      <SyncView center={center} zoom={zoom} />
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {GUP_LAYERS.map((def) => {
        const st = layers[def.id];
        if (!st?.visible || def.rasterIds.length === 0) return null;
        return (
          <GupRasterOverlay
            key={def.id}
            rasterIds={def.rasterIds}
            opacity={st.opacity}
            pane={`gup-${def.id}`}
            zIndex={def.zIndex}
          />
        );
      })}
      {parcel && (
        <>
          <GeoJSON
            key={`${parcelKey}-halo`}
            data={parcel}
            style={() => PARCEL_HALO_STYLE}
          />
          <GeoJSON
            key={`${parcelKey}-line`}
            data={parcel}
            style={() => PARCEL_LINE_STYLE}
          />
        </>
      )}
    </MapContainer>
  );
}
