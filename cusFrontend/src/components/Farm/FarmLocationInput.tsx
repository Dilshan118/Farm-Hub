import { useEffect, useRef } from 'react';
import { loadGoogleMapsPlaces } from '../../lib/googleMaps';

interface LocationInputProps {
    label?: string;
    placeholder?: string;
    value?: string;
    onChange?: (val: string) => void;
    onPick?: (data: { address: string; lat?: number; lng?: number; placeId: string | null }) => void;
}

export default function FarmLocationInput({ label, placeholder, value, onChange, onPick }: LocationInputProps) {
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        let ac: google.maps.places.Autocomplete | null = null;
        let alive = true;

        loadGoogleMapsPlaces()
            .then((google) => {
                if (!alive || !inputRef.current) return;
                const options = { fields: ['place_id', 'geometry', 'name', 'formatted_address'], types: ['geocode'] };
                ac = new google.maps.places.Autocomplete(inputRef.current, options);
                ac.addListener('place_changed', () => {
                    const place = ac!.getPlace();
                    const loc = place?.geometry?.location;
                    const lat = loc?.lat?.();
                    const lng = loc?.lng?.();

                    let desc = '';
                    if (place?.formatted_address) desc = place.formatted_address;
                    else if (place?.name) desc = place.name;
                    else if (inputRef.current) desc = inputRef.current.value || '';

                    onChange?.(desc);
                    if (typeof lat === 'number' && typeof lng === 'number') {
                        onPick?.({ address: desc, lat, lng, placeId: place.place_id || null });
                    } else {
                        onPick?.({ address: desc, lat: undefined, lng: undefined, placeId: place.place_id || null });
                    }
                });
            })
            .catch((e) => {
                console.warn('Maps API not ready or failed:', e);
            });

        return () => {
            alive = false;
            if (ac) google.maps.event.clearInstanceListeners(ac);
        };
    }, [onChange, onPick]);

    return (
        <div className="farm-field">
            {label && <label>{label}</label>}
            <input
                ref={inputRef}
                className="farm-input"
                placeholder={placeholder}
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
            />
        </div>
    );
}
