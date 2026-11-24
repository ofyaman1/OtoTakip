// .env dosyasını (varsa) yükler. index.js'te diğer her şeyden önce içe aktarılmalıdır.
// "node --watch" ile --env-file-if-exists kullanılmaz: .env yokken proje kökü izleniyor,
// veritabanına her yazışta API yeniden başlıyordu.
import { existsSync } from 'node:fs'

if (existsSync('.env')) process.loadEnvFile('.env')
