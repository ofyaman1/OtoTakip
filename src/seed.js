import { dateStr } from './utils.js'

// Demo verisi: tamamen kurgusal isimler ve plakalar
export function seed() {
  const customers = [
    { id: 'c1', name: 'Kerem Aydın', phone: '0532 111 22 33', email: '' },
    { id: 'c2', name: 'Zeynep Çelik', phone: '0541 222 33 44', email: '' },
    { id: 'c3', name: 'Burak Şahin', phone: '0505 333 44 55', email: '' },
    { id: 'c4', name: 'Elif Koç', phone: '0533 444 55 66', email: '' },
    { id: 'c5', name: 'Hakan Öztürk', phone: '0544 555 66 77', email: '' },
    { id: 'c6', name: 'Deniz Yıldız Lojistik', phone: '0212 666 77 88', email: '' },
  ]
  const vehicles = [
    { id: 'v1', customerId: 'c1', plate: '34 KRM 214', brand: 'Volkswagen', model: 'Passat', year: 2019, km: 98400 },
    { id: 'v2', customerId: 'c2', plate: '06 ZC 7781', brand: 'Renault', model: 'Clio', year: 2021, km: 41200 },
    { id: 'v3', customerId: 'c3', plate: '35 BS 902', brand: 'Ford', model: 'Focus', year: 2017, km: 156300 },
    { id: 'v4', customerId: 'c4', plate: '01 EK 4410', brand: 'Toyota', model: 'Corolla', year: 2022, km: 28900 },
    { id: 'v5', customerId: 'c5', plate: '16 HO 355', brand: 'Fiat', model: 'Egea', year: 2020, km: 87650 },
    { id: 'v6', customerId: 'c6', plate: '34 DYL 61', brand: 'Ford', model: 'Transit', year: 2018, km: 241000 },
    { id: 'v7', customerId: 'c6', plate: '34 DYL 62', brand: 'Ford', model: 'Transit', year: 2019, km: 198500 },
  ]
  const stock = [
    { id: 's1', code: 'YAG-5W30', name: 'Motor Yağı 5W-30 (4L)', qty: 18, min: 6, buy: 950, sell: 1350 },
    { id: 's2', code: 'FLT-YAG', name: 'Yağ Filtresi', qty: 24, min: 8, buy: 180, sell: 290 },
    { id: 's3', code: 'FLT-HAVA', name: 'Hava Filtresi', qty: 4, min: 6, buy: 220, sell: 360 },
    { id: 's4', code: 'FLT-POLEN', name: 'Polen Filtresi', qty: 11, min: 5, buy: 160, sell: 260 },
    { id: 's5', code: 'BRK-BALATA-ON', name: 'Ön Fren Balatası', qty: 3, min: 4, buy: 850, sell: 1400 },
    { id: 's6', code: 'BRK-DISK-ON', name: 'Ön Fren Diski (Takım)', qty: 5, min: 2, buy: 1900, sell: 2900 },
    { id: 's7', code: 'BUJI-4', name: 'Buji Seti (4 adet)', qty: 2, min: 3, buy: 600, sell: 980 },
    { id: 's8', code: 'ANTF-3L', name: 'Antifriz (3L)', qty: 9, min: 4, buy: 280, sell: 450 },
    { id: 's9', code: 'AKU-72', name: 'Akü 72 Ah', qty: 1, min: 2, buy: 3200, sell: 4400 },
    { id: 's10', code: 'SLCK-UC', name: 'Silecek Süpürgesi', qty: 14, min: 4, buy: 140, sell: 240 },
  ]
  const labor = (name, price) => ({ id: name + price, type: 'iscilik', name, qty: 1, price })
  const part = (s, qty) => ({ id: s.id + qty, type: 'parca', stockId: s.id, name: s.name, qty, price: s.sell })
  const S = Object.fromEntries(stock.map((s) => [s.id, s]))
  const workOrders = [
    { id: 'w1', no: 1001, customerId: 'c1', vehicleId: 'v1', complaint: 'Periyodik bakım, 100.000 km', status: 'devam', createdAt: dateStr(0), km: 98400, paid: false,
      items: [part(S.s1, 1), part(S.s2, 1), part(S.s3, 1), labor('Periyodik bakım işçiliği', 1200)] },
    { id: 'w2', no: 1002, customerId: 'c3', vehicleId: 'v3', complaint: 'Frenlerde ses ve titreme', status: 'bekliyor', createdAt: dateStr(0), km: 156300, paid: false, items: [] },
    { id: 'w3', no: 1003, customerId: 'c5', vehicleId: 'v5', complaint: 'Motor arıza lambası yanıyor', status: 'hazir', createdAt: dateStr(-1), km: 87650, paid: false,
      items: [part(S.s7, 1), labor('Arıza tespit (diagnostik)', 600), labor('Buji değişimi', 450)] },
    { id: 'w4', no: 1004, customerId: 'c6', vehicleId: 'v6', complaint: 'Ön fren balata + disk değişimi', status: 'teslim', createdAt: dateStr(-3), km: 241000, paid: true,
      items: [part(S.s5, 1), part(S.s6, 1), labor('Fren işçiliği', 1500)] },
    { id: 'w5', no: 1005, customerId: 'c2', vehicleId: 'v2', complaint: 'Klima soğutmuyor', status: 'devam', createdAt: dateStr(-1), km: 41200, paid: false,
      items: [part(S.s4, 1), labor('Klima gazı dolumu', 1100)] },
    { id: 'w6', no: 1006, customerId: 'c4', vehicleId: 'v4', complaint: 'Lastik rotasyonu ve rot balans', status: 'teslim', createdAt: dateStr(-6), km: 28900, paid: true,
      items: [labor('Rot balans', 900)] },
  ]
  const appointments = [
    { id: 'a1', date: dateStr(0), time: '09:00', customerId: 'c1', vehicleId: 'v1', note: 'Periyodik bakım', status: 'tamam' },
    { id: 'a2', date: dateStr(0), time: '10:30', customerId: 'c3', vehicleId: 'v3', note: 'Fren kontrolü', status: 'geldi' },
    { id: 'a3', date: dateStr(0), time: '13:00', customerId: 'c4', vehicleId: 'v4', note: 'Lastik değişimi (kışlık)', status: 'bekliyor' },
    { id: 'a4', date: dateStr(0), time: '15:30', customerId: 'c6', vehicleId: 'v7', note: 'Yağ değişimi', status: 'bekliyor' },
    { id: 'a5', date: dateStr(1), time: '09:30', customerId: 'c2', vehicleId: 'v2', note: 'Klima kontrol tekrar', status: 'bekliyor' },
    { id: 'a6', date: dateStr(1), time: '11:00', customerId: 'c5', vehicleId: 'v5', note: 'Teslim + kontrol', status: 'bekliyor' },
    { id: 'a7', date: dateStr(2), time: '14:00', customerId: 'c6', vehicleId: 'v6', note: 'Akü kontrolü', status: 'bekliyor' },
  ]
  const cash = [
    { id: 'k1', date: dateStr(-3), type: 'gelir', amount: 8160, desc: 'İş emri #1004 tahsilat', workOrderId: 'w4' },
    { id: 'k2', date: dateStr(-6), type: 'gelir', amount: 1080, desc: 'İş emri #1006 tahsilat', workOrderId: 'w6' },
    { id: 'k3', date: dateStr(-5), type: 'gider', amount: 12500, desc: 'Parça tedarikçisi ödemesi' },
    { id: 'k4', date: dateStr(-2), type: 'gider', amount: 1850, desc: 'Elektrik faturası' },
    { id: 'k5', date: dateStr(-8), type: 'gelir', amount: 14300, desc: 'Muhtelif servis tahsilatları' },
  ]
  return { customers, vehicles, stock, workOrders, appointments, cash }
}
