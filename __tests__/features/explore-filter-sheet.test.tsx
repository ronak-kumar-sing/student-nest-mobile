import React from 'react';
import '@/i18n';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ExploreScreen } from '@/features/search/screens/explore-screen';
import { searchApi } from '@/features/search/api';
import { useFiltersStore } from '@/stores/filters';

jest.mock('@shopify/flash-list', () => {
  const { FlatList } = require('react-native');
  return {
    FlashList: (props: Record<string, unknown>) => <FlatList {...props} />,
  };
});

jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return {
    Image: (props: Record<string, unknown>) => <View {...props} />,
  };
});

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
  },
  useFocusEffect: jest.fn(),
  useLocalSearchParams: jest.fn(() => ({})),
}));

jest.mock('@/components/common/list-skeletons', () => {
  const { View } = require('react-native');
  return {
    RoomCardSkeleton: () => <View testID="room-card-skeleton" />,
  };
});

jest.mock('@/components/common/tilted-card', () => {
  const { TouchableOpacity, View } = require('react-native');
  return {
    TiltedCard: ({
      children,
      onClick,
    }: {
      children: React.ReactNode;
      onClick?: () => void;
    }) => (
      <TouchableOpacity onPress={onClick}>
        <View>{children}</View>
      </TouchableOpacity>
    ),
  };
});

jest.mock('@/lib/haptics', () => ({
  selectionFeedback: jest.fn(),
  mediumImpact: jest.fn(),
}));

jest.mock('@/features/search/api', () => ({
  searchApi: {
    getCities: jest.fn(),
    searchRooms: jest.fn(),
  },
}));

describe('ExploreScreen filter modal and distance sort', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    jest.clearAllMocks();
    useFiltersStore.getState().resetFilters();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('opens FilterSheet on button press and applies distance sort with city coordinates', async () => {
    (searchApi.getCities as jest.Mock).mockResolvedValue([
      { slug: 'indore', name: 'Indore', state: 'Madhya Pradesh', listingCount: 10 },
    ]);
    (searchApi.searchRooms as jest.Mock).mockResolvedValue({
      items: [],
      nextCursor: null,
      hasMore: false,
      total: 0,
    });

    await render(
      <QueryClientProvider client={queryClient}>
        <ExploreScreen />
      </QueryClientProvider>,
    );

    const filterBtn = await waitFor(() => screen.getByTestId('explore-filter-button'));
    fireEvent.press(filterBtn);

    const distanceChip = await waitFor(() => screen.getByTestId('sort-option-distance'));
    fireEvent.press(distanceChip);

    await waitFor(() => {
      expect(screen.getByText(/Distances calculated from Indore/)).toBeTruthy();
    });

    const applyBtn = screen.getByTestId('apply-filters-button');
    fireEvent.press(applyBtn);

    await waitFor(() => {
      expect(useFiltersStore.getState().sortBy).toBe('distance');
      expect(useFiltersStore.getState().near).toBe('22.7196,75.8577');
      expect(searchApi.searchRooms).toHaveBeenCalledWith(
        expect.objectContaining({
          city: 'indore',
          sort: 'distance',
          near: '22.7196,75.8577',
        }),
        expect.anything(),
      );
    });
  });
});
