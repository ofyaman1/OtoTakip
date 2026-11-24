// Marka + model + model yılına göre motor seçenekleri (Türkiye'de satılan yaygın modeller).
// Formda öneri içindir: seçilen motor yakıt ve (tekse) vites alanını doldurur; listede olmayan motor elle yazılabilir.
//
// Satır biçimi:  başlangıç-bitiş | motor | yakıt | vites
//   bitiş boşsa hâlâ satışta.  "75/90 HP" gibi yazılan güçler ayrı seçeneklere açılır.
//   yakıt: B Benzin · D Dizel · L Benzin + LPG (fabrika LPG) · H Hibrit · P Şarj edilebilir hibrit · E Elektrik
//   vites: M Manuel · O Otomatik · Y Yarı otomatik · C CVT · K Çift kavrama (DSG/EDC) — birden çok olabilir

const FUEL = { B: 'Benzin', D: 'Dizel', L: 'Benzin + LPG', H: 'Hibrit', P: 'Şarj edilebilir hibrit', E: 'Elektrik' }
const GEAR = { M: 'Manuel', O: 'Otomatik', Y: 'Yarı otomatik', C: 'CVT', K: 'Çift kavrama (DSG/EDC)' }

// Ortak platformlar (birden çok modelde aynı motorlar)
const PSA_VAN_2 = `
2008-2018 | 1.6 VTi 98/120 HP | B | M
2008-2015 | 1.6 HDi 75/90/110 HP | D | MY
2015-2018 | 1.6 BlueHDi 75/100/120 HP | D | MY`
const PSA_VAN_3 = `
2018- | 1.2 PureTech 110 HP | B | M
2018- | 1.5 BlueHDi 75/100 HP | D | M
2018- | 1.5 BlueHDi 130 HP | D | MO`
const SANDERO_LOGAN = `
2008-2012 | 1.4 MPI 75 HP | B | M
2008-2012 | 1.6 MPI 90 HP | B | M
2008-2012 | 1.5 dCi 70/85 HP | D | M
2012-2020 | 1.2 16V 75 HP | B | M
2016-2020 | 1.0 SCe 73 HP | B | M
2012-2020 | 0.9 TCe 90 HP | B | MY
2012-2020 | 1.5 dCi 75/90 HP | D | MY
2021- | 1.0 SCe 65 HP | B | M
2021- | 1.0 TCe 90 HP | B | MC
2021- | 1.0 ECO-G 100 HP | L | M`
const MEGANE_4 = `
2016-2024 | 1.6 16V 115 HP | B | MC
2016-2020 | 1.2 TCe 130 HP | B | MK
2018-2024 | 1.3 TCe 140 HP | B | MK
2016-2024 | 1.5 dCi 110/115 HP | D | MK
2016-2020 | 1.6 dCi 130 HP | D | M`
const TIGGO = `
2023- | 1.6 TGDI 183 HP | B | K
2024- | 1.5 TGDI Super Hybrid 279 HP | P | O`

const DATA = {
  // ── Fiat / Tofaş ─────────────────────────────────────────────
  'Fiat|Egea,Egea Hatchback,Egea Station Wagon': `
2015- | 1.4 Fire 95 HP | B | M
2015-2020 | 1.6 E-Torq 110 HP | B | O
2020- | 1.0 FireFly 100 HP | B | M
2015-2021 | 1.3 Multijet 95 HP | D | M
2015-2020 | 1.6 Multijet 120 HP | D | MK
2020- | 1.6 Multijet 130 HP | D | MK
2023- | 1.5 Hybrid 130 HP | H | K`,
  'Fiat|Egea Cross': `
2021- | 1.0 FireFly 100 HP | B | M
2021- | 1.4 Fire 95 HP | B | M
2021- | 1.6 Multijet 130 HP | D | MK
2023- | 1.5 Hybrid 130 HP | H | K`,
  'Fiat|Linea': `
2007-2016 | 1.4 Fire 77 HP | B | M
2007-2012 | 1.4 T-Jet 120 HP | B | M
2007-2012 | 1.3 Multijet 90 HP | D | MY
2012-2016 | 1.3 Multijet 95 HP | D | MY
2010-2016 | 1.6 Multijet 105 HP | D | M`,
  'Fiat|Doblo': `
2001-2010 | 1.4 Fire 77 HP | B | M
2001-2010 | 1.9 JTD 105 HP | D | M
2005-2010 | 1.3 Multijet 85 HP | D | M
2010-2022 | 1.4 Fire 95 HP | B | M
2010-2022 | 1.3 Multijet 90/95 HP | D | M
2010-2022 | 1.6 Multijet 105/120 HP | D | M
2010-2016 | 2.0 Multijet 135 HP | D | M
2023- | 1.2 PureTech 110 HP | B | M
2023- | 1.5 BlueHDi 100 HP | D | M
2023- | 1.5 BlueHDi 130 HP | D | MO`,
  'Fiat|Fiorino': `
2008-2024 | 1.4 Fire 73/77 HP | B | M
2008-2024 | 1.3 Multijet 75/80/95 HP | D | MY`,
  'Fiat|Grande Punto,Punto,Punto Evo': `
2005-2018 | 1.2 8V 65/69 HP | B | M
2005-2018 | 1.4 8V 77 HP | B | MY
2008-2012 | 1.4 T-Jet 120 HP | B | M
2005-2018 | 1.3 Multijet 75/90/95 HP | D | MY`,
  'Fiat|Ducato': `
2006-2021 | 2.3 Multijet 120/130/150/180 HP | D | MY
2021- | 2.2 Multijet 120/140/180 HP | D | MO`,
  'Fiat|Şahin,Doğan,Kartal': `
1985-2002 | 1.4 | B | M
1985-2002 | 1.6 | B | M`,
  'Tofaş|Şahin,Doğan,Kartal': `
1985-2002 | 1.4 | B | M
1985-2002 | 1.6 | B | M`,

  // ── Renault / Dacia ──────────────────────────────────────────
  'Renault|Clio': `
2005-2012 | 1.2 16V 75 HP | B | M
2005-2012 | 1.4 16V 98 HP | B | MO
2005-2012 | 1.6 16V 112 HP | B | MO
2005-2012 | 1.5 dCi 70/85/105 HP | D | M
2012-2019 | 1.2 16V 75 HP | B | M
2012-2019 | 0.9 TCe 90 HP | B | M
2013-2019 | 1.2 TCe 120 HP | B | K
2012-2019 | 1.5 dCi 75/90 HP | D | MK
2019- | 1.0 SCe 65/75 HP | B | M
2019- | 1.0 TCe 90/100 HP | B | MC
2019- | 1.0 ECO-G 100 HP | L | M
2019-2022 | 1.5 Blue dCi 85/100 HP | D | M
2020- | 1.6 E-Tech Hybrid 140/145 HP | H | O`,
  'Renault|Symbol,Clio Symbol': `
2008-2021 | 1.2 16V 75 HP | B | M
2008-2013 | 1.4 75 HP | B | M
2017-2021 | 0.9 TCe 90 HP | B | M
2008-2021 | 1.5 dCi 65/75/90 HP | D | M`,
  'Renault|Taliant': `
2021- | 1.0 SCe 65 HP | B | M
2021- | 1.0 TCe 90 HP | B | MC
2021- | 1.0 ECO-G 100 HP | L | M`,
  'Renault|Megane': `
2002-2009 | 1.4 16V 98 HP | B | M
2002-2009 | 1.6 16V 115 HP | B | MO
2002-2009 | 1.5 dCi 85/105 HP | D | M
2002-2009 | 1.9 dCi 120 HP | D | M
2009-2016 | 1.6 16V 110 HP | B | MC
2012-2016 | 1.2 TCe 115/130 HP | B | MK
2009-2016 | 1.5 dCi 90/110 HP | D | MK
2011-2016 | 1.6 dCi 130 HP | D | M
${MEGANE_4}`,
  'Renault|Megane Sedan': MEGANE_4,
  'Renault|Fluence': `
2009-2016 | 1.6 16V 110/115 HP | B | MC
2009-2016 | 1.5 dCi 90/110 HP | D | MK
2010-2013 | 2.0 16V 140 HP | B | C`,
  'Renault|Captur': `
2013-2019 | 0.9 TCe 90 HP | B | M
2013-2019 | 1.2 TCe 120 HP | B | K
2013-2019 | 1.5 dCi 90 HP | D | MK
2019- | 1.0 TCe 90/100 HP | B | MC
2019- | 1.3 TCe 140/160 HP | B | K
2019-2022 | 1.5 Blue dCi 95/115 HP | D | MK
2020- | 1.6 E-Tech Hybrid 145 HP | H | O
2020-2023 | 1.6 E-Tech Plug-in 160 HP | P | O`,
  'Renault|Kadjar': `
2015-2018 | 1.2 TCe 130 HP | B | MK
2018-2022 | 1.3 TCe 140/160 HP | B | MK
2015-2022 | 1.5 dCi 110/115 HP | D | MK
2015-2018 | 1.6 dCi 130 HP | D | M`,
  'Renault|Austral': `
2023- | 1.3 TCe Mild Hybrid 160 HP | B | C
2023- | 1.2 E-Tech Full Hybrid 200 HP | H | O`,
  'Renault|Kangoo': `
2008-2021 | 1.6 16V 105 HP | B | M
2008-2021 | 1.5 dCi 75/90/110 HP | D | M
2021- | 1.3 TCe 100 HP | B | M
2021- | 1.5 Blue dCi 95/115 HP | D | MK`,
  'Dacia|Sandero,Sandero Stepway,Logan,Logan MCV': SANDERO_LOGAN,
  'Dacia|Duster': `
2010-2017 | 1.6 16V 105 HP | B | M
2013-2017 | 1.2 TCe 125 HP | B | M
2010-2017 | 1.5 dCi 90/110 HP | D | M
2018-2024 | 1.6 SCe 115 HP | B | M
2019-2024 | 1.0 TCe 100 HP | B | M
2019-2024 | 1.0 ECO-G 100 HP | L | M
2019-2024 | 1.3 TCe 130/150 HP | B | MK
2018-2024 | 1.5 Blue dCi 115 HP | D | MK
2024- | 1.0 ECO-G 100 HP | L | M
2024- | 1.2 TCe Mild Hybrid 130 HP | B | M
2024- | 1.6 Hybrid 140 HP | H | O`,
  'Dacia|Jogger': `
2022- | 1.0 TCe 110 HP | B | M
2022- | 1.0 ECO-G 100 HP | L | M
2023- | 1.6 Hybrid 140 HP | H | O`,

  // ── Volkswagen grubu ─────────────────────────────────────────
  'Volkswagen|Golf,Golf Variant': `
2004-2008 | 1.4 80 HP | B | M
2004-2008 | 1.6 102 HP | B | MO
2004-2008 | 1.6 FSI 115 HP | B | MO
2004-2008 | 1.9 TDI 105 HP | D | MK
2004-2008 | 2.0 TDI 140 HP | D | MK
2008-2012 | 1.4 80 HP | B | M
2008-2012 | 1.6 102 HP | B | MK
2010-2012 | 1.2 TSI 105 HP | B | MK
2008-2012 | 1.4 TSI 122/160 HP | B | MK
2009-2012 | 1.6 TDI 90/105 HP | D | MK
2008-2012 | 2.0 TDI 110/140 HP | D | MK
2012-2017 | 1.2 TSI 85/105/110 HP | B | MK
2012-2017 | 1.4 TSI 122/125/140/150 HP | B | MK
2017-2020 | 1.0 TSI 110/115 HP | B | MK
2017-2020 | 1.5 TSI 130/150 HP | B | MK
2012-2020 | 1.6 TDI 90/105/110/115 HP | D | MK
2012-2020 | 2.0 TDI 150 HP | D | MK
2013-2020 | 2.0 TSI GTI 220/230/245 HP | B | MK
2020- | 1.0 TSI 110 HP | B | M
2020- | 1.0 eTSI 110 HP | B | K
2020- | 1.5 TSI 130 HP | B | M
2020- | 1.5 eTSI 150 HP | B | K
2020- | 2.0 TDI 115/150 HP | D | MK
2020- | 1.4 eHybrid 204 HP | P | K
2020- | 2.0 TSI GTI 245/265 HP | B | K`,
  'Volkswagen|Polo': `
2009-2017 | 1.2 60/70 HP | B | M
2009-2014 | 1.4 85 HP | B | MK
2014-2017 | 1.0 MPI 60/75 HP | B | M
2009-2017 | 1.2 TSI 90/105 HP | B | MK
2009-2014 | 1.2 TDI 75 HP | D | M
2009-2014 | 1.6 TDI 75/90/105 HP | D | MK
2014-2017 | 1.4 TDI 75/90 HP | D | MK
2017- | 1.0 MPI 65/80 HP | B | M
2017- | 1.0 TSI 95/110 HP | B | MK
2017-2021 | 1.6 TDI 80/95 HP | D | MK
2018- | 2.0 TSI GTI 200/207 HP | B | K`,
  'Volkswagen|Passat,Passat Variant': `
2005-2010 | 1.6 FSI 115 HP | B | M
2007-2014 | 1.4 TSI 122 HP | B | MK
2007-2014 | 1.8 TSI 160 HP | B | MK
2005-2010 | 1.9 TDI 105 HP | D | MK
2009-2014 | 1.6 TDI 105 HP | D | MK
2005-2014 | 2.0 TDI 140/170 HP | D | MK
2014-2023 | 1.4 TSI 125/150 HP | B | MK
2019-2023 | 1.5 TSI 150 HP | B | K
2014-2023 | 1.6 TDI 120 HP | D | MK
2014-2023 | 2.0 TDI 150/190/240 HP | D | MK
2015-2023 | 1.4 GTE 218 HP | P | K
2024- | 1.5 eTSI 150 HP | B | K
2024- | 2.0 TDI 150/193 HP | D | K
2024- | 1.5 eHybrid 204/272 HP | P | K`,
  'Volkswagen|Jetta': `
2005-2010 | 1.6 102 HP | B | MO
2005-2010 | 1.4 TSI 122/140 HP | B | MK
2005-2010 | 1.9 TDI 105 HP | D | MK
2005-2010 | 2.0 TDI 140 HP | D | MK
2011-2018 | 1.2 TSI 105 HP | B | MK
2011-2018 | 1.4 TSI 122/125/150 HP | B | MK
2011-2018 | 1.6 102/110 HP | B | MO
2011-2018 | 1.6 TDI 105/110 HP | D | MK
2011-2018 | 2.0 TDI 140/150 HP | D | MK`,
  'Volkswagen|Tiguan,Tiguan Allspace': `
2007-2016 | 1.4 TSI 122/150/160 HP | B | MK
2007-2016 | 2.0 TSI 170/200 HP | B | O
2007-2016 | 2.0 TDI 110/140/170 HP | D | MKO
2016-2024 | 1.4 TSI 125/150 HP | B | MK
2018-2024 | 1.5 TSI 130/150 HP | B | MK
2016-2024 | 2.0 TSI 180/220 HP | B | K
2016-2024 | 2.0 TDI 115/150/190/240 HP | D | MK
2021-2024 | 1.4 eHybrid 245 HP | P | K
2024- | 1.5 eTSI 150 HP | B | K
2024- | 2.0 TSI 204/265 HP | B | K
2024- | 2.0 TDI 150/193 HP | D | K
2024- | 1.5 eHybrid 204/272 HP | P | K`,
  'Volkswagen|T-Roc': `
2017- | 1.0 TSI 110/115 HP | B | M
2017- | 1.5 TSI 150 HP | B | MK
2017-2022 | 1.6 TDI 115 HP | D | M
2017- | 2.0 TDI 150 HP | D | MK
2017- | 2.0 TSI 190 HP | B | K
2019- | 2.0 TSI R 300 HP | B | K`,
  'Volkswagen|T-Cross': `
2019- | 1.0 TSI 95/110/115 HP | B | MK
2019- | 1.5 TSI 150 HP | B | K
2019-2021 | 1.6 TDI 95 HP | D | MK`,
  'Volkswagen|Caddy': `
2004-2015 | 1.6 102 HP | B | M
2004-2010 | 1.9 TDI 105 HP | D | MK
2010-2020 | 1.6 TDI 75/102 HP | D | MK
2010-2020 | 2.0 TDI 75/102/150 HP | D | MK
2015-2020 | 1.0 TSI 102 HP | B | M
2010-2020 | 1.2 TSI 84/105 HP | B | M
2020- | 1.5 TSI 114 HP | B | MK
2020- | 2.0 TDI 75/102/122 HP | D | MK`,
  'Volkswagen|Transporter,Caravelle,Multivan': `
2003-2009 | 1.9 TDI 85/105 HP | D | M
2003-2009 | 2.5 TDI 130/174 HP | D | MO
2009-2015 | 2.0 TDI 84/102/140/180 HP | D | MK
2015-2024 | 2.0 TDI 102/110/150/204 HP | D | MK`,
  'Skoda|Octavia': `
2004-2013 | 1.4 75/80 HP | B | M
2004-2013 | 1.6 102 HP | B | MO
2004-2008 | 1.6 FSI 115 HP | B | MO
2010-2013 | 1.2 TSI 105 HP | B | MK
2008-2013 | 1.4 TSI 122 HP | B | MK
2008-2013 | 1.8 TSI 160 HP | B | MK
2004-2010 | 1.9 TDI 105 HP | D | MK
2009-2013 | 1.6 TDI 105 HP | D | MK
2004-2013 | 2.0 TDI 140/170 HP | D | MK
2013-2020 | 1.2 TSI 105/110 HP | B | MK
2013-2020 | 1.4 TSI 140/150 HP | B | MK
2017-2020 | 1.0 TSI 115 HP | B | MK
2018-2020 | 1.5 TSI 150 HP | B | MK
2013-2020 | 1.6 TDI 90/105/110/115 HP | D | MK
2013-2020 | 2.0 TDI 150/184 HP | D | MK
2020- | 1.0 TSI 110 HP | B | M
2020- | 1.0 e-TEC 110 HP | B | K
2020- | 1.5 TSI 150 HP | B | M
2020- | 1.5 e-TEC 150 HP | B | K
2020- | 2.0 TDI 115/150 HP | D | MK
2020- | 1.4 TSI iV 204 HP | P | K`,
  'Skoda|Superb': `
2008-2015 | 1.4 TSI 125 HP | B | M
2008-2015 | 1.8 TSI 160 HP | B | MK
2009-2015 | 1.6 TDI 105 HP | D | MK
2008-2015 | 2.0 TDI 140/170 HP | D | MK
2015-2023 | 1.4 TSI 125/150 HP | B | MK
2018-2023 | 1.5 TSI 150 HP | B | K
2015-2023 | 1.6 TDI 120 HP | D | MK
2015-2023 | 2.0 TDI 150/190 HP | D | MK
2015-2023 | 2.0 TSI 220/280 HP | B | K
2019-2023 | 1.4 TSI iV 218 HP | P | K
2024- | 1.5 TSI mHEV 150 HP | B | K
2024- | 2.0 TDI 150/193 HP | D | K
2024- | 1.5 TSI iV 204 HP | P | K`,
  'Skoda|Fabia': `
2007-2014 | 1.2 60/70 HP | B | M
2007-2014 | 1.4 85 HP | B | M
2010-2014 | 1.2 TSI 86/105 HP | B | MK
2007-2014 | 1.6 TDI 75/90/105 HP | D | M
2014-2021 | 1.0 MPI 60/75 HP | B | M
2014-2018 | 1.2 TSI 90/110 HP | B | MK
2017-2021 | 1.0 TSI 95/110 HP | B | MK
2014-2018 | 1.4 TDI 75/90/105 HP | D | MK
2021- | 1.0 MPI 80 HP | B | M
2021- | 1.0 TSI 95/110 HP | B | MK
2021- | 1.5 TSI 150 HP | B | K`,
  'Skoda|Rapid': `
2012-2019 | 1.2 75 HP | B | M
2012-2017 | 1.2 TSI 86/90/105/110 HP | B | MK
2012-2017 | 1.4 TSI 122/125 HP | B | K
2017-2019 | 1.0 TSI 95/110 HP | B | MK
2012-2015 | 1.6 TDI 90/105 HP | D | MK
2015-2019 | 1.4 TDI 90 HP | D | MK
2017-2019 | 1.6 TDI 116 HP | D | MK`,
  'Skoda|Scala,Kamiq': `
2019- | 1.0 TSI 95/110/115 HP | B | MK
2019- | 1.5 TSI 150 HP | B | MK
2019-2021 | 1.6 TDI 115 HP | D | MK`,
  'Skoda|Karoq': `
2017- | 1.0 TSI 110/115 HP | B | MK
2018- | 1.5 TSI 150 HP | B | MK
2017-2020 | 1.6 TDI 115 HP | D | MK
2017- | 2.0 TDI 150 HP | D | MK`,
  'Skoda|Kodiaq': `
2016-2024 | 1.4 TSI 125/150 HP | B | MK
2019-2024 | 1.5 TSI 150 HP | B | MK
2016-2024 | 2.0 TSI 180/190/245 HP | B | K
2016-2024 | 2.0 TDI 150/190/200 HP | D | MK
2024- | 1.5 TSI mHEV 150 HP | B | K
2024- | 2.0 TSI 204/265 HP | B | K
2024- | 2.0 TDI 150/193 HP | D | K
2024- | 1.5 TSI iV 204 HP | P | K`,
  'Seat|Leon': `
2005-2012 | 1.4 85 HP | B | M
2005-2012 | 1.6 102 HP | B | MO
2007-2012 | 1.4 TSI 125 HP | B | M
2005-2010 | 1.9 TDI 105 HP | D | M
2009-2012 | 1.6 TDI 105 HP | D | MK
2005-2012 | 2.0 TDI 140/170 HP | D | MK
2012-2017 | 1.2 TSI 86/105/110 HP | B | MK
2012-2020 | 1.4 TSI 122/125/140/150 HP | B | MK
2017-2020 | 1.0 TSI 115 HP | B | MK
2018-2020 | 1.5 TSI 130/150 HP | B | MK
2012-2020 | 1.6 TDI 90/105/110/115 HP | D | MK
2012-2020 | 2.0 TDI 150/184 HP | D | MK
2020- | 1.0 TSI 110 HP | B | M
2020- | 1.0 eTSI 110 HP | B | K
2020- | 1.5 TSI 130/150 HP | B | M
2020- | 1.5 eTSI 150 HP | B | K
2020- | 2.0 TDI 115/150 HP | D | MK
2020- | 1.4 e-Hybrid 204 HP | P | K`,
  'Seat|Ibiza': `
2008-2017 | 1.2 60/70 HP | B | M
2008-2015 | 1.4 85 HP | B | MO
2015-2017 | 1.0 MPI 75 HP | B | M
2010-2017 | 1.2 TSI 90/105 HP | B | MK
2008-2015 | 1.6 TDI 75/90/105 HP | D | MK
2015-2017 | 1.4 TDI 75/90/105 HP | D | M
2017- | 1.0 MPI 65/75/80 HP | B | M
2017- | 1.0 TSI 95/110/115 HP | B | MK
2018- | 1.5 TSI 150 HP | B | MK
2017-2021 | 1.6 TDI 80/95 HP | D | MK`,
  'Seat|Arona': `
2017- | 1.0 TSI 95/110/115 HP | B | MK
2018- | 1.5 TSI 150 HP | B | MK
2017-2021 | 1.6 TDI 95/115 HP | D | MK`,
  'Seat|Ateca': `
2016- | 1.0 TSI 110/115 HP | B | M
2016-2018 | 1.4 TSI 150 HP | B | MK
2018- | 1.5 TSI 150 HP | B | MK
2016-2020 | 1.6 TDI 115 HP | D | MK
2016- | 2.0 TDI 150/190 HP | D | MK`,
  'Audi|A3': `
2003-2012 | 1.6 102 HP | B | MO
2010-2012 | 1.2 TFSI 105 HP | B | MK
2007-2012 | 1.4 TFSI 125 HP | B | MK
2007-2012 | 1.8 TFSI 160 HP | B | MK
2003-2009 | 1.9 TDI 105 HP | D | MK
2009-2012 | 1.6 TDI 90/105 HP | D | MK
2003-2012 | 2.0 TDI 140/170 HP | D | MK
2012-2016 | 1.2 TFSI 105/110 HP | B | MK
2012-2018 | 1.4 TFSI 122/125/140/150 HP | B | MK
2016-2020 | 1.0 TFSI 115/116 HP | B | MK
2018-2020 | 1.5 TFSI 150 HP | B | MK
2012-2020 | 1.6 TDI 105/110/116 HP | D | MK
2012-2020 | 2.0 TDI 150/184 HP | D | MK
2020- | 30 TFSI 110 HP | B | MK
2020- | 35 TFSI 150 HP | B | K
2020- | 30 TDI 116 HP | D | MK
2020- | 35 TDI 150 HP | D | K
2020- | 40 TFSI e 204 HP | P | K`,
  'Audi|A4': `
2008-2015 | 1.8 TFSI 120/160/170 HP | B | MCK
2008-2015 | 2.0 TFSI 180/211/225 HP | B | MCK
2008-2015 | 2.0 TDI 120/136/143/150/177 HP | D | MCK
2015-2024 | 1.4 TFSI 150 HP | B | MK
2015-2024 | 2.0 TFSI 190/204 HP | B | K
2015-2024 | 2.0 TDI 150/163/190/204 HP | D | MK
2018-2024 | 45 TFSI 245/265 HP | B | K`,
  'Audi|A6': `
2011-2018 | 2.0 TFSI 180/252 HP | B | CK
2014-2018 | 1.8 TFSI 190 HP | B | K
2011-2018 | 2.0 TDI 177/190 HP | D | MCK
2011-2018 | 3.0 TDI 204/218/245/272 HP | D | CK
2018- | 40 TFSI 204 HP | B | K
2018- | 45 TFSI 245/265 HP | B | K
2018- | 40 TDI 204 HP | D | K
2018- | 50 TDI 286 HP | D | O
2019- | 55 TFSI e 367 HP | P | K`,
  'Audi|Q3': `
2011-2018 | 1.4 TFSI 150 HP | B | MK
2011-2018 | 2.0 TFSI 170/180/220 HP | B | K
2011-2018 | 2.0 TDI 140/150/177/184 HP | D | MK
2018- | 35 TFSI 150 HP | B | MK
2018- | 40 TFSI 190 HP | B | K
2018- | 45 TFSI 230/245 HP | B | K
2018- | 35 TDI 150 HP | D | MK
2018- | 40 TDI 190/200 HP | D | K
2021- | 45 TFSI e 245 HP | P | K`,

  // ── Ford ─────────────────────────────────────────────────────
  'Ford|Focus': `
2005-2011 | 1.4 80 HP | B | M
2005-2011 | 1.6 100/115 HP | B | MO
2005-2011 | 1.6 TDCi 90/109 HP | D | M
2005-2011 | 1.8 TDCi 115 HP | D | M
2005-2011 | 2.0 TDCi 136 HP | D | MO
2011-2018 | 1.6 Ti-VCT 105/125 HP | B | MK
2012-2018 | 1.0 EcoBoost 100/125 HP | B | MO
2014-2018 | 1.5 EcoBoost 150/182 HP | B | MO
2011-2015 | 1.6 TDCi 95/115 HP | D | M
2015-2018 | 1.5 TDCi 95/120 HP | D | MK
2011-2018 | 2.0 TDCi 150/163 HP | D | MK
2018- | 1.5 Ti-VCT 123 HP | B | MO
2018- | 1.0 EcoBoost 100/125 HP | B | MO
2020- | 1.0 EcoBoost Hybrid 125/155 HP | H | MK
2018- | 1.5 EcoBoost 150/182 HP | B | MO
2018- | 1.5 EcoBlue 95/115/120 HP | D | MO
2018- | 2.0 EcoBlue 150 HP | D | MO`,
  'Ford|Fiesta': `
2008-2017 | 1.25 60/82 HP | B | M
2008-2017 | 1.4 96 HP | B | MO
2013-2017 | 1.0 EcoBoost 100/125 HP | B | MK
2008-2012 | 1.4 TDCi 68/70 HP | D | M
2008-2012 | 1.6 TDCi 75/95 HP | D | M
2012-2017 | 1.5 TDCi 75/95 HP | D | M
2017-2023 | 1.1 70/75/85 HP | B | M
2017-2023 | 1.0 EcoBoost 100/125/140 HP | B | MO
2020-2023 | 1.0 EcoBoost Hybrid 125 HP | H | MK
2017-2022 | 1.5 TDCi 85/120 HP | D | M`,
  'Ford|Puma': `
2019- | 1.0 EcoBoost 125 HP | B | MK
2019- | 1.0 EcoBoost Hybrid 125/155 HP | H | MK
2020-2022 | 1.5 EcoBlue 120 HP | D | M`,
  'Ford|Kuga': `
2013-2019 | 1.5 EcoBoost 120/150/182 HP | B | MO
2013-2016 | 1.6 EcoBoost 150/182 HP | B | MO
2016-2019 | 1.5 TDCi 120 HP | D | MK
2013-2019 | 2.0 TDCi 140/150/180 HP | D | MK
2020- | 1.5 EcoBoost 120/150 HP | B | M
2020- | 1.5 EcoBlue 120 HP | D | MO
2020- | 2.0 EcoBlue Hybrid 150 HP | H | MO
2020- | 2.5 Hybrid 183/190 HP | H | C
2020- | 2.5 Plug-in Hybrid 225/243 HP | P | C`,
  'Ford|Transit Courier,Tourneo Courier': `
2014-2023 | 1.0 EcoBoost 100 HP | B | M
2014-2018 | 1.6 TDCi 95 HP | D | M
2014-2023 | 1.5 TDCi 75/95/100 HP | D | M
2024- | 1.0 EcoBoost 125 HP | B | MK
2024- | 1.5 EcoBlue 100 HP | D | M`,
  'Ford|Transit Connect,Tourneo Connect': `
2002-2013 | 1.8 TDCi 75/90/110 HP | D | M
2013-2022 | 1.0 EcoBoost 100 HP | B | M
2013-2016 | 1.6 TDCi 95/115 HP | D | M
2015-2022 | 1.5 TDCi 75/100/120 HP | D | MO
2022- | 1.5 EcoBoost 114 HP | B | MK
2022- | 2.0 EcoBlue 102/122 HP | D | MK`,
  'Ford|Transit Custom,Tourneo Custom': `
2012-2016 | 2.2 TDCi 100/125/155 HP | D | M
2016-2023 | 2.0 EcoBlue 105/130/170/185 HP | D | MO
2023- | 2.0 EcoBlue 110/136/150/170 HP | D | MO`,
  'Ford|Transit': `
2000-2014 | 2.4 TDCi 100/115/140 HP | D | M
2006-2016 | 2.2 TDCi 100/125/155 HP | D | M
2016- | 2.0 EcoBlue 105/130/170 HP | D | MO`,
  'Ford|Ranger': `
2012-2022 | 2.2 TDCi 150/160 HP | D | MO
2012-2019 | 3.2 TDCi 200 HP | D | MO
2019-2022 | 2.0 EcoBlue 170/213 HP | D | O
2023- | 2.0 EcoBlue 170/205 HP | D | MO
2023- | 3.0 V6 EcoBlue 240 HP | D | O`,

  // ── Toyota / Honda ───────────────────────────────────────────
  'Toyota|Corolla': `
2007-2013 | 1.33 VVT-i 101 HP | B | M
2007-2013 | 1.6 VVT-i 124/132 HP | B | MO
2007-2013 | 1.4 D-4D 90 HP | D | MY
2007-2013 | 2.0 D-4D 126 HP | D | M
2013-2019 | 1.33 VVT-i 99 HP | B | M
2013-2019 | 1.6 Valvematic 132 HP | B | MC
2013-2019 | 1.4 D-4D 90 HP | D | MY
2019-2022 | 1.6 132 HP | B | MC
2019-2021 | 1.2 Turbo 116 HP | B | M
2022- | 1.5 125 HP | B | MC
2019- | 1.8 Hybrid 122/140 HP | H | C
2019- | 2.0 Hybrid 180/196 HP | H | C`,
  'Toyota|Corolla Cross': `
2022- | 1.8 Hybrid 140 HP | H | C
2022- | 2.0 Hybrid 197 HP | H | C`,
  'Toyota|Yaris': `
2005-2011 | 1.0 VVT-i 69 HP | B | M
2005-2011 | 1.3 VVT-i 87 HP | B | MY
2005-2011 | 1.4 D-4D 90 HP | D | MY
2011-2020 | 1.0 VVT-i 69/72 HP | B | M
2011-2020 | 1.33 VVT-i 99/100 HP | B | MC
2017-2020 | 1.5 VVT-i 111 HP | B | MC
2012-2020 | 1.5 Hybrid 100 HP | H | C
2011-2017 | 1.4 D-4D 90 HP | D | M
2020- | 1.0 VVT-i 72 HP | B | M
2020- | 1.5 125 HP | B | MC
2020- | 1.5 Hybrid 116/130 HP | H | C`,
  'Toyota|Yaris Cross': `
2021- | 1.5 125 HP | B | MC
2021- | 1.5 Hybrid 116/130 HP | H | C`,
  'Toyota|Auris': `
2007-2012 | 1.33 VVT-i 101 HP | B | M
2007-2012 | 1.6 VVT-i 124/132 HP | B | MY
2007-2012 | 1.4 D-4D 90 HP | D | MY
2010-2012 | 1.8 Hybrid 136 HP | H | C
2012-2018 | 1.33 VVT-i 99 HP | B | M
2012-2018 | 1.6 Valvematic 132 HP | B | MC
2015-2018 | 1.2 Turbo 116 HP | B | MC
2012-2018 | 1.4 D-4D 90 HP | D | MY
2012-2018 | 1.8 Hybrid 136 HP | H | C`,
  'Toyota|C-HR': `
2016-2023 | 1.2 Turbo 116 HP | B | MC
2016-2023 | 1.8 Hybrid 122 HP | H | C
2019-2023 | 2.0 Hybrid 184 HP | H | C
2023- | 1.8 Hybrid 140 HP | H | C
2023- | 2.0 Hybrid 197 HP | H | C
2024- | 2.0 Plug-in Hybrid 223 HP | P | C`,
  'Toyota|RAV4': `
2013-2018 | 2.0 VVT-i 151 HP | B | MC
2013-2016 | 2.0 D-4D 124 HP | D | M
2013-2016 | 2.2 D-4D 150 HP | D | MO
2016-2018 | 2.5 Hybrid 197 HP | H | C
2019- | 2.0 175 HP | B | MC
2019- | 2.5 Hybrid 218/222 HP | H | C
2020- | 2.5 Plug-in Hybrid 306 HP | P | C`,
  'Toyota|Hilux': `
2005-2015 | 2.5 D-4D 120/144 HP | D | M
2005-2015 | 3.0 D-4D 171 HP | D | MO
2016- | 2.4 D-4D 150 HP | D | MO
2020- | 2.8 D-4D 204 HP | D | O`,
  'Honda|Civic': `
2006-2011 | 1.4 i-VTEC 100 HP | B | MY
2006-2011 | 1.6 i-VTEC 125 HP | B | MO
2006-2011 | 1.8 i-VTEC 140 HP | B | MO
2006-2011 | 2.2 i-CTDi 140 HP | D | M
2012-2016 | 1.4 i-VTEC 100 HP | B | M
2012-2016 | 1.6 i-VTEC 125 HP | B | MO
2012-2016 | 1.8 i-VTEC 142 HP | B | MO
2013-2016 | 1.6 i-DTEC 120 HP | D | M
2016-2021 | 1.0 VTEC Turbo 129 HP | B | MC
2016-2021 | 1.5 VTEC Turbo 182 HP | B | MC
2016-2021 | 1.6 i-VTEC 125 HP | B | MC
2017-2021 | 1.6 i-DTEC 120 HP | D | MO
2021- | 1.5 VTEC Turbo 182 HP | B | C
2022- | 2.0 e:HEV 184 HP | H | O`,
  'Honda|City': `
2009-2014 | 1.4 i-VTEC 100 HP | B | MO
2020- | 1.5 i-VTEC 121 HP | B | MC`,
  'Honda|Jazz': `
2008-2015 | 1.2 i-VTEC 90 HP | B | M
2008-2015 | 1.4 i-VTEC 100 HP | B | MYC
2015-2020 | 1.3 i-VTEC 102 HP | B | MC
2020- | 1.5 e:HEV 109/122 HP | H | O`,
  'Honda|CR-V': `
2012-2018 | 2.0 i-VTEC 155 HP | B | MO
2012-2018 | 1.6 i-DTEC 120/160 HP | D | MO
2012-2015 | 2.2 i-DTEC 150 HP | D | MO
2018-2023 | 1.5 VTEC Turbo 173/193 HP | B | MC
2018-2023 | 2.0 i-MMD Hybrid 184 HP | H | O
2023- | 2.0 e:HEV 184 HP | H | O
2023- | 2.0 e:PHEV 184 HP | P | O`,
  'Honda|HR-V': `
2015-2021 | 1.5 i-VTEC 130 HP | B | MC
2015-2021 | 1.6 i-DTEC 120 HP | D | M
2021- | 1.5 e:HEV 131 HP | H | O`,

  // ── Hyundai / Kia ────────────────────────────────────────────
  'Hyundai|i10': `
2008-2013 | 1.1 66 HP | B | MO
2008-2013 | 1.2 78 HP | B | MO
2013-2019 | 1.0 66 HP | B | M
2013-2019 | 1.25 87 HP | B | MO
2020- | 1.0 MPI 67 HP | B | MY
2020- | 1.2 MPI 84 HP | B | MY`,
  'Hyundai|i20': `
2008-2014 | 1.25 78 HP | B | M
2008-2014 | 1.4 100 HP | B | MO
2008-2014 | 1.4 CRDi 75/90 HP | D | M
2012-2014 | 1.1 CRDi 75 HP | D | M
2014-2020 | 1.25 75/84 HP | B | M
2014-2020 | 1.4 MPI 100 HP | B | MO
2016-2020 | 1.0 T-GDi 100/120 HP | B | MK
2014-2020 | 1.4 CRDi 90 HP | D | M
2020- | 1.2 MPI 84 HP | B | M
2020- | 1.4 MPI 100 HP | B | O
2020- | 1.0 T-GDi 100 HP | B | MK`,
  'Hyundai|i30': `
2007-2012 | 1.4 109 HP | B | M
2007-2012 | 1.6 126 HP | B | MO
2007-2012 | 1.6 CRDi 90/115 HP | D | MO
2012-2017 | 1.4 100 HP | B | M
2012-2017 | 1.6 GDI 135 HP | B | MOK
2012-2017 | 1.4 CRDi 90 HP | D | M
2012-2017 | 1.6 CRDi 110/128/136 HP | D | MOK
2017- | 1.4 MPI 100 HP | B | M
2017- | 1.0 T-GDi 120 HP | B | MK
2017-2020 | 1.4 T-GDi 140 HP | B | MK
2020- | 1.5 T-GDi 160 HP | B | MK
2017- | 1.6 CRDi 115/136 HP | D | MK`,
  'Hyundai|Accent Blue': `
2011-2018 | 1.4 CVVT 109 HP | B | MO
2011-2018 | 1.6 CRDi 128/136 HP | D | MO`,
  'Hyundai|Accent Era': `
2006-2012 | 1.4 97 HP | B | MO
2006-2012 | 1.5 CRDi 110 HP | D | M`,
  'Hyundai|Elantra': `
2011-2016 | 1.6 D-CVVT 128 HP | B | MO
2011-2016 | 1.6 CRDi 128 HP | D | MO
2016-2020 | 1.6 MPI 128 HP | B | MO
2016-2020 | 1.6 CRDi 136 HP | D | MK
2021- | 1.6 MPI 123 HP | B | MC`,
  'Hyundai|Tucson': `
2004-2010 | 2.0 141 HP | B | MO
2004-2010 | 2.0 CRDi 112/140 HP | D | MO
2015-2020 | 1.6 GDI 132 HP | B | M
2015-2020 | 1.6 T-GDI 177 HP | B | MK
2015-2018 | 1.7 CRDi 116/141 HP | D | MK
2018-2020 | 1.6 CRDi 115/136 HP | D | MK
2015-2020 | 2.0 CRDi 136/185 HP | D | MO
2021- | 1.6 T-GDI 150/180 HP | B | MK
2021- | 1.6 T-GDI Hybrid 230 HP | H | O
2021- | 1.6 T-GDI Plug-in Hybrid 265 HP | P | O
2021- | 1.6 CRDi 115/136 HP | D | MK`,
  'Hyundai|ix35': `
2010-2015 | 1.6 GDI 135 HP | B | M
2010-2015 | 2.0 163 HP | B | MO
2010-2015 | 1.7 CRDi 116 HP | D | M
2010-2015 | 2.0 CRDi 136/184 HP | D | MO`,
  'Hyundai|Bayon': `
2021- | 1.2 MPI 84 HP | B | M
2021- | 1.4 MPI 100 HP | B | O
2021- | 1.0 T-GDi 100 HP | B | MK`,
  'Hyundai|Kona': `
2017-2023 | 1.0 T-GDi 120 HP | B | M
2017-2023 | 1.6 T-GDi 177/198 HP | B | K
2018-2021 | 1.6 CRDi 115/136 HP | D | MK
2019-2023 | 1.6 GDi Hybrid 141 HP | H | K
2018- | Elektrik 136/204 HP | E | O
2023- | 1.0 T-GDi 120 HP | B | MK
2023- | 1.6 GDi Hybrid 141 HP | H | K`,
  'Hyundai|Getz': `
2002-2011 | 1.1 63 HP | B | M
2002-2011 | 1.3 82 HP | B | MO
2005-2011 | 1.4 97 HP | B | MO
2005-2011 | 1.5 CRDi 88/110 HP | D | M`,
  'Kia|Sportage': `
2010-2015 | 1.6 GDI 135 HP | B | M
2010-2015 | 2.0 163 HP | B | MO
2010-2015 | 1.7 CRDi 116 HP | D | M
2010-2015 | 2.0 CRDi 136/184 HP | D | MO
2016-2021 | 1.6 GDI 132 HP | B | MO
2016-2021 | 1.6 T-GDI 177 HP | B | MK
2016-2018 | 1.7 CRDi 115/141 HP | D | MK
2018-2021 | 1.6 CRDi 115/136 HP | D | MK
2016-2021 | 2.0 CRDi 136/185 HP | D | MO
2022- | 1.6 T-GDI 150/180 HP | B | MK
2022- | 1.6 T-GDI Hybrid 230 HP | H | O
2022- | 1.6 T-GDI Plug-in Hybrid 265 HP | P | O
2022- | 1.6 CRDi 115/136 HP | D | MK`,
  'Kia|Ceed,Ceed SW,ProCeed,XCeed': `
2006-2012 | 1.4 109 HP | B | M
2006-2012 | 1.6 122/126 HP | B | MO
2006-2012 | 1.6 CRDi 90/115/128 HP | D | MO
2012-2018 | 1.4 100 HP | B | M
2012-2018 | 1.6 GDI 135 HP | B | MOK
2015-2018 | 1.0 T-GDI 100/120 HP | B | M
2012-2018 | 1.4 CRDi 90 HP | D | M
2012-2018 | 1.6 CRDi 110/128/136 HP | D | MOK
2018- | 1.4 MPI 100 HP | B | M
2018- | 1.0 T-GDI 100/120 HP | B | MK
2018-2020 | 1.4 T-GDI 140 HP | B | MK
2020- | 1.5 T-GDI 160 HP | B | MK
2018- | 1.6 CRDi 115/136 HP | D | MK
2020- | 1.6 GDI Plug-in Hybrid 141 HP | P | K`,
  'Kia|Rio': `
2011-2017 | 1.25 85 HP | B | M
2011-2017 | 1.4 109 HP | B | MO
2011-2017 | 1.1 CRDi 75 HP | D | M
2011-2017 | 1.4 CRDi 90 HP | D | M
2017-2023 | 1.2 MPI 84 HP | B | M
2017-2023 | 1.4 MPI 100 HP | B | O
2017-2023 | 1.0 T-GDI 100/120 HP | B | MK
2017-2020 | 1.4 CRDi 77/90 HP | D | M`,
  'Kia|Picanto': `
2011-2017 | 1.0 69 HP | B | M
2011-2017 | 1.25 85 HP | B | MO
2017- | 1.0 MPI 67 HP | B | MOY
2017- | 1.25 MPI 84 HP | B | MO
2017- | 1.0 T-GDI 100 HP | B | M`,
  'Kia|Stonic': `
2017- | 1.2 MPI 84 HP | B | M
2017- | 1.4 MPI 100 HP | B | MO
2017- | 1.0 T-GDI 100/120 HP | B | MK
2017-2020 | 1.6 CRDi 110/115 HP | D | M`,

  // ── Opel ─────────────────────────────────────────────────────
  'Opel|Astra': `
2004-2010 | 1.4 90 HP | B | M
2004-2010 | 1.6 105/115 HP | B | MYO
2004-2010 | 1.3 CDTI 90 HP | D | M
2004-2010 | 1.7 CDTI 80/100/110/125 HP | D | M
2004-2010 | 1.9 CDTI 120/150 HP | D | MO
2009-2015 | 1.4 100 HP | B | M
2009-2015 | 1.4 Turbo 120/140 HP | B | MO
2009-2015 | 1.6 115 HP | B | MO
2009-2015 | 1.6 Turbo 180 HP | B | MO
2009-2015 | 1.3 CDTI 95 HP | D | M
2009-2015 | 1.7 CDTI 110/125/130 HP | D | MO
2013-2015 | 1.6 CDTI 110/136 HP | D | M
2009-2015 | 2.0 CDTI 160/165 HP | D | MO
2015-2021 | 1.0 Turbo 105 HP | B | M
2015-2019 | 1.4 Turbo 125/150 HP | B | MOC
2015-2019 | 1.6 CDTI 95/110/136 HP | D | MO
2019-2021 | 1.2 Turbo 110/130/145 HP | B | M
2019-2021 | 1.4 Turbo 145 HP | B | C
2019-2021 | 1.5 CDTI 105/122 HP | D | MO
2022- | 1.2 Turbo 110/130 HP | B | MO
2022- | 1.5 Diesel 130 HP | D | MO
2024- | 1.2 Hybrid 136 HP | H | K
2022- | 1.6 Plug-in Hybrid 180/225 HP | P | O`,
  'Opel|Corsa': `
2006-2014 | 1.0 60 HP | B | M
2006-2014 | 1.2 80 HP | B | MY
2006-2014 | 1.4 90/100 HP | B | MO
2006-2014 | 1.3 CDTI 75/90/95 HP | D | MY
2014-2019 | 1.2 70 HP | B | M
2014-2019 | 1.4 75/90 HP | B | MYO
2014-2019 | 1.0 Turbo 90/115 HP | B | M
2014-2019 | 1.3 CDTI 75/95 HP | D | MY
2019- | 1.2 75 HP | B | M
2019- | 1.2 Turbo 100/130 HP | B | MO
2019-2023 | 1.5 Diesel 100 HP | D | M
2024- | 1.2 Hybrid 100/136 HP | H | K`,
  'Opel|Insignia': `
2008-2017 | 1.6 115 HP | B | M
2008-2017 | 1.4 Turbo 140 HP | B | MO
2008-2017 | 1.6 Turbo 170/180 HP | B | MO
2008-2017 | 2.0 Turbo 220/250 HP | B | O
2008-2017 | 2.0 CDTI 110/130/160/170/195 HP | D | MO
2015-2017 | 1.6 CDTI 120/136 HP | D | MO
2017-2022 | 1.5 Turbo 140/165 HP | B | MO
2017-2022 | 2.0 Turbo 200/230 HP | B | O
2017-2022 | 1.6 CDTI 110/136 HP | D | MO
2017-2022 | 2.0 CDTI 170/174 HP | D | O`,
  'Opel|Mokka,Mokka X': `
2012-2019 | 1.6 115 HP | B | M
2012-2019 | 1.4 Turbo 140 HP | B | MO
2012-2015 | 1.7 CDTI 130 HP | D | MO
2015-2019 | 1.6 CDTI 110/136 HP | D | MO
2020- | 1.2 Turbo 100/130 HP | B | MO
2020-2023 | 1.5 Diesel 110 HP | D | M
2024- | 1.2 Hybrid 136 HP | H | K`,
  'Opel|Crossland,Crossland X': `
2017-2024 | 1.2 83 HP | B | M
2017-2024 | 1.2 Turbo 110/130 HP | B | MO
2017-2018 | 1.6 Diesel 99/120 HP | D | M
2018-2024 | 1.5 Diesel 102/110/120 HP | D | MO`,
  'Opel|Grandland,Grandland X': `
2017-2024 | 1.2 Turbo 130 HP | B | MO
2017-2024 | 1.5 Diesel 130 HP | D | MO
2018-2020 | 2.0 Diesel 177 HP | D | O
2020-2024 | 1.6 Plug-in Hybrid 225/300 HP | P | O
2024- | 1.2 Hybrid 136/145 HP | H | K`,
  'Opel|Combo': `
2012-2018 | 1.4 95 HP | B | M
2012-2018 | 1.3 CDTI 90/95 HP | D | MY
2012-2018 | 1.6 CDTI 90/105/120 HP | D | M
${PSA_VAN_3}`,

  // ── Peugeot / Citroen ────────────────────────────────────────
  'Peugeot|206,206+': `
1998-2012 | 1.4 75 HP | B | M
1998-2012 | 1.6 16V 110 HP | B | MO
1998-2012 | 1.4 HDi 68 HP | D | M
1998-2012 | 1.6 HDi 90/110 HP | D | M`,
  'Peugeot|207': `
2006-2014 | 1.4 75/90/95 HP | B | M
2006-2014 | 1.6 VTi 120 HP | B | MO
2006-2014 | 1.6 THP 150/156 HP | B | M
2006-2014 | 1.4 HDi 68 HP | D | M
2006-2014 | 1.6 HDi 90/110/112 HP | D | M`,
  'Peugeot|208': `
2012-2019 | 1.0 VTi 68 HP | B | M
2012-2019 | 1.2 VTi 82 HP | B | MY
2014-2019 | 1.2 PureTech 82 HP | B | MY
2015-2019 | 1.2 PureTech 110 HP | B | MO
2012-2015 | 1.6 VTi 120 HP | B | O
2013-2019 | 1.6 THP GTi 200/208 HP | B | M
2012-2015 | 1.4 HDi 68 HP | D | M
2012-2015 | 1.4 e-HDi 68 HP | D | Y
2012-2015 | 1.6 e-HDi 92 HP | D | M
2014-2019 | 1.6 BlueHDi 75/100 HP | D | M
2019- | 1.2 PureTech 75 HP | B | M
2019- | 1.2 PureTech 100 HP | B | MO
2019-2023 | 1.2 PureTech 130 HP | B | O
2019- | 1.5 BlueHDi 100 HP | D | M
2024- | 1.2 Hybrid 100/110 HP | H | K`,
  'Peugeot|301': `
2012-2023 | 1.2 VTi 72/82 HP | B | M
2017-2023 | 1.2 PureTech 82 HP | B | M
2012-2018 | 1.6 VTi 115 HP | B | MO
2012-2016 | 1.6 HDi 92 HP | D | M
2016-2020 | 1.6 BlueHDi 92/100 HP | D | M
2020-2023 | 1.5 BlueHDi 102 HP | D | M`,
  'Peugeot|308': `
2007-2013 | 1.4 VTi 95 HP | B | M
2007-2013 | 1.6 VTi 120 HP | B | MO
2007-2013 | 1.6 THP 150/156 HP | B | MO
2007-2013 | 1.6 HDi 90/110/112 HP | D | MY
2007-2013 | 2.0 HDi 136/150/163 HP | D | MO
2013-2021 | 1.2 PureTech 110/130 HP | B | MO
2013-2017 | 1.6 THP 125/155 HP | B | MO
2013-2017 | 1.6 e-HDi 92/115 HP | D | MY
2014-2018 | 1.6 BlueHDi 120 HP | D | MO
2017-2021 | 1.5 BlueHDi 100/130 HP | D | MO
2013-2021 | 2.0 BlueHDi 150/180 HP | D | MO
2021- | 1.2 PureTech 110/130 HP | B | MO
2021- | 1.5 BlueHDi 130 HP | D | MO
2024- | 1.2 Hybrid 136/145 HP | H | K
2021- | 1.6 Plug-in Hybrid 180/225 HP | P | O`,
  'Peugeot|2008': `
2013-2019 | 1.2 PureTech 82 HP | B | MY
2014-2019 | 1.2 PureTech 110/130 HP | B | MO
2013-2016 | 1.6 VTi 120 HP | B | O
2013-2015 | 1.4 HDi 68 HP | D | M
2013-2016 | 1.6 e-HDi 92/115 HP | D | MY
2015-2019 | 1.6 BlueHDi 100/120 HP | D | M
2018-2019 | 1.5 BlueHDi 100/120 HP | D | M
2019- | 1.2 PureTech 100/130/155 HP | B | MO
2019- | 1.5 BlueHDi 110/130 HP | D | MO
2024- | 1.2 Hybrid 136/145 HP | H | K`,
  'Peugeot|3008,5008': `
2009-2016 | 1.6 VTi 120 HP | B | M
2009-2016 | 1.6 THP 150/156 HP | B | MO
2009-2016 | 1.6 HDi 110/115 HP | D | MY
2009-2016 | 2.0 HDi 150/163 HP | D | MO
2012-2016 | 2.0 HYbrid4 200 HP | H | Y
2016-2023 | 1.2 PureTech 130 HP | B | MO
2016-2023 | 1.6 PureTech 165/180 HP | B | O
2016-2018 | 1.6 BlueHDi 120 HP | D | MO
2018-2023 | 1.5 BlueHDi 130 HP | D | MO
2016-2023 | 2.0 BlueHDi 150/180 HP | D | MO
2019-2023 | 1.6 Plug-in Hybrid 225/300 HP | P | O
2024- | 1.2 Hybrid 136/145 HP | H | K
2024- | 1.6 Plug-in Hybrid 195 HP | P | K`,
  'Peugeot|508': `
2011-2018 | 1.6 THP 156/165 HP | B | MO
2011-2014 | 1.6 e-HDi 112/115 HP | D | MY
2014-2018 | 1.6 BlueHDi 120 HP | D | MO
2011-2018 | 2.0 HDi 140/163 HP | D | MO
2014-2018 | 2.0 BlueHDi 150/180 HP | D | MO
2018- | 1.6 PureTech 180/225 HP | B | O
2018- | 1.5 BlueHDi 130 HP | D | O
2018- | 2.0 BlueHDi 160 HP | D | O
2019- | 1.6 Plug-in Hybrid 225 HP | P | O`,
  'Peugeot|Partner,Partner Tepee,Rifter': PSA_VAN_2 + PSA_VAN_3,
  'Citroen|Berlingo': PSA_VAN_2 + PSA_VAN_3,
  'Citroen|C3': `
2009-2016 | 1.1 60 HP | B | M
2009-2016 | 1.4 73/75/95 HP | B | M
2012-2016 | 1.2 VTi 82 HP | B | M
2009-2016 | 1.6 VTi 120 HP | B | O
2009-2016 | 1.4 HDi 68/70 HP | D | M
2009-2016 | 1.6 HDi 90/92/110/115 HP | D | MY
2016-2024 | 1.2 PureTech 68/82/83/110 HP | B | MO
2016-2018 | 1.6 BlueHDi 75/100 HP | D | M
2018-2024 | 1.5 BlueHDi 100/102 HP | D | M
2024- | 1.2 PureTech 100 HP | B | M
2024- | 1.2 Hybrid 110 HP | H | K`,
  'Citroen|C3 Aircross': `
2017-2024 | 1.2 PureTech 82/110/130 HP | B | MO
2017-2018 | 1.6 BlueHDi 100/120 HP | D | M
2018-2024 | 1.5 BlueHDi 100/120 HP | D | MO
2024- | 1.2 PureTech 100 HP | B | M
2024- | 1.2 Hybrid 136 HP | H | K`,
  'Citroen|C4': `
2010-2018 | 1.4 VTi 95 HP | B | M
2010-2018 | 1.6 VTi 120 HP | B | MO
2010-2018 | 1.6 THP 156 HP | B | MO
2014-2018 | 1.2 PureTech 130 HP | B | MO
2010-2015 | 1.6 e-HDi 92/112/115 HP | D | MY
2014-2018 | 1.6 BlueHDi 100/120 HP | D | MO
2020- | 1.2 PureTech 100/130/155 HP | B | MO
2020- | 1.5 BlueHDi 110/130 HP | D | MO
2024- | 1.2 Hybrid 136 HP | H | K`,
  'Citroen|C-Elysee': `
2012-2022 | 1.2 VTi 72/82 HP | B | M
2017-2022 | 1.2 PureTech 82 HP | B | M
2012-2018 | 1.6 VTi 115 HP | B | MO
2012-2016 | 1.6 HDi 92 HP | D | M
2016-2020 | 1.6 BlueHDi 100 HP | D | M
2020-2022 | 1.5 BlueHDi 102 HP | D | M`,
  'Citroen|C5 Aircross': `
2018- | 1.2 PureTech 130 HP | B | MO
2018-2022 | 1.6 PureTech 180 HP | B | O
2018- | 1.5 BlueHDi 130 HP | D | MO
2018-2022 | 2.0 BlueHDi 180 HP | D | O
2020- | 1.6 Plug-in Hybrid 225 HP | P | O
2024- | 1.2 Hybrid 136 HP | H | K`,

  // ── Alman premium ────────────────────────────────────────────
  'BMW|1 Serisi': `
2011-2019 | 116i 136 HP | B | MO
2011-2019 | 118i 136/170 HP | B | MO
2011-2019 | 116d 116 HP | D | MO
2011-2019 | 118d 143/150 HP | D | MO
2011-2019 | 120d 184/190 HP | D | O
2019-2024 | 116i 109 HP | B | MK
2019-2024 | 118i 136/140 HP | B | MK
2019-2024 | 116d 116 HP | D | MK
2019-2024 | 118d 150 HP | D | O
2024- | 120 170 HP | B | K
2024- | 120d 163 HP | D | K`,
  'BMW|3 Serisi': `
2005-2012 | 316i 115/122 HP | B | MO
2005-2012 | 318i 129/143 HP | B | MO
2005-2012 | 320i 150/170 HP | B | MO
2005-2012 | 316d 115 HP | D | MO
2005-2012 | 318d 143 HP | D | MO
2005-2012 | 320d 163/177/184 HP | D | MO
2005-2012 | 330d 231/245 HP | D | O
2012-2019 | 316i 136 HP | B | MO
2015-2019 | 318i 136 HP | B | MO
2012-2019 | 320i 170/184 HP | B | MO
2012-2019 | 328i/330i 245/252 HP | B | O
2012-2019 | 316d 116 HP | D | MO
2012-2019 | 318d 143/150 HP | D | MO
2012-2019 | 320d 163/184/190 HP | D | MO
2012-2019 | 330d 258 HP | D | O
2019- | 318i 156 HP | B | O
2019- | 320i 184 HP | B | O
2019- | 330i 245/258 HP | B | O
2019- | 316d 122 HP | D | O
2019- | 318d 150 HP | D | O
2019- | 320d 190 HP | D | O
2019- | 330e 292 HP | P | O
2019- | M340i 374 HP | B | O`,
  'BMW|5 Serisi': `
2010-2017 | 520i 184 HP | B | O
2010-2017 | 528i 245 HP | B | O
2010-2017 | 520d 184/190 HP | D | O
2010-2017 | 525d 218 HP | D | O
2010-2017 | 530d 245/258 HP | D | O
2017-2023 | 520i 170/184 HP | B | O
2017-2023 | 530i 252 HP | B | O
2017-2023 | 520d 190 HP | D | O
2017-2023 | 530d 265/286 HP | D | O
2017-2023 | 530e 252/292 HP | P | O
2023- | 520i 208 HP | B | O
2023- | 520d 197 HP | D | O
2023- | 530e 299 HP | P | O`,
  'BMW|X1': `
2015-2022 | sDrive16d 116 HP | D | K
2015-2022 | sDrive18i 136/140 HP | B | MK
2015-2022 | sDrive18d 150 HP | D | MO
2015-2022 | xDrive20d 190 HP | D | O
2020-2022 | xDrive25e 220 HP | P | O
2022- | sDrive18i 136 HP | B | K
2022- | sDrive18d 150 HP | D | K
2022- | xDrive23i 218 HP | B | K
2022- | xDrive25e/30e 245/326 HP | P | K`,
  'Mercedes-Benz|A Serisi': `
2012-2018 | A 180 122 HP | B | MK
2012-2018 | A 200 156 HP | B | MK
2012-2018 | A 250 211/218 HP | B | K
2012-2018 | A 180 d 109 HP | D | MK
2012-2018 | A 200 d 136 HP | D | K
2018- | A 180 136 HP | B | K
2018- | A 200 163 HP | B | K
2018- | A 250 224 HP | B | K
2018- | A 180 d 116 HP | D | K
2018- | A 200 d 150 HP | D | K
2019- | A 250 e 218 HP | P | K`,
  'Mercedes-Benz|CLA,CLA Shooting Brake': `
2013-2019 | CLA 180 122 HP | B | MK
2013-2019 | CLA 200 156 HP | B | MK
2013-2019 | CLA 250 211/218 HP | B | K
2013-2019 | CLA 180 d 109 HP | D | K
2013-2019 | CLA 200 d 136 HP | D | K
2013-2019 | CLA 220 d 177 HP | D | K
2019- | CLA 180 136 HP | B | K
2019- | CLA 200 163 HP | B | K
2019- | CLA 200 d 150 HP | D | K
2020- | CLA 250 e 218 HP | P | K`,
  'Mercedes-Benz|GLA': `
2014-2019 | GLA 180 122 HP | B | MK
2014-2019 | GLA 200 156 HP | B | MK
2014-2019 | GLA 180 d 109 HP | D | K
2014-2019 | GLA 200 d 136 HP | D | K
2014-2019 | GLA 220 d 177 HP | D | K
2020- | GLA 180 136 HP | B | K
2020- | GLA 200 163 HP | B | K
2020- | GLA 200 d 150 HP | D | K
2020- | GLA 250 e 218 HP | P | K`,
  'Mercedes-Benz|C Serisi': `
2007-2014 | C 180 156 HP | B | MO
2007-2014 | C 200 184 HP | B | O
2007-2014 | C 200 CDI 136 HP | D | MO
2007-2014 | C 220 CDI 170 HP | D | MO
2007-2014 | C 250 CDI 204 HP | D | O
2014-2021 | C 160 129 HP | B | O
2014-2021 | C 180 156 HP | B | O
2014-2021 | C 200 184 HP | B | O
2014-2021 | C 300 245/258 HP | B | O
2014-2021 | C 180 d 116/122 HP | D | O
2014-2021 | C 200 d 136/160 HP | D | O
2014-2021 | C 220 d 170/194 HP | D | O
2015-2021 | C 350 e 279 HP | P | O
2021- | C 180 170 HP | B | O
2021- | C 200 204 HP | B | O
2021- | C 220 d 200 HP | D | O
2022- | C 300 e 313 HP | P | O`,
  'Mercedes-Benz|E Serisi': `
2009-2016 | E 180 156 HP | B | O
2009-2016 | E 200 184 HP | B | O
2009-2016 | E 250 211 HP | B | O
2009-2016 | E 200 CDI 136 HP | D | O
2009-2016 | E 220 CDI 170 HP | D | O
2009-2016 | E 250 CDI 204 HP | D | O
2009-2016 | E 350 CDI 231/265 HP | D | O
2016-2023 | E 180 156 HP | B | O
2016-2023 | E 200 184/197 HP | B | O
2016-2023 | E 300 245/258 HP | B | O
2016-2023 | E 200 d 150/160 HP | D | O
2016-2023 | E 220 d 194 HP | D | O
2018-2023 | E 300 e 320 HP | P | O
2023- | E 180 170 HP | B | O
2023- | E 200 204 HP | B | O
2023- | E 220 d 197 HP | D | O
2023- | E 300 e 313 HP | P | O`,
  'Mercedes-Benz|Vito': `
2003-2014 | 109/111/115/120 CDI | D | MO
2014- | 110/111/114/116/119 CDI | D | MO`,
  'Mercedes-Benz|Sprinter': `
2006-2018 | 209/211/309/311/313/316/318 CDI | D | MO
2018- | 211/214/314/316/317/319 CDI | D | MO`,

  // ── Nissan ───────────────────────────────────────────────────
  'Nissan|Qashqai': `
2007-2013 | 1.6 115/117 HP | B | MC
2007-2013 | 2.0 140/141 HP | B | MC
2007-2013 | 1.5 dCi 103/106/110 HP | D | M
2007-2013 | 2.0 dCi 150 HP | D | MO
2014-2018 | 1.2 DIG-T 115 HP | B | MC
2014-2018 | 1.6 DIG-T 163 HP | B | M
2018-2021 | 1.3 DIG-T 140/160 HP | B | MK
2014-2021 | 1.5 dCi 110/115 HP | D | MK
2014-2021 | 1.6 dCi 130 HP | D | MC
2021- | 1.3 DIG-T Mild Hybrid 140/158 HP | B | MC
2022- | 1.5 e-Power 190 HP | H | O`,
  'Nissan|Juke': `
2010-2019 | 1.6 94/117 HP | B | MC
2010-2019 | 1.6 DIG-T 190 HP | B | MC
2014-2019 | 1.2 DIG-T 115 HP | B | M
2010-2019 | 1.5 dCi 110 HP | D | M
2019- | 1.0 DIG-T 114/117 HP | B | MK
2022- | 1.6 Hybrid 143 HP | H | O`,
  'Nissan|Micra': `
2010-2017 | 1.2 80 HP | B | MC
2011-2017 | 1.2 DIG-S 98 HP | B | MC
2017-2023 | 1.0 71/73 HP | B | M
2017-2019 | 0.9 IG-T 90 HP | B | M
2019-2023 | 1.0 IG-T 100/117 HP | B | MC
2017-2019 | 1.5 dCi 90 HP | D | M`,
  'Nissan|X-Trail': `
2014-2021 | 1.6 dCi 130 HP | D | MC
2017-2021 | 2.0 dCi 177 HP | D | MC
2014-2018 | 1.6 DIG-T 163 HP | B | M
2018-2021 | 1.3 DIG-T 160 HP | B | K
2022- | 1.5 VC-T Mild Hybrid 163 HP | B | C
2022- | 1.5 e-Power 204/213 HP | H | O`,

  // ── Yeni markalar / elektrikli ───────────────────────────────
  'TOGG|T10X': `
2023- | RWD Standart Menzil 218 HP | E | O
2023- | RWD Uzun Menzil 218 HP | E | O
2024- | AWD Uzun Menzil 435 HP | E | O`,
  'TOGG|T10F': `
2025- | RWD Standart Menzil 218 HP | E | O
2025- | RWD Uzun Menzil 218 HP | E | O
2025- | AWD Uzun Menzil 435 HP | E | O`,
  'Tesla|Model Y': `
2022- | RWD 299 HP | E | O
2022- | Long Range AWD 514 HP | E | O
2022- | Performance 534 HP | E | O`,
  'Tesla|Model 3': `
2019- | RWD 283 HP | E | O
2019- | Long Range AWD 498 HP | E | O
2019- | Performance 510 HP | E | O`,
  'Chery|Tiggo 7 Pro,Tiggo 8 Pro': TIGGO,
  'Chery|Omoda 5': `
2023- | 1.6 TGDI 183 HP | B | K`,
  'MG|MG ZS': `
2017-2024 | 1.5 VTi 106 HP | B | MO
2019-2024 | 1.0 T-GDI 111 HP | B | O
2024- | 1.5 Hybrid+ 197 HP | H | O`,
  'MG|MG HS': `
2019- | 1.5 T-GDI 162/170 HP | B | MK
2020- | 1.5 Plug-in Hybrid 258 HP | P | O`,
  'Volvo|XC40': `
2018-2021 | T2 129 HP | B | MO
2018-2021 | T3 163 HP | B | MO
2018-2021 | D3 150 HP | D | O
2020- | B3 163 HP | B | O
2020- | B4 197 HP | B | O
2020- | T4/T5 Recharge 211/262 HP | P | K`,
  'Volvo|XC60': `
2017-2021 | D4 190 HP | D | O
2017-2021 | D5 235 HP | D | O
2020- | B4 197 HP | B | O
2020- | B5 250 HP | B | O
2018- | T6/T8 Recharge 340/455 HP | P | O`,
  'Volvo|S60': `
2010-2018 | T3 150 HP | B | MO
2010-2018 | D2 115/120 HP | D | MK
2010-2018 | D3/D4 150/190 HP | D | MO
2019- | B4 197 HP | B | O
2019- | T8 Recharge 390/455 HP | P | O`,
  'Volvo|S90': `
2016-2021 | D4 190 HP | D | O
2016-2021 | D5 235 HP | D | O
2020- | B4 197 HP | B | O
2020- | B5 250 HP | B | O
2018- | T8 Recharge 390/455 HP | P | O`,
}

// ── Ayrıştırma ─────────────────────────────────────────────────
const TABLE = new Map()
for (const [key, text] of Object.entries(DATA)) {
  const [brand, models] = key.split('|')
  const list = []
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    const [years, label, f, g] = line.split('|').map((s) => s.trim())
    const [from, to] = years.split('-').map((y) => (y ? Number(y) : null))
    const base = { from, to, fuel: FUEL[f], gears: [...g].map((c) => GEAR[c]) }
    // "75/90 HP" → "75 HP", "90 HP"; "B3/B4" gibi kod birleşimleri olduğu gibi kalır
    const m = label.match(/^(.*?)(\d+(?:\/\d+)+) HP$/)
    if (m) for (const hp of m[2].split('/')) list.push({ ...base, value: `${m[1]}${hp} HP` })
    else list.push({ ...base, value: label })
  }
  for (const model of models.split(',')) TABLE.set(`${brand}|${model.trim()}`, list)
}

export const ENGINE_MODEL_COUNT = TABLE.size
export const hasEngines = (brand, model) => TABLE.has(`${brand}|${model}`)

// Benzinli motor, LPG'li araçlarla da uyumludur
const fuelOk = (engineFuel, fuel) => {
  if (!fuel) return true
  if (engineFuel === fuel) return true
  const petrol = ['Benzin', 'Benzin + LPG', 'LPG']
  return petrol.includes(engineFuel) && petrol.includes(fuel)
}
const yearOk = (e, year) => !year || ((e.from == null || year >= e.from) && (e.to == null || year <= e.to))

// Model + yıl (+ seçiliyse yakıt/vites) için motorlar. Süzgeç sonucu boş kalırsa daralmayı geri alır.
// Dönen: { list, relaxed } — relaxed: seçilen yılda kayıt yoksa tüm yıllar gösterildi
export function enginesFor(brand, model, { year, fuel, gear } = {}) {
  const all = TABLE.get(`${brand}|${model}`)
  if (!all) return { list: [], relaxed: false }
  const y = Number(year) || null
  let list = all.filter((e) => yearOk(e, y))
  const relaxed = !!y && list.length === 0
  if (relaxed) list = all
  const byFuel = list.filter((e) => fuelOk(e.fuel, fuel))
  if (byFuel.length) list = byFuel
  const byGear = gear ? list.filter((e) => e.gears.includes(gear)) : list
  if (byGear.length) list = byGear
  // Aynı ad birden çok kuşakta geçebilir; tek göster
  const seen = new Set()
  return { list: list.filter((e) => (seen.has(e.value) ? false : seen.add(e.value))), relaxed }
}

// Seçilen motorun yakıt/vites bilgisi (yıla en uygun kayıt)
export function engineInfo(brand, model, engine, year) {
  const all = TABLE.get(`${brand}|${model}`)?.filter((e) => e.value === engine)
  if (!all?.length) return null
  return all.find((e) => yearOk(e, Number(year) || null)) ?? all[0]
}

export { fuelOk }
