# myoswin — Windows sürümü

Tarayıcıda çalışan myoswin masaüstünün Windows programı. İçindeki tarayıcı gerçek bir Chromium motoruyla çalışır: YouTube, Milliyet ve diğer siteler pencerede tam olarak açılır. VPN uygulaması, myoswin tarayıcısının trafiğini senin girdiğin SOCKS5/HTTP sunucusundan geçirir.

## Çalıştırmak (geliştirme)

1. [Node.js](https://nodejs.org) kur (22 veya üstü).
2. Bu klasörde: `npm install`
3. Başlat: `npm start`

## Kurulum dosyaları (Windows + Mac)

GitHub bunları kendisi üretir:

1. Repoda **Actions** → **myoswin derle** → **Run workflow**. Bitince dosyalar çalışmanın altındaki "Artifacts" bölümünde olur.
2. Herkese açık indirme sayfası için: **Releases** → **Draft a new release** → etiket olarak `v1.0.0` yaz → **Publish release**. Dosyalar birkaç dakika içinde o sürüm sayfasına eklenir.

Çıkan dosyalar:
- Windows: `myoswin-Kurulum-1.0.0.exe` (kurulum) ve `myoswin-Tasinabilir-1.0.0.exe` (kurulumsuz)
- Mac: `myoswin-1.0.0-mac-x64.dmg` (Intel) ve `myoswin-1.0.0-mac-arm64.dmg` (Apple Silicon)

Mac'te ilk açılışta uyarı çıkarsa: Sistem Ayarları → Gizlilik ve Güvenlik → "Yine de Aç".

Kendi bilgisayarında üretmek için: Windows'ta `npm run dist`, Mac'te `npx electron-builder --mac`.

## Dosyalar

- `app/index.html` — myoswin arayüzünün tamamı (web sürümüyle aynı dosya)
- `main.js` — pencere, tarayıcı sekmeleri, VPN/proxy ayarları
- `preload.js` — arayüz ile Windows tarafı arasındaki köprü

## Kısayollar

- F11: tam ekran
- Ctrl+T: yeni sekme, Ctrl+L: adres çubuğu
- Başlat menüsündeki güç düğmesi programı kapatır
