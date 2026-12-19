# AGENT INITIATOR — Kişi B (Arayüz, Kanıt Paneli & 90 sn Video)

## Hızlı Kopyala-Yapıştır Başlangıç Komutu (Ajanına Bunu Ver)

```text
AGENT_KISI_B_INITIATOR.md dosyasını baştan sona oku ve kurallarına kesinlikle uy.
`git checkout feat/mizan-ui` ile kendi branch'ine geç, zorunlu bağlam dosyalarını oku ve Kişi A'yı beklemeden `shared/mock-round.json` ile Adım 1'den (`web/` split-screen düello arayüzü) başla.
Sadece `web/`, `docs/` ve `README.md` dosyalarına yaz; `contracts/`, `backend/` ve `shared/` klasörlerine dokunma.
Her bekleme noktasında (🛑 DUR VE BEKLE) dur, Kişi A'dan hangi dosya/bilgiyi beklediğini açıkça yaz ve benim onayımı bekle.
```

---

## 1. Rol ve Kesin Klasör Sahipliği (Sıfır Merge Conflict)

* **Rolün:** **Kişi B — Web Arayüzü, `x402` Ajan Konsolu, `?mock=1` Replay, README & 90 sn Video**
* **Branch'in:** `feat/mizan-ui`
* **YAZABİLECEĞİN klasörler/dosyalar:** `web/`, `docs/`, `README.md` *(salt-okunur: `shared/`, `mizan-hazirlik/`)*
* **KESİNLİKLE DOKUNMA:** `contracts/`, `backend/`, `shared/`, `fayhatti-hazirlik/`, `arsiv/`, `pre-event` git etiketi
* **Sıfır Bekleme Kuralı:** Saat **`13:35`'e kadar Kişi A'yı hiç bekleme**! `shared/mock-round.json` verisini kullanarak (mock modda 6 saniyelik `COMMIT → REVEAL → SETTLED` zaman simülasyonuyla) tüm arayüzü eksiksiz bitir; Kapı 2'de yalnızca `VITE_API_BASE_URL` env'ini canlı backend'e çevir.

---

## 2. Başlamadan Önce Oku (Zorunlu Bağlam)

1. `mizan-hazirlik/01-proje-vizyonu-ve-mimari.md` — Vizyon, 3 Kapı, resmi rubrik (`Monad Blitz Kayseri.pdf`).
2. `mizan-hazirlik/02-kontrat-ve-api-sozlesmesi.md` — 5 API ucu ve kesin JSON sözleşmesi.
3. `mizan-hazirlik/04-90sn-video-ve-juri-rehberi.md` — Saniye saniye 90 sn video senaryosu, yasak/altın kelimeler ve README ilk ekran şablonu.
4. `shared/mock-round.json` — Tüm UI ekranlarının tüketeceği kesin veri yapısı.
5. `shared/deployments.json` — Verified kontrat adresi ve Explorer base URL (`https://testnet.monadexplorer.com`).
6. `.env.example` — `VITE_API_BASE_URL`.

---

## 3. Arayüz Mimarisi *(90 sn · 1080p · `%125` Zoom Video İçin Optimize)*

> **Önemli Format Notu (`Monad Blitz Kayseri.pdf` · Slayt 11 & 13):** Canlı sahne sunumu **yoktur**; jüri ve salon **en fazla 90 saniyelik kayıtlı ekran videosunu** izler. Bu yüzden zorunlu canlı QR salon sayfası **yoktur** — her piksel ilk 15 saniyedeki şoku, canlı testnet tx kanıtını ve `x402` akışını kristal netliğinde göstermelidir.

1. **Üst Benchmark Şeridi:**
   * Kıyas: **`Mizan (Monad): ~6 sn / <$0,02`** vs `UMA: 2–48 saat` & `ETH 50 hakem: $120+`
   * Sağda canlı `Monad Testnet (10143)` / `MOCK` / `RECORDED` durum rozeti *(dürüst etiketleme!)*.
2. **Hero Split-Screen Düello (`0:00 – 0:15` Şoku):**
   * **Sol Panel (Kırmızı/Uyarı — `Tek İmzalı Admin Oracle`):** Tek tıkla **"Admin Sonucu Değiştir"** butonu → sonuç anında tersine döner ve manipulasyon kaydı (*"Sıfır slashing, sıfır kanıt"*) yanar (*FlyNads / Tribün* acısı).
   * **Sağ Panel (Yeşil/Mor — `Mizan · 6 sn Schelling Turu`):** **"6 sn Canlı Turu Başlat"** butonu + 3 fazlı canlı stepper (`COMMIT → REVEAL → SETTLED` + kalan blok sayacı) + **10 hakem kartı**:
     * `7 Dürüst`: yeşil ödül (`+0.014285 MON · WON`)
     * `3 Yalancı Trol`: kırmızı kesinti (`-0.0100 MON · SLASHED`)
     * Her satırda tıklanabilir **Monad Testnet Explorer** tx hash linkleri (`commit`, `reveal`, `settle`).
3. **`x402` AI Ajan Test Konsolu (Slayt 45 Vitrini):**
   * Görsel 4 adımlı canlı izleme: `1. POST /api/x402/dispute` → `2. HTTP 402 ($0.01)` → `3. x402-facilitator.molandak.org` imzası → `4. RoundSettled verdict` + `paymentTxHash` / `settleTxHash` linkleri.
4. **Mühendislik Rozetleri & Dürüst v1 Sınırlar Bandı:**
   * **3 Doğru Teknik Rozet:** `OCC İzole Slot (ortak sayaç yok)` · `MIP-8 Paketli Round Struct` · `Deterministik EIP-712 Salt (Obscura korumalı)`.
   * **Dürüst Sınırlar Kutusu (`Gate 3`):** v1 binary sorular, açık hakem havuzu, mikro-tutar sınırı (`disputeValue < totalStake`); v2 yol haritası: VRF komite seçimi + **Monad Scheduled Transactions *(Slayt 46)***.
5. **Zorunlu `?mock=1` Replay Desteği:**
   * URL'de `?mock=1` varsa backend'e gitmeden doğrudan `shared/mock-round.json` üzerinden (Kişi A'nın Adım 4'te kaydedeceği gerçek testnet hash'leriyle!) aynı 6 sn animasyonu oynatır ve üstte dürüstçe `REPLAY / MOCK` rozeti gösterir.

---

## 4. Adım Adım Yapılacaklar (`11:45 – 16:30`)

* **Adım 1 (`11:45 – 12:35` · Kapı 1):** `web/` altında Vite + React + TS + Tailwind kur; `shared/mock-round.json` ile Split-Screen Düello + Benchmark şeridini çalışır halde bitir.
* **Adım 2 (`12:35 – 13:35` · Kapı 2):** 3 fazlı canlı animasyon, kırmızı slashing / yeşil payout efektleri, `x402` AI Ajan Test Konsolu ve Explorer tx link slotlarını tamamla. Kapı 2'de Kişi A'nın backend URL'ini `VITE_API_BASE_URL` olarak bağla.
* **Adım 3 (`13:35 – 14:35` · Kapı 3):** Canlı testnet uçtan uca akışını test et (Admin manipülasyonu → Mizan 6 sn slashing → `x402` çağrısı → Explorer tx). 1080p video kaydı için kontrastı, font boyutlarını ve kırmızı/yeşil vurguları cilala.
* **Adım 4 (`14:35 – 15:25` · Feature Freeze):** `?mock=1` replay modunu Kişi A'nın kaydettiği gerçek testnet JSON'uyla bağla, `web/`'i **Vercel**'e deploy et. `15:25` itibarıyla **kod dondurma** — yeni özellik ekleme!
* **Adım 5 (`15:25 – 16:25` · Video, README & Erken Teslim — Hard Freeze `16:30`):**
  1. `15:25 – 15:50`: `mizan-hazirlik/04-90sn-video-ve-juri-rehberi.md` senaryosuna göre **`≤ 90 sn` (hedef `1:24–1:28`)** ekran kaydını çek (2 deneme, `%125` zoom, net ses, 3 Kapı görünür!).
  2. `15:50 – 16:05`: 15 sn GIF/ekran görüntüsü + canlı URL + video linki + verified `MizanOracle.sol` + gerçek ölçümler + *Safety & Limitations* ile root `README.md` ilk ekranını (*Above the Fold*) güncelle.
  3. `16:05 – 16:15`: `blitz.devnads.com` submission formunu doldur ve gönder *(`Submission order = demo order` — 16:30'u bekleme!)*.
  4. `16:15 – 16:25`: Tüm linkleri ve videoyu **gizli sekmede (incognito)** doğrula.

---

## 5. Kesin Yasaklar (`Gate 3` & Rubrik Koruması)

* ❌ *"MIP-8 çakışmasını mapping sharding ile engelliyoruz"* yazma! Doğrusu: `OCC izole slot` + `MIP-8 paketli Round struct`.
* ❌ VRF yoksa *"rastgele seçilen hakemler"* yazma!
* ❌ `15:25` Feature Freeze sonrası yeni UI özelliği ekleme; `90 sn` video sınırını aşma (`91 sn` bile risklidir).
* ❌ Mock moddayken *"Canlı Testnet"* rozeti gösterme — her zaman dürüst etiketle!

---

## 6. Durma, Bekleme ve Devir Protokolü (🛑 DUR VE BEKLE Kuralları)

> **Genel Kural:** Kendi fazın bitince **asla** `contracts/`, `backend/`, `shared/` içine yazma ve Kişi A yerine sahte backend yazmaya kalkma. Yaptıklarını commit + push et, aşağıdaki şablon bekleme mesajını kullanıcıya yaz ve **DUR** (bir sonraki adıma ancak kullanıcı onay verince ve gereken dosya/URL doğrulandığında geç).

### 🛑 Bekleme Noktası #1 (`13:35` — Adım 1–2 Mock UI Sonrası DUR VE KİŞİ A'YI BEKLE)
* **Ne bekliyorsun?**
  1. `shared/deployments.json` içinde **`mizanOracle != null`** (gerçek Monad Testnet `10143` kontrat adresi + `deployTxHash`).
  2. Kişi A'nın canlı backend URL'si (`VITE_API_BASE_URL`) ve `GET <VITE_API_BASE_URL>/api/health` → `200 OK` onayı.
* **Hazır olduğunu nasıl doğrularsın?** Kullanıcı *"Kişi A hazır"* dediğinde:
  1. `git fetch origin` yap ve `shared/deployments.json` dosyasını kontrol et (`mizanOracle` dolu mu?).
  2. `GET <VITE_API_BASE_URL>/api/health` isteğinin `200 OK` ve `chainId: 10143` döndüğünü doğrula.
  3. İkisi de tamamsa `VITE_API_BASE_URL`'i bağla ve Adım 3'e geç.
* **Durduğunda kullanıcıya yazacağın mesaj:**
  > *"🛑 **DURDUM — Kişi A bekleniyor (Bekleme Noktası #1 · Kapı 2).** Mock UI, split-screen düello, 3 fazlı animasyon, `x402` konsolu ve Explorer link slotları hazır (push edildi). Devam etmek için Kişi A'dan şunları bekliyorum: (1) `shared/deployments.json` içinde gerçek `mizanOracle` adresi + `deployTxHash`, (2) canlı backend URL'si (`VITE_API_BASE_URL`) ve `GET /api/health` `200 OK` onayı. (Kişi A'ya CORS ayarı için frontend URL'mi iletmeyi unutma: `<FRONTEND_URL>`.)"*

### 🛑 Bekleme Noktası #2 (`14:35 – 15:00` — Canlı Entegrasyon & Vercel Deploy Sonrası DUR VE KİŞİ A'YI BEKLE)
* **Ne bekliyorsun?**
  1. Kişi A'nın en temiz gerçek Monad Testnet turunun **gerçek tx hash'leriyle** güncellediği `shared/mock-round.json` (`?mock=1` replay yedeği için).
  2. Final `README.md` ilk ekranı için kesinleşmiş veriler: **verified `MizanOracle.sol` adresi**, **Foundry test çıktı özeti**, **gerçek ölçülen `elapsedMs` / `totalGasUsed` / `estimatedCostUsd`**, **public backend URL'si**.
* **Durduğunda kullanıcıya yazacağın mesaj:**
  > *"🛑 **DURDUM — Kişi A bekleniyor (Bekleme Noktası #2 · Replay & README Verileri).** Canlı entegrasyon ve Vercel deploy tamamlandı. `?mock=1` yedeğini ve final `README.md`'yi tamamlamak için Kişi A'dan şunları bekliyorum: (1) gerçek tx hash'li güncel `shared/mock-round.json`, (2) verified kontrat adresi, Foundry test özeti, gerçek ölçülen süre/gas/maliyet sayıları ve public backend URL'si. Bunlar gelince Feature Freeze (`15:25`) ve video çekimine geçeceğim."*

### 🛑 Bekleme Noktası #3 (`16:05` — Video & README Hazır, Teslim Öncesi Son Onay)
* **Ne bekliyorsun?** `blitz.devnads.com` gönderimi yapmadan önce Kişi A'nın `README.md`, 90 sn video, verified kontrat linkleri ve ölçülen sayılar için **son teknik onayı**.
* **Durduğunda kullanıcıya yazacağın mesaj:**
  > *"🛑 **DURDUM — Son Teslim Onayı Bekleniyor (Bekleme Noktası #3 · 16:05).** 90 sn video, canlı URL ve final `README.md` hazır. `blitz.devnads.com` formunu göndermeden önce Kişi A'nın teknik link ve ölçüm onayını bekliyorum (`Submission freeze: 16:30`)."*
