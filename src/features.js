// Servise özel özellik anahtarları (sunucu ve arayüz ortak kullanır; tek kaynak).
// Bir müşterinin istediği yenilik buraya eklenir; yalnızca Yönetim › Servisler'den açılan serviste çalışır.
// Yeni özellik eklerken (ayrıntı README › Servise özel özellikler):
//   1. Buraya ekleyin. "on: false" = kapalı başlar; hazır olup herkese açılacaksa "on: true" yapın.
//   2. Sunucu: router.use(needFeature('anahtar')) ya da hasFeature(req.shop, 'anahtar')
//   3. Arayüz: const { feature } = useStore(); feature('anahtar') && <Yeni />
export const SHOP_FEATURES = {
  scan: {
    label: 'Ruhsat / plaka okuma',
    desc: 'Fotoğraftan araç bilgisi doldurur. Okuma başına ücretlidir; sunucuda ANTHROPIC_API_KEY gerekir.',
    on: false,
  },
}
