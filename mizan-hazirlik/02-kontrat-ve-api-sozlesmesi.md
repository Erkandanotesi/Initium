# 02 · `MizanOracle.sol` ve Backend API Veri Sözleşmesi (Kod Hariç)

> **Amaç:** Kişi A ve Kişi B'nin saat **11:25** itibarıyla birbirini beklemeden paralel çalışabilmesi için **tek ortak teknik sözleşme**. Bu doküman **sıfır uygulama kodu** içerir; tüm veri yapıları, fonksiyon imzaları, ekonomik kurallar ve JSON şemaları şartname olarak tanımlanmıştır.

---

## 1. `MizanOracle.sol` Tasarım Sözleşmesi *(Hedef: ~200–220 Satır)*

### A. Storage Düzeni (`OCC` Paralellik + `MIP-8` Doğru Kullanımı)

1. **`Round` struct *(MIP-8 bitişik disk sayfası paketlemesi)*:**
   Tek veya minimum sayıda ardışık storage slot'una paketlenir; böylece aynı 4KB disk sayfasındaki alanlar düşük gas ile okunur.
   * `address requester` — turu açan dApp veya x402 röle adresi
   * `uint64 commitEndBlock` — commit fazının kapandığı blok
   * `uint64 revealEndBlock` — reveal fazının kapandığı blok
   * `uint96 stakeAmount` — hakem başına sabit MON teminatı (ör. `0.01 ether`)
   * `uint32 votesA` — reveal edilen `A (0)` oylarının toplamı *(yalnızca `reveal` ve `settle` fazlarında güncellenir)*
   * `uint32 votesB` — reveal edilen `B (1)` oylarının toplamı
   * `uint32 committedCount` — *(Opsiyonel: `commit()` fazında OCC çakışmasını önlemek için **GÜNCELLENMEZ**; sayaç gerekiyorsa yalnızca `settle()`/`reveal()` veya event üzerinden izlenir!)*
   * `uint8 winningChoice` — `0 = A`, `1 = B`, `2 = TIE / NO_QUORUM`
   * `bool settled` — turun kapatılıp kapatılmadığı
   * `uint128 totalStaked` — turda kilitlenen toplam MON (`commit()` sırasında ortak slot yazımı olmaması için **yalnızca `participants` + sabit `stakeAmount` veya `settle()` içinde hesaplanır**; bkz. aşağıda OCC kuralı)
   * `bytes32 questionHash` — soru metninin `keccak256` özeti (metin event'te veya IPFS/URI olarak paylaşılır)

2. **`CommitInfo` mapping *(OCC izole slot kuralı — Sıfır sıcak slot çakışması)*:**
   * `mapping(uint256 => mapping(address => CommitInfo)) public commits;`
   * Alanlar: `bytes32 commitment`, `uint8 revealedChoice`, `bool committed`, `bool revealed`, `bool claimed`, `uint96 staked`.
   * **OCC Kritik Notu:** `commit()` fonksiyonu **ortak hiçbir sayaca (`totalStaked +=`, `commitCount++`) yazmaz**! Yalnızca `commits[roundId][msg.sender]` slotuna yazar ve `VoteCommitted` event'i yayınlar. *(Kontrat MON bakiyesi de her `payable` çağrıda okunduğu için büyük paralel ölçekte `ERC-20` veya ön-yatırımlı vault bakiye slotu v2 optimizasyonu olarak not edilir; v1 native MON'da her hakemin slotu izoledir ve `settle` için katılımcı listesi tutulur.)*
   * **Katılımcı İzleme & DoS Koruması:** Sınırlı demo push-payout'ı desteklemek için `address[]` listesi yerine ya `commit` aşamasında ortak array `push` yapmadan **event + pull (`claim`)** modeli ya da en fazla **64 kazanan** için sınırlı push + `pendingWithdrawals` / `claim(roundId)` fallback kullanılır. *(Tasarım kararı: `commit()` sırasında maksimum OCC paralelliği için **shared array `push` yapılmaz**; `reveal()` veya `settle(roundId, address[] calldata revealedList)` ile kanıtlanmış liste verilirse veya pull `claim()` tercih edilirse kontrat hem DoS-free hem sıfır hot-slot olur. 10 botlu canlı demo için `claimAll` / `batchSettle` tek tx'te çalışır ve Explorer'da tüm kesinti/ödül event'leri tek seferde görünür.)*

### B. Fonksiyon İmzaları ve Durum Makinesi

| Fonksiyon | Kim Çağırabilir? | Faz / Kısıt | Görev |
| :--- | :--- | :--- | :--- |
| `openRound(bytes32 questionHash, uint64 commitBlocks, uint64 revealBlocks, uint96 stakeAmount)` | Herkes (dApp / x402 backend) | Yeni `roundId` üretir | Yeni binary uyuşmazlık turunu başlatır, `RoundOpened` event'i yayınlar. |
| `commit(uint256 roundId, bytes32 commitment)` *(payable)* | Her hakem | `block.number <= commitEndBlock`, `msg.value == stakeAmount`, daha önce commit atmamış | `keccak256(abi.encodePacked(roundId, msg.sender, choice, salt))` mührünü yalnızca `commits[roundId][msg.sender]` slotuna yazar. |
| `reveal(uint256 roundId, uint8 choice, bytes32 salt)` | Commit atan hakem | `commitEndBlock < block.number <= revealEndBlock`, `choice ∈ {0, 1}` | Hash doğrulanır; `votesA` veya `votesB` artırılır, `revealed = true` işaretlenir. |
| `settle(uint256 roundId, address[] calldata jurors)` *(veya bounded push + pull)* | Herkes (izinsiz) | `block.number > revealEndBlock`, `!settled` | Çoğunluk belirlenir; kazanan/kaybeden/reveal etmeyen hesaplanır, slashed havuz doğrulara bölünür, `RoundSettled` + `JurorSlashed` + `RewardPaid` yayınlanır. |
| `claim(uint256 roundId)` | Hakem (pull fallback) | `settled == true`, `!claimed` | Transfer başarısız olan veya push sınırını aşan kazananın ödülünü güvenle çekmesini sağlar (DoS koruması). |
| `refundOnTieOrNoQuorum(uint256 roundId)` | Hakem / `settle` içi | `votesA == votesB` veya `votesA + votesB == 0` | Eşitlikte **reveal edenler** kendi stake'ini geri alır; **reveal etmeyenler** cezalandırılır / iade dışıdır. |

### C. Kesin Schelling Matematiği
* **Mühür Formülü:** `commitment = keccak256(abi.encodePacked(roundId, msg.sender, choice, salt))` *(ön-imaj saldırısı ve kopya oy çalmayı önlemek için `roundId` ve `msg.sender` zorunludur)*.
* **Eşitlik Yoksa (`votesA != votesB`):**
  * Çoğunluk seçimi: `winningChoice = (votesA > votesB) ? 0 : 1`.
  * **Kazananlar:** `revealed && revealedChoice == winningChoice` → Kendi `stakeAmount`'ını geri alır **+ kesilen havuzdan eşit pay** (`slashedPool / winnerCount`).
  * **Yalancılar (Azınlık):** `revealed && revealedChoice != winningChoice` → **%100 slash** (`0 MON` geri alır).
  * **Reveal Etmeyenler (Griefer):** `committed && !revealed` → **%100 slash** (`0 MON` geri alır).
  * **Bölünme Artığı (`dust`):** En fazla `winnerCount - 1` wei, `requester` veya ilk çekene değil protokol hazinesi/kalan yuvarlama olarak açıkça izlenir (`totalPayouts + dust == totalStaked` invariant'ı).
* **Eşitlik Varsa (`votesA == votesB` ve `> 0`):**
  * Reveal eden herkes kendi `stakeAmount`'ını geri alır; reveal etmeyenler slash edilir ve reveal edenlere eşit dağıtılır.
* **Sıfır Reveal (`votesA + votesB == 0`):**
  * Tur `NO_QUORUM` olarak kapanır; fonlar açık kurala göre protokol/requester havuzuna veya zaman aşımı sonrası iadeye düşer *(v1'de net kural: dürüstlük testi olarak `NO_QUORUM` durumunda herkes `refund` edemez veya sadece reveal edenler iade alır — invariant testinde netleştirilecektir)*.

### D. Obscura Post-Mortem Koruması *(Deterministik EIP-712 Salt)*
* **Domain:** `name: "MizanOracle"`, `version: "1"`, `chainId: 10143`, `verifyingContract: MizanOracle`.
* **Tip:** `RevealSalt(uint256 roundId,address juror)`.
* **Türetim:** `salt = keccak256(eip712Signature)`.
* **Garanti:** `localStorage` temizlense veya sekme yenilense dahi aynı cüzdan aynı `roundId` için aynı imzayı üretip `salt`'ı sıfır kayıpla geri elde eder; stake asla kilitlenmez.

### E. Zorunlu Event Listesi
* `RoundOpened(uint256 indexed roundId, address indexed requester, bytes32 questionHash, uint64 commitEndBlock, uint64 revealEndBlock, uint96 stakeAmount)`
* `VoteCommitted(uint256 indexed roundId, address indexed juror, bytes32 commitment)`
* `VoteRevealed(uint256 indexed roundId, address indexed juror, uint8 choice)`
* `RoundSettled(uint256 indexed roundId, uint8 winningChoice, uint32 votesA, uint32 votesB, uint128 totalSlashed, uint128 rewardPerWinner)`
* `JurorSlashed(uint256 indexed roundId, address indexed juror, uint96 amount, string reason)` *(`"MINORITY"` veya `"NO_REVEAL"`)*
* `RewardPaid(uint256 indexed roundId, address indexed juror, uint128 amount)`

### F. 8 Zorunlu Foundry Unit + Fuzz / Invariant Testi
1. **Değer Korunumu Invariant'ı (Fuzz):** Herhangi bir `(dürüst, yalancı, no-reveal)` dağılımı için `totalPayouts + dust == totalCommittedStake` (ne 1 wei fazla ne 1 wei eksik).
2. **Çift Commit Reddi:** Aynı hakemin aynı tura ikinci kez `commit()` atması revert eder.
3. **Geç Commit Reddi:** `block.number > commitEndBlock` iken `commit()` revert eder.
4. **Yanlış Salt / Yanlış Seçim Reddi:** Farklı `salt` veya `choice` ile `reveal()` revert eder.
5. **Non-Revealer Slashing:** Commit atıp reveal etmeyen hakem `%100` kesilir, payı kazananlara dağıtılır.
6. **Eşitlik (`TIE`) İadesi:** `votesA == votesB` iken reveal edenler kendi `stakeAmount`'larını eksiksiz geri alır.
7. **Kötü Niyetli Alıcı DoS Bağışıklığı:** `receive()` içinde revert eden bir kontrat hakem olsa dahi `settle()` kilitlenmez; diğer kazananlar ödülünü alır (`pendingWithdrawals` / pull fallback).
8. **Deterministik EIP-712 Salt Tutarlılığı:** Aynı `(roundId, juror)` için üretilen salt birebir aynı commit hash'ini doğrular; farklı `roundId` farklı salt üretir.

---

## 2. İkili Süre Modu (Bot Hız Modu vs. Opsiyonel İnsan Modu)

| Mod | `commitBlocks` | `revealBlocks` | Toplam Süre (`~0.3s`/blok) | Kullanım |
| :--- | :---: | :---: | :---: | :--- |
| **Otonom Bot / AI Ajan Modu *(Çekirdek v1)*** | `8` *(~2.4–3.2 sn)* | `8` *(~2.4–3.2 sn)* | **~6 sn** *(+1 blok settle)* | İlk 15 sn şoku, `x402` ajan çağrısı ve benchmark kanıtı |
| **İnsan / Etkileşim Modu *(Opsiyonel Bonus)*** | `50` *(~15–20 sn)* | `10` *(~3–4 sn, oto-reveal)* | **~20–24 sn** | Vakit artarsa `/arena` bonus QR denemesi |

---

## 3. Backend & API Veri Sözleşmesi *(Kişi A & Kişi B Paralel Kilidi)*

Kişi B, saat `11:25`'ten itibaren bu 5 ucu **mock JSON** ile besleyip tüm arayüzü bitirir; saat `13:25`'te yalnızca API base URL'ini Kişi A'nın canlı sunucusuna çevirir.

| Uç (Endpoint) | Amaç | İstek Gövdesi | Temel Dönen Alanlar |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Servis, RPC ve `x402` canlılık kontrolü | — | `status`, `chainId` (`10143`), `activeRpc`, `x402Facilitator`, `contractAddress`, `latestBlock` |
| `POST /api/demo/start` | 10 botlu canlı **6 sn** Mizan turu başlatır (`7 dürüst + 3 trol`) | `question`, `optionA`, `optionB`, `honestChoice` (`0\|1`), `trollCount` (`3`) | `roundId`, `openTxHash`, `commitEndBlock`, `revealEndBlock`, `mode` (`"live"\|"mock"`) |
| `GET /api/rounds/:roundId` | UI'ın canlı polling ucu (`~500 ms` aralıkla veya SSE) | — | `roundId`, `phase` (`"COMMIT"\|"REVEAL"\|"SETTLED"`), `blocksLeft`, `votesA`, `votesB`, `winningChoice`, `totalStakedMon`, `totalSlashedMon`, `rewardPerWinnerMon`, `settleTxHash`, `elapsedMs`, `totalGasUsed`, `estimatedCostUsd`, `explorerBaseUrl`, `jurors[]` (`address`, `label`, `role`, `choice`, `commitTx`, `revealTx`, `slashedMon`, `payoutMon`, `status`) |
| `POST /api/x402/dispute` | AI ajanı / dApp için **resmi `x402` `$0,01`** mikro-hakem ucu | `question`, `optionA`, `optionB`, `callbackUrl?` | Ödemesiz çağrıda **`HTTP 402 Payment Required`** (`x402` gereksinim JSON'u); geçerli ödeme imzasıyla `HTTP 200` + `paymentTxHash`, `roundId`, `verdict`, `confidence`, `settleTxHash`, `elapsedMs` |
| `POST /api/admin-oracle/tamper` *(veya istemci tarafı simülasyon)* | Sol paneldeki tek imzalı merkezî admin oracle'ın manipüle edilişini gösterir | `targetOutcome` (`0\|1`) | `tamperedOutcome`, `note` (*"Tek imza ile sonuç anında değiştirildi — sıfır slashing"*) |

### A. `x402` Ödeme Akışı (`https://x402-facilitator.molandak.org`)
1. İstemci/AI ajanı `POST /api/x402/dispute` çağrısı yapar.
2. Ödeme başlığı yoksa backend **`HTTP 402`** ile fiyat (`$0,01`), ağ (`monad-testnet`) ve facilitator bilgisini döner.
3. İstemci ödeme yetkilendirmesini imzalar (istemciden on-chain tx/gas gerekmez — Slayt 45).
4. Backend imzayı `x402-facilitator.molandak.org` üzerinden doğrular ve **on-chain settlement** yapar; ardından `MizanOracle.openRound(...)` + bot turunu başlatıp sonucu (`verdict` + `settleTxHash`) döner.
5. **B Planı (Fallback):** Facilitator geçici olarak rate-limit veya `5xx` verirse backend aynı `HTTP 402` akışını native `$0,01` karşılığı Testnet MON transfer makbuzu doğrulamasıyla tamamlar ve yanıt içinde `paymentMode: "native-fallback"` olarak dürüstçe işaretler.

### B. Güvenilirlik & RPC Kuralları
* **Çift RPC Yedeği:** `testnet-rpc.monad.xyz` + `rpc-testnet.monadinfra.com` otomatik failover.
* **Viem Cache Kapalı:** `cacheTime: 0` *(varsayılan 4 sn önbellek = ~13 blok gecikme tuzağını engeller)*.
* **Senkron Makbuz:** `eth_sendRawTransactionSync` kullan; public RPC `503`/`429` verirse otomatik `eth_sendRawTransaction` + hızlı makbuz polling'ine düş.
* **Çevrimdışı Replay (`?mock=1`):** Video kaydı ve demo güvenliği için **gerçek Monad Testnet üzerinde koşulmuş** bir turun tüm `txHash` ve zaman verilerini içeren kayıtlı JSON yedeği (`?mock=1` açıkça etiketlenerek).
