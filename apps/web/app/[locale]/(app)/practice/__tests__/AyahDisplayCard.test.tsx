import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { AyahDisplayCard } from '../AyahDisplayCard';

afterEach(cleanup);

const ayah = {
  id: '1:1',
  surahId: '1',
  ayahNumber: 1,
  textAr: 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ',
  transliteration: 'Bismillāhi r-raḥmāni r-raḥīm',
  textEn: 'In the name of God, the Most Gracious, the Most Merciful.'
};

describe('AyahDisplayCard', () => {
  // On an Arabic page the card sits in right-to-left text; without its own
  // direction the English sentence would end with its full stop on the left.
  it('sets the Latin texts left to right in their own languages', () => {
    render(<AyahDisplayCard ayah={ayah} label="الآية ١ من سورة الفاتحة" />);

    const translation = screen.getByText(ayah.textEn);
    expect(translation).toHaveAttribute('dir', 'ltr');
    expect(translation).toHaveAttribute('lang', 'en');
    const transliteration = screen.getByText(ayah.transliteration);
    expect(transliteration).toHaveAttribute('dir', 'ltr');
    expect(transliteration).toHaveAttribute('lang', 'ar-Latn');
  });

  it('names the card for assistive technology', () => {
    render(<AyahDisplayCard ayah={ayah} label="Ayah 1 of Al-Fatihah" />);

    expect(screen.getByRole('region', { name: 'Ayah 1 of Al-Fatihah' })).toBeInTheDocument();
  });
});
