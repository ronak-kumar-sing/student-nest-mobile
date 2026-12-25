import { tourDtoToViewModel } from '@/features/tours/mappers';
import type { TourDto } from '@/features/tours/types';

describe('tourDtoToViewModel address line', () => {
  it('shows the city name, not the slug, while the exact address is hidden', () => {
    const dto = {
      id: 'tour-1',
      status: 'requested',
      mode: 'in_person',
      proposedSlots: [],
      proposedBy: 'student',
      createdAt: '2026-12-25T06:00:00.000Z',
      property: {
        id: 'prop-1',
        title: 'Room near campus',
        coverImageUrl: '',
        locality: 'Vijay Nagar',
        citySlug: 'indore',
      },
    } as unknown as TourDto;

    expect(tourDtoToViewModel(dto).addressLine).toBe('Vijay Nagar, Indore');
  });
});
