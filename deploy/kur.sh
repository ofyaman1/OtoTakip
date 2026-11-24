#!/usr/bin/env bash
# OtoTakip sunucu kurulumu (Ubuntu 24.04). Root olarak çalıştırılır, tekrar çalıştırmak güvenlidir:
#   bash kur.sh alanadi.com git@github.com:KULLANICI/OtoTakip.git
set -Eeuo pipefail
trap 'echo "HATA: kurulum ${LINENO}. satırda durdu." >&2' ERR

NODE_VERSION=26.13.1
DOMAIN=${1:-}
REPO=${2:-}
BASE=/opt/ototakip
DATA=/var/lib/ototakip
BUILDER=ototakip-derle
BUILDER_HOME=/var/lib/ototakip-derle
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

[[ $EUID -eq 0 ]] || { echo "Root olarak çalıştırın (sudo)." >&2; exit 1; }
[[ $DOMAIN =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ && $REPO =~ ^git@github\.com:[A-Za-z0-9._-]+/[A-Za-z0-9._-]+\.git$ ]] || {
  echo "Kullanım: bash kur.sh alanadi.com git@github.com:KULLANICI/OtoTakip.git (alan adı küçük harf, www'suz)" >&2
  exit 1
}
. /etc/os-release
[[ $ID == ubuntu ]] || { echo "Bu kurulum Ubuntu içindir (bulunan: $ID)." >&2; exit 1; }

echo "== Paketler"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq git curl xz-utils ca-certificates caddy ufw unattended-upgrades
timedatectl set-timezone Europe/Istanbul

echo "== Node.js $NODE_VERSION"
case $(uname -m) in
  x86_64) ARCH=x64 ;;
  aarch64) ARCH=arm64 ;;
  *) echo "Desteklenmeyen işlemci: $(uname -m)" >&2; exit 1 ;;
esac
NODE_DIR=/opt/node-v$NODE_VERSION
if [[ ! -x $NODE_DIR/bin/node ]]; then
  TMP=$(mktemp -d)
  FILE=node-v$NODE_VERSION-linux-$ARCH.tar.xz
  curl -fsSL -o "$TMP/$FILE" "https://nodejs.org/dist/v$NODE_VERSION/$FILE"
  curl -fsSL -o "$TMP/SHASUMS256.txt" "https://nodejs.org/dist/v$NODE_VERSION/SHASUMS256.txt"
  (cd "$TMP" && grep " $FILE\$" SHASUMS256.txt | sha256sum -c -)
  rm -rf "$NODE_DIR.yeni"
  mkdir "$NODE_DIR.yeni"
  tar -xJf "$TMP/$FILE" -C "$NODE_DIR.yeni" --strip-components=1 --no-same-owner
  mv "$NODE_DIR.yeni" "$NODE_DIR"
  rm -rf "$TMP"
fi
for b in node npm npx; do ln -sfn "$NODE_DIR/bin/$b" "/usr/local/bin/$b"; done

echo "== Kullanıcılar ve klasörler"
# ototakip: programı çalıştırır, veriye erişir. ototakip-derle: kodu indirir ve derler, veriye erişemez.
id ototakip &>/dev/null || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin ototakip
id "$BUILDER" &>/dev/null || useradd --system --home-dir "$BUILDER_HOME" --shell /usr/sbin/nologin "$BUILDER"
install -d -o ototakip -g ototakip -m 0700 "$DATA"
install -d -o "$BUILDER" -g "$BUILDER" -m 0700 "$BUILDER_HOME" "$BUILDER_HOME/.ssh"
install -d -o root -g root -m 0755 "$BASE"
install -d -o "$BUILDER" -g "$BUILDER" -m 0755 "$BASE/releases"
install -d -o root -g ototakip -m 0750 /etc/ototakip

echo "== Ayar dosyası"
if [[ ! -f /etc/ototakip/env ]]; then
  cat > /etc/ototakip/env <<EOF
NODE_ENV=production
TZ=Europe/Istanbul
API_PORT=3001
DB_PATH=$DATA/ototakip.db
MAIL_OUTBOX=$DATA/mail-outbox
APP_URL=https://$DOMAIN

# E-posta (Hostinger). Doldurduktan sonra başındaki # işaretlerini kaldırın, sonra: ototakip yeniden-baslat
# SMTP_HOST=smtp.hostinger.com
# SMTP_PORT=465
# SMTP_SECURE=true
# SMTP_USER=bildirim@$DOMAIN
# SMTP_PASS=
# MAIL_FROM=OtoTakip <bildirim@$DOMAIN>

# Yedeğin ikinci kopyası için başka bir disk (isteğe bağlı)
# BACKUP_COPY_DIR=
EOF
fi
chown root:ototakip /etc/ototakip/env
chmod 0640 /etc/ototakip/env

echo "== Servis, web sunucusu ve güvenlik duvarı"
install -m 0644 "$HERE/ototakip.service" /etc/systemd/system/ototakip.service
install -m 0755 "$HERE/ototakip" /usr/local/sbin/ototakip
systemctl daemon-reload
systemctl enable -q ototakip

sed "s/ALANADI/$DOMAIN/g" "$HERE/Caddyfile" > /etc/caddy/Caddyfile.yeni
if ! cmp -s /etc/caddy/Caddyfile.yeni /etc/caddy/Caddyfile; then
  [[ -f /etc/caddy/Caddyfile ]] && cp -a /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.eski-$(date +%Y%m%d%H%M%S)"
  mv /etc/caddy/Caddyfile.yeni /etc/caddy/Caddyfile
else
  rm /etc/caddy/Caddyfile.yeni
fi
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
systemctl enable -q --now caddy
systemctl reload caddy

# SSH hangi kapıdaysa önce o açılır; yoksa sunucuya erişim kesilir
mkdir -p /run/sshd
SSH_PORTS=$(sshd -T | awk '$1 == "port" { print $2 }')
[[ -n $SSH_PORTS ]] || { echo "SSH kapısı bulunamadı; güvenlik duvarı açılmadı." >&2; exit 1; }
for p in $SSH_PORTS; do ufw allow "$p/tcp"; done
ufw allow 80/tcp
ufw allow 443
ufw --force enable

echo "== GitHub erişimi (yalnızca okuma anahtarı)"
KEY=$BUILDER_HOME/.ssh/id_ed25519
[[ -f $KEY ]] || runuser -u "$BUILDER" -- ssh-keygen -q -t ed25519 -N '' -C ototakip-sunucu -f "$KEY"
# GitHub'ın yayımladığı sunucu anahtarı
echo 'github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl' > "$BUILDER_HOME/.ssh/known_hosts"
chown "$BUILDER:$BUILDER" "$BUILDER_HOME/.ssh/known_hosts"

cd /
if [[ ! -d $BASE/repo.git ]]; then
  install -d -o "$BUILDER" -g "$BUILDER" -m 0755 "$BASE/repo.git"
  runuser -u "$BUILDER" -- git init -q --bare "$BASE/repo.git"
fi
runuser -u "$BUILDER" -- git -C "$BASE/repo.git" config remote.origin.url "$REPO"
if ! runuser -u "$BUILDER" -- env HOME="$BUILDER_HOME" GIT_SSH_COMMAND='ssh -o BatchMode=yes' git -C "$BASE/repo.git" ls-remote -q origin main > /dev/null; then
  cat <<EOF

Sunucu GitHub deposuna erişemiyor. Anahtarı depoya ekleyin:
  Depo sayfası › Settings › Deploy keys › Add deploy key
  Title: sunucu     "Allow write access" İŞARETLENMESİN
  Key:
$(cat "$KEY.pub")

Ekledikten sonra aynı kurulum komutunu yeniden çalıştırın.
EOF
  exit 2
fi

echo "== Program"
/usr/local/sbin/ototakip guncelle

cat <<EOF

Kurulum bitti: https://$DOMAIN
Sıradaki adımlar:
  ototakip yonetici eposta@adresiniz.com "Ad Soyad"     yönetim hesabı
  nano /etc/ototakip/env                                e-posta ayarları
EOF
