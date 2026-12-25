import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { PhotoPicker } from '@/features/properties/components/photo-picker';
import { pickListingPhotos } from '@/features/properties/pick-photos';
import '@/i18n';

jest.mock('@/features/properties/pick-photos', () => ({ pickListingPhotos: jest.fn() }));
jest.mock('@/components/ui/toast', () => ({ toast: { error: jest.fn() } }));
jest.mock('@/theme/use-theme-colors', () => ({ useThemeColors: () => ({}) }));

const photo = (n: number) => ({ uri: `file:///${n}.jpg`, width: 10, height: 10, sizeBytes: 1 });

describe('PhotoPicker', () => {
  it('adds picked photos, asking only for as many as still fit', async () => {
    jest.mocked(pickListingPhotos).mockResolvedValue([photo(2)]);
    const onChange = jest.fn();
    await render(<PhotoPicker photos={[photo(1)]} onChange={onChange} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Add photos' }));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith([photo(1), photo(2)]));
    expect(pickListingPhotos).toHaveBeenCalledWith(14);
  });

  it('removes a photo', async () => {
    const onChange = jest.fn();
    await render(<PhotoPicker photos={[photo(1), photo(2)]} onChange={onChange} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Remove photo 1' }));

    expect(onChange).toHaveBeenCalledWith([photo(2)]);
  });
});
