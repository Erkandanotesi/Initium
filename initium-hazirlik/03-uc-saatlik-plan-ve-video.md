# 3 Saatlik Savaş Planı & 90 Saniyelik Video Rehberi (`13:30 → 16:30`)

> **Resmi Kurallar (`Monad Blitz Kayseri.pdf`):** 3 zorunlu kapı + `%80` jüri + `%20` salon oyu · **≤ 90 sn kayıtlı ekran videosu** · Hard Freeze **`16:30`** *(`blitz.devnads.com` — teslim sırası = demo sırası)*.

---

## 1. Saat Saat Paralel İş Bölümü

| Zaman | Kapı / Aşama | Kişi A (`feat/initium-chain`) | Kişi B (`feat/initium-ui`) |
| :--- | :--- | :--- | :--- |
| **`13:30 – 13:45`** | Hazırlık | `git checkout feat/initium-chain`, Foundry/Node kontrol, `.env` + 1 deployer + 1 relayer + 4 bot testnet MON | `git checkout feat/initium-ui`, `web/` inceleme, `shared/mock-auction.json` okuma |
| **`13:45 – 14:25`** | **Kapı 1** | `ShadowAuction.sol` yaz + 8 Foundry testi geçir + Monad Testnet (`10143`) deploy & verify + `shared/deployments.json` push | Kişi A'yı beklemeden `shared/mock-auction.json` ile Split-Screen (Klasik vs Initium) + canlı fiyat + Explorer gizlilik kartı |
| **`14:25 – 15:10`** | **Kapı 2** | `backend/` Relayer + `eth_sendRawTransactionSync` + 6 HTTP ucu + 4 anonim bot `demo-war` testi + `CORS_ORIGIN` | Canlı teklif formu (ephemeral keypair tarayıcıda üretilir!) + anti-sniping geri sayım + kazanan claim modalı + `?mock=1` |
| **`15:10 – 15:45`** | **Kapı 3** | 3 temiz canlı Testnet teklif savaşı koş + en temiz gerçek tx hash'li snapshot'ı `shared/mock-auction.json`'a yaz + public backend | Canlı backend'e (`VITE_API_BASE_URL`) bağlan + uçtan uca test + 1080p `%125` zoom kontrast cilası + Vercel deploy |
| **`15:45 – 15:55`** | **Feature Freeze** | Kod dondurma — yeni özellik yok! Sadece kritik bug & link kontrolü | Kod dondurma — final verified adres & metrikleri doğrula |
| **`15:55 – 16:25`** | Video & Teslim | Son teknik onay + video sırasında canlı backend nöbeti | **`≤ 90 sn` (hedef `1:22–1:28`)** video kaydı + final `README.md` + `blitz.devnads.com` erken teslim + gizli sekme testi |

---

## 2. Saniye Saniye 90 Saniyelik Video Senaryosu

> **Hedef süre:** `82 – 88 sn` (**91 saniye bile risklidir!**). `%125` tarayıcı zoom, temiz ekran, net ses.

| Süre | Ekranda Ne Görünüyor? | Sesli Anlatım (Öz & Vurucu) |
| :--- | :--- | :--- |
| **`00:00 – 00:12`** | Split-screen: Sol kırmızı kartta *Klasik Açık Artırma* (`0xAbC1...9F22` balina adresi ifşa → fiyat %45 şişiyor). | *"Açık artırmada fiyatın görünmesi şart. Ama teklif verenin kimliği görünürse balinalar hedeflenir, fiyat yapay şişer ve kaybedenin bütçesi sonsuza dek zincirde kalır."* |
| **`00:12 – 00:25`** | Sağ mor/yeşil sahnede **Initium**: *"4 Botlu Canlı Savaş Başlat"* tıklanır. | *"Bu yüzden Initium'u yaptık: Monad üzerinde fiyat %100 şeffaf ve 0.6 saniyede canlı güncelleniyor — ama en yüksek teklifi verenin kimliği blok gezgininde bile yok."* |
| **`00:25 – 00:46`** | Fiyat `0.15 → 0.25 → 0.40 → 0.45 MON` canlı zıplar; anti-sniping sayacı `+10 sn` parlar; kullanıcı kendi anonim teklifini yollar (`GİZLİ MÜHÜR #8A4F`). | *"Her katılımcı tarayıcıda tek kullanımlık bir mühür üretiyor ve imzalı teklifini Relayer üzerinden gönderiyor. Önceki teklifçinin bakiyesi atomik serbest kalıyor."* |
| **`00:46 – 01:00`** | **Monad Testnet Explorer** sekmesi canlı açılır: `tx.from = Relayer`, kontrat event'inde yalnızca `bytes32 bidderTag` ve fiyat görünür. | *"İşte canlı Monad Testnet işlemi: fiyat gerçekten arttı, ama gönderen olarak yalnızca Relayer var — ana cüzdan hiçbir yerde yazmıyor."* |
| **`01:00 – 01:14`** | Süre biter → Kazanan gizli anahtarıyla (`claimWin`) ödülü taze adrese çeker; kaybedenler anonim kalıp `withdraw` eder. | *"Yalnızca kazanan gizli anahtarıyla ödülü istediği temiz adrese çekiyor. Kaybedenlerin kimliği ömür boyu açığa çıkmıyor."* |
| **`01:14 – 01:26`** | Mühendislik rozetleri + **Dürüst v1 Sınırlar** kutusu + kontrat adresi. | *"Son 10 saniyedeki canlı yarış yalnızca Monad'ın 0.6s senkron kesinliğiyle mümkün. v1 ephemeral key + relayer kullanıyor; v2'de ZK kanıtı ve Monad Private Settlement ile relayer güvenini de sıfırlayacağız."* |

---

## 3. Teslim Öncesi 3 Kapı Kontrol Listesi

* [ ] **Kapı 1 (`Built at event`):** `feat/initium-chain` ve `feat/initium-ui` commit geçmişi bugüne ait; önceki şablon/hazırlık şeffafça belirtildi.
* [ ] **Kapı 2 (`Deployed on Monad`):** `ShadowAuction.sol` Monad Testnet (`10143`)'te canlı ve verified; videoda gerçek tx hash göründü.
* [ ] **Kapı 3 (`Honest pitch`):** Fiyat canlı artıyor, `tx.from` gerçek cüzdanı göstermiyor, `claimWin` çalışıyor; v1 relayer sınırı açıkça anlatılıyor.
* [ ] **Gizli Sekme Testi:** Canlı URL, video linki, GitHub repo ve Explorer kontrat linki oturum açmadan çalışıyor.
