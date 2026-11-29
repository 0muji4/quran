// Numbers and times in the page's digits. The Arabic pages write Arabic-Indic
// digits (٨٦), as agreed on #694; CLDR's default numbering for `ar` is Latin
// digits, so every Intl formatter names the numbering system.
export const numberingSystemFor = (locale: string): string => (locale === 'ar' ? 'arab' : 'latn');

export interface NumberFormats {
  /** A whole number without grouping: a score, a count, a surah number. */
  integer(value: number): string;
  /** A 0–1 fraction as a percentage with one decimal, such as 86.0%. */
  percent(fraction: number): string;
  /** A number with a fixed count of decimals, such as 1.25. */
  decimal(value: number, digits: number): string;
  /** Whole seconds as m:ss, such as 1:05. */
  duration(seconds: number): string;
}

export const numberFormats = (locale: string): NumberFormats => {
  const numberingSystem = numberingSystemFor(locale);
  const integer = new Intl.NumberFormat(locale, {
    numberingSystem,
    useGrouping: false,
    maximumFractionDigits: 0
  });
  const twoDigits = new Intl.NumberFormat(locale, { numberingSystem, minimumIntegerDigits: 2 });
  const percent = new Intl.NumberFormat(locale, {
    numberingSystem,
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
  return {
    integer: (value) => integer.format(value),
    percent: (fraction) => percent.format(fraction),
    decimal: (value, digits) =>
      new Intl.NumberFormat(locale, {
        numberingSystem,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      }).format(value),
    duration: (seconds) => {
      const total = Math.max(0, Math.floor(seconds));
      return `${integer.format(Math.floor(total / 60))}:${twoDigits.format(total % 60)}`;
    }
  };
};
