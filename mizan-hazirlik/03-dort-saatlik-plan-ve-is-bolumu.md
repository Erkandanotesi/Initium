# 03 · 4 Saatlik İnşa Planı, İş Bölümü ve Git Hijyeni

> **Takvim (`19 Aralık 2026`):** İnşa Penceresi **`11:25 – 15:25` (4 Saat)** · **Feature Freeze:** `15:25` · **Video, README & Teslim:** `15:25 – 16:25` · **Resmi Submission Freeze:** **`16:30`** *(`Submission order = demo order` — hedef teslim: **`16:05–16:15`**)*.

---

## 1. Çakışmasız Klasör Sahipliği (2 Kişilik Monorepo Kuralı)

Merge conflict yaşamamak için iş dikey değil, **kesin klasör sınırıyla** bölünür:

| Boyut | **Kişi A — Kontrat, Botlar & `x402`** | **Kişi B — Arayüz, Kanıt Paneli & 90 sn Video** |
| :--- | :--- | :--- |
| **Sahip Olduğu Klasörler** | `contracts/`, `backend/`, `shared/` | `web/`, `docs/`, `README.md` |
| **Ana Sorumluluk** | `MizanOracle.sol`, 8 Foundry testi, Testnet `10143` deploy & verify, 10 bot orkestratörü (`7 dürüst + 3 trol`), `x402-facilitator.molandak.org` ucu, çift RPC + `eth_sendRawTransactionSync` fallback | Sol (Admin Oracle) vs Sağ (Mizan 6 sn Tur) düello ekranı, 3 fazlı canlı animasyon (`COMMIT → REVEAL → SETTLE`), kırmızı slash akışı, x402 ajan test konsolu, Explorer linkleri, `?mock=1` yedeği, **90 sn video + README ilk ekranı** |
| **Ölçülebilir Çıktı** | Verified `MizanOracle.sol` + geçen Foundry test çıktısı + çalışan 5 API ucu + gerçek testnet `txHash` ve gaz/süre JSON'u | Canlı public URL + 15 sn GIF + **`≤ 90 sn` yüksek kaliteli demo videosu** + tamamlanmış Blitz submission |
| **Bağımsızlık** | `13:25`'e kadar Kişi B'den tamamen bağımsız çalışır | `13:25`'e kadar mock JSON ile Kişi A'dan tamamen bağımsız çalışır |

### Tek Kişi + AI Çalışma Adaptasyonu
Eğer projeyi tek kişi + AI ile yürüteceksen sıra şu şekildedir (toplam **4 saat**):
1. `45 dk`: `MizanOracle.sol` + testler + Monad Testnet `10143` deploy & verify
2. `60 dk`: Backend + 10 bot orkestratörü + `x402` endpoint'i
3. `75 dk`: Split-screen UI + x402 ajan konsolu + Explorer kanıt bağlantıları
4. `60 dk`: 3 canlı testnet koşusu + `?mock=1` yedeği + public URL deploy + **90 sn video**

---

## 2. 4 Saatlik Paralel İlerleme Şeması

```mermaid
flowchart TD
  S0["11:25 Baslangic · Arac & x402 Kontrolu"] --> A1
  S0 --> B1

  subgraph KisiA ["Kisi A: Kontrat, Botlar & x402"]
    A1["11:25-12:25: MizanOracle.sol + 8 Foundry Test + Testnet Deploy"]
    A2["12:25-13:25: 10 Bot Orkestratoru + x402 Endpoint + Dual RPC"]
    A3["13:25-14:25: Canli Entegrasyon + EIP-712 Salt + Gas/Sure Olcumu"]
    A4["14:25-15:25: 3 Canli Tur + ?mock=1 JSON + Rate-Limit"]
  end

  subgraph KisiB ["Kisi B: Arayuz, Konsol & Video"]
    B1["11:25-12:25: Split-Screen Iskelet (Admin vs Mizan, Mock Veri)"]
    B2["12:25-13:25: 3 Fazli Animasyon + Kirmizi Slash + x402 Konsol"]
    B3["13:25-14:25: Canli API Baglantisi + Explorer Linkleri + Benchmark Bandi"]
    B4["14:25-15:25: ?mock=1 Yedegi + Vercel Deploy + Ekran Cilasi"]
  end

  A1 --> G1{"12:25 Kapi 1: Deploy Kilidi"}
  B1 --> G1
  G1 --> A2
  G1 --> B2

  A2 --> G2{"13:25 Kapi 2: Canli Tur & x402"}
  B2 --> G2
  G2 --> A3
  G2 --> B3

  A3 --> G3{"14:25 Kapi 3: Uctan Uca Test"}
  B3 --> G3
  G3 --> A4
  G3 --> B4

  A4 --> G4{"15:25 Kapi 4: Feature Freeze"}
  B4 --> G4
  G4 --> V1["15:25-16:05: 90 sn Video Cekimi + README Ilk Ekrani + GIF"]
  V1 --> V2["16:05-16:25: Blitz Submission & Yedek Kontrol (Freeze 16:30)"]
```

---

## 3. Saat Saat Görev Checklist'i ve Kapsam Koruma Kapıları

### Saat 1 · `11:25 – 12:25` — Çekirdek Kontrat & Düello Arayüzü
* **Kişi A:**
  - [ ] Foundry (`forge`) / Hardhat ortamını doğrula; 1 deployer + 10 bot cüzdanını Testnet MON ile fonla.
  - [ ] `MizanOracle.sol` kontratını yaz (`openRound`, OCC izole `commit`, `reveal`, DoS-free `settle` + pull `claim`).
  - [ ] 8 Foundry unit + fuzz/invariant testini geçir.
  - [ ] Kontratı Monad Testnet (`10143`)'e deploy et, doğrula ve adresi `shared/deployments.json` dosyasına yaz.
* **Kişi B:**
  - [ ] Vite/Next.js projesini kur; `02-kontrat-ve-api-sozlesmesi.md` şemasıyla mock JSON hazırla.
  - [ ] **Sol (`Tek İmzalı Admin Oracle`) vs Sağ (`Mizan 6 sn Tur`)** split-screen ilk 15 saniye ekranını bitir.
* **🚦 Kapı 1 (`12:25` · 3 dk senkron):** Verified `MizanOracle.sol` adresi kilitli olmalı. *(Gecikme olursa opsiyonel `/arena` QR bonus sekmesi hemen iptal edilir; ana akış %100 korunur.)*

### Saat 2 · `12:25 – 13:25` — 10 Bot Turu, `x402` & Canlı Animasyon
* **Kişi A:**
  - [ ] `POST /api/demo/start` → `7 dürüst + 3 yalancı trol` botunu paralel commit/reveal/settle akışına bağla (`eth_sendRawTransactionSync` + polling fallback, `cacheTime: 0`).
  - [ ] `POST /api/x402/dispute` → **`https://x402-facilitator.molandak.org`** `$0,01` `HTTP 402` doğrulamasını bağla *(hata verirse native MON fallback hazır tut)*.
  - [ ] Çift Monad Testnet RPC failover ekle.
* **Kişi B:**
  - [ ] 3 fazlı canlı akışı (`COMMIT → REVEAL → SETTLE`) ve **kırmızı slashing / yeşil ödül dağılımı** görselleştirmesini bitir.
  - [ ] **AI Ajan `x402` Test Konsolu** (`HTTP 402 → İmza → Round Opened → Verdict`) ve benchmark bandını (`~6 sn / <$0,02` vs `UMA 2–48 saat / ETH $120+`) ekle.
* **🚦 Kapı 2 (`13:25` · 3 dk senkron):** Terminalden/API'den gerçek bir 6 sn bot turu ve 1 `x402` çağrısı canlı testnet'te tamamlanıyor olmalı.

### Saat 3 · `13:25 – 14:25` — Canlı Entegrasyon & Explorer Kanıtları
* **Kişi A:**
  - [ ] Deterministik **EIP-712 salt** türetim yardımcısını ekle ve sayfa yenileme dayanıklılığını doğrula.
  - [ ] Gerçek 6 sn tur süresini (`elapsedMs`), toplam `gasUsed` ve tx hash listesini API yanıtına işle.
* **Kişi B:**
  - [ ] Mock veriyi Kişi A'nın canlı backend URL'ine çevir.
  - [ ] Her hakem satırında tıklanabilir **Monad Explorer tx linki** (`commit`, `reveal`, `settle`) ve sol panel **Admin Oracle "1 tıkla manipüle et"** butonunu bağla.
* **🚦 Kapı 3 (`14:25` · 5 dk senkron):** Tek tıkla canlı UI üzerinden hem manipüle admin kıyası hem de gerçek `MizanOracle` slashing + `x402` turu Explorer linkleriyle çalışmalı.

### Saat 4 · `14:25 – 15:25` — Ölçüm, `?mock=1` Yedeği & Public Deploy
* **Kişi A:**
  - [ ] Arka arkaya **3 canlı testnet turu** çalıştır; en temiz gerçek turun JSON çıktısını (`txHash`'ler dahil) `?mock=1` replay verisi olarak Kişi B'ye ver.
  - [ ] Backend rate-limit ve CORS ayarlarını kontrol edip public ortama (Railway/Render/Cloudflare Tunnel) al.
* **Kişi B:**
  - [ ] `?mock=1` replay modunu ekle *(gerçek testnet hash'leriyle, UI'da dürüst etiketli)*.
  - [ ] Uygulamayı public URL'e deploy et (Vercel), 1080p video kaydı için font boyutlarını ve kontrastı cilala.
* **🚦 Kapı 4 (`15:25` · KOD DONDURMA):** Bu saatten sonra yeni özellik **yasak** — yalnızca video çekimi, README ve submission!

### Final Paketi · `15:25 – 16:30`
* **`15:25 – 15:50`:** 90 sn videoyu **en az 2 deneme** ile net ses ve 1080p ekran kaydı olarak çek (`≤ 90 sn` kesin sınır!).
* **`15:50 – 16:05`:** 15 sn'lik GIF/ekran görüntüsü + gerçek testnet ölçümleri + verified kontrat adresi + *Safety & Limitations* ile README ilk ekranını güncelle.
* **`16:05 – 16:15`:** `blitz.devnads.com` submission formunu doldur (video, repo, canlı demo URL, kontrat adresi, tek cümle). *(`Submission order = demo order` — erken/temiz teslim avantajı.)*
* **`16:15 – 16:30`:** Videoyu ve linkleri **gizli sekmede (incognito)** açıp son kez doğrula.

---

## 4. `built_at_event` Git Hijyeni Kuralları (`Gate 1`)
1. `pre-event` etiketini **asla silme veya force-push ile ezme**; jüri `git log pre-event..HEAD` ile etkinlik içi emeği doğrular.
2. Branch düzeni: Kişi A → `feat/mizan-chain`, Kişi B → `feat/mizan-ui`.
3. Küçük ve sık commit (her 20–30 dk'da bir) + `.env` / private key / `broadcast/` kesinlikle `.gitignore`'da.
4. `shared/deployments.json` yalnızca Kişi A tarafından güncellenir; Kişi B salt-okur tüketir.
