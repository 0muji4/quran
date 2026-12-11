import type { Formats } from 'next-intl';

// `{count, number, arab}` writes a number in Arabic-Indic digits (٨٦): CLDR's
// default numbering for `ar` is Latin digits.
export const formats = {
  number: {
    arab: { numberingSystem: 'arab' }
  }
} satisfies Formats;
