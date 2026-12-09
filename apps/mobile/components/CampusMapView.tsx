import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { ISOLI_THEME, type ReportItem } from '@isoli/shared';
import { resolveMediaUrl, SERVER_ORIGIN } from '../services/api';

const MapWebView = WebView as unknown as ComponentType<
  WebViewProps & { ref?: unknown }
>;

export interface MapCoordinate {
  latitude: number;
  longitude: number;
}

export interface HandoverPin {
  id: string;
  name: string;
  description: string | null;
  imageUrl?: string | null;
  latitude: number | null;
  longitude: number | null;
}

interface CampusMapViewProps {
  mode: 'browse' | 'pick';
  tileUrl: string;
  center: MapCoordinate;
  reports?: ReportItem[];
  handoverLocations?: HandoverPin[];
  userLocation?: MapCoordinate | null;
  routeTarget?: MapCoordinate | null;
  selectedReportId?: string | null;
  selectedCoordinate?: MapCoordinate;
  onSelectReport?: (report: ReportItem) => void;
  onSelectHandoverLocation?: (loc: HandoverPin) => void;
  onPickCoordinate?: (coord: MapCoordinate) => void;
}

function buildMapLibreHtml(
  mode: 'browse' | 'pick',
  tileUrl: string,
  center: MapCoordinate,
  reports: ReportItem[],
  handoverLocations: HandoverPin[],
  selectedReportId?: string | null,
  selectedCoordinate?: MapCoordinate
): string {
  const serializedReports = JSON.stringify(
    reports.map((r) => ({
      id: r.id,
      type: r.type,
      itemName: r.itemName,
      locationName: r.locationName,
      photoUrl: resolveMediaUrl(r.photoUrl),
      latitude: r.latitude,
      longitude: r.longitude,
    }))
  );
  const serializedHandovers = JSON.stringify(
    handoverLocations
      .filter((h) => h.latitude !== null && h.longitude !== null)
      .map((h) => ({
        ...h,
        imageUrl: resolveMediaUrl(h.imageUrl ?? null),
      }))
  );
  const serializedCenter = JSON.stringify([center.longitude, center.latitude]);
  const serializedSelected = selectedCoordinate
    ? JSON.stringify([selectedCoordinate.longitude, selectedCoordinate.latitude])
    : 'null';

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #e8eef3; font-family: system-ui, sans-serif; }
    .maplibregl-ctrl-bottom-right { bottom: 96px !important; right: 12px !important; }
    .maplibregl-ctrl-bottom-left { bottom: 96px !important; left: 12px !important; }
    .pin-badge {
      display: flex; align-items: center; justify-content: center;
      width: 30px; height: 30px; border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      border: 2.5px solid #ffffff;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.32);
      cursor: pointer;
      transition: transform 0.18s ease;
    }
    .pin-badge-inner {
      width: 10px; height: 10px; border-radius: 50%;
      background: #ffffff;
      transform: rotate(45deg);
    }
    .pin-lost { background: ${ISOLI_THEME.colors.danger}; }
    .pin-found { background: ${ISOLI_THEME.colors.primary}; }
    .pin-selected { transform: rotate(-45deg) scale(1.22); box-shadow: 0 0 0 5px rgba(15, 107, 62, 0.25), 0 6px 14px rgba(15, 23, 42, 0.35); }
    .pin-photo-wrap {
      width: 40px; height: 40px; border-radius: 50%;
      padding: 2.5px;
      background: #ffffff;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.32);
      cursor: pointer;
      transition: transform 0.18s ease;
    }
    .pin-photo-lost { border: 2.5px solid ${ISOLI_THEME.colors.danger}; }
    .pin-photo-found { border: 2.5px solid ${ISOLI_THEME.colors.primary}; }
    .pin-photo-selected { transform: scale(1.18); box-shadow: 0 0 0 5px rgba(15, 107, 62, 0.24), 0 6px 14px rgba(15, 23, 42, 0.35); }
    .pin-photo-img {
      width: 100%; height: 100%; border-radius: 50%;
      object-fit: cover; display: block;
    }
    .pin-handover {
      width: 26px; height: 26px; border-radius: 8px;
      background: ${ISOLI_THEME.colors.accent};
      border: 2px solid #ffffff;
      color: #ffffff; font-size: 12px; font-weight: 800;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 3px 8px rgba(15, 23, 42, 0.28);
      cursor: pointer;
    }
    .pin-handover-photo {
      width: 36px; height: 36px; border-radius: 10px;
      border: 2.5px solid ${ISOLI_THEME.colors.accent};
      background: #ffffff;
      overflow: hidden;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.3);
      cursor: pointer;
    }
    .pin-handover-photo img {
      width: 100%; height: 100%; object-fit: cover; display: block;
    }
    .pin-user {
      width: 16px; height: 16px; border-radius: 50%;
      background: #2563EB;
      border: 3px solid #ffffff;
      box-shadow: 0 0 0 6px rgba(37, 99, 235, 0.25);
    }
    .pin-picker {
      width: 28px; height: 28px; border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      background: ${ISOLI_THEME.colors.accent};
      border: 3px solid #ffffff;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.35);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const mode = ${JSON.stringify(mode)};
    const reports = ${serializedReports};
    const handovers = ${serializedHandovers};
    const initialCenter = ${serializedCenter};
    const selectedReportId = ${JSON.stringify(selectedReportId || null)};
    let selectedCoord = ${serializedSelected};
    let userMarker = null;

    const map = new maplibregl.Map({
      container: 'map',
      center: initialCenter,
      zoom: 16,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: [${JSON.stringify(tileUrl)}],
            tileSize: 256,
            attribution: '&copy; OpenStreetMap'
          }
        },
        layers: [{ id: 'osm-tiles', type: 'raster', source: 'osm' }]
      }
    });

    map.on('load', () => {
      if (mode === 'browse') {
        map.addSource('route-line', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] }
        });
        map.addLayer({
          id: 'route-glow',
          type: 'line',
          source: 'route-line',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#38BDF8',
            'line-width': 13,
            'line-opacity': 0.35,
            'line-blur': 4
          }
        });
        map.addLayer({
          id: 'route-casing',
          type: 'line',
          source: 'route-line',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#FFFFFF',
            'line-width': 8,
            'line-opacity': 0.95
          }
        });
        map.addLayer({
          id: 'route-core',
          type: 'line',
          source: 'route-line',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#2563EB',
            'line-width': 5,
            'line-opacity': 1
          }
        });
      }
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapReady' }));
    });

    window.updateUserLocation = function(lat, lng) {
      if (!userMarker) {
        const el = document.createElement('div');
        el.className = 'pin-user';
        userMarker = new maplibregl.Marker({ element: el })
          .setLngLat([lng, lat])
          .addTo(map);
      } else {
        userMarker.setLngLat([lng, lat]);
      }
    };

    window.setRouteGeoJson = function(coords) {
      const src = map.getSource('route-line');
      if (!src) return;
      if (!coords || coords.length < 2) {
        src.setData({ type: 'FeatureCollection', features: [] });
        return;
      }
      src.setData({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: coords }
      });
    };

    if (mode === 'browse') {
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

      handovers.forEach((loc) => {
        const el = document.createElement('div');
        el.id = 'handover-pin-' + loc.id;
        if (loc.imageUrl) {
          el.className = 'pin-handover-photo';
          const img = document.createElement('img');
          img.src = loc.imageUrl;
          img.alt = loc.name;
          img.onerror = () => {
            el.className = 'pin-handover';
            el.innerHTML = 'H';
          };
          el.appendChild(img);
        } else {
          el.className = 'pin-handover';
          el.textContent = 'H';
        }
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          map.flyTo({ center: [loc.longitude, loc.latitude], zoom: 17, duration: 450 });
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'selectHandover', id: loc.id }));
        });
        new maplibregl.Marker({ element: el })
          .setLngLat([loc.longitude, loc.latitude])
          .addTo(map);
      });

      reports.forEach((rep) => {
        const isSel = selectedReportId && rep.id === selectedReportId;
        const el = document.createElement('div');
        el.id = 'report-pin-' + rep.id;
        if (rep.photoUrl) {
          el.className = 'pin-photo-wrap ' + (rep.type === 'LOST' ? 'pin-photo-lost' : 'pin-photo-found') + (isSel ? ' pin-photo-selected' : '');
          const img = document.createElement('img');
          img.className = 'pin-photo-img';
          img.src = rep.photoUrl;
          img.alt = rep.itemName;
          img.onerror = () => {
            el.className = 'pin-badge ' + (rep.type === 'LOST' ? 'pin-lost' : 'pin-found') + (isSel ? ' pin-selected' : '');
            el.innerHTML = '<div class="pin-badge-inner"></div>';
          };
          el.appendChild(img);
        } else {
          el.className = 'pin-badge ' + (rep.type === 'LOST' ? 'pin-lost' : 'pin-found') + (isSel ? ' pin-selected' : '');
          const inner = document.createElement('div');
          inner.className = 'pin-badge-inner';
          el.appendChild(inner);
        }
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          map.flyTo({ center: [rep.longitude, rep.latitude], zoom: 17, duration: 450 });
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'selectReport', id: rep.id }));
        });
        new maplibregl.Marker({ element: el, anchor: rep.photoUrl ? 'center' : 'bottom' })
          .setLngLat([rep.longitude, rep.latitude])
          .addTo(map);
      });

      window.updateMarkerDataUri = function(domId, dataUri, fallbackClass) {
        const el = document.getElementById(domId);
        if (!el || !dataUri) return;
        el.className = fallbackClass;
        el.innerHTML = '';
        const img = document.createElement('img');
        if (domId.startsWith('report-pin-')) {
          img.className = 'pin-photo-img';
        }
        img.src = dataUri;
        el.appendChild(img);
      };
    } else {
      const pinEl = document.createElement('div');
      pinEl.className = 'pin-picker';
      const pinMarker = new maplibregl.Marker({ element: pinEl, anchor: 'bottom' })
        .setLngLat(selectedCoord || initialCenter)
        .addTo(map);

      map.on('click', (e) => {
        const lngLat = [e.lngLat.lng, e.lngLat.lat];
        pinMarker.setLngLat(lngLat);
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'pickCoordinate',
          latitude: e.lngLat.lat,
          longitude: e.lngLat.lng
        }));
      });
    }
  </script>
</body>
</html>`;
}

export function CampusMapView({
  mode,
  tileUrl,
  center,
  reports = [],
  handoverLocations = [],
  userLocation,
  routeTarget,
  selectedReportId,
  selectedCoordinate,
  onSelectReport,
  onSelectHandoverLocation,
  onPickCoordinate,
}: CampusMapViewProps) {
  const [mapReady, setMapReady] = useState(false);
  const webViewRef = useRef<{ injectJavaScript: (script: string) => void } | null>(null);

  const html = useMemo(
    () =>
      buildMapLibreHtml(
        mode,
        tileUrl,
        center,
        reports,
        handoverLocations,
        selectedReportId,
        selectedCoordinate
      ),
    [
      mode,
      tileUrl,
      reports,
      handoverLocations,
      selectedReportId,
      selectedCoordinate?.latitude,
      selectedCoordinate?.longitude,
    ]
  );

  useEffect(() => {
    if (!mapReady || !userLocation) return;
    webViewRef.current?.injectJavaScript(
      `window.updateUserLocation && window.updateUserLocation(${userLocation.latitude}, ${userLocation.longitude}); true;`
    );
  }, [mapReady, userLocation]);

  useEffect(() => {
    if (!mapReady || mode !== 'browse') return;
    if (!routeTarget) {
      webViewRef.current?.injectJavaScript(
        `window.setRouteGeoJson && window.setRouteGeoJson(null); true;`
      );
      return;
    }

    const start = userLocation || center;
    let cancelled = false;

    (async () => {
      let coords: [number, number][] = [
        [start.longitude, start.latitude],
        [routeTarget.longitude, routeTarget.latitude],
      ];

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const url = `https://router.project-osrm.org/route/v1/foot/${start.longitude},${start.latitude};${routeTarget.longitude},${routeTarget.latitude}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          const osrmCoords = data?.routes?.[0]?.geometry?.coordinates;
          if (Array.isArray(osrmCoords) && osrmCoords.length >= 2) {
            coords = osrmCoords;
          }
        }
      } catch {
        // Fallback to direct glowing bearing line
      }

      if (!cancelled) {
        webViewRef.current?.injectJavaScript(
          `window.setRouteGeoJson && window.setRouteGeoJson(${JSON.stringify(coords)}); true;`
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [center, mapReady, mode, routeTarget, userLocation]);

  useEffect(() => {
    if (!mapReady || mode !== 'browse') return;
    let cancelled = false;

    async function loadAsDataUri(url: string): Promise<string | null> {
      try {
        const res = await fetch(url, {
          headers: {
            'X-Pinggy-No-Screen': 'true',
            'ngrok-skip-browser-warning': 'true',
          },
        });
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob.type.startsWith('image/')) return null;
        return await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
      } catch {
        return null;
      }
    }

    (async () => {
      for (const rep of reports) {
        if (cancelled) return;
        const url = resolveMediaUrl(rep.photoUrl);
        if (!url) continue;
        const dataUri = await loadAsDataUri(url);
        if (dataUri && !cancelled) {
          const cls =
            'pin-photo-wrap ' +
            (rep.type === 'LOST' ? 'pin-photo-lost' : 'pin-photo-found') +
            (selectedReportId === rep.id ? ' pin-photo-selected' : '');
          webViewRef.current?.injectJavaScript(
            `window.updateMarkerDataUri && window.updateMarkerDataUri(${JSON.stringify(`report-pin-${rep.id}`)}, ${JSON.stringify(dataUri)}, ${JSON.stringify(cls)}); true;`
          );
        }
      }

      for (const loc of handoverLocations) {
        if (cancelled) return;
        const url = resolveMediaUrl(loc.imageUrl ?? null);
        if (!url) continue;
        const dataUri = await loadAsDataUri(url);
        if (dataUri && !cancelled) {
          webViewRef.current?.injectJavaScript(
            `window.updateMarkerDataUri && window.updateMarkerDataUri(${JSON.stringify(`handover-pin-${loc.id}`)}, ${JSON.stringify(dataUri)}, "pin-handover-photo"); true;`
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [handoverLocations, mapReady, mode, reports, selectedReportId]);

  function handleWebViewMessage(event: WebViewMessageEvent) {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'mapReady') {
        setMapReady(true);
      } else if (msg.type === 'selectReport' && onSelectReport) {
        const found = reports.find((r) => r.id === msg.id);
        if (found) onSelectReport(found);
      } else if (msg.type === 'selectHandover' && onSelectHandoverLocation) {
        const loc = handoverLocations.find((h) => h.id === msg.id);
        if (loc) onSelectHandoverLocation(loc);
      } else if (msg.type === 'pickCoordinate' && onPickCoordinate) {
        onPickCoordinate({ latitude: msg.latitude, longitude: msg.longitude });
      }
    } catch {
      // ignore malformed bridge message
    }
  }

  return (
    <View style={styles.container}>
      <MapWebView
        ref={webViewRef as never}
        originWhitelist={['*']}
        source={{ html, baseUrl: SERVER_ORIGIN }}
        onMessage={handleWebViewMessage}
        onLoadEnd={() => setMapReady(true)}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        style={styles.webview}
      />
      {!mapReady && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={ISOLI_THEME.colors.primary} />
          <Text style={styles.loadingText}>Loading Campus Map...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#E8EEF3',
  },
  webview: {
    flex: 1,
    backgroundColor: '#E8EEF3',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#EEF3F7',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
  },
});
