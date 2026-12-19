# Initium — Fiyatı %100 Şeffaf, En Yüksek Teklifçisi Anonim Canlı Açık Artırma

> **Monad Blitz Kayseri v2 · 19 Aralık 2026**
> **Durum:** Hazırlık aşaması (`13:30` itibarıyla uygulama kodu `feat/initium-chain` ve `feat/initium-ui` branch'lerinde yazılacaktır).

---

## 1. Tek Cümlelik Vizyon

**Initium**, herkesin **güncel en yüksek fiyatı 0.6 saniyede canlı görebildiği**, ancak **en yüksek teklifi verenin kimliğinin blok gezgininde bile görünmediği** kriptografik canlı açık artırma protokolüdür.

---

## 2. Çözdüğümüz Gerçek Problem

Klasik açık artırmalarda (sanat, ihale, nadir varlık, kurumsal alım) iki temel ihtiyaç birbirini yok eder:

1. **Fiyatın şeffaf olması gerekir** — aksi halde kimse piyasa değerini ve bir sonraki geçerli adımı bilemez.
2. **Teklif verenin kimliği açık olduğunda oyun bozulur:**
   - Ünlü alıcıyı veya rakip firmayı gören diğer katılımcılar *"o istiyorsa kesin değerlidir"* diyerek fiyatı yapay olarak şişirir.
   - Rakipler birbirini hedef alır veya dışarıda anlaşma (collusion) yapar.
   - Açık artırmayı kaybedenlerin bile maksimum bütçesi ve ticari ilgisi **sonsuza dek zincirde ifşa olur**.

---

## 3. Özgünlük Kanıtı (1.942 Projelik Showcase Taraması)

`https://blitz.devnads.com/api/showcase` API'sinde (1.942 proje) yapılan tarama sonucu:

| Kategori | Örnek Projeler | Eksik / Fark |
| :--- | :--- | :--- |
| Canlı Açık Artırma | `BidBlitz`, `Aqad`, `Aurabid`, `KampusBid` | Fiyat açık, ama **teklifçi kimliği herkesçe görünüyor**. |
| Kapalı Zarf (Sealed-Bid) | `Kapalı Zarf` *(Ankara v4 Kazanan)*, `Obscura` | Kimlik gizli, ama **fiyat da son ana kadar gizli**. |
| Gizli Tahmin Piyasası | `ATRUM` *(Online)* | Oranlar açık / kimlik gizli — ancak **açık artırma değil**. |
| **Initium (Biz)** | **Bu Proje** | **Canlı 0.6s şeffaf fiyat + kriptografik anonim teklifçi.** |

---

## 4. Kriptografik Mimari (Dürüst v1 — `Gate 3` Uyumlu)

1. **Tek Kullanımlık Ephemeral Kimlik (`bidderTag`):**
   - Her katılımcı açık artırma bazlı tek kullanımlık bir anahtar çifti (`ephemeralKey`) üretir.
   - Zincir üstündeki anonim mühür:
     ```text
     bidderTag = keccak256(abi.encodePacked(auctionId, ephemeralAddress))
     ```
2. **Anonim Havuz (`anonymousBalances[bidderTag]`):**
   - Katılımcılar bakiyelerini mühürleriyle eşleştirilmiş havuzda tutar; demo modunda standart sabit dilimli fonlama ile tutar korelasyonu azaltılır.
3. **Relayer Aracılığıyla İmzalı Teklif (`placeBid`):**
   - Kullanıcı teklifini `ephemeralKey` ile EIP-712 / imza olarak imzalar; **Relayer** işlemi Monad Testnet'e gönderir.
   - Kontrat, imzayı zincir üstünde doğruladığı için **Relayer bile sahte teklif basamaz, fiyatı eğemez veya fon çalamaz.**
   - **Explorer Görünümü:** `tx.from` = Relayer, on-chain en yüksek teklifçi = `bytes32 bidderTag` — ana cüzdan adresi hiçbir yerde yazmaz.
4. **Atomik Outbid İadesi & Akıcı Anti-Sniping:**
   - Yeni geçerli teklif geldiği anda önceki anonim mührün kilitli bakiyesi kontrat içinde **atomik olarak serbest kalır**.
   - Son `10 saniye` içinde gelen teklifler bitiş süresini otomatik uzatır.
5. **Kaybedenlerde Ömür Boyu Gizlilik, Kazananda Temiz Teslim:**
   - Açık artırma bittiğinde **kaybedenlerin kimliği asla açığa çıkmaz**; bakiyelerini istedikleri temiz adrese çekerler (`withdrawAnonymous`).
   - **Yalnızca kazanan**, `ephemeralKey` imzasıyla ödül/sahiplik kaydını istediği taze `recipient` adresine alır (`claimWin`).

---

## 5. Neden Sadece Monad? (`On-Chain Necessity / Monad Fit %20`)

* **`0.3s` Blok / `0.6s` Finality + `eth_sendRawTransactionSync`:** Canlı müzayedede son 10 saniyede art arda gelen teklifler Ethereum'da (12s blok) donar; Monad'da fiyat göz kırpma hızında senkron güncellenir.
* **`Optimistic Parallel Execution` (`10.000 TPS`):** Çoklu açık artırma odaları ile birbirinden bağımsız `anonymousBalances[bidderTag]` ve `tagNonces[bidderTag]` slotları çakışmadan paralel yürür.
* **`MIP-8` Bitişik Storage:** Paketli `Auction` struct alanları aynı disk sayfasında okunarak gas tüketimini düşürür.
* **Post-Quantum Hazırlık Notu (Slayt 34):** Doğrulama mantığı her fonksiyona doğrudan `ecrecover` gömmek yerine tek bir `_verifyAuth(...)` helper'ında izole edilir.
* **Opsiyonel `x402`:** `https://x402-facilitator.molandak.org` ile `$0.01` anonim giriş bileti akışı (`POST /api/x402/anon-pass`) demo uzantısı olarak eklenebilir.

---

## 6. Dürüst v1 Sınırlar (`Gate 3`) & v2 Yol Haritası

* **v1 Sınırı (Açıkça Belirtilecek):** v1'de gizlilik *ephemeral key + sabit dilimli havuz + relayer* ile sağlanır. Relayer off-chain ağ/zamanlama metadatası görebilir, ancak **fon çalamaz ve sahte teklif basamaz** (imza on-chain doğrulanır).
* **v2 Yol Haritası:** Relayer güvenini de sıfırlamak için **ZK üyelik kanıtı** (Groth16/Noir) + Monad yol haritasındaki **Monad Private Settlement** *(Slayt 46)* ve **Flexible Account Authentication** (PQ imza rotasyonu).
