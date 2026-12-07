# myoswin

İz bırakmayan, taşınabilir tarayıcı. USB belleğe koy, herhangi bir Windows ya da Mac bilgisayarda çalıştır: internete gir, YouTube izle, e-postana bak. Kapatınca o bilgisayarda gezdiğin sitelerden, çerezlerden, şifrelerden ve oturumlardan hiçbir şey kalmaz.

## Özellikler

- **Kayıt yok:** Geçmiş, çerez, önbellek ve oturumlar yalnızca hafızada tutulur, kapanınca silinir. Geçici profil USB'de (USB yoksa geçici klasörde) açılır ve kapanışta silinir.
- **Panik tuşu:** `Ctrl+Shift+X` (Mac'te `Cmd+Shift+X`) ya da "Sil ve kapat" düğmesi: her şeyi anında siler ve kapatır.
- **Takipçi engelleyici:** Yaygın reklam ve izleme alan adlarını durdurur.
- **VPN:** SOCKS5 / HTTP sunucusu üzerinden; WebRTC IP sızıntısı kapalı.
- **İndirmeler:** Yalnızca USB'deki `İndirilenler` klasörüne. USB'den çalışmıyorsa indirme kapalıdır.
- **Pano:** Kapanınca kopyalanan metin temizlenir (ayarlardan kapatılabilir).
- **Ayarlar:** USB'den çalışıyorsa USB'deki `myoswin-ayarlar.json` dosyasına; değilse hiçbir yere kaydedilmez.

## Sınırlar

- Programın çalıştırıldığı bilgisi işletim sisteminin kendi kayıtlarında (ör. Windows Prefetch) kalabilir.
- Ekranı kaydeden izleme yazılımlarını hiçbir uygulama engelleyemez.
- VPN kapalıyken internet sağlayıcısı ve ağ yöneticisi bağlanılan siteleri görebilir.

## İndirme

GitHub otomatik üretir:

1. **Actions** → **myoswin derle** → **Run workflow**. Bitince dosyalar çalışmanın altındaki "Artifacts" bölümünde olur.
2. Ya da **Releases** → **Draft a new release** → etiket `v2.0.0` → **Publish release**. Dosyalar birkaç dakikada sürüm sayfasına eklenir.

Çıkan dosyalar:
- Windows: `myoswin-2.0.0-Windows.exe` (kurulumsuz, USB'den çalışır)
- Mac: `myoswin-2.0.0-mac-x64.dmg` (Intel), `myoswin-2.0.0-mac-arm64.dmg` (Apple Silicon)

Mac'te USB'ye kopyalamak için `.dmg`'yi aç ve `myoswin.app`'i USB'ye sürükle. İlk açılışta uyarı çıkarsa: Sistem Ayarları → Gizlilik ve Güvenlik → "Yine de Aç".

## Geliştirme

```
npm install
npm start
```

- `app/index.html` — arayüz
- `main.js` — iz bırakmayan oturum, takipçi engelleme, VPN, kapanışta silme
- `preload.js` — arayüz ile masaüstü tarafı arasındaki köprü
