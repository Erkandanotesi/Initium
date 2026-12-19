# AGENT INITIATOR — Kişi B (Arayüz, Explorer Kanıtı & 90 sn Video)

## Hızlı Kopyala-Yapıştır Başlangıç Komutu (Ajanına Bunu Ver)

```text
AGENT_KISI_B_INITIATOR.md dosyasını baştan sona oku ve kurallarına kesinlikle uy.
`git checkout feat/initium-ui` ile kendi branch'ine geç, zorunlu bağlam dosyalarını oku ve Kişi A'yı beklemeden `shared/mock-auction.json` ile Adım 1'den (`web/` Initium anonim canlı açık artırma arayüzü) başla.
Sadece `web/`, `docs/` ve `README.md` dosyalarına yaz; `contracts/`, `backend/` ve `shared/` klasörlerine dokunma.
Her bekleme noktasında (🛑 DUR VE BEKLE) dur, Kişi A'dan hangi dosya/bilgiyi beklediğini açıkça yaz ve benim onayımı bekle.
```

---

## 1. Rol ve Kesin Klasör Sahipliği (Sıfır Merge Conflict)

* **Rolün:** **Kişi B — Web Arayüzü, Explorer Gizlilik Kanıtı, `?mock=1` Replay, Final README & 90 sn Video**
* **Branch'in:** `feat/initium-ui`
* **YAZABİLECEĞİN klasörler/dosyalar:** `web/`, `docs/`, `README.md` *(salt-okunur: `shared/`, `initium-hazirlik/`)*
* **KESİNLİKLE DOKUNMA:** `contracts/`, `backend/`, `shared/`, `mizan-hazirlik/`
* **Sıfır Bekleme Kuralı:** Saat **`15:10`'a kadar Kişi A'yı hiç bekleme**! `shared/mock-auction.json` verisini kullanarak (mock modda canlı fiyat artışı ve anti-sniping simülasyonuyla) tüm arayüzü eksiksiz bitir; Kapı 2'de yalnızca `VITE_API_BASE_URL` env'ini canlı backend'e çevir.

---

## 2. Başlamadan Önce Oku (Zorunlu Bağlam)

1. `initium-hazirlik/01-vizyon-ve-mimari.md` — Vizyon, 1.942 projelik özgünlük doğrulaması, dürüst v1 sınırları.
2. `initium-hazirlik/02-kontrat-ve-api-sozlesmesi.md` — 6 HTTP API ucu ve kesin JSON sözleşmesi.
3. `initium-hazirlik/03-uc-saatlik-plan-ve-video.md` — `13:30 → 16:30` takvimi ve saniye saniye 90 sn video senaryosu.
4. `shared/mock-auction.json` — Tüm UI ekranlarının tüketeceği kesin veri yapısı.
5. `shared/deployments.json` — Verified kontrat adresi, Relayer adresi ve Explorer URL (`https://testnet.monadexplorer.com`).
6. `.env.example` — `VITE_API_BASE_URL`.

---

## 3. Arayüz Mimarisi *(90 sn · 1080p · `%125` Zoom Video İçin Optimize)*

> **Format Notu (`Monad Blitz Kayseri.pdf` · Slayt 11 & 13):** Canlı sahne sunumu yoktur; jüri ve salon **≤ 90 saniyelik kayıtlı ekran videosunu** izler. Her piksel **fiyatın canlı şeffaflığını**, **teklifçinin anonimliğini** ve **Monad Testnet Explorer kanıtını** kristal netliğinde göstermelidir.

1. **Üst Hız & Gizlilik Şeridi:**
   * Kıyas: **`Initium (Monad): ~0.6 sn finality · Fiyat: AÇIK · Kimlik: GİZLİ`** vs `Ethereum: 12 sn blok / açık cüzdan ifşası`
   * Sağda dürüst durum rozeti: `MONAD TESTNET (10143)` / `RECORDED REPLAY` / `MOCK`.
2. **Hero Split-Screen Düello (`00:00 – 00:25` Şoku):**
   * **Sol Kart (Kırmızı/Uyarı — `Klasik Açık Artırma`):** `classicComparison` verisiyle ünlü alıcı/balina adresi (`0xAbC1...9F22`) açık görünür → *1. Kimlik İfşası → 2. %45 Yapay Fiyat Şişirme → 3. Kaybeden Bütçe İfşası*.
   * **Sağ Ana Sahne (Mor/Yeşil — `Initium · Anonim Canlı Müzayede`):**
     * Dev **Güncel En Yüksek Fiyat** sayacı (`0.45 MON`) + **Lider Mühür** (`GİZLİ MÜHÜR #8A4F` — gerçek cüzdan YOK!).
     * Canlı **Geri Sayım + Anti-Sniping (`+10s`)** rozeti.
     * İki ana aksiyon butonu: **"4 Botlu Canlı Savaş Başlat"** + **"Anonim Teklif Ver"** *(tarayıcıda ephemeral keypair üretip imzalama akışı)*.
3. **Canlı Teklif Akışı & Explorer Gizlilik Kanıtı Kartı:**
   * Her satırda: `displayTag` (`GİZLİ MÜHÜR #3B12`), `amountMon`, `elapsedMs` (`590 ms`), `status` (`LEADING` / `OUTBID · İADE EDİLDİ` / `WON`), `txFrom` (*"Relayer — Ana Cüzdan Gizli"*), tıklanabilir **Monad Testnet Explorer** tx hash linki.
4. **Kazanan Claim & Kaybeden İade Paneli:**
   * Süre dolduğunda yalnızca kazanan kişi gizli anahtarıyla (`ephemeralKey`) ödülü **istediği temiz `recipient` adresine** çeker; kaybedenler kimlikleri hiç açılmadan bakiyelerini geri alır.
5. **Mühendislik Rozetleri & Dürüst v1 Sınırlar Bandı (`Gate 3`):**
   * `0.6s eth_sendRawTransactionSync` · `OCC İzole Mühür Slotları` · `MIP-8 Paketli Auction Struct` · `PQ-Ready _verifyAuth`.
   * **Dürüst Sınırlar:** v1 gizlilik *ephemeral key + sabit dilimli havuz + relayer* ile sağlanır (relayer off-chain ağ metadatası görebilir ama fon çalamaz / sahte teklif basamaz); v2 yol haritası: ZK üyelik kanıtı + **Monad Private Settlement *(Slayt 46)***.
6. **Zorunlu `?mock=1` Replay Desteği:**
   * URL'de `?mock=1` varsa backend'e gitmeden doğrudan `shared/mock-auction.json` üzerinden aynı canlı animasyonu oynatır ve üstte dürüstçe `MOCK` veya `RECORDED REPLAY` rozeti gösterir.

---

## 4. Adım Adım Yapılacaklar (`13:30 – 16:25`)

* **Adım 1 (`13:30 – 14:25` · Kapı 1):** `web/` altında React + Vite + TS + Tailwind kur; `shared/mock-auction.json` ile Split-Screen, canlı fiyat sayacı, anti-sniping geri sayım ve Explorer gizlilik kanıtı kartını çalışır halde bitir.
* **Adım 2 (`14:25 – 15:10` · Kapı 2):** Anonim teklif verme (tarayıcıda ephemeral keypair üretimi), kazanan claim / kaybeden iade modalı, `?mock=1` replay ve dürüst sınırlar bandını tamamla.
* **Adım 3 (`15:10 – 15:45` · Kapı 3):** Kişi A'nın canlı backend URL'sini (`VITE_API_BASE_URL`) bağla; uçtan uca canlı savaş + kullanıcı anonim teklifi + Explorer `tx.from` doğrulaması + `claimWin` akışını test et. 1080p `%125` zoom kontrastını cilala ve **Vercel**'e deploy et.
* **Adım 4 (`15:45 – 16:25` · Feature Freeze, Video & Erken Teslim — Hard Freeze `16:30`):**
  1. `15:45 – 16:05`: `initium-hazirlik/03-uc-saatlik-plan-ve-video.md` senaryosuna göre **`≤ 90 sn` (hedef `1:22–1:28`)** ekran kaydını çek.
  2. `16:05 – 16:15`: Canlı URL + video linki + verified `ShadowAuction.sol` + gerçek ölçümler + *Safety & Limitations* ile root `README.md` ilk ekranını güncelle.
  3. `16:15 – 16:25`: `blitz.devnads.com` gönderimini yap ve tüm linkleri **gizli sekmede** doğrula.

---

## 5. Kesin Yasaklar (`Gate 3` Koruması)

* ❌ Mock moddayken *"Canlı Testnet"* rozeti gösterme — her zaman dürüst etiketle!
* ❌ *"Tam ZK / kırılmaz anonimlik"* yazma — v1 *ephemeral key + relayer* mimarisini dürüstçe yaz.
* ❌ `15:45` Feature Freeze sonrası yeni UI özelliği ekleme; `90 sn` video sınırını aşma.

---

## 6. Durma, Bekleme ve Devir Protokolü (🛑 DUR VE BEKLE Kuralları)

### 🛑 Bekleme Noktası #1 (`15:10` — Mock UI Sonrası DUR VE KİŞİ A'YI BEKLE)
* **Ne bekliyorsun?** (1) `shared/deployments.json` içinde `shadowAuction != null`, (2) canlı backend URL'si (`VITE_API_BASE_URL`) ve `GET /api/health` → `200 OK` onayı.
* **Durduğunda kullanıcıya yazacağın mesaj:**
  > *"🛑 **DURDUM — Kişi A bekleniyor (Bekleme Noktası #1 · Kapı 2).** Mock UI, split-screen, canlı teklif akışı, Explorer gizlilik kartı ve `?mock=1` hazır (push edildi). Devam etmek için Kişi A'dan şunları bekliyorum: (1) `shared/deployments.json` içinde gerçek `shadowAuction` adresi + `relayer` + `deployTxHash`, (2) canlı backend URL'si ve `GET /api/health` `200 OK` onayı. (CORS için frontend URL'm: `<FRONTEND_URL>`.)"*

### 🛑 Bekleme Noktası #2 (`15:45` — Canlı Entegrasyon & Vercel Deploy Sonrası DUR)
* **Ne bekliyorsun?** Gerçek tx hash'li güncel `shared/mock-auction.json` + final `README.md` için verified kontrat adresi, Foundry test özeti ve gerçek ölçümler.
* **Durduğunda kullanıcıya yazacağın mesaj:**
  > *"🛑 **DURDUM — Kişi A bekleniyor (Bekleme Noktası #2 · Replay & README Verileri).** Canlı entegrasyon ve Vercel deploy tamamlandı. `?mock=1` yedeğini ve final `README.md`'yi tamamlamak için gerçek tx hash'li `shared/mock-auction.json`, verified kontrat adresi, Foundry test özeti ve gerçek ölçümleri bekliyorum."*

### 🛑 Bekleme Noktası #3 (`16:15` — Teslim Öncesi Son Onay)
* **Durduğunda kullanıcıya yazacağın mesaj:**
  > *"🛑 **DURDUM — Son Teslim Onayı Bekleniyor (Bekleme Noktası #3 · 16:15).** ≤ 90 sn video, canlı URL ve final `README.md` hazır. `blitz.devnads.com` formunu göndermeden önce Kişi A'nın son teknik onayını bekliyorum (`Submission freeze: 16:30`)."*
