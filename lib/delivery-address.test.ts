import { describe, expect, it } from 'vitest';
import { deliveryAddressError, deliveryDetailsSchema, formatDeliveryAddress } from './delivery-address';

describe('delivery address details', () => {
  it('rejects a placeholder and requires a house number or landmark', () => {
    expect(deliveryAddressError('XYZ', 'Karachi', { house: '12', landmark: '' })).toBeTruthy();
    expect(deliveryAddressError('Street 4, Surjani Town', 'Karachi', { house: '', landmark: '' })).toBeTruthy();
  });
  it('accepts a house number or a landmark', () => {
    expect(deliveryAddressError('Street 4, Surjani Town', 'Karachi', { house: '12', landmark: '' })).toBeNull();
    expect(deliveryAddressError('Street 4, Surjani Town', 'Karachi', { house: '', landmark: 'Central market' })).toBeNull();
  });
  it('stores the confirmed pin with the order address', () => {
    const details = deliveryDetailsSchema.parse({ house: '12', landmark: '', pin: { lat: 24.86, lng: 67.01 } });
    expect(formatDeliveryAddress('Street 4', details)).toContain('https://www.google.com/maps?q=24.86,67.01');
    expect(deliveryDetailsSchema.safeParse({ house: '12', pin: { lat: 0, lng: 0 } }).success).toBe(false);
  });
});
