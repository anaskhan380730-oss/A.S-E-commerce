import { z } from 'zod';

export const deliveryDetailsSchema = z.object({
  house: z.string().trim().max(100).default(''),
  landmark: z.string().trim().max(250).default(''),
  pin: z.object({ lat: z.number().min(23).max(38), lng: z.number().min(60).max(78) }).optional(),
});

export type DeliveryDetails = z.infer<typeof deliveryDetailsSchema>;

// A completeness check only. A map suggestion does not verify a house or delivery.
export function deliveryAddressError(address: string, city: string, details?: DeliveryDetails) {
  const hasWords = (value: string) => (value.match(/[\p{L}\p{N}]/gu) || []).length >= 4;
  if (!hasWords(address) || address.trim().length < 10) return 'Enter your street, area or locality in full.';
  if (!hasWords(city)) return 'Enter your city in full.';
  if (!details || (!( /\d/.test(details.house) || hasWords(details.house)) && !hasWords(details.landmark))) {
    return 'Enter a house or building number, or a nearby landmark.';
  }
  return null;
}

export function formatDeliveryAddress(address: string, details?: DeliveryDetails) {
  if (!details) return address.trim();
  return [address.trim(), details.house && `House/building: ${details.house}`,
    details.landmark && `Landmark: ${details.landmark}`,
    details.pin && `Map: https://www.google.com/maps?q=${details.pin.lat},${details.pin.lng}`,
  ].filter(Boolean).join(' | ');
}
