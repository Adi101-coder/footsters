// Flag emoji for the countries in players.tsv. England, Scotland and Wales use subdivision flags;
// the Soviet Union and Northern Ireland have no emoji flag, so they get none.
const ISO = {
  Algeria: 'DZ', Argentina: 'AR', Australia: 'AU', Belgium: 'BE', Brazil: 'BR', Bulgaria: 'BG', Cameroon: 'CM',
  Canada: 'CA', Chile: 'CL', 'Costa Rica': 'CR', Croatia: 'HR', 'Czech Republic': 'CZ', Denmark: 'DK', Egypt: 'EG',
  France: 'FR', Georgia: 'GE', Germany: 'DE', 'West Germany': 'DE', Ghana: 'GH', Hungary: 'HU', India: 'IN', Iran: 'IR',
  Italy: 'IT', 'Ivory Coast': 'CI', Japan: 'JP', Liberia: 'LR', Mexico: 'MX', Morocco: 'MA', Netherlands: 'NL',
  Nigeria: 'NG', Norway: 'NO', Poland: 'PL', Portugal: 'PT', 'Republic of Ireland': 'IE', Senegal: 'SN', Serbia: 'RS',
  Slovenia: 'SI', 'South Korea': 'KR', Spain: 'ES', Sweden: 'SE', Ukraine: 'UA', 'United States': 'US', Uruguay: 'UY',
};
const SUB = { England: 'gbeng', Scotland: 'gbsct', Wales: 'gbwls' };
const regional = code => String.fromCodePoint(...[...code].map(c => 0x1f1a5 + c.charCodeAt(0)));
const tag = s => String.fromCodePoint(0x1f3f4, ...[...s].map(c => 0xe0000 + c.charCodeAt(0)), 0xe007f);

export function countryFlag(country) {
  if (ISO[country]) return regional(ISO[country]);
  if (SUB[country]) return tag(SUB[country]);
  return '';
}
