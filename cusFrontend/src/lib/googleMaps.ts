let mapsPromise: Promise<typeof google> | null = null;

declare global {
    interface Window {
        google?: typeof google;
    }
}

export function loadGoogleMapsPlaces(): Promise<typeof google> {
    if (typeof window === 'undefined') return Promise.reject(new Error('window not available'));
    if (window.google?.maps?.places) return Promise.resolve(window.google);
    if (mapsPromise) return mapsPromise;

    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
        // Return a dummy promise or reject if strict. 
        // Warnings are better if key is optional/dev env.
        console.warn('Missing VITE_GOOGLE_MAPS_API_KEY');
        return Promise.reject(new Error('Missing VITE_GOOGLE_MAPS_API_KEY'));
    }

    mapsPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&v=weekly`;
        script.async = true;
        script.defer = true;
        script.onerror = () => reject(new Error('Failed to load Google Maps script'));
        script.onload = () => {
            if (window.google?.maps?.places) resolve(window.google);
            else reject(new Error('Google Maps Places not available after load'));
        };
        document.head.appendChild(script);
    });
    return mapsPromise;
}
