# Kontrat ve API Sözleşmesi — `ShadowAuction.sol`

> **Kural:** `shared/mock-auction.json` alan adları Kişi A ve Kişi B arasındaki **tek gerçek sözleşmedir**. Kişi B'ye haber vermeden şema değiştirme.

---

## 1. Akıllı Kontrat: `contracts/src/ShadowAuction.sol` (~200–240 satır)

* **Derleyici:** Solidity `0.8.28`, `evm_version = "cancun"`, `optimizer = true (runs = 200)`
* **Ağ:** Monad Testnet (`chainId: 10143`)

### 1.1 MIP-8 Uyumlu Paketli `Auction` Struct
```solidity
struct Auction {
    address seller;             // slot 0 (20B)
    uint64 startTime;           // slot 0 (8B)
    uint32 antiSnipeWindow;     // slot 0 (4B) -> toplam 32B!
    uint64 endTime;             // slot 1 (8B)
    bool claimed;               // slot 1 (1B)
    uint128 startPrice;         // slot 2 (16B)
    uint128 minIncrement;       // slot 2 (16B) -> toplam 32B!
    uint256 highestBid;         // slot 3
    bytes32 highestBidderTag;   // slot 4 (anonim mühür — ana cüzdan YOK!)
    bytes32 itemHash;           // slot 5
}
```
* Bitişik slot okumaları `MIP-8` disk sayfası avantajından faydalanır.

### 1.2 OCC İzole Mapping'ler
```solidity
mapping(uint256 => Auction) public auctions;
mapping(bytes32 => uint256) public anonymousBalances;
mapping(bytes32 => uint256) public tagNonces;
```
* Farklı açık artırmalar ve farklı `bidderTag` hesapları birbirinden izole slotlarda paralel işlenir.

### 1.3 Esnek İmza Doğrulama (Post-Quantum Uyumlu İzolasyon)
```solidity
function _verifyAuth(
    bytes32 digest,
    address expectedSigner,
    bytes calldata sig
) internal pure returns (bool)
```
* EIP-712 domain: `name = "InitiumShadowAuction"`, `version = "1"`, `chainId = 10143`, `verifyingContract = address(this)`.
* Doğrudan iş fonksiyonlarına `ecrecover` serpiştirmek yerine tek `_verifyAuth` helper'ı kullanılır (v2'de MIP-24 / SLH-DSA geçişi için hazır).

### 1.4 Zorunlu Fonksiyonlar
1. `createAuction(bytes32 itemHash, uint128 startPrice, uint128 minIncrement, uint64 durationSec, uint32 antiSnipeWindow) external returns (uint256 auctionId)`
2. `depositForTag(bytes32 bidderTag) external payable`
   * Anonim mühür bakiyesine MON ekler (demo için sabit dilimli tutarlar önerilir: `0.5 MON`, `1.0 MON`).
3. `placeBid(uint256 auctionId, uint256 bidAmount, bytes32 bidderTag, address ephemeralAddr, uint256 nonce, bytes calldata sig) external`
   * Kontroller: açık artırma aktif (`block.timestamp < endTime`), `bidderTag == keccak256(abi.encodePacked(auctionId, ephemeralAddr))`, `nonce == tagNonces[bidderTag]`, `_verifyAuth(...) == true`, `bidAmount >= startPrice` (ilk teklifte) veya `bidAmount >= highestBid + minIncrement`.
   * Kendi teklifini artırma durumu dahil bakiye yeterliliğini doğrular.
   * Önceki `highestBidderTag` varsa kilitli `highestBid` tutarını `anonymousBalances[prevTag] += prevBid` ile **atomik serbest bırakır**.
   * `antiSnipeWindow` içindeyse `endTime += antiSnipeWindow` uzatır.
   * `tagNonces[bidderTag]++`.
4. `claimWin(uint256 auctionId, address ephemeralAddr, address recipient, uint256 nonce, bytes calldata sig) external`
   * Kontroller: `block.timestamp >= endTime`, `!claimed`, `keccak256(abi.encodePacked(auctionId, ephemeralAddr)) == highestBidderTag`, `nonce == tagNonces[highestBidderTag]`, `_verifyAuth(...) == true`.
   * `claimed = true`, `highestBid` tutarını satıcıya (`seller`) aktarır ve `AuctionClaimed(auctionId, highestBidderTag, recipient, highestBid)` event'ini basar. *(Ana cüzdan değil, kazananın seçtiği temiz `recipient`!)*
5. `withdrawAnonymous(bytes32 bidderTag, address ephemeralAddr, address recipient, uint256 amount, uint256 nonce, bytes calldata sig) external`
   * Kaybeden (veya teklifi geçilen) anonim mührün serbest bakiyesini, kimliğini ana cüzdanla eşleştirmeden seçtiği `recipient` adresine çeker.
   * `anonymousBalances[bidderTag]` değerinin `bidderTag == keccak256(abi.encodePacked(auctionId, ephemeralAddr))` veya genel `keccak256(abi.encodePacked(ephemeralAddr))` ile doğrulandığını net tut! *(Önerilen basit v1: `depositForTag(bidderTag)` + her `auctionId` için `bidderTag = keccak256(abi.encodePacked(auctionId, ephemeralAddr))`, böylece `withdrawAnonymous(uint256 auctionId, address ephemeralAddr, address recipient, uint256 amount, uint256 nonce, bytes calldata sig)` tek imzayla kesin çalışır.)*

### 1.5 5 Zorunlu Event
* `AuctionCreated(uint256 indexed auctionId, address indexed seller, uint128 startPrice, uint128 minIncrement, uint64 endTime, bytes32 itemHash)`
* `PoolDeposited(bytes32 indexed bidderTag, uint256 amount)` *(gönderen adresi event'e koyma — ekstra gizlilik!)*
* `BidPlaced(uint256 indexed auctionId, uint256 bidAmount, bytes32 indexed bidderTag, uint64 newEndTime, bool extended)`
* `AuctionClaimed(uint256 indexed auctionId, bytes32 indexed winnerTag, address indexed recipient, uint256 amount)`
* `AnonymousWithdrawn(uint256 indexed auctionId, bytes32 indexed bidderTag, address indexed recipient, uint256 amount)`

### 1.6 8 Zorunlu Foundry Testi
1. **Değer korunumu (fuzz/invariant):** `sum(anonymousBalances) + sum(unclaimedHighestBids) == address(auction).balance`.
2. **Sahte/geçersiz ephemeral imza reddi:** Relayer kendi imzasıyla veya değiştirilmiş `bidAmount` ile `placeBid` çağıramaz.
3. **Replay / eski nonce reddi:** Aynı imzayı ikinci kez gönderen işlem revert eder.
4. **Düşük teklif reddi:** `highestBid + minIncrement` altındaki teklif revert eder.
5. **Atomik outbid iadesi:** A teklif verir, B geçer → A'nın `anonymousBalances` tutarı eksiksiz geri döner.
6. **Anti-sniping süre uzatma:** `endTime - antiSnipeWindow` sonrası gelen teklif `endTime`'ı uzatır.
7. **Kazanan `claimWin`:** Süre bitmeden çağrı reddedilir; kazanan olmayan reddedilir; kazanan temiz adrese çeker ve satıcıya ödeme gider.
8. **Kaybeden `withdrawAnonymous`:** Süre bittikten (veya outbid olduktan) sonra kaybeden bakiyesini temiz adrese eksiksiz çeker; kazananın aktif kilitli tutarı çekilemez.

---

## 2. Backend HTTP API Sözleşmesi (`backend/`)

* **Dual RPC Failover:** `https://testnet-rpc.monad.xyz` + `https://rpc-testnet.monadinfra.com`
* **Zorunlu Viem Ayarı:** `cacheTime: 0` (4 sn cache gecikmesini kapat) + **`eth_sendRawTransactionSync`** (rate-limit/503 halinde otomatik `sendRawTransaction` + hızlı makbuz polling fallback).
* **CORS:** `CORS_ORIGIN` açık (`http://localhost:5173` + Vercel URL).

| Metot & Yol | Amaç | Dönen Veri |
| :--- | :--- | :--- |
| `GET /api/health` | Sağlık ve ağ doğrulaması | `{ ok, chainId: 10143, shadowAuction, relayerAddress, rpcMode }` |
| `POST /api/auctions` | Yeni canlı açık artırma başlat | `shared/mock-auction.json` şemasında `AuctionSnapshot` |
| `GET /api/auctions/:auctionId` | Canlı UI polling (`~500 ms`) | `shared/mock-auction.json` şemasında `AuctionSnapshot` |
| `POST /api/auctions/:auctionId/bid` | Kullanıcı imzalı anonim teklifini Relayer üzerinden bas | `{ ok, bid, auction }` (`tx.from` = Relayer!) |
| `POST /api/auctions/:auctionId/demo-war` | 4 anonim bot arasında 6–8 sn süren gerçek Testnet teklif savaşı | `{ ok, auction }` *(her teklif ayrı gerçek Monad tx!)* |
| `POST /api/auctions/:auctionId/claim` | Süre bitince kazananın temiz adrese teslimi | `{ ok, claim, auction }` |
| *(Opsiyonel)* `POST /api/x402/anon-pass` | `x402-facilitator.molandak.org` ile `$0.01` anonim giriş bileti | `HTTP 402` challenge veya `{ ok, paymentTxHash }` |
