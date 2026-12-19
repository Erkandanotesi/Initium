# AGENT INITIATOR — Kişi A (Kontrat, Relayer & Anonim Botlar)

## Hızlı Kopyala-Yapıştır Başlangıç Komutu (Ajanına Bunu Ver)

```text
AGENT_KISI_A_INITIATOR.md dosyasını baştan sona oku ve kurallarına kesinlikle uy.
`git checkout feat/initium-chain` ile kendi branch'ine geç, zorunlu bağlam dosyalarını oku ve Adım 1'den (`contracts/src/ShadowAuction.sol`) itibaren inşa etmeye başla.
Sadece `contracts/`, `backend/` ve `shared/` klasörlerine yaz; `.env` veya private key'leri asla Git'e ekleme.
Her bekleme noktasında (🛑 DUR VE BEKLE) dur, Kişi B'den ne beklediğini açıkça yaz ve benim onayımı bekle.
```

---

## 1. Rol ve Kesin Klasör Sahipliği (Sıfır Merge Conflict)

* **Rolün:** **Kişi A — `ShadowAuction.sol`, Ephemeral İmza Relayer'ı & 4 Anonim Teklifçi Bot**
* **Branch'in:** `feat/initium-chain`
* **YAZABİLECEĞİN klasörler:** `contracts/`, `backend/`, `shared/`
* **KESİNLİKLE DOKUNMA:** `web/`, `docs/`, `README.md`, `mizan-hazirlik/`, `initium-hazirlik/`
* **Güvenlik:** Gerçek `.env` veya private key dosyalarını **asla** commit etme; yalnızca `.env.example` güncelle.
* **Referans Notu:** Gerekirse eski `origin/feat/mizan-chain` branch'indeki `foundry.toml` veya dual-RPC `viem` yardımcı yapısını araç/şablon olarak inceleyebilirsin; ancak **`ShadowAuction.sol` ve yeni backend API uçları sıfırdan temiz yazılır**.

---

## 2. Başlamadan Önce Oku (Zorunlu Bağlam)

1. `initium-hazirlik/01-vizyon-ve-mimari.md` — Vizyon, dürüst v1 anonimlik mimarisi, Monad Fit ve `Gate 3` sınırları.
2. `initium-hazirlik/02-kontrat-ve-api-sozlesmesi.md` — `ShadowAuction.sol` şartnamesi, 8 Foundry testi ve 6 HTTP API ucu.
3. `initium-hazirlik/03-uc-saatlik-plan-ve-video.md` — `13:30 → 16:30` takvimi ve 90 sn video senaryosu.
4. `shared/deployments.json` — Deploy sonrası tek gerçek kaynak (`single source of truth`).
5. `shared/mock-auction.json` — Kişi B'nin beklediği kesin API JSON şeması *(Kişi B'ye haber vermeden alan adlarını değiştirme)*.
6. `.env.example` — Çevre değişkeni adları (`RELAYER_PRIVATE_KEY`, `SHADOW_AUCTION_ADDRESS` vb.).

---

## 3. Teknik Şartname & Adım Adım Yapılacaklar

### Adım 0 · Araç & Cüzdan Hazırlığı (`13:30 – 13:45`)
1. `git checkout feat/initium-chain` çalıştır.
2. Ortam kontrolü: `node -v` (`v20+/v24+`), `forge --version` (yoksa **Monad Foundry**: `curl -L https://foundry.category.xyz | bash` veya hızlı B planı Hardhat).
3. `.env.example`'dan lokal `.env` oluştur; musluktan (`blitz.devnads.com`) test MON çekip **1 deployer + 1 relayer + 4 demo teklifçi burner cüzdanı** hazırla.

### Adım 1 · `ShadowAuction.sol` + 8 Test + Testnet Deploy (`13:45 – 14:25` · **Kapı 1**)
1. `contracts/src/ShadowAuction.sol` (~200–240 satır) yaz:
   * **MIP-8 uyumlu paketli `Auction` struct:** `seller`, `startTime`, `antiSnipeWindow`, `endTime`, `claimed`, `startPrice`, `minIncrement`, `highestBid`, `highestBidderTag`, `itemHash` alanlarını bitişik slotlara paketle.
   * **OCC izole mapping'ler:** `auctions`, `anonymousBalances[bidderTag]`, `tagNonces[bidderTag]`.
   * **Anonim kimlik kuralı:** `bidderTag = keccak256(abi.encodePacked(auctionId, ephemeralAddr))`.
   * **İzole imza helper'ı:** `_verifyAuth(digest, expectedSigner, sig)` *(Slayt 34 PQ hazırlık notu: her fonksiyona doğrudan `ecrecover` gömme)*.
   * **Fonksiyonlar:** `createAuction`, `depositForTag`, `placeBid` *(atomik outbid iadesi + anti-sniping süre uzatma)*, `claimWin` *(satıcı ödemesi + temiz `recipient`)*, `withdrawAnonymous`.
   * **5 Zorunlu Event:** `AuctionCreated`, `PoolDeposited` *(gönderen adresi event'te OLMASIN)*, `BidPlaced`, `AuctionClaimed`, `AnonymousWithdrawn`.
2. **8 Zorunlu Foundry Testini** yaz ve geçir:
   1. Değer korunumu invariant/fuzz (`sum(balances) + sum(unclaimedHighestBids) == balance`)
   2. Sahte/geçersiz ephemeral imza reddi (Relayer sahtecilik koruması)
   3. Replay / eski nonce reddi
   4. `highestBid + minIncrement` altı teklif reddi
   5. Atomik outbid iadesi (önceki mührün bakiyesi eksiksiz serbest kalır)
   6. Anti-sniping süre uzatma
   7. Kazanan `claimWin` (erken çağrı ve kazanan olmayan reddi + satıcı ödemesi)
   8. Kaybeden `withdrawAnonymous` (temiz adrese çekim; aktif kilitli tutar çekilemez)
3. **Monad Testnet (`chainId: 10143`)'e deploy & Sourcify/Explorer doğrulaması yap.**
4. `shared/deployments.json` dosyasını gerçek `shadowAuction`, `deployer`, `relayer`, `deployTxHash`, `verified: true`, `updatedAt` ile güncelle; commit + push et.

### Adım 2 · Backend Relayer, 4 Anonim Bot & API (`14:25 – 15:10` · **Kapı 2**)
1. `backend/` altında Node/TS + `viem` (`2.40+`) servisi kur:
   * **Çift RPC Failover:** `testnet-rpc.monad.xyz` + yedek `rpc-testnet.monadinfra.com`.
   * **`cacheTime: 0`** *(4 sn cache = ~13 blok gecikme tuzağını kapat)*.
   * **`eth_sendRawTransactionSync`** *(503/429 verirse otomatik `sendRawTransaction` + hızlı makbuz polling fallback)*.
   * CORS açık (`CORS_ORIGIN`).
2. `shared/mock-auction.json` şemasıyla **birebir aynı HTTP uçlarını** implemente et:
   * `GET /api/health`
   * `POST /api/auctions`
   * `GET /api/auctions/:auctionId`
   * `POST /api/auctions/:auctionId/bid` *(kullanıcının ephemeral imzalı teklifini Relayer olarak zincire basar — `tx.from` = Relayer!)*
   * `POST /api/auctions/:auctionId/demo-war` *(4 anonim bot arasında gerçek Monad Testnet'te 6–8 sn süren teklif savaşı + anti-sniping)*
   * `POST /api/auctions/:auctionId/claim` *(kazananın ephemeral imzasıyla ödülü temiz adrese çekmesi)*
   * *(Opsiyonel)* `POST /api/x402/anon-pass` (`https://x402-facilitator.molandak.org`, `$0.01`).
3. Terminalden **1 gerçek canlı teklif savaşı (`demo-war`) + 1 kullanıcı imzalı teklif + 1 `claimWin`** geçir; Monad Explorer'da `tx.from == relayerAddress` olduğunu doğrula.

### Adım 3 · 3 Canlı Tur & Gerçek Hash'li `?mock=1` Kaydı (`15:10 – 15:45` · **Kapı 3**)
1. Kişi B'nin canlı UI bağlantısıyla uçtan uca test et; gerçek ölçülen `avgConfirmMs`, `totalGasUsed`, `estimatedCostUsd` ve Explorer linklerini doğrula.
2. En temiz gerçek Monad Testnet açık artırma sonucunu **gerçek tx hash'leriyle** `shared/mock-auction.json` (`mode: "recorded-live"`) dosyasına kaydet ve push et.
3. Backend'i public URL'e al (Railway/Render/Cloudflare Tunnel) ve `CORS_ORIGIN` değerini Kişi B'nin Vercel URL'sine aç.

### Adım 4 · Feature Freeze (`15:45 – 16:30`)
* Yeni özellik ekleme! Kişi B'ye final `README.md` ve 90 sn video için verified kontrat adresi, Foundry test özeti, Relayer adresi ve en iyi 3 Explorer tx linkini teslim et.

---

## 4. Kesin Yasaklar & `Gate 3` Dürüstlük Kuralları

* ❌ *"Tam ZK / izlenemez kriptografik gizlilik"* iddiası kurma — v1 *ephemeral key + sabit dilimli havuz + relayer* kullanır; relayer'ın ağ metadatası görebileceğini ama fon çalamayacağını açıkça belirt.
* ❌ `PoolDeposited` event'ine gönderen ana adresi (`msg.sender`) yazma.
* ❌ `.env`, private key veya `broadcast/` dosyalarını asla Git'e ekleme.
* ❌ Kişi B'ye söylemeden `shared/mock-auction.json` alan adlarını değiştirme.

---

## 5. Durma, Bekleme ve Devir Protokolü (🛑 DUR VE BEKLE Kuralları)

### Teslim Noktası #1 (`14:25` — Bildir & Adım 2'ye Devam Et)
> *"Adım 1 bitti: `ShadowAuction.sol` Monad Testnet (10143)'e deploy & verify edildi ve `shared/deployments.json` push edildi. Kişi B çekebilir (`git fetch origin`). Ben Adım 2'ye (`backend/` Relayer + anonim botlar) devam ediyorum."*

### 🛑 Bekleme Noktası #1 (`15:10` — Adım 2 Sonrası DUR VE KİŞİ B'Yİ BEKLE)
* **Ne bekliyorsun?** (1) Kişi B'nin frontend URL'si (`CORS_ORIGIN` için), (2) Kişi B'nin canlı backend URL'sini (`VITE_API_BASE_URL`) bağlayıp uçtan uca teste hazır olduğu onayı.
* **Durduğunda kullanıcıya yazacağın mesaj:**
  > *"🛑 **DURDUM — Kişi B bekleniyor (Bekleme Noktası #1 · Kapı 2).** Canlı Relayer, anonim bot savaşı (`demo-war`) ve `claim` uçları hazır (`GET <BACKEND_URL>/api/health` → `200 OK`). Devam etmek için Kişi B'den şunları bekliyorum: (1) frontend URL'si (`CORS_ORIGIN` için), (2) canlı API'yi bağlayıp uçtan uca teste hazır olduğu onayı / varsa hata bildirimi."*

### 🛑 Bekleme Noktası #2 (`15:45` — Feature Freeze Sonrası DUR VE KİŞİ B'Yİ BEKLE)
* **Ne bekliyorsun?** 90 sn video kaydı desteği ve `blitz.devnads.com` teslimi öncesi final `README.md` / link / ölçüm son kontrol isteği.
* **Durduğunda kullanıcıya yazacağın mesaj:**
  > *"🛑 **DURDUM — Feature Freeze & Kişi B bekleniyor (Bekleme Noktası #2 · 15:45).** Gerçek tx hash'li `shared/mock-auction.json` push edildi ve public backend çalışıyor. Devam etmek için Kişi B'den 90 sn video desteği ve final README/link kontrol isteğini bekliyorum. Yeni özellik eklemeden bekliyorum."*
