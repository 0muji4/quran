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
  it('shows the transliteration and the translation in their own languages', () => {
    render(<AyahDisplayCard ayah={ayah} label="Ayah 1 of Al-Fatihah" latinTexts />);

    expect(screen.getByText(ayah.transliteration)).toHaveAttribute('lang', 'ar-Latn');
    expect(screen.getByText(ayah.textEn)).toHaveAttribute('lang', 'en');
  });

  it('shows only the ayah when the page leaves out the Latin texts', () => {
    render(<AyahDisplayCard ayah={ayah} label="الآية ١ من سورة الفاتحة" latinTexts={false} />);

    expect(screen.getByText(ayah.textAr)).toBeInTheDocument();
    expect(screen.queryByText(ayah.transliteration)).not.toBeInTheDocument();
    expect(screen.queryByText(ayah.textEn)).not.toBeInTheDocument();
  });

  it('names the card for assistive technology', () => {
    render(<AyahDisplayCard ayah={ayah} label="Ayah 1 of Al-Fatihah" latinTexts />);

    expect(screen.getByRole('region', { name: 'Ayah 1 of Al-Fatihah' })).toBeInTheDocument();
  });
});
