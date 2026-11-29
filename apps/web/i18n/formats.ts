import type { Formats } from 'next-intl';

// Named formats the messages use. `{count, number, arab}` writes a number in
// Arabic-Indic digits (٨٦): CLDR's default numbering for `ar` is Latin digits,
// and the Arabic pages use Arabic-Indic ones (#694).
export const formats = {
  number: {
    arab: { numberingSystem: 'arab' }
  }
} satisfies Formats;
