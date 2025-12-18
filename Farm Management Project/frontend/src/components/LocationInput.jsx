import { useEffect, useRef } from 'react';
import { loadGoogleMapsPlaces } from '../lib/googleMaps';

export default function LocationInput({ label, placeholder, value, onChange, onPick }) {
  const inputRef = useRef(null);

  useEffect(() => {
    let ac; let alive = true;
    loadGoogleMapsPlaces()
      .then((google) => {
        if (!alive || !inputRef.current) return;
        const options = { fields: ['place_id', 'geometry', 'name', 'formatted_address'], types: ['geocode'] };
        ac = new google.maps.places.Autocomplete(inputRef.current, options);
        ac.addListener('place_changed', () => {
          const place = ac.getPlace();
          const loc = place?.geometry?.location;
          const lat = loc?.lat?.();
          const lng = loc?.lng?.();
          const desc = place?.formatted_address || place?.name || inputRef.current.value || '';
          onChange?.(desc);
          if (typeof lat === 'number' && typeof lng === 'number') {
            onPick?.({ address: desc, lat, lng, placeId: place.place_id || null });
          } else {
            onPick?.({ address: desc, lat: undefined, lng: undefined, placeId: place.place_id || null });
          }
        });
      })
      .catch((e) => {
        console.error('Failed to load Google Maps Places API:', e);
      });
    return () => { alive = false; if (ac) ac.unbindAll?.(); };
  }, [onChange, onPick]);

  return (
    <div className="field">
      {label && <label>{label}</label>}
      <input
        ref={inputRef}
        className="input"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
      />
      {/* Intentionally hide autocomplete warning; fallback is silent */}
    </div>
  );
}
