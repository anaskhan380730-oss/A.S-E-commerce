'use client';

import { useEffect, useRef, useState } from 'react';
import type { DeliveryDetails } from '@/lib/delivery-address';

type Point = { lat: number; lng: number };
type LatLng = { lat(): number; lng(): number };
type StoreMap = {
  getCenter(): LatLng | undefined;
  panTo(point: Point): void;
  setZoom(zoom: number): void;
  addListener(name: string, callback: (event?: { latLng?: LatLng }) => void): { remove(): void };
};
type Prediction = { toPlace(): { location?: LatLng; formattedAddress?: string; addressComponents?: { types: string[]; longText: string }[]; fetchFields(options: { fields: string[] }): Promise<unknown> } };
type MapsApi = {
  importLibrary(name: string): Promise<unknown>;
  Map: new (element: HTMLElement, options: Record<string, unknown>) => StoreMap;
};
type MapsWindow = Window & { google?: { maps: MapsApi } };
let mapsPromise: Promise<MapsApi> | undefined;

function loadMaps(key: string): Promise<MapsApi> {
  if (mapsPromise) return mapsPromise;
  mapsPromise = new Promise<MapsApi>((resolve, reject) => {
    const finish = async () => {
      try {
        const maps = (window as MapsWindow).google?.maps;
        if (!maps) throw new Error('Maps unavailable');
        await Promise.all([maps.importLibrary('maps'), maps.importLibrary('places')]);
        resolve(maps);
      } catch { reject(new Error('Maps unavailable')); }
    };
    if ((window as MapsWindow).google?.maps) { void finish(); return; }
    const script = document.createElement('script');
    script.src = 'https://maps.googleapis.com/maps/api/js?' + new URLSearchParams({ key, v: 'weekly', libraries: 'places' });
    script.async = true;
    script.onload = () => { void finish(); };
    script.onerror = () => { script.remove(); reject(new Error('Maps unavailable')); };
    document.head.appendChild(script);
  }).catch(error => { mapsPromise = undefined; throw error; });
  return mapsPromise;
}

export function DeliveryMap({ details, onDetails, onAddress, onCity }: {
  details: DeliveryDetails;
  onDetails: (details: DeliveryDetails) => void;
  onAddress: (address: string) => void;
  onCity: (city: string) => void;
}) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [maps, setMaps] = useState<MapsApi>();
  const [showMap, setShowMap] = useState(false);
  const [center, setCenter] = useState<Point>(details.pin || { lat: 30.3753, lng: 69.3451 });
  const [message, setMessage] = useState('');
  const [placePoint, setPlacePoint] = useState<Point>();
  const widgetHost = useRef<HTMLDivElement>(null);
  const mapHost = useRef<HTMLDivElement>(null);
  const mapRef = useRef<StoreMap | null>(null);
  const detailsRef = useRef(details);
  useEffect(() => { detailsRef.current = details; }, [details]);

  useEffect(() => {
    let active = true;
    fetch('/api/maps/config', { cache: 'no-store' }).then(r => r.json()).then(async ({ key }: { key: string }) => {
      if (!key) throw new Error('Maps not configured');
      const api = await loadMaps(key);
      if (active) { setMaps(api); setStatus('ready'); }
    }).catch(() => { if (active) setStatus('unavailable'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!maps || !widgetHost.current) return;
    const host = widgetHost.current;
    const widget = document.createElement('gmp-place-autocomplete');
    widget.setAttribute('placeholder', 'Search area, street or nearby place in Pakistan');
    (widget as HTMLElement & { includedRegionCodes: string[] }).includedRegionCodes = ['pk'];
    const select = async (event: Event) => {
      try {
        const prediction = (event as Event & { placePrediction?: Prediction }).placePrediction;
        if (!prediction) return;
        const place = prediction.toPlace();
        await place.fetchFields({ fields: ['formattedAddress', 'location', 'addressComponents'] });
        if (place.formattedAddress) onAddress(place.formattedAddress);
        const city = place.addressComponents?.find(c => c.types.includes('locality'))?.longText
          || place.addressComponents?.find(c => c.types.includes('administrative_area_level_2'))?.longText;
        if (city) onCity(city);
        if (place.location) {
          const point = { lat: place.location.lat(), lng: place.location.lng() };
          setPlacePoint(point); setCenter(point);
          mapRef.current?.panTo(point); mapRef.current?.setZoom(16);
        }
        onDetails({ ...detailsRef.current, pin: undefined });
        setMessage('Check your house number and confirm the pin on the map.');
        setShowMap(true);
      } catch { setMessage('Could not load this place. Please enter the address manually.'); }
    };
    widget.addEventListener('gmp-select', select);
    host.appendChild(widget);
    return () => { widget.removeEventListener('gmp-select', select); widget.remove(); };
  }, [maps, onAddress, onCity, onDetails]);

  useEffect(() => {
    if (!maps || !showMap || !mapHost.current) return;
    const map = new maps.Map(mapHost.current, {
      center: placePoint || detailsRef.current.pin || { lat: 30.3753, lng: 69.3451 },
      zoom: placePoint || detailsRef.current.pin ? 16 : 5,
      mapTypeControl: false, streetViewControl: false,
    });
    mapRef.current = map;
    const idle = map.addListener('idle', () => {
      const p = map.getCenter(); if (p) setCenter({ lat: p.lat(), lng: p.lng() });
    });
    const drag = map.addListener('dragstart', () => {
      onDetails({ ...detailsRef.current, pin: undefined }); setMessage('Confirm the new pin after moving the map.');
    });
    const click = map.addListener('click', event => {
      if (!event?.latLng) return;
      map.panTo({ lat: event.latLng.lat(), lng: event.latLng.lng() });
      onDetails({ ...detailsRef.current, pin: undefined }); setMessage('Confirm the new pin on the map.');
    });
    return () => { idle.remove(); drag.remove(); click.remove(); mapRef.current = null; };
  }, [maps, showMap, placePoint, onDetails]);

  function confirmPin() {
    const current = mapRef.current?.getCenter();
    const point = current ? { lat: current.lat(), lng: current.lng() } : center;
    if (point.lat < 23 || point.lat > 38 || point.lng < 60 || point.lng > 78) {
      setMessage('Move the map to your delivery location in Pakistan first.'); return;
    }
    onDetails({ ...details, pin: point }); setMessage('Location pin saved.');
  }

  return <section className="delivery-map">
    {status === 'ready' && <>
      <div className="field-label">Search address or nearby place<div ref={widgetHost} /></div>
      <button type="button" className="button outline" onClick={() => setShowMap(value => !value)}>{showMap ? 'Hide map' : 'Choose location on map'}</button>
      {showMap && <><p className="small-note">Move the map or tap a location. Place the pin over your delivery location.</p>
        <div className="delivery-map-frame"><div ref={mapHost} className="delivery-map-canvas" />
          <span className="delivery-map-pin" aria-hidden="true">📍</span></div>
        <button type="button" className="button outline" onClick={confirmPin}>Confirm location pin</button></>}
      {details.pin && <p className="success-note">Location pin saved.</p>}
    </>}
    {status === 'unavailable' && <p className="small-note">Map search is unavailable. Please enter your full address and a house number or nearby landmark below.</p>}
    {message && <p className="small-note" role="status">{message}</p>}
  </section>;
}
