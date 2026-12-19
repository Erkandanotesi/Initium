# İş Bölümü, 2 Saat 45 Dk Plan & 90 sn Video (`13:45 → 16:30`)

> **Resmi Kurallar (`Monad Blitz Kayseri.pdf`):** 3 zorunlu kapı + `%80` jüri + `%20` salon oyu · **≤ 90 sn kayıtlı ekran videosu** · Hard Freeze **`16:30`** *(`blitz.devnads.com` — teslim sırası = demo sırası)*.

---

## 1. Net İş Bölümü Özeti (Sıfır Merge Conflict)

| Alan | Kişi A (`feat/initium-chain`) | Kişi B (`feat/initium-ui`) |
| :--- | :--- | :--- |
| **Klasör Sahipliği** | `contracts/`, `backend/`, `shared/` | `web/`, `docs/`, `README.md` |
| **Ana Sorumluluk** | `ShadowAuction.sol`, Relayer, 4 Anonim Bot, Testnet Deploy & API | Split-Screen UI, Ortaklık Panosu, Explorer Kanıtı, `?mock=1` Replay & 90 sn Video |
| **Tekil Açık Artırma** | `createAuction(..., allowSyndicate)`, `depositForTag`, `placeBid`, `claimWin`, `withdrawAnonymous` | Satıcı açık artırma oluşturma + `allowSyndicate` anahtarı, dev canlı fiyat sayacı, anonim teklif formu |
| **Anonim Ortaklık (Syndicate)** | `createSyndicateListing`, `joinSyndicate`, `topUpSyndicate`, `placeSyndicateBid`, `revealAndClaimSyndicateWin`, `withdrawSyndicateShare` | **Ortaklık Panosu** (*ilan aç / incele / 0.6s ortak ol*), `ORTAK MÜHÜR` rozeti, ortak teklif butonu, **kazanınca "Ortağınla Tanış!" modalı** |
| **Güvenlik & Test** | `_verifyAuth` (PQ-ready helper), **10 Foundry testi** (invariant + ortaklık + gizlilik), dual RPC + `eth_sendRawTransactionSync` | Dürüst `TESTNET / RECORDED / MOCK` rozeti, Explorer `tx.from = Relayer` gizlilik kartı, `?mock=1` replay, gizli sekme link doğrulaması |
| **Teslim Çıktıları** | Verified kontrat adresi, Relayer adresi, gerçek tx hash'li `shared/mock-auction.json`, public backend URL | Vercel canlı URL, **≤ 90 sn video**, final `README.md`, `blitz.devnads.com` erken gönderim |
| **Kesin Yasak** | `web/`, `docs/`, `README.md` dosyalarına dokunma; `.env`/key commit etme | `contracts/`, `backend/`, `shared/` dosyalarına dokunma; mock veriye "Canlı" deme |

---

## 2. Saat Saat Paralel Takvim (`13:45 → 16:30`)

| Zaman | Kapı / Aşama | Kişi A (`feat/initium-chain`) | Kişi B (`feat/initium-ui`) |
| :--- | :--- | :--- | :--- |
| **`13:45 – 14:00`** | Kurulum | `git checkout feat/initium-chain`, Foundry/Node kontrol, `.env` + deployer + relayer + 4 bot testnet MON | `git checkout feat/initium-ui`, `web/` inceleme, `shared/mock-auction.json` şemasını bağlama |
| **`14:00 – 14:40`** | **Kapı 1** | `ShadowAuction.sol` (tekil + ortaklık) + **10 Foundry testi** + Monad Testnet (`10143`) deploy & verify + `shared/deployments.json` push | Kişi A'yı beklemeden `shared/mock-auction.json` ile Split-Screen (Klasik vs Initium) + canlı fiyat + **Ortaklık Panosu** |
| **`14:40 – 15:15`** | **Kapı 2** | `backend/` Relayer + `eth_sendRawTransactionSync` + 11 API ucu + 4 anonim bot `demo-war` (ortaklık ilanı + kabul + ortak teklif dahil!) | Canlı teklif formu (`ephemeralKey` tarayıcıda), "Ortaklık İlanı Aç / Ortak Ol (0.6s)", kazanınca "Ortağınla Tanış!" modalı, `?mock=1` |
| **`15:15 – 15:50`** | **Kapı 3** | 3 temiz canlı Testnet turu koş + en temiz gerçek tx hash'li snapshot'ı `shared/mock-auction.json`'a yaz + public backend | Canlı backend'e (`VITE_API_BASE_URL`) bağlan + uçtan uca test (tekil + ortaklık + Explorer + reveal) + Vercel deploy |
| **`15:50 – 16:00`** | **Feature Freeze** | Kod dondurma — yeni özellik yok! Verified link & ölçüm teslimi | Kod dondurma — 1080p `%125` zoom kontrolü & video hazırlığı |
| **`16:00 – 16:25`** | Video & Teslim | Video sırasında canlı backend nöbeti + son teknik onay | **`≤ 90 sn` (hedef `1:22–1:28`)** ekran kaydı + final `README.md` + `blitz.devnads.com` erken teslim + gizli sekme testi |

---

## 3. Saniye Saniye 90 Saniyelik Video Senaryosu

> **Hedef süre:** `82 – 88 sn` (**91 sn bile riskli!**). `%125` tarayıcı zoom, temiz ekran, net ses.

| Süre | Ekranda Ne Görünüyor? | Sesli Anlatım |
| :--- | :--- | :--- |
| **`00:00 – 00:12`** | Sol kırmızı kart *Klasik Açık Artırma* (`0xAbC1...9F22` balina ifşası → fiyat %45 şişiyor). | *"Açık artırmada fiyatın görünmesi şart ama kimlik açığa çıkınca oyun bozuluyor. Ayrıca tek başına bütçen yetmediğinde yabancı biriyle güvenle ortak olamıyorsun."* |
| **`00:12 – 00:26`** | Sağ mor/yeşil sahnede **Initium** (`Ortaklık: AÇIK`). Canlı fiyat `0.30 MON`; lider `GİZLİ MÜHÜR #3B12`. | *"Initium'da fiyat Monad üzerinde 0.6 saniyede canlı açık — ama teklifçinin kimliği blok gezgininde bile yok. Satıcı izin verirse ortaklık da açılıyor."* |
| **`00:26 – 00:46`** | **Ortaklık Panosu**: *"0.20 MON koydum, 0.25 MON ortak arıyorum"* ilanı → **"Ortak Ol (0.6s)"** → **`ORTAK MÜHÜR #9C21 · 2 Ortak`** oluşur ve `0.45 MON` **ortak teklif** verilir! | *"Tek başına bütçem yetmiyor; payımı kilitleyip panoya ilan açıyorum. Başka bir anonim kullanıcı 0.6 saniyede ortak oluyor ve birlikte teklif veriyoruz."* |
| **`00:46 – 01:00`** | **Monad Testnet Explorer** sekmesi canlı açılır: `tx.from = Relayer`, event'te yalnızca `syndicateTag` ve fiyat görünür. | *"İşte canlı Testnet işlemi: fiyat gerçekten yükseldi ama ne benim ne ortağımın ana cüzdanı blok gezgininde var."* |
| **`01:00 – 01:14`** | Süre biter → **"Ortağınla Tanış!"** modalında iki kazanan ortak birbirini öğrenir (%50 / %50 tescil). *(Kaybederlerse birbirlerini hiç öğrenmeden paylarını çekerler.)* | *"Açık artırma boyunca ortaklar bile birbirini bilmiyor. Yalnızca kazanırlarsa teslim ve sahiplik için birbirlerini öğreniyorlar — kaybederlerse ömür boyu anonim kalıyorlar."* |
| **`01:14 – 01:26`** | Mühendislik rozetleri + **Dürüst v1 Sınırlar** kutusu + verified kontrat adresi. | *"Bu canlı ortaklık yarışı Monad'ın 0.6s kesinliği olmadan çalışmazdı. v1 ephemeral key + relayer kullanıyor; v2'de ZK kanıtı ve Monad Private Settlement ile relayer güvenini de sıfırlayacağız."* |
