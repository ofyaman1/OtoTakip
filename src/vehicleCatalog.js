// Marka → model kataloğu (Türkiye pazarında satılmış/satılan otomobil, SUV, hafif ticari ve motosikletler).
// Formda seçim kolaylığı içindir; listede olmayan marka/model elle yazılabilir.
// Sunucu (ruhsat okuma) ve arayüz ortak kullanır.

const CARS = {
  'Alfa Romeo': '145|146|147|155|156|159|164|166|4C|Brera|Giulia|Giulietta|GT|GTV|MiTo|Spider|Stelvio|Tonale|Junior',
  'Aston Martin': 'DB9|DB11|DB12|DBS|DBX|Rapide|Vantage|Vanquish',
  'Audi': 'A1|A2|A3|A4|A4 Allroad|A5|A6|A6 Allroad|A7|A8|e-tron|e-tron GT|Q2|Q3|Q3 Sportback|Q4 e-tron|Q5|Q5 Sportback|Q6 e-tron|Q7|Q8|Q8 e-tron|R8|RS3|RS4|RS5|RS6|RS7|RS Q3|RS Q8|S3|S4|S5|S6|S7|S8|SQ5|SQ7|SQ8|TT|80|90|100',
  'Bentley': 'Bentayga|Continental GT|Flying Spur|Mulsanne',
  'BMW': '1 Serisi|2 Serisi|2 Serisi Active Tourer|2 Serisi Gran Coupe|3 Serisi|3 Serisi GT|4 Serisi|4 Serisi Gran Coupe|5 Serisi|5 Serisi GT|6 Serisi|7 Serisi|8 Serisi|i3|i4|i5|i7|iX|iX1|iX2|iX3|M2|M3|M4|M5|M8|X1|X2|X3|X4|X5|X6|X7|XM|Z3|Z4',
  'BYD': 'Atto 2|Atto 3|Dolphin|Han|Seal|Seal U|Seal U DM-i|Sealion 7|Tang',
  'Cadillac': 'Escalade|CTS|SRX|XT4|XT5|Lyriq',
  'Chery': 'Omoda 5|Omoda 7|Tiggo 4|Tiggo 7|Tiggo 7 Pro|Tiggo 8|Tiggo 8 Pro|Alia|Kimo|Niche',
  'Chevrolet': 'Aveo|Camaro|Captiva|Cruze|Epica|Evanda|Kalos|Lacetti|Orlando|Rezzo|Spark|Trax|Corvette|Tahoe',
  'Chrysler': '300C|300M|Crossfire|Grand Voyager|PT Cruiser|Sebring|Voyager',
  'Citroen': 'AMI|Berlingo|C-Crosser|C-Elysee|C1|C2|C3|C3 Aircross|C3 Picasso|C4|C4 X|C4 Aircross|C4 Cactus|C4 Grand Picasso|C4 Picasso|C5|C5 Aircross|C5 X|C6|C8|DS3|DS4|DS5|e-C4|Jumper|Jumpy|Nemo|Saxo|Spacetourer|Xantia|Xsara|Xsara Picasso|ZX',
  'Cupra': 'Born|Formentor|Leon|Ateca|Terramar|Tavascan',
  'Dacia': 'Dokker|Duster|Jogger|Lodgy|Logan|Logan MCV|Sandero|Sandero Stepway|Spring|Solenza|Bigster',
  'Daewoo': 'Espero|Lanos|Leganza|Matiz|Nexia|Nubira|Racer|Tico',
  'Daihatsu': 'Applause|Charade|Cuore|Feroza|Materia|Move|Sirion|Terios|YRV',
  'DFSK': 'Fengon 5|Fengon 500|Fengon 580|Fengon 600|Fengon E5|Glory|C35|K01|K02',
  'Dodge': 'Avenger|Caliber|Challenger|Charger|Durango|Journey|Nitro|RAM',
  'DS Automobiles': 'DS 3|DS 3 Crossback|DS 4|DS 5|DS 7|DS 7 Crossback|DS 9',
  'Ferrari': '296|488|812|California|F8|FF|GTC4Lusso|Portofino|Purosangue|Roma|SF90',
  'Fiat': '500|500C|500L|500X|500e|600|Albea|Brava|Bravo|Croma|Doblo|Ducato|Egea|Egea Cross|Egea Hatchback|Egea Station Wagon|Fiorino|Freemont|Fullback|Grande Punto|Idea|Linea|Marea|Multipla|Palio|Panda|Punto|Punto Evo|Scudo|Sedici|Siena|Stilo|Strada|Tempra|Tipo|Topolino|Uno|Kartal|Şahin|Doğan|Murat 124|Murat 131|Serçe',
  'Ford': 'B-Max|C-Max|Cougar|EcoSport|Edge|Escort|Explorer|Fiesta|Focus|Fusion|Galaxy|Grand C-Max|Ka|Ka+|Kuga|Mondeo|Mustang|Mustang Mach-E|Puma|Ranger|Ranger Raptor|S-Max|Taunus|Tourneo Connect|Tourneo Courier|Tourneo Custom|Transit|Transit Connect|Transit Courier|Transit Custom|Scorpio|Sierra|Capri|Explorer EV',
  'Geely': 'Emgrand|Emgrand X7|Echo|Familia|FC|Geometry C|Coolray',
  'Honda': 'Accord|City|Civic|CR-V|CR-Z|e|e:Ny1|FR-V|HR-V|Insight|Jazz|Legend|Prelude|S2000|ZR-V',
  'Hyundai': 'Accent|Accent Blue|Accent Era|Atos|Bayon|Coupe|Elantra|Excel|Getz|Grandeur|H-1|H-100|i10|i20|i20 Active|i20 N|i30|i30 N|i40|Ioniq|Ioniq 5|Ioniq 6|ix20|ix35|Kona|Matrix|Santa Fe|Sonata|Staria|Terracan|Trajet|Tucson|Veloster',
  'Infiniti': 'EX|FX|G|M|Q30|Q50|Q60|Q70|QX30|QX50|QX60|QX70|QX80',
  'Isuzu': 'D-Max|Trooper|Rodeo',
  'Jaguar': 'E-Pace|F-Pace|F-Type|I-Pace|S-Type|X-Type|XE|XF|XJ|XK',
  'Jeep': 'Avenger|Cherokee|Commander|Compass|Grand Cherokee|Patriot|Renegade|Wrangler|Gladiator',
  'Kia': 'Carens|Carnival|Ceed|Ceed SW|Cerato|EV3|EV6|EV9|Magentis|Niro|Opirus|Optima|Picanto|Pride|ProCeed|Rio|Sephia|Shuma|Sorento|Soul|Sportage|Stinger|Stonic|Venga|XCeed',
  'Lada': '2107|Kalina|Niva|Priora|Samara|Vesta|Granta',
  'Lamborghini': 'Aventador|Huracan|Revuelto|Urus|Gallardo|Murcielago',
  'Lancia': 'Delta|Lybra|Musa|Thema|Thesis|Y|Ypsilon',
  'Land Rover': 'Defender|Discovery|Discovery Sport|Freelander|Freelander 2|Range Rover|Range Rover Evoque|Range Rover Sport|Range Rover Velar',
  'Leapmotor': 'C10|T03|B10',
  'Lexus': 'CT|ES|GS|IS|LBX|LC|LS|LX|NX|RC|RX|RZ|UX',
  'Lotus': 'Elise|Emira|Eletre|Evora|Exige',
  'Maserati': 'Ghibli|GranCabrio|GranTurismo|Grecale|Levante|MC20|Quattroporte',
  'Mazda': '2|3|5|6|121|323|626|CX-3|CX-30|CX-5|CX-60|CX-7|CX-9|MX-30|MX-5|MPV|Premacy|RX-8|Tribute|BT-50',
  'McLaren': '570S|600LT|720S|750S|Artura|GT',
  'Mercedes-Benz': 'A Serisi|AMG GT|B Serisi|C Serisi|CL|CLA|CLA Shooting Brake|CLC|CLK|CLS|E Serisi|EQA|EQB|EQC|EQE|EQE SUV|EQS|EQS SUV|EQV|G Serisi|GL|GLA|GLB|GLC|GLC Coupe|GLE|GLE Coupe|GLK|GLS|M Serisi|R Serisi|S Serisi|SL|SLC|SLK|SLS AMG|Citan|Sprinter|T Serisi|V Serisi|Vaneo|Viano|Vito|X Serisi|190',
  'MG': 'MG3|MG4|MG5|MG ZS|MG ZS EV|MG HS|MG Marvel R|MG Cyberster|MG EHS',
  'Mini': 'Clubman|Cooper|Cooper S|Countryman|Coupe|Cabrio|Paceman|One|John Cooper Works|Aceman|Roadster',
  'Mitsubishi': 'ASX|Attrage|Carisma|Colt|Eclipse Cross|Galant|Grandis|L200|L300|Lancer|Lancer Evolution|Outlander|Pajero|Pajero Sport|Space Star|Space Wagon|Spacestar',
  'Nissan': '350Z|370Z|Almera|Almera Tino|GT-R|Juke|Leaf|Micra|Murano|Navara|Note|NV200|NV300|NV400|Pathfinder|Patrol|Pixo|Primastar|Primera|Pulsar|Qashqai|Qashqai+2|Sunny|Terrano|Townstar|X-Trail|Ariya|Interstar',
  'Opel': 'Adam|Agila|Antara|Ascona|Astra|Astra Classic|Calibra|Cascada|Combo|Corsa|Corsa-e|Crossland|Crossland X|Frontera|Grandland|Grandland X|GT|Insignia|Kadett|Karl|Meriva|Mokka|Mokka-e|Mokka X|Movano|Omega|Rocks-e|Signum|Tigra|Vectra|Vivaro|Zafira|Zafira Life',
  'Peugeot': '106|107|108|205|206|206+|207|208|301|306|307|308|309|405|406|407|408|508|605|607|806|807|1007|2008|3008|4007|4008|5008|Bipper|Boxer|Expert|Partner|Partner Tepee|Rifter|RCZ|Traveller|e-208|e-2008|e-308',
  'Porsche': '911|718 Boxster|718 Cayman|Boxster|Cayenne|Cayenne Coupe|Cayman|Macan|Panamera|Taycan',
  'Proton': 'Gen-2|Persona|Saga|Savvy|Waja|Wira',
  'Renault': '9|11|12|19|21|Austral|Captur|Clio|Clio Symbol|Espace|Express|Fluence|Grand Espace|Grand Scenic|Kadjar|Kangoo|Koleos|Laguna|Latitude|Master|Megane|Megane E-Tech|Megane Sedan|Modus|R5|Rafale|Safrane|Scenic|Symbol|Taliant|Trafic|Twingo|Twizy|Vel Satis|Zoe|Arkana|Symbioz|5 E-Tech',
  'Rolls-Royce': 'Cullinan|Dawn|Ghost|Phantom|Spectre|Wraith',
  'Rover': '200|214|216|25|400|414|416|45|600|75|800|Streetwise',
  'Saab': '9-3|9-5|900|9000',
  'Seat': 'Alhambra|Altea|Altea XL|Arona|Ateca|Cordoba|Exeo|Ibiza|Leon|Mii|Tarraco|Toledo',
  'Skoda': 'Citigo|Elroq|Enyaq|Fabia|Favorit|Felicia|Kamiq|Karoq|Kodiaq|Octavia|Rapid|Roomster|Scala|Superb|Yeti',
  'Smart': 'ForFour|ForTwo|Roadster|#1|#3',
  'SsangYong': 'Actyon|Actyon Sports|Korando|Kyron|Musso|Rexton|Rodius|Tivoli|Torres|XLV',
  'Subaru': 'BRZ|Forester|Impreza|Justy|Legacy|Levorg|Outback|Solterra|SVX|Tribeca|WRX|XV|Crosstrek',
  'Suzuki': 'Alto|Baleno|Celerio|Grand Vitara|Ignis|Jimny|Kizashi|Liana|S-Cross|Samurai|Splash|Swace|Swift|SX4|SX4 S-Cross|Vitara|Wagon R+|Across',
  'Tata': 'Indica|Indigo|Manza|Safari|Telcoline|Xenon',
  'Tesla': 'Model 3|Model S|Model X|Model Y|Cybertruck',
  'Tofaş': 'Doğan|Kartal|Şahin|Serçe|Murat 124|Murat 131',
  'TOGG': 'T10X|T10F',
  'Toyota': 'Auris|Avensis|Avensis Verso|Aygo|Aygo X|bZ4X|C-HR|Camry|Carina|Celica|Corolla|Corolla Cross|Corolla Verso|GR86|GR Yaris|Hiace|Hilux|Highlander|IQ|Land Cruiser|Land Cruiser Prado|MR2|Prius|Prius+|Proace|Proace City|RAV4|Starlet|Supra|Urban Cruiser|Verso|Verso-S|Yaris|Yaris Cross',
  'Volkswagen': 'Amarok|Arteon|Atlas|Beetle|Bora|Caddy|California|Caravelle|CC|Crafter|Eos|Fox|Golf|Golf Plus|Golf Sportsvan|Golf Variant|ID.3|ID.4|ID.5|ID.7|ID. Buzz|Jetta|Lupo|Multivan|Passat|Passat CC|Passat Variant|Phaeton|Polo|Scirocco|Sharan|T-Cross|T-Roc|Taigo|Tiguan|Tiguan Allspace|Touareg|Touran|Transporter|Up!|Vento|Corrado|Tayron',
  'Volvo': 'C30|C40|C70|EX30|EX40|EX90|S40|S60|S70|S80|S90|V40|V40 Cross Country|V50|V60|V60 Cross Country|V70|V90|V90 Cross Country|XC40|XC60|XC70|XC90|240|440|460|740|850|940|960',
}

// Hafif ticari / kamyonet / minibüs (otomobil markalarında olmayanlar)
const COMMERCIAL = {
  'BMC': 'Fatih|Levend|Pro|Megastar|Professional|Tuğra|Neocity',
  'Hyundai Truck': 'HD35|HD45|HD65|HD72|HD75|HD78|Mighty|H350',
  'Isuzu Ticari': 'NNR|NPR|NLR|NKR|NQR|Novo|Novo Lux|Turkuaz|Citiport|Grafen',
  'Iveco': 'Daily|Eurocargo|Stralis|S-Way|Turbo Daily',
  'Karsan': 'J9|J10|Jest|Atak|e-Jest|e-Atak|Star|Peugeot J9',
  'Mitsubishi Fuso': 'Canter',
  'Otokar': 'Doruk|Kent|Navigo|Sultan|Vectio|Territo',
  'Temsa': 'Prestij|Opalin|MD9|Avenue|Safari|HD',
}

// Motosiklet ve scooter
const MOTO = {
  'Aprilia': 'RS 125|RS 457|RS 660|SR GT|Tuono|Tuareg 660|SXR 160|Dorsoduro',
  'Arora': 'AR 50|AR 125|Cappucino|Sport 125|Freedom',
  'Bajaj': 'Dominar 250|Dominar 400|Pulsar NS 200|Pulsar RS 200|Pulsar N250|Discover|Boxer',
  'Benelli': 'Leoncino|TRK 251|TRK 502|TRK 702|BN 125|BN 302|752S|Tornado',
  'BMW Motorrad': 'C 400 GT|C 400 X|CE 04|F 750 GS|F 800 GS|F 900 R|F 900 XR|G 310 GS|G 310 R|R 1250 GS|R 1300 GS|R 1250 RT|R nineT|S 1000 RR|S 1000 XR|K 1600',
  'CFMoto': '250 NK|250 SR|450 MT|450 NK|450 SR|650 MT|700 CL-X|800 MT|CForce',
  'Ducati': 'Diavel|Hypermotard|Monster|Multistrada|Panigale|Scrambler|Streetfighter|SuperSport|XDiavel|DesertX',
  'Harley-Davidson': 'Breakout|Fat Bob|Fat Boy|Heritage Classic|Low Rider|Nightster|Pan America|Road Glide|Road King|Sportster S|Street Bob|Street Glide',
  'Honda Motosiklet': 'Activa|ADV 350|CB 125F|CB 125R|CB 250R|CB 500F|CB 650R|CBR 250RR|CBR 500R|CBR 650R|CBR 1000RR|CRF 250L|CRF 300L|CRF 1100L Africa Twin|Dio|Forza 250|Forza 350|Forza 750|NC 750X|PCX 125|PCX 160|Rebel 500|Spacy|SH 125|SH 150|SH 350|Transalp|X-ADV|Vision',
  'Kawasaki': 'ER-6n|Ninja 250|Ninja 400|Ninja 500|Ninja 650|Ninja ZX-6R|Ninja ZX-10R|Versys 650|Versys 1000|Vulcan S|Z 400|Z 500|Z 650|Z 900|Z H2|KLX 230|KLR 650',
  'Kanuni': 'Seyhan|Trodon|Mati|Cup|Ceyhan|Hattrick|Vento|Chrome|Rotary',
  'Kuba': 'Superlight 200|Blueberry|Çita|Trendy|Vesta|TK 03|Space|Pesaro|Bluebird|Rainbow',
  'KTM': '125 Duke|200 Duke|250 Duke|390 Duke|790 Duke|890 Duke|990 Duke|1290 Super Duke|RC 125|RC 390|390 Adventure|790 Adventure|890 Adventure|1290 Super Adventure|EXC|SX',
  'Kymco': 'Agility|AK 550|CV3|DT X360|Downtown|Like|People|Super Dink|X-Town|Xciting',
  'Mondial': 'Drift L|Lavinia|Loft|Nevada|Pagani|SMX|Strada|Turismo|Wing|ZNU|X-Treme|Hussar|Classic|Trial',
  'Piaggio': 'Beverly|Liberty|Medley|MP3|Typhoon|Zip|1',
  'Ramzey': 'RMZ|Valente|Venüs|Cesare|Torino',
  'RKS': 'Bitter|Blackster|Bolero|Cityblade|Jaguar|Spontini|Titanic|Wildcat|Vida|Freccia|RX 250',
  'Royal Enfield': 'Classic 350|Continental GT 650|Himalayan|Hunter 350|Interceptor 650|Meteor 350|Scram 411|Super Meteor 650|Bullet 350',
  'Suzuki Motosiklet': 'Address|Avenis|Burgman|DL 650 V-Strom|GSX-8S|GSX-R 125|GSX-R 750|GSX-R 1000|GSX-S 125|GSX-S 750|GSX-S 1000|Hayabusa|Katana|SV 650|V-Strom 250|V-Strom 800|V-Strom 1050',
  'SYM': 'ADX 125|Crox|Cruisym|Fiddle|Jet 4|Jet 14|Joymax|Maxsym|NH T|Orbit|Symphony|Wolf',
  'Triumph': 'Bonneville|Rocket 3|Scrambler|Speed 400|Speed Triple|Speed Twin|Street Triple|Thruxton|Tiger 660|Tiger 900|Tiger 1200|Trident 660|Trident',
  'TVS': 'Apache RR 310|Apache RTR 200|Jupiter|Ntorq|Raider|Ronin',
  'Vespa': 'GTS|GTV|LX|Primavera|Sprint|Elettrica|PX',
  'Voge': '300 Rally|300 AC|500 DS|525 DSX|650 DS|900 DSX|SR1|SR4',
  'Yamaha': 'Aerox|Crypton|D\'elight|FZ 25|MT-03|MT-07|MT-09|MT-10|MT-125|NMAX 125|NMAX 155|Tenere 700|Tracer 7|Tracer 9|Tricity|TMAX|XMAX 125|XMAX 250|XMAX 300|XSR 125|XSR 700|XSR 900|YZF-R1|YZF-R3|YZF-R6|YZF-R7|YZF-R125|Neos|Ray ZR',
  'Yuki': 'Cappucino|Fantasy|Hammer|Rapid|Ronin|Sniper|Thunder|Vertigo',
  'Zelsun': 'ZLS 50 Best|ZLS 50 City|ZLS 50 Fast|ZLS 50 Pro|ZLS 125 Monaco|ZLS 250 R|ZLS 5 Pro Rex',
}

const split = (obj, group) => Object.entries(obj).map(([brand, models]) => ({ brand, group, models: models.split('|') }))
const ALL = [...split(CARS, 'Otomobil'), ...split(COMMERCIAL, 'Ticari'), ...split(MOTO, 'Motosiklet')]
  .sort((a, b) => a.brand.localeCompare(b.brand, 'tr'))
const BY_BRAND = new Map(ALL.map((b) => [b.brand, b]))

export const BRANDS = ALL.map((b) => b.brand)
export const BRAND_GROUPS = Object.fromEntries(ALL.map((b) => [b.brand, b.group]))
export const modelsOf = (brand) => BY_BRAND.get(brand)?.models ?? []
export const MODEL_COUNT = ALL.reduce((n, b) => n + b.models.length, 0)

export const FUELS = ['Benzin', 'Dizel', 'LPG', 'Benzin + LPG', 'Hibrit', 'Şarj edilebilir hibrit', 'Elektrik']
export const GEARS = ['Manuel', 'Otomatik', 'Yarı otomatik', 'CVT', 'Çift kavrama (DSG/EDC)']
export const COLORS = ['Beyaz', 'Siyah', 'Gri', 'Gümüş', 'Füme', 'Lacivert', 'Mavi', 'Kırmızı', 'Bordo', 'Yeşil', 'Bej', 'Kahverengi', 'Turuncu', 'Sarı', 'Mor']

// Karşılaştırma için sadeleştirme: Türkçe büyük/küçük harf, tire/boşluk farkları önemsiz
const norm = (s) => String(s ?? '').toLocaleUpperCase('tr').replace(/İ/g, 'I').replace(/[^A-Z0-9ÇĞÖŞÜ]+/g, '')

// Ruhsattaki/elle girilen marka metnini katalogdaki adla eşleştirir ("VOLKSWAGEN" → "Volkswagen", "TOFAŞ-FİAT" → "Fiat")
const BRAND_ALIASES = { VW: 'Volkswagen', MERCEDES: 'Mercedes-Benz', MERCEDESBENZ: 'Mercedes-Benz', TOFASFIAT: 'Fiat', TOFAŞFIAT: 'Fiat', LANDROVER: 'Land Rover', ROVER: 'Rover', DS: 'DS Automobiles', ALFA: 'Alfa Romeo', SSANGYONG: 'SsangYong', KGMOBILITY: 'SsangYong', CITROËN: 'Citroen', SKODA: 'Skoda', ŠKODA: 'Skoda' }
export function matchBrand(text) {
  const t = norm(text)
  if (!t) return ''
  if (BRAND_ALIASES[t]) return BRAND_ALIASES[t]
  const exact = BRANDS.find((b) => norm(b) === t)
  if (exact) return exact
  // "FORD OTOSAN", "HYUNDAI ASSAN" gibi: en uzun önek eşleşmesi
  const hits = BRANDS.filter((b) => t.startsWith(norm(b)) || norm(b).startsWith(t)).sort((a, b) => norm(b).length - norm(a).length)
  return hits[0] || ''
}

// Seri adlandırmalı markalar: Mercedes "C 200 D" → C Serisi, "GLC 300" → GLC; BMW "320I" → 3 Serisi
function seriesMatch(brand, raw) {
  const s = raw.toLocaleUpperCase('tr').trim()
  const models = modelsOf(brand)
  if (brand === 'Mercedes-Benz') {
    const m = /^([A-Z]{1,3})\s*-?\s*(\d{2,3})\b/.exec(s)
    if (m) {
      const name = models.find((x) => x === `${m[1]} Serisi`) || models.find((x) => x === m[1])
      if (name) return { model: name, variant: raw.trim() }
    }
  }
  if (brand === 'BMW') {
    const m = /^([1-8])\d{2}\s*[A-Z]{0,3}\b/.exec(s)
    if (m && models.includes(`${m[1]} Serisi`)) return { model: `${m[1]} Serisi`, variant: raw.trim() }
  }
  return { model: '', variant: '' }
}

// Ticari ad / tip metninden katalog modelini bulur; kalan kısım varyant olarak döner.
// Ör. Volkswagen + "GOLF 1.6 TDI COMFORTLINE" → { model: 'Golf', variant: '1.6 TDI COMFORTLINE' }
export function matchModel(brand, text) {
  const raw = String(text ?? '').trim()
  const t = norm(raw)
  if (!t) return { model: '', variant: '' }
  const best = modelsOf(brand)
    .filter((m) => norm(m) && t.startsWith(norm(m)))
    .sort((a, b) => norm(b).length - norm(a).length)[0]
  if (!best) return seriesMatch(brand, raw)
  // Ham metinde model adının kapladığı karakterleri atla
  let i = 0, k = 0
  const target = norm(best)
  while (i < raw.length && k < target.length) {
    if (norm(raw[i]) === target[k]) k++
    i++
  }
  return { model: best, variant: raw.slice(i).replace(/^[\s\-/.,]+/, '').trim() }
}
