// Türkiye resmi tatilleri.
// Sabit tarihli tatiller her yıl aynıdır. Dini bayramlar ay takvimine göre her yıl değişir;
// yalnızca tarihi kesin bilinen yıllar burada yer alır, diğer yıllar için elle eklenmelidir.

const FIXED = [
  ['01-01', 'Yılbaşı'],
  ['04-23', 'Ulusal Egemenlik ve Çocuk Bayramı'],
  ['05-01', 'Emek ve Dayanışma Günü'],
  ['05-19', 'Atatürk’ü Anma, Gençlik ve Spor Bayramı'],
  ['07-15', 'Demokrasi ve Milli Birlik Günü'],
  ['08-30', 'Zafer Bayramı'],
  ['10-29', 'Cumhuriyet Bayramı'],
]

const RELIGIOUS = {
  2026: [
    ['03-20', 'Ramazan Bayramı 1. gün'], ['03-21', 'Ramazan Bayramı 2. gün'], ['03-22', 'Ramazan Bayramı 3. gün'],
    ['05-27', 'Kurban Bayramı 1. gün'], ['05-28', 'Kurban Bayramı 2. gün'], ['05-29', 'Kurban Bayramı 3. gün'], ['05-30', 'Kurban Bayramı 4. gün'],
  ],
}

export function turkishHolidays(year) {
  const list = [...FIXED, ...(RELIGIOUS[year] || [])].map(([md, name]) => ({ date: `${year}-${md}`, name }))
  return { list: list.sort((a, b) => a.date.localeCompare(b.date)), hasReligious: !!RELIGIOUS[year] }
}
