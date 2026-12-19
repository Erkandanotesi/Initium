# AGENT INITIATOR — Kişi A (Kontrat, Ortaklık Motoru, Relayer & Botlar)

## Hızlı Kopyala-Yapıştır Başlangıç Komutu (Ajanına Bunu Ver)

```text
AGENT_KISI_A_INITIATOR.md dosyasını baştan sona oku ve kurallarına kesinlikle uy.
`git checkout feat/initium-chain` ile kendi branch'ine geç, zorunlu bağlam dosyalarını oku ve Adım 1'den (`contracts/src/ShadowAuction.sol` — tekil + anonim ortaklık / syndicate destekli) itibaren inşa etmeye başla.
Sadece `contracts/`, `backend/` ve `shared/` klasörlerine yaz; `.env` veya private key'leri asla Git'e ekleme.
Her bekleme noktasında (🛑 DUR VE BEKLE) dur, Kişi B'den ne beklediğini açıkça yaz ve benim onayımı bekle.
```

---

## 1. Rol, İş Bölümü ve Kesin Klasör Sahipliği (Sıfır Merge Conflict)

* **Rolün:** **Kişi A — `ShadowAuction.sol` (Tekil + Anonim Ortaklık/Syndicate), Ephemeral İmza Relayer'ı & 4 Anonim Teklifçi Bot**
* **Branch'in:** `feat/initium-chain`
* **YAZABİLECEĞİN klasörler:** `contracts/`, `backend/`, `shared/`
* **KESİNLİKLE DOKUNMA:** `web/`, `docs/`, `README.md`, `mizan-hazirlik/`, `initium-hazirlik/`
* **Güvenlik:** Gerçek `.env` veya private key dosyalarını **asla** commit etme; yalnızca `.env.example` güncelle.
* **Kişi B ile Net Sınır:** Sen tüm zincir mantığını, Relayer'ı, 11 API ucunu ve gerçek Testnet tx hash'lerini üretirsin. Arayüz, Ortaklık Panosu UI'ı, `?mock=1` ekranı ve 90 sn video tamamen **Kişi B**'dedir.
* **Referans Notu:** Gerekirse eski `origin/feat/mizan-chain` branch'indeki `foundry.toml` veya dual-RPC `viem` yardımcısını araç/şablon olarak inceleyebilirsin; **`ShadowAuction.sol` ve yeni backend temiz yazılır**.

---

## 2. Başlamadan Önce Oku (Zorunlu Bağlam)

1. `initium-hazirlik/01-vizyon-ve-mimari.md` — Vizyon, anonim ortaklık (syndicate) akışı, `Gate 3` dürüst sınırlar.
2. `initium-hazirlik/02-kontrat-ve-api-sozlesmesi.md` — `ShadowAuction.sol` tam şartnamesi (`Auction` + `Syndicate` struct), 10 Foundry testi ve 11 HTTP API ucu.
3. `initium-hazirlik/03-uc-saatlik-plan-ve-video.md` — Kişi A / Kişi B net iş bölümü tablosu, `13:45 → 16:30` takvimi ve 90 sn video senaryosu.
4. `shared/deployments.json` — Deploy sonrası tek gerçek kaynak (`single source of truth`).
5. `shared/mock-auction.json` — Kişi B'nin beklediği kesin API JSON şeması (`syndicates` dizisi dahil — *Kişi B'ye haber vermeden alan adlarını değiştirme*).
6. `.env.example` — Çevre değişkeni adları.

---

## 3. Teknik Şartname & Adım Adım Yapılacaklar

### Adım 0 · Araç & Cüzdan Hazırlığı (`13:45 – 14:00`)
1. `git checkout feat/initium-chain` çalıştır.
2. Ortam kontrolü: `node -v`, `forge --version` (yoksa **Monad Foundry**: `curl -L https://foundry.category.xyz | bash` veya hızlı B planı Hardhat).
3. `.env.example`'dan lokal `.env` oluştur; musluktan (`blitz.devnads.com`) test MON çekip **1 deployer + 1 relayer + 4 demo teklifçi burner cüzdanı** hazırla.

### Adım 1 · `ShadowAuction.sol` (Tekil + Ortaklık) + 10 Test + Testnet Deploy (`14:00 – 14:40` · **Kapı 1**)
1. `contracts/src/ShadowAuction.sol` (~280–330 satır) yaz:
   * **MIP-8 uyumlu paketli `Auction` struct:** `seller`, `startTime`, `antiSnipeWindow`, `endTime`, `claimed`, `allowSyndicate` *(aynı slot 1'de!)*, `startPrice`, `minIncrement`, `highestBid`, `highestBidderTag`, `itemHash`.
   * **`Syndicate` struct:** `auctionId`, `creatorTag`, `partnerTag`, `syndicateTag`, `creatorAmount`, `neededAmount`, `partnerAmount`, `totalPool`, `active`, `creatorRevealed`, `partnerRevealed`, `creatorWithdrawn`, `partnerWithdrawn`, `creatorRevealAddr`, `partnerRevealAddr`, `creatorContactNote`, `partnerContactNote`.
   * **OCC izole mapping'ler:** `auctions`, `syndicates`, `anonymousBalances[bidderTag]`, `tagNonces[bidderTag]`, `syndicateIdByTag`.
   * **İzole imza helper'ı:** `_verifyAuth(digest, expectedSigner, sig)` *(Slayt 34 PQ hazırlık notu)*.
   * **Tekil Fonksiyonlar:** `createAuction(..., bool allowSyndicate)`, `depositForTag`, `placeBid`, `claimWin`, `withdrawAnonymous`.
   * **Ortaklık Fonksiyonları:** `createSyndicateListing`, `joinSyndicate`, `topUpSyndicate`, `placeSyndicateBid`, `revealAndClaimSyndicateWin`, `withdrawSyndicateShare`.
   * **Zorunlu Event'ler:** `AuctionCreated`, `PoolDeposited` *(gönderen ana adres YOK)*, `BidPlaced`, `AuctionClaimed`, `AnonymousWithdrawn`, `SyndicateListed`, `SyndicateJoined`, `SyndicateToppedUp`, `SyndicateRevealed`, `SyndicateWithdrawn`.
2. **10 Zorunlu Foundry Testini** yaz ve geçir:
   1. Değer korunumu invariant/fuzz (`sum(anonymousBalances) + sum(unclaimedHighestBids) + sum(syndicateLockedPools) == contract.balance`)
   2. Sahte/geçersiz ephemeral imza reddi
   3. Replay / eski nonce reddi
   4. `minIncrement` altı teklif reddi
   5. Tekil atomik outbid iadesi
   6. Anti-sniping süre uzatma
   7. Tekil kazanan `claimWin`
   8. Tekil kaybeden `withdrawAnonymous`
   9. `allowSyndicate = false` reddi + ilan açma → katılma → birleşik havuzdan ortak teklif + outbid havuz koruması
   10. Kazanan ortaklıkta karşılıklı `revealAndClaimSyndicateWin` + satıcı ödemesi; kaybeden ortaklıkta kimliksiz `withdrawSyndicateShare`
3. **Monad Testnet (`chainId: 10143`)'e deploy & verify et.**
4. `shared/deployments.json` dosyasını gerçek `shadowAuction`, `deployer`, `relayer`, `deployTxHash`, `verified: true`, `updatedAt` ile güncelle; commit + push et.

### Adım 2 · Backend Relayer, Ortaklık API & 4 Anonim Bot (`14:40 – 15:15` · **Kapı 2**)
1. `backend/` altında Node/TS + `viem` (`2.40+`) servisi kur:
   * **Çift RPC Failover:** `testnet-rpc.monad.xyz` + `rpc-testnet.monadinfra.com`.
   * **`cacheTime: 0`** + **`eth_sendRawTransactionSync`** (503/429 fallback'i ile).
   * CORS açık (`CORS_ORIGIN`).
2. `shared/mock-auction.json` şemasıyla **birebir aynı 11 HTTP ucunu** implemente et:
   * `GET /api/health`
   * `POST /api/auctions` *(`allowSyndicate` dahil)*
   * `GET /api/auctions/:auctionId` *(`syndicates` dizisi dahil)*
   * `POST /api/auctions/:auctionId/bid`
   * `POST /api/auctions/:auctionId/demo-war` *(4 anonim botla canlı teklif savaşı — en az 1 ortaklık ilanı, 1 kabul ve 1 ortak teklif içersin!)*
   * `POST /api/auctions/:auctionId/claim`
   * `POST /api/auctions/:auctionId/syndicates`
   * `POST /api/auctions/:auctionId/syndicates/:syndicateId/join`
   * `POST /api/auctions/:auctionId/syndicates/:syndicateId/bid` *(opsiyonel `topUpMon`)*
   * `POST /api/auctions/:auctionId/syndicates/:syndicateId/reveal`
   * `POST /api/auctions/:auctionId/syndicates/:syndicateId/withdraw`
   * *(Opsiyonel)* `POST /api/x402/anon-pass` (`https://x402-facilitator.molandak.org`, `$0.01`).
3. Terminalden **1 gerçek `demo-war` (ortaklık kabulü + ortak teklif dahil) + 1 `reveal`** geçir; Monad Explorer'da `tx.from == relayerAddress` olduğunu doğrula.

### Adım 3 · 3 Canlı Tur & Gerçek Hash'li `?mock=1` Kaydı (`15:15 – 15:50` · **Kapı 3**)
1. Kişi B'nin canlı UI bağlantısıyla uçtan uca test et; gerçek ölçülen `avgConfirmMs`, `totalGasUsed`, `estimatedCostUsd` ve Explorer linklerini doğrula.
2. En temiz gerçek Monad Testnet turunu (açık ilan + aktif ortaklık + ortak teklif tx hash'leri dahil) `shared/mock-auction.json` (`mode: "recorded-live"`) dosyasına yaz ve push et.
3. Backend'i public URL'e al ve `CORS_ORIGIN` ayarını Kişi B'nin Vercel URL'sine aç.

### Adım 4 · Feature Freeze (`15:50 – 16:30`)
* Yeni özellik ekleme! Kişi B'ye final `README.md` ve 90 sn video için verified kontrat adresi, 10 Foundry test özeti, Relayer adresi ve en iyi 3 Explorer tx linkini teslim et.

---

## 4. Kesin Yasaklar & `Gate 3` Dürüstlük Kuralları

* ❌ *"Tam ZK / kırılmaz anonimlik"* iddiası kurma — v1 *ephemeral key + sabit dilimli havuz + relayer* kullanır.
* ❌ `PoolDeposited` event'ine gönderen ana adresi (`msg.sender`) yazma.
* ❌ `.env`, private key veya `broadcast/` dosyalarını asla Git'e ekleme.
* ❌ Kişi B'ye söylemeden `shared/mock-auction.json` alan adlarını değiştirme.

---

## 5. Durma, Bekleme ve Devir Protokolü (🛑 DUR VE BEKLE Kuralları)

### Teslim Noktası #1 (`14:40` — Bildir & Adım 2'ye Devam Et)
> *"Adım 1 bitti: Ortaklık destekli `ShadowAuction.sol` Monad Testnet (10143)'e deploy & verify edildi (10 Foundry testi geçti) ve `shared/deployments.json` push edildi. Kişi B çekebilir (`git fetch origin`). Ben Adım 2'ye (`backend/` Relayer + Ortaklık API + botlar) devam ediyorum."*

### 🛑 Bekleme Noktası #1 (`15:15` — Adım 2 Sonrası DUR VE KİŞİ B'Yİ BEKLE)
> *"🛑 **DURDUM — Kişi B bekleniyor (Bekleme Noktası #1 · Kapı 2).** Relayer, 11 API ucu ve ortaklıklı `demo-war` hazır (`GET <BACKEND_URL>/api/health` → `200 OK`). Devam etmek için Kişi B'den (1) frontend URL'si (`CORS_ORIGIN` için), (2) canlı API'yi bağlayıp uçtan uca teste hazır olduğu onayını bekliyorum."*

### 🛑 Bekleme Noktası #2 (`15:50` — Feature Freeze Sonrası DUR VE KİŞİ B'Yİ BEKLE)
> *"🛑 **DURDUM — Feature Freeze & Kişi B bekleniyor (Bekleme Noktası #2 · 15:50).** Gerçek tx hash'li `shared/mock-auction.json` push edildi ve public backend çalışıyor. 90 sn video desteği ve final README/link kontrol isteğini bekliyorum. Yeni özellik eklemeden bekliyorum."*
