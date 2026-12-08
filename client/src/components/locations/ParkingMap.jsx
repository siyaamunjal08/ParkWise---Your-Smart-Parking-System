import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import {
  INDIA_CENTER,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  configureLeafletIcons,
  isValidMapCoordinate,
} from '../../utils/leafletSetup';

function buildPopupElement(loc) {
  const popupEl = document.createElement('div');
  popupEl.className = 'map-popup-node';

  const titleEl = document.createElement('div');
  titleEl.className = 'map-popup-title';
  titleEl.textContent = loc.name || 'Parking Facility';
  popupEl.appendChild(titleEl);

  const addressEl = document.createElement('div');
  addressEl.className = 'map-popup-address';
  addressEl.textContent = `${loc.address || ''}${loc.city ? `, ${loc.city}` : ''}`;
  popupEl.appendChild(addressEl);

  const isClosed = loc.status === 'closed';
  const statusEl = document.createElement('div');
  statusEl.className = `map-popup-status ${isClosed ? 'is-closed' : 'is-active'}`;
  statusEl.textContent = isClosed
    ? 'Closed (Temporarily Unavailable)'
    : 'Active (Available)';
  popupEl.appendChild(statusEl);

  const slotsEl = document.createElement('div');
  slotsEl.className = 'map-popup-address';
  slotsEl.textContent = `Available slots: ${loc.availableSlots ?? 0} / ${loc.totalSlots ?? 0}`;
  popupEl.appendChild(slotsEl);

  return popupEl;
}

function ParkingMap({
  locations = [],
  selectedLocationId = '',
  onSelectLocation,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const markerMapRef = useRef(new Map());
  const onSelectRef = useRef(onSelectLocation);

  const [hasTileError, setHasTileError] = useState(false);
  const [isMapUnavailable, setIsMapUnavailable] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectLocation;
  }, [onSelectLocation]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return undefined;

    const markerMap = markerMapRef.current;
    let map;
    try {
      configureLeafletIcons();
      map = L.map(container, {
        center: INDIA_CENTER,
        zoom: 5,
        zoomControl: true,
      });

      const tileLayer = L.tileLayer(OSM_TILE_URL, {
        maxZoom: 19,
        attribution: OSM_ATTRIBUTION,
      });

      tileLayer.on('tileerror', () => {
        setHasTileError(true);
      });

      tileLayer.addTo(map);
      const markersLayer = L.layerGroup().addTo(map);

      mapInstanceRef.current = map;
      markersLayerRef.current = markersLayer;
    } catch {
      queueMicrotask(() => setIsMapUnavailable(true));
    }

    return () => {
      markerMap.clear();
      markersLayerRef.current = null;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      } else if (map) {
        map.remove();
      }
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();
    markerMapRef.current.clear();

    const validBounds = [];

    for (const loc of locations) {
      if (!isValidMapCoordinate(loc.latitude, loc.longitude)) {
        continue;
      }

      const lat = Number(loc.latitude);
      const lng = Number(loc.longitude);
      validBounds.push([lat, lng]);

      const marker = L.marker([lat, lng]);
      marker.bindPopup(buildPopupElement(loc));
      marker.on('click', () => {
        onSelectRef.current?.(loc);
      });
      marker.addTo(markersLayer);
      markerMapRef.current.set(loc.id, marker);
    }

    if (validBounds.length === 1) {
      map.setView(validBounds[0], 14);
    } else if (validBounds.length > 1) {
      map.fitBounds(validBounds, { padding: [35, 35], maxZoom: 15 });
    }

    if (selectedLocationId && markerMapRef.current.has(selectedLocationId)) {
      const selectedMarker = markerMapRef.current.get(selectedLocationId);
      const latLng = selectedMarker.getLatLng();
      map.setView(latLng, Math.max(map.getZoom(), 14), { animate: true });
      selectedMarker.openPopup();
    }
  }, [locations, selectedLocationId]);

  const pinCount = locations.filter((loc) =>
    isValidMapCoordinate(loc.latitude, loc.longitude)
  ).length;

  return (
    <div className="map-wrapper">
      <div className="map-header">
        <h2 className="map-heading">Map View</h2>
        <span className="map-badge">
          {pinCount} pin{pinCount === 1 ? '' : 's'}
        </span>
      </div>
      <p className="map-caption">
        Pins represent locations on the current results page.
      </p>

      <div className="map-display-container">
        {hasTileError && (
          <div className="map-tile-notice" role="status">
            Map tiles temporarily unavailable. Facility cards and search remain
            fully active.
          </div>
        )}

        <div
          ref={mapContainerRef}
          className="leaflet-map-element"
          role="region"
          aria-label="Interactive parking locations map"
        />

        {isMapUnavailable && (
          <div className="map-overlay-fallback" role="status">
            <p>
              <strong>Map view is unavailable.</strong>
            </p>
            <p>
              Location search and details remain fully usable from the list on the
              left.
            </p>
          </div>
        )}

        {!isMapUnavailable && pinCount === 0 && (
          <div className="map-overlay-empty">
            <p>No mapped locations for the selected filters.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default ParkingMap;
