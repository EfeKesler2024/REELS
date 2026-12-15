# FitnessTracker Reels Bot

Her gün kendiliğinden:
1. **17:03** – Claude'daki zamanlanmış görev günün özelliğini sırayla alır (eski bottaki gibi 6 özellik, AI özellikleri
   iki kat sık: AI Koç, AI görsel analiz, öğün kaydı, AI program, AI Koç, AI görsel analiz, antrenman kaydı, AI program,
   istatistikler) ve o özelliğe uyan bir fitness konusu seçer (doğrulanmış genel bilgiler), kısa senaryoyu (**İngilizce metin + Türkçe altyazı**),
   her sahnenin NPC görselini, açıklamayı ve hashtag'leri yazar ve repoya `data/today.json` olarak kaydeder.
2. **17:20** – GitHub Actions bu dosyayı okuyup videoyu **Remotion** ile üretir (`remotion/src/cinema/`).
3. **2.5D sinematik format** (~16 sn): `assets/npc/` kütüphanesindeki çizim NPC sahneleri karakter ve arka plan
   olarak iki katmana ayrılmıştır (`assets/npc/layers/`); karakter öne yaklaşırken arka plan farklı hızda kayar.
   Her sahne en fazla 2 saniye: hook sorusu → 3 hızlı NPC sahnesi → telefonda uygulamanın cevabı (Gün Batımı teması,
   "Temsili görüntü" etiketiyle) → sonuç sahnesi → yoruma davet eden soru + "FitnessTracker – Now on Google Play Store /
   Şimdi Google Play Store'da". Mağaza şeridi neredeyse her sahnede **üstte**, Instagram/TikTok başlığının hemen altında durur; büyük yazılar ortada ve sağdaki beğeni/yorum butonlarından uzakta, alt kısım (kullanıcı adı ve açıklama alanı) boş bırakılır. Aynı NPC bir videoda iki kez kullanılmaz.
   (Eski çizgi film formatı `remotion/src/cartoon/` yedek olarak duruyor; `today.json` içinde `"style": "cinema"` yoksa o kullanılır.)
4. Instagram Reels, TikTok ve YouTube Shorts (Buffer'a bağlıysa)'a paylaşır.

Çalıştığı yer: **GitHub Actions** (ücretsiz, bilgisayarının açık olması gerekmez).
Ek masraf yok (OpenAI anahtarı isteğe bağlı: Claude görevi bir gün çalışmazsa yedek olarak kullanılır).

---

## 1. Kurulum

1. GitHub'da **özel (Private)** yeni bir repo aç, örneğin `reels-bot`.
2. Bu klasördeki her şeyi repoya yükle (Add file → Upload files, klasörleri sürükle bırak).
   `.github` klasörünün de yüklendiğinden emin ol.
3. `assets/music/` içine 20–30 telifsiz parça koy (bkz. o klasördeki README).
4. `assets/app/` içine uygulamanın dikey ekran kayıtlarını koy (bkz. o klasördeki README).
   İstersen `assets/app/logo.png` (kare uygulama ikonu) da ekle; kapanış kartında görünür.

## 2. Anahtarlar (Settings → Secrets and variables → Actions → New repository secret)

| Secret | Nereden | Zorunlu mu |
|---|---|---|
| `OPENAI_API_KEY` | platform.openai.com → API keys | Hayır (yedek) |
| `YOUTUBE_API_KEY` | console.cloud.google.com → YouTube Data API v3 → API key | Hayır (sadece OpenAI yedeğiyle kullanılır) |
| `IG_USER_ID`, `IG_ACCESS_TOKEN` | Meta geliştirici uygulaması (birlikte kuracağız) | Instagram için |
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REFRESH_TOKEN` | developers.tiktok.com + `tools/tiktok_auth.py` | TikTok için |
| `SECRETS_PAT` | GitHub → Settings → Developer settings → Fine-grained token (bu repo, "Secrets: Read and write") | Önerilir: TikTok anahtarını otomatik yeniler |

Instagram veya TikTok anahtarları yoksa bot o platformu atlar, diğerine paylaşmaya devam eder.

## 3. İlk test (hiçbir şey paylaşmadan)

Actions → **Daily reel** → **Run workflow** → `dry_run` işaretli bırak → Run.
Birkaç dakika sonra çalışmanın sayfasında **Artifacts** altında `reel-…` dosyası çıkar:
video (`reel.mp4`), açıklama metni (`caption.txt`) ve senaryo (`script.json`).

Beğenince `dry_run` işaretini kaldırıp tekrar çalıştırırsan hemen paylaşır.
Sonrasında her gün 17:35'te kendisi başlar ve 18:00'de paylaşır.

## 4. Bilmen gerekenler

- **TikTok:** TikTok geliştirici uygulamasını inceleyip onaylayana kadar videolar
  **sadece sana görünür (gizli)** paylaşılır. Onaydan sonra otomatik olarak herkese açık olur.
  Videolar TikTok'ta "Your brand" (kendi markan) etiketiyle çıkar; kendi uygulamanı tanıttığın için gerekli.
- **Instagram:** Hesap Professional (Business veya Creator) olmalı ve bir Facebook sayfasına bağlı olmalı.
  Erişim anahtarının süresiz olması için Meta Business ayarlarında "System user" anahtarı kullanacağız.
- **Geçmiş:** Paylaşılan konular `data/history.json` dosyasına yazılır; bot son 14 günün konusunu
  ve son 5 günün müziğini tekrar etmez.
- **Saat:** GitHub yoğunken başlatmayı birkaç dakika geciktirebilir; bot 18:00'i bekler,
  geç başlarsa hemen paylaşır.
- Her çalışmanın videosu 14 gün boyunca Actions sayfasında saklanır.

## Ayarlar (isteğe bağlı, Settings → Variables)

`OPENAI_MODEL` değişkeniyle model değiştirilebilir. Diğer ayarlar `bot/config.py` içinde
(ülke listesi, uygulama sloganı, mağaza satırı, paylaşım saati).

## Geliştirici notu

Testler: `python -m unittest discover -s tests`

## İkinci kanal grubu (B)

İkinci bir Buffer hesabına bağlı hesaplar için her gün **ayrı ve farklı konulu** ikinci bir video üretilir
(aynı sinematik format, İngilizce + Türkçe altyazı, 18:00). Ana hesaplara hiçbir şey göndermez.
- Senaryo: Claude'daki ikinci zamanlanmış görev ~17:13'te `data/b/today.json` yazar (ana videonun konusundan ve formatından farklı).
- Video ve paylaşım: `.github/workflows/daily-reel-b.yml`, geçmiş `data/b/history.json`.
- Bağlantı: ikinci Buffer hesabının API anahtarı GitHub Secrets'ta `BUFFER_API_KEY_B` olarak durur. Anahtar yoksa iş hiçbir şey yapmadan biter.
