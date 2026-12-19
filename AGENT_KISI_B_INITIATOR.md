# AGENT INITIATOR — Kişi B (Arayüz, Ortaklık Panosu, Explorer Kanıtı & 90 sn Video)

## Hızlı Kopyala-Yapıştır Başlangıç Komutu (Ajanına Bunu Ver)

```text
AGENT_KISI_B_INITIATOR.md dosyasını baştan sona oku ve kurallarına kesinlikle uy.
`git checkout feat/initium-ui` ile kendi branch'ine geç, zorunlu bağlam dosyalarını oku ve Kişi A'yı beklemeden `shared/mock-auction.json` ile Adım 1'den (`web/` Initium anonim canlı açık artırma + Anonim Ortaklık Panosu arayüzü) başla.
Sadece `web/`, `docs/` ve `README.md` dosyalarına yaz; `contracts/`, `backend/` ve `shared/` klasörlerine dokunma.
Her bekleme noktasında (🛑 DUR VE BEKLE) dur, Kişi A'dan hangi dosya/bilgiyi beklediğini açıkça yaz ve benim onayımı bekle.
```

---

## 1. Rol, İş Bölümü ve Kesin Klasör Sahipliği (Sıfır Merge Conflict)

* **Rolün:** **Kişi B — Web Arayüzü, Anonim Ortaklık Panosu (Syndicate Board), Explorer Gizlilik Kanıtı, `?mock=1` Replay, Final README & 90 sn Video**
* **Branch'in:** `feat/initium-ui`
* **YAZABİLECEĞİN klasörler/dosyalar:** `web/`, `docs/`, `README.md` *(salt-okunur: `shared/`, `initium-hazirlik/`)*
* **KESİNLİKLE DOKUNMA:** `contracts/`, `backend/`, `shared/`, `mizan-hazirlik/`
* **Kişi A ile Net Sınır:** Sen tüm kullanıcı deneyimini, Ortaklık Panosu'nu, "Ortağınla Tanış!" modalını, `?mock=1` replay'i, Vercel deploy'unu ve ≤90 sn videoyu üretirsin. Kontrat, Relayer ve backend tamamen **Kişi A**'dadır.
* **Sıfır Bekleme Kuralı:** Saat **`15:15`'e kadar Kişi A'yı hiç bekleme**! `shared/mock-auction.json` (`syndicates` dizisi dahil) ile tüm ekranları ve mock simülasyonu eksiksiz bitir; Kapı 2'de yalnızca `VITE_API_BASE_URL` env'ini canlı backend'e çevir.

---

## 2. Başlamadan Önce Oku (Zorunlu Bağlam)

1. `initium-hazirlik/01-vizyon-ve-mimari.md` — Vizyon, anonim ortaklık (syndicate) akışı, `Gate 3` dürüst sınırlar.
2. `initium-hazirlik/02-kontrat-ve-api-sozlesmesi.md` — 11 HTTP API ucu ve kesin JSON sözleşmesi.
3. `initium-hazirlik/03-uc-saatlik-plan-ve-video.md` — Kişi A / Kişi B net iş bölümü tablosu, `13:45 → 16:30` takvimi ve saniye saniye 90 sn video senaryosu.
4. `shared/mock-auction.json` — `bids` + `syndicates` dahil tüm UI ekranlarının tüketeceği kesin veri yapısı.
5. `shared/deployments.json` — Verified kontrat adresi, Relayer adresi ve Explorer URL (`https://testnet.monadexplorer.com`).
6. `.env.example` — `VITE_API_BASE_URL`.

---

## 3. Arayüz Mimarisi *(90 sn · 1080p · `%125` Zoom Video İçin Optimize)*

> **Format Notu (`Monad Blitz Kayseri.pdf` · Slayt 11 & 13):** Canlı sahne sunumu yoktur; jüri ve salon **≤ 90 saniyelik kayıtlı ekran videosunu** izler. Her piksel **fiyatın canlı şeffaflığını**, **teklifçilerin anonimliğini** ve **0.6s anonim ortaklık panosunu** kristal netliğinde göstermelidir.

1. **Üst Hız & Gizlilik Şeridi:**
   * Kıyas: **`Initium (Monad): ~0.6s finality · Fiyat: AÇIK · Kimlik: GİZLİ · Ortaklık: AÇIK`** vs `Ethereum: 12s blok / kimlik ifşası`
   * Sağda dürüst durum rozeti: `MONAD TESTNET (10143)` / `RECORDED REPLAY` / `MOCK`.
2. **Hero Split-Screen Düello (`00:00 – 00:26` Şoku):**
   * **Sol Kart (Kırmızı/Uyarı — `Klasik Açık Artırma`):** Balina adresi (`0xAbC1...9F22`) ifşası → *1. Kimlik İfşası → 2. %45 Yapay Fiyat Şişirme → 3. Güvensiz Ortaklık Engeli*.
   * **Sağ Ana Sahne (Mor/Yeşil — `Initium · Anonim Canlı Müzayede`):**
     * Dev **Güncel En Yüksek Fiyat** sayacı (`0.45 MON`) + lider rozeti (`ORTAK MÜHÜR #9C21 · 2 Ortak`).
     * Canlı **Geri Sayım + Anti-Sniping (`+10s`)** rozeti.
     * Satıcı görünümünde **"Ortaklık Seçeneği Açık (`allowSyndicate`)"** anahtarı.
     * İki ana aksiyon: **"4 Botlu Canlı Savaş Başlat"** + **"Anonim Teklif Ver"** *(tarayıcıda `ephemeralKey` üretip imzalama akışı)*.
3. **Anonim Ortaklık Panosu (`Syndicate Board` — Ana Farklılaştırıcı!):**
   * **Açık İlanlar Listesi** (`status === "OPEN_LISTING"`): Örneğin *"GİZLİ MÜHÜR #5D44 · `0.20 MON` koydu, **`0.25 MON` ortak arıyor** (%44 / %56)"* + tek tık **"Ortak Ol (0.6s)"** butonu.
   * **"Ortaklık İlanı Aç" Formu:** Kendi koyacağı miktar + aradığı ortak payı girişi *(ör. 10.000 + 10.000 mantığı)*.
   * **Aktif Ortaklıklar** (`status === "ACTIVE_LEADING"`): Birleşik havuz (`0.50 MON`), pay yüzdeleri ve **"Birleşik Havuzdan Ortak Teklif Ver"** butonu *(opsiyonel pay artırımı / top-up)*.
4. **Canlı Teklif Akışı & Explorer Gizlilik Kanıtı Kartı:**
   * Her satırda `displayTag` (`GİZLİ MÜHÜR #3B12` veya **`ORTAK MÜHÜR #9C21 · 2 Ortak`** rozeti), `amountMon`, `elapsedMs` (`590 ms`), `status`, `txFrom` (*"Relayer — Ana Cüzdan Gizli"*), tıklanabilir **Monad Testnet Explorer** tx hash linki.
5. **Kazanınca "Ortağınla Tanış!" & Kaybedince Anonim İade Paneli:**
   * Kazanan tekil ise temiz `recipient` adresine `claimWin`.
   * **Kazanan ortaklık ise** *"Ortağınla Tanış! (Karşılıklı Kimlik Aç)"* modalı: iki taraf `revealAddr` ve `contactNote` bilgisini karşılıklı açar, katkı oranıyla (`%50 / %50`) sahiplik tescil edilir.
   * **Kaybeden ortaklıkta** net kanıt rozeti: *"Kimlikler hiç açılmadı · Paylar temiz adrese iade edildi."*
6. **Mühendislik Rozetleri, Dürüst v1 Sınırlar Bandı & `?mock=1` Replay:**
   * `0.6s SyncRPC` · `128KB Tek Kontrat` · `OCC İzole Slotlar` · `MIP-8 Paketli Struct` · `PQ-Ready _verifyAuth`.
   * v1 sınırını (ephemeral key + relayer) ve v2 yol haritasını (ZK + **Monad Private Settlement**) açıkça göster.
   * `?mock=1` varsa backend'e gitmeden `shared/mock-auction.json` ile aynı canlı deneyimi (ortaklık kabulü + ortak teklif dahil!) oynat.

---

## 4. Adım Adım Yapılacaklar (`13:45 – 16:25`)

* **Adım 1 (`13:45 – 14:40` · Kapı 1):** `web/` altında Split-Screen, dev fiyat sayacı, anti-sniping, **Anonim Ortaklık Panosu** ve Explorer gizlilik kartını `shared/mock-auction.json` ile çalışır halde bitir.
* **Adım 2 (`14:40 – 15:15` · Kapı 2):** Satıcı `allowSyndicate` anahtarı, "Ortaklık İlanı Aç / Ortak Ol (0.6s)" akışı, kazanınca "Ortağınla Tanış!" modalı, `?mock=1` replay ve dürüst sınırlar bandını tamamla.
* **Adım 3 (`15:15 – 15:50` · Kapı 3):** Kişi A'nın canlı backend URL'sini (`VITE_API_BASE_URL`) bağla; uçtan uca canlı savaş + ortaklık ilanı açma/kabul + ortak teklif + Explorer `tx.from` + `reveal` akışını test et. 1080p `%125` zoom kontrastını cilala ve **Vercel**'e deploy et.
* **Adım 4 (`15:50 – 16:25` · Feature Freeze, Video & Erken Teslim — Hard Freeze `16:30`):**
  1. `15:50 – 16:10`: `initium-hazirlik/03-uc-saatlik-plan-ve-video.md` senaryosuna göre **`≤ 90 sn` (hedef `1:22–1:28`)** ekran kaydını çek.
  2. `16:10 – 16:18`: Canlı URL + video linki + verified `ShadowAuction.sol` + 10 test + gerçek ölçümler ile root `README.md` ilk ekranını güncelle.
  3. `16:18 – 16:25`: `blitz.devnads.com` gönderimini yap ve tüm linkleri **gizli sekmede** doğrula.

---

## 5. Kesin Yasaklar (`Gate 3` Koruması)

* ❌ Mock moddayken *"Canlı Testnet"* rozeti gösterme — her zaman dürüst etiketle!
* ❌ *"Tam ZK / kırılmaz anonimlik"* yazma — v1 *ephemeral key + relayer* mimarisini dürüstçe yaz.
* ❌ `15:50` Feature Freeze sonrası yeni UI özelliği ekleme; `90 sn` video sınırını aşma.

---

## 6. Durma, Bekleme ve Devir Protokolü (🛑 DUR VE BEKLE Kuralları)

### 🛑 Bekleme Noktası #1 (`15:15` — Mock UI Sonrası DUR VE KİŞİ A'YI BEKLE)
> *"🛑 **DURDUM — Kişi A bekleniyor (Bekleme Noktası #1 · Kapı 2).** Mock UI, split-screen, **Anonim Ortaklık Panosu**, 'Ortağınla Tanış!' modalı, Explorer gizlilik kartı ve `?mock=1` hazır (push edildi). Devam etmek için Kişi A'dan (1) `shared/deployments.json` içinde gerçek `shadowAuction` + `relayer` + `deployTxHash`, (2) canlı backend URL'si ve `GET /api/health` `200 OK` onayını bekliyorum. (CORS için frontend URL'm: `<FRONTEND_URL>`.)"*

### 🛑 Bekleme Noktası #2 (`15:50` — Canlı Entegrasyon & Vercel Deploy Sonrası DUR)
> *"🛑 **DURDUM — Kişi A bekleniyor (Bekleme Noktası #2 · Replay & README Verileri).** Canlı entegrasyon ve Vercel deploy tamamlandı. `?mock=1` yedeğini ve final `README.md`'yi tamamlamak için gerçek tx hash'li `shared/mock-auction.json`, verified kontrat adresi, 10 Foundry test özeti ve gerçek ölçümleri bekliyorum."*

### 🛑 Bekleme Noktası #3 (`16:18` — Teslim Öncesi Son Onay)
> *"🛑 **DURDUM — Son Teslim Onayı Bekleniyor (Bekleme Noktası #3 · 16:18).** ≤ 90 sn video, canlı URL ve final `README.md` hazır. `blitz.devnads.com` formunu göndermeden önce Kişi A'nın son teknik onayını bekliyorum (`Submission freeze: 16:30`)."*
