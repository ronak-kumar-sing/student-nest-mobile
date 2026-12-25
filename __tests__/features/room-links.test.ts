import { checkoutLink, mapLink } from '@/lib/room-links';
import { rentMessage, parseRent } from '@/lib/rent-offer';

describe('Room actions', () => {
  it('keeps the exact map point private until the API grants access', () => {
    const property = {
      addressRevealed: false,
      publicLocation: { lat: 22.751, lng: 75.9 },
      exactLocation: { lat: 22.754, lng: 75.92 },
    };
    expect(mapLink(property)?.url).toContain('22.751%2C75.9');
    expect(mapLink({ ...property, addressRevealed: true })?.url).toContain('22.754%2C75.92');
    expect(mapLink({ ...property, publicLocation: { lat: NaN, lng: 1 } })).toBeUndefined();
  });
  it('links to a booking without adding auth or an amount', () => {
    expect(new URL(checkoutLink('booking_1')).search).toBe('?booking=booking_1');
  });
  it('accepts whole rupees and understands an offer from the website', () => {
    expect(rentMessage('Rent offer', '5000.65')).toBeNull();
    expect(rentMessage('Counteroffer', '8250')).toBe('Counteroffer · ₹8,250/month');
    expect(parseRent('Counteroffer · ₹8,250/month')).toMatchObject({ rupees: '8250', open: true });
    expect(parseRent('Rent declined · ₹8,250/month')?.open).toBe(false);
  });
});
