import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import {
  INDIA_CENTER,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  configureLeafletIcons,
  isValidMapCoordinate,
} from '../../utils/leafletSetup';

function AdminPinPickerMap({ latitude, longitude, onSelectCoordinates }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const onSelectRef = useRef(onSelectCoordinates);
  const [isUnavailable, setIsUnavailable] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectCoordinates;
  }, [onSelectCoordinates]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return undefined;

    let map;
    try {
      configureLeafletIcons();
      map = L.map(container, {
        center: INDIA_CENTER,
        zoom: 4,
        zoomControl: true,
      });

      const tileLayer = L.tileLayer(OSM_TILE_URL, {
        maxZoom: 19,
        attribution: OSM_ATTRIBUTION,
      });
      tileLayer.on('tileerror', () => {
        setIsUnavailable(true);
      });
      tileLayer.addTo(map);

      map.on('click', (event) => {
        const nextLat = Number(event.latlng.lat.toFixed(6));
        const nextLng = Number(event.latlng.lng.toFixed(6));
        onSelectRef.current?.(nextLat, nextLng);
      });

      mapInstanceRef.current = map;
    } catch {
      queueMicrotask(() => setIsUnavailable(true));
    }

    const resizeTimer = setTimeout(() => {
      mapInstanceRef.current?.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      markerRef.current = null;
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
    if (!map) return;

    if (!isValidMapCoordinate(latitude, longitude)) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onSelectRef.current?.(
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6))
        );
      });
      markerRef.current = marker;
    }

    map.setView([lat, lng], Math.max(map.getZoom(), 13));
  }, [latitude, longitude]);

  return (
    <div className="admin-map-box">
      <div
        ref={mapContainerRef}
        className="admin-map-element"
        role="region"
        aria-label="Admin location coordinate picker map"
      />
      {isUnavailable && (
        <div className="map-fallback-banner" role="status">
          Map display unavailable. Manual coordinate inputs below remain fully
          functional.
        </div>
      )}
    </div>
  );
}

export default AdminPinPickerMap;
