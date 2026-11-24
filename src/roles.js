// Roller ve yetkiler: hem sunucu hem arayüz bu dosyayı kullanır (tek kaynak).

export const ROLES = {
  yonetici: { label: 'Yönetici', desc: 'Her şeye erişir; personel ve ayarları yönetir.' },
  danisman: { label: 'Servis Danışmanı', desc: 'Müşteri, randevu, iş emri, stok ve tahsilat işlemleri.' },
  usta: { label: 'Usta / Teknisyen', desc: 'İş emirlerini görür, kalem ekler ve durumunu günceller.' },
  muhasebe: { label: 'Kasa / Muhasebe', desc: 'Kasa ve tahsilat; diğer bölümleri yalnızca görüntüler.' },
}

export const PERMS = {
  yonetim: ['yonetici'], // personel yönetimi, örnek veri yükleme
  'gecmis.gor': ['yonetici'],
  mesaj: ['yonetici', 'danisman'], // toplu mesaj, hatırlatmalar, mesaj geçmişi
  cari: ['yonetici', 'muhasebe'], // cari hesaplar (müşteri alacakları, tedarikçi borçları)
  rapor: ['yonetici', 'muhasebe'], // raporlar // tüm işlem geçmişi (iş emri zaman çizelgesi herkese açık)
  'musteri.yaz': ['yonetici', 'danisman'], // müşteri ve araç ekle/düzenle/sil
  'randevu.yaz': ['yonetici', 'danisman'],
  'stok.yaz': ['yonetici', 'danisman'],
  'isemri.ac': ['yonetici', 'danisman'], // iş emri aç/sil, şikâyet, usta atama
  'isemri.durum': ['yonetici', 'danisman', 'usta'],
  'isemri.kalem': ['yonetici', 'danisman', 'usta'], // parça/işçilik ekle-sil
  tahsilat: ['yonetici', 'danisman', 'muhasebe'],
  'kasa.gor': ['yonetici', 'muhasebe'],
  'kasa.yaz': ['yonetici', 'muhasebe'],
}

export const can = (role, perm) => !!role && (PERMS[perm] || []).includes(role)
