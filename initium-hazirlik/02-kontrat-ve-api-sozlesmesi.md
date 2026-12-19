# Kontrat ve API Sözleşmesi — `ShadowAuction.sol` (Ortaklık Destekli v1)

> **Kural:** `shared/mock-auction.json` alan adları Kişi A ve Kişi B arasındaki **tek gerçek sözleşmedir**. Kişi B'ye haber vermeden şema değiştirme.

---

## 1. Akıllı Kontrat: `contracts/src/ShadowAuction.sol` (~280–330 satır)

* **Derleyici:** Solidity `0.8.28`, `evm_version = "cancun"`, `optimizer = true (runs = 200)`
* **Ağ:** Monad Testnet (`chainId: 10143`) — Monad `128KB` limiti içinde tek kontrat!

### 1.1 MIP-8 Uyumlu Paketli `Auction` Struct
```solidity
struct Auction {
    address seller;             // slot 0 (20B)
    uint64 startTime;           // slot 0 (8B)
    uint32 antiSnipeWindow;     // slot 0 (4B) -> toplam 32B!
    uint64 endTime;             // slot 1 (8B)
    bool claimed;               // slot 1 (1B)
    bool allowSyndicate;        // slot 1 (1B) -> EK SLOT YOK!
    uint128 startPrice;         // slot 2 (16B)
    uint128 minIncrement;       // slot 2 (16B) -> toplam 32B!
    uint256 highestBid;         // slot 3
    bytes32 highestBidderTag;   // slot 4 (tekil bidderTag VEYA syndicateTag)
    bytes32 itemHash;           // slot 5
}
```

### 1.2 Anonim Ortaklık `Syndicate` Struct
```solidity
struct Syndicate {
    uint256 auctionId;          // Bağlı olduğu açık artırma
    bytes32 creatorTag;         // İlanı açan anonim mühür
    bytes32 partnerTag;         // Katılan anonim mühür (bytes32(0) => pano ilanı açık)
    bytes32 syndicateTag;       // keccak256(auctionId, syndicateId, creatorTag, partnerTag)
    uint128 creatorAmount;      // Kurucunun havuza kilitlediği toplam pay
    uint128 neededAmount;       // İlanda aranan ortak payı
    uint128 partnerAmount;      // Ortağın havuza kilitlediği toplam pay
    uint128 totalPool;          // creatorAmount + partnerAmount
    bool active;                // İki taraf da birleşti mi?
    bool creatorRevealed;       // Kazanınca kurucu kimliğini/teslimini açtı mı?
    bool partnerRevealed;       // Kazanınca ortak kimliğini/teslimini açtı mı?
    bool creatorWithdrawn;      // Kaybedince/iptalde kurucu payını çekti mi?
    bool partnerWithdrawn;      // Kaybedince ortak payını çekti mi?
    address creatorRevealAddr;  // SADECE kazandıktan sonra dolar
    address partnerRevealAddr;  // SADECE kazandıktan sonra dolar
    string creatorContactNote;  // SADECE kazandıktan sonra dolar (opsiyonel iletişim/teslim notu)
    string partnerContactNote;  // SADECE kazandıktan sonra dolar
}
```

### 1.3 OCC İzole Mapping'ler
```solidity
mapping(uint256 => Auction) public auctions;
mapping(uint256 => Syndicate) public syndicates;
mapping(bytes32 => uint256) public anonymousBalances;
mapping(bytes32 => uint256) public tagNonces;
mapping(bytes32 => uint256) public syndicateIdByTag; // syndicateTag => syndicateId
```

### 1.4 Esnek İmza Doğrulama (Post-Quantum Uyumlu İzolasyon)
```solidity
function _verifyAuth(bytes32 digest, address expectedSigner, bytes calldata sig) internal pure returns (bool)
```
* EIP-712 domain: `name = "InitiumShadowAuction"`, `version = "1"`, `chainId = 10143`, `verifyingContract = address(this)`.
* Tüm yetki doğrulamaları tek `_verifyAuth` helper'ında toplanır (v2 PQ / SLH-DSA geçişine hazır).

### 1.5 Zorunlu Fonksiyonlar

**Tekil Açık Artırma:**
1. `createAuction(bytes32 itemHash, uint128 startPrice, uint128 minIncrement, uint64 durationSec, uint32 antiSnipeWindow, bool allowSyndicate) external returns (uint256 auctionId)`
2. `depositForTag(bytes32 bidderTag) external payable`
3. `placeBid(uint256 auctionId, uint256 bidAmount, bytes32 bidderTag, address ephemeralAddr, uint256 nonce, bytes calldata sig) external`
   * Önceki lider tekil `bidderTag` ise `anonymousBalances[prevTag] += prevBid`; önceki lider bir `syndicateTag` ise `syndicates[prevSynId].totalPool` kilitli kalmadan ortaklık havuzuna eksiksiz geri döner (`activeBidBySyndicate` sıfırlanır).
   * `antiSnipeWindow` içindeyse `endTime += antiSnipeWindow`.
4. `claimWin(uint256 auctionId, address ephemeralAddr, address recipient, uint256 nonce, bytes calldata sig) external`
5. `withdrawAnonymous(uint256 auctionId, address ephemeralAddr, address recipient, uint256 amount, uint256 nonce, bytes calldata sig) external`

**Anonim Ortaklık (Syndicate):**
6. `createSyndicateListing(uint256 auctionId, address creatorEph, uint128 creatorAmount, uint128 neededAmount, uint256 nonce, bytes calldata sig) external returns (uint256 syndicateId)`
   * Şart: `auctions[auctionId].allowSyndicate == true`, `block.timestamp < endTime`, `creatorAmount > 0 && neededAmount > 0`, `anonymousBalances[creatorTag] >= creatorAmount`.
   * `creatorAmount` anonim bakiyeden düşülüp ilanın escrow havuzuna kilitlenir.
7. `joinSyndicate(uint256 syndicateId, address partnerEph, uint256 nonce, bytes calldata sig) external`
   * Şart: ilan açık (`partnerTag == bytes32(0)`), `partnerTag != creatorTag`, `anonymousBalances[partnerTag] >= neededAmount`.
   * `partnerAmount = neededAmount` kilitlenir, `totalPool = creatorAmount + partnerAmount`, `syndicateTag` hesaplanır ve `active = true`.
8. `topUpSyndicate(uint256 syndicateId, address signerEph, uint128 addAmount, uint256 nonce, bytes calldata sig) external` *(opsiyonel)*
   * Ortaklardan biri kendi `anonymousBalances` bakiyesinden ortaklık havuzunu büyütür (`creatorAmount` veya `partnerAmount` + `totalPool` artar).
9. `placeSyndicateBid(uint256 syndicateId, uint256 bidAmount, address signerEph, uint256 nonce, bytes calldata sig) external`
   * Şart: `active == true`, imzalayan kişi `creatorTag` veya `partnerTag`, `bidAmount <= totalPool`, `bidAmount >= startPrice` (ilk teklifte) veya `highestBid + minIncrement`.
   * Tek ortak diğerinin bakiyesini aşamaz; yalnızca önceden kilitli ortak havuz kullanılır.
10. `revealAndClaimSyndicateWin(uint256 syndicateId, address signerEph, address revealAddr, string calldata contactNote, uint256 nonce, bytes calldata sig) external`
    * Şart: `block.timestamp >= endTime` ve `highestBidderTag == syndicateTag`.
    * İlk ortağın çağrısında `seller` ödemesi (`!auction.claimed` ise `auction.claimed = true` yapılıp satıcıya `highestBid` gönderilir); iki ortağın `revealAddr` ve `contactNote` bilgisi zincirde yalnızca kazanma halinde açılır. Harcanmayan fazla havuz (`totalPool - highestBid`) katkı oranına göre ortaklara iade edilebilir.
11. `withdrawSyndicateShare(uint256 syndicateId, address signerEph, address recipient, uint256 nonce, bytes calldata sig) external`
    * Şart: `(partnerTag == bytes32(0))` (eşleşmeyen ilan iptali) VEYA `(block.timestamp >= endTime && highestBidderTag != syndicateTag)` (kaybeden ortaklık) VEYA `(auction.highestBidderTag != syndicateTag)` (outbid olmuş ortaklıkta çekim izni).
    * Kimlik **hiç açılmadan**, ortağın kendi payı (`creatorAmount` veya `partnerAmount`) doğrudan seçtiği temiz `recipient` adresine gönderilir.

### 1.6 Zorunlu Event'ler
* `AuctionCreated(uint256 indexed auctionId, address indexed seller, uint128 startPrice, uint128 minIncrement, uint64 endTime, bool allowSyndicate, bytes32 itemHash)`
* `PoolDeposited(bytes32 indexed bidderTag, uint256 amount)` *(gönderen ana adres YOK)*
* `BidPlaced(uint256 indexed auctionId, uint256 bidAmount, bytes32 indexed bidderTag, bool isSyndicate, uint64 newEndTime, bool extended)`
* `AuctionClaimed(uint256 indexed auctionId, bytes32 indexed winnerTag, address indexed recipient, uint256 amount)`
* `AnonymousWithdrawn(uint256 indexed auctionId, bytes32 indexed bidderTag, address indexed recipient, uint256 amount)`
* `SyndicateListed(uint256 indexed auctionId, uint256 indexed syndicateId, bytes32 indexed creatorTag, uint128 creatorAmount, uint128 neededAmount)`
* `SyndicateJoined(uint256 indexed auctionId, uint256 indexed syndicateId, bytes32 indexed syndicateTag, bytes32 partnerTag, uint128 totalPool)`
* `SyndicateToppedUp(uint256 indexed syndicateId, bytes32 indexed memberTag, uint128 addAmount, uint128 newTotalPool)`
* `SyndicateRevealed(uint256 indexed auctionId, uint256 indexed syndicateId, bytes32 indexed memberTag, address revealAddr, string contactNote, uint16 shareBps)`
* `SyndicateWithdrawn(uint256 indexed syndicateId, bytes32 indexed memberTag, address indexed recipient, uint128 amount)`

### 1.7 10 Zorunlu Foundry Testi
1. Değer korunumu invariant/fuzz (`sum(anonymousBalances) + sum(unclaimedHighestBids) + sum(syndicateLockedPools) == contract.balance`)
2. Sahte/geçersiz ephemeral imza reddi
3. Replay / eski nonce reddi
4. `minIncrement` altı teklif reddi
5. Tekil atomik outbid iadesi
6. Anti-sniping süre uzatma
7. Tekil kazanan `claimWin` (erken/yetkisiz reddi + satıcı ödemesi)
8. Tekil kaybeden `withdrawAnonymous` (temiz adrese çekim)
9. **Ortaklık Akışı:** `allowSyndicate = false` iken ilan açma reddi; `true` iken ilan aç → katıl → birleşik havuzdan `placeSyndicateBid` → outbid edilince ortaklık havuzunun sağlam korunması
10. **Kazanma vs Kaybetme Gizliliği:** Kazanan ortaklıkta iki ortağın karşılıklı `revealAndClaimSyndicateWin` çağrısı + satıcı ödemesi; kaybeden ortaklıkta kimlik ifşa olmadan `withdrawSyndicateShare` ile pay iadesi

---

## 2. Backend HTTP API Sözleşmesi (`backend/`)

* **Dual RPC Failover:** `https://testnet-rpc.monad.xyz` + `https://rpc-testnet.monadinfra.com`
* **Zorunlu Viem Ayarı:** `cacheTime: 0` + **`eth_sendRawTransactionSync`** (rate-limit/503 halinde otomatik `sendRawTransaction` + hızlı makbuz polling fallback).

| Metot & Yol | Amaç | Dönen Veri |
| :--- | :--- | :--- |
| `GET /api/health` | Sağlık ve ağ doğrulaması | `{ ok, chainId: 10143, shadowAuction, relayerAddress, rpcMode }` |
| `POST /api/auctions` | Yeni canlı açık artırma (`allowSyndicate: boolean`) | `AuctionSnapshot` |
| `GET /api/auctions/:auctionId` | Canlı UI polling (`~500 ms`, `syndicates` dahil!) | `shared/mock-auction.json` şemasında `AuctionSnapshot` |
| `POST /api/auctions/:auctionId/bid` | Tekil kullanıcı imzalı anonim teklifi (`tx.from` = Relayer) | `{ ok, bid, auction }` |
| `POST /api/auctions/:auctionId/demo-war` | 4 anonim bot arasında 6–8 sn gerçek Testnet teklif savaşı (en az 1 ortaklık ilanı + kabul + ortak teklif!) | `{ ok, auction }` |
| `POST /api/auctions/:auctionId/claim` | Tekil kazananın temiz adrese teslimi | `{ ok, claim, auction }` |
| `POST /api/auctions/:auctionId/syndicates` | Ortaklık Panosuna anonim ilan aç | `{ ok, syndicate, auction }` |
| `POST /api/auctions/:auctionId/syndicates/:syndicateId/join` | Panodan ilanı kabul et (`0.6s`) | `{ ok, syndicate, auction }` |
| `POST /api/auctions/:auctionId/syndicates/:syndicateId/bid` | Birleşik havuzdan ortak teklif ver (opsiyonel `topUpMon`) | `{ ok, bid, syndicate, auction }` |
| `POST /api/auctions/:auctionId/syndicates/:syndicateId/reveal` | Kazanınca karşılıklı kimlik/iletişim açma | `{ ok, syndicate, auction }` |
| `POST /api/auctions/:auctionId/syndicates/:syndicateId/withdraw` | Kaybedince/iptalde kimliksiz pay iadesi | `{ ok, withdrawnMon, txHash, auction }` |
| *(Opsiyonel)* `POST /api/x402/anon-pass` | `x402-facilitator.molandak.org` `$0.01` anonim giriş bileti | `HTTP 402` challenge veya `{ ok, paymentTxHash }` |
