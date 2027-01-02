// The countries of the platform (spec 60). Which ones the sign-up accepts is a decision of the backend.

const COUNTRIES = {
  UY: { name: 'Uruguay', phoneExample: '+598 98 114 696' },
  AR: { name: 'Argentina', phoneExample: '+54 9 11 2345 6789' },
};

export const COUNTRY_CODES = Object.keys(COUNTRIES);

/** The options of a select of countries. */
export const countryOptions = (codes = COUNTRY_CODES) =>
  codes.map((code) => ({ value: code, label: COUNTRIES[code]?.name ?? code }));

/** Uruguay for a country this front does not know, or a backend that does not send it. */
export const phoneExampleOf = (country) => (COUNTRIES[country] ?? COUNTRIES.UY).phoneExample;
