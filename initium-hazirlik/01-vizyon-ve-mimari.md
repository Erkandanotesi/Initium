# Initium — Fiyatı Şeffaf, Teklifçisi Anonim & Ortak Teklifli Canlı Açık Artırma

> **Monad Blitz Kayseri v2 · 19 Aralık 2026**
> **Durum:** Hazırlık aşaması (`13:45` itibarıyla uygulama kodu `feat/initium-chain` ve `feat/initium-ui` branch'lerinde yazılacaktır).

---

## 1. Tek Cümlelik Vizyon

**Initium**, herkesin **güncel en yüksek fiyatı 0.6 saniyede canlı görebildiği**, teklifçilerin kimliğinin blok gezgininde bile gizli kaldığı ve satıcı izin verdiğinde **birbirini tanımayan kişilerin anonim ortaklık panosunda para birleştirip ortak teklif verebildiği** kriptografik canlı açık artırma protokolüdür.

---

## 2. Çözdüğümüz Çift Problem

1. **Kimlik İfşası & Fiyat Şişirme:** Klasik açık artırmalarda fiyatın görünmesi şarttır; fakat teklif verenin kimliği göründüğünde ünlü alıcılar/rakipler hedeflenir, fiyat yapay şişer ve kaybedenlerin bütçesi sonsuza dek zincirde ifşa olur.
2. **Tek Başına Yetmeyen Bütçe & Güven Sorunu:** Ürün `20.000 TL` (demoda `0.40 MON`) ama elinde `10.000 TL` (`0.20 MON`) var. Yabancı birine *"gel ortak olalım, parayı bana at"* diyemezsin — aracıya güvenmeden canlı açık artırmanın ortasında para birleştirmek normalde imkânsızdır.

---

## 3. Özgünlük Kanıtı (1.942 Projelik Showcase Taraması)

`https://blitz.devnads.com/api/showcase` API'sinde (1.942 proje) yapılan tarama sonucu:

| Kategori | Örnek Projeler | Eksik / Fark |
| :--- | :--- | :--- |
| Canlı Açık Artırma | `BidBlitz`, `Aqad`, `Aurabid`, `KampusBid` | Fiyat açık, ama **teklifçi kimliği açık** ve **anonim ortaklık yok**. |
| Kapalı Zarf (Sealed-Bid) | `Kapalı Zarf` *(Ankara v4 Kazanan)*, `Obscura` | Kimlik gizli, ama **fiyat da son ana kadar gizli**. |
| Gizli Tahmin Piyasası | `ATRUM` *(Online)* | Oranlar açık / kimlik gizli — ancak **açık artırma / ortaklık değil**. |
| **Initium (Biz)** | **Bu Proje** | **Canlı 0.6s şeffaf fiyat + anonim teklifçi + anonim ortaklık panosu (yalnızca kazanınca birbirini öğrenme).** |

---

## 4. Çekirdek Kriptografik Mimari (Dürüst v1 — `Gate 3` Uyumlu)

### 4.1 Tekil Anonim Teklif
1. **Tek Kullanımlık Ephemeral Kimlik (`bidderTag`):**
   ```text
   bidderTag = keccak256(abi.encodePacked(auctionId, ephemeralAddress))
   ```
2. **Anonim Havuz (`anonymousBalances[bidderTag]`):** Sabit dilimli fonlama ile tutar korelasyonu azaltılır.
3. **Relayer İmzalı Teklif (`placeBid`):** Kullanıcı `ephemeralKey` ile imzalar; **Relayer** zincire basar. Kontrat imzayı on-chain doğruladığı için **Relayer sahte teklif basamaz veya fon çalamaz.** Explorer'da `tx.from` = Relayer, lider = `bytes32 bidderTag`.
4. **Atomik Outbid İadesi & Anti-Sniping:** Teklif geçilince önceki mührün bakiyesi atomik serbest kalır; son `10 sn` içindeki teklifler süreyi uzatır.

### 4.2 Anonim Ortaklık Panosu & Birleşik Teklif (Syndicate)
1. **Satıcı İzni (`allowSyndicate`):** Satıcı açık artırmayı açarken **ortaklık seçeneğini** açıp kapatabilir.
2. **Ortaklık İlanı Açma (`createSyndicateListing`):** Bütçesi tek başına yetmeyen anonim teklifçi, kendi payını (ör. `0.20 MON`) kilitleyerek Ortaklık Panosuna ilan açar (*"0.20 MON koydum, 0.25 MON ortak arıyorum"*).
3. **Panodan Kabul & Atomik Birleşme (`joinSyndicate`):** Başka bir anonim kullanıcı panoyu inceleyip kalan tutarı kilitleyerek ilanı **0.6 saniyede** kabul eder. Kontrat ikisini tek bir mühür altında birleştirir:
   ```text
   syndicateTag = keccak256(abi.encodePacked(auctionId, syndicateId, creatorTag, partnerTag))
   ```
4. **Ortak Teklif & Havuz Artırımı (`placeSyndicateBid`, `topUpSyndicate`):** Sonraki teklifler bu birleşik havuz üzerinden **ortak** verilir (`ORTAK MÜHÜR #9C21 · 2 Ortak`). Tek bir ortak, diğerinin rızası/bakiyesi olmadan onun limitini aşamaz.
5. **Sadece Kazanınca Birbirini Öğrenme (`revealAndClaimSyndicateWin`):**
   - Açık artırma boyunca **ortaklar bile birbirinin kimliğini bilmez**.
   - **Yalnızca ortaklık kazanırsa**, iki taraf kendi `ephemeralKey` imzasıyla teslim/iletişim bilgisini (`revealAddr`, `contactNote`) karşılıklı açar ve katkı oranına göre (`%50 / %50` vb.) ortak sahiplik zincirde tescil edilir.
   - **Kaybederlerse birbirlerini hiç öğrenmeden** `withdrawSyndicateShare` ile kendi paylarını istedikleri temiz adrese geri çekerler.

---

## 5. Neden Sadece Monad? (`On-Chain Necessity / Monad Fit %20`)

* **`0.3s` Blok / `0.6s` Finality + `eth_sendRawTransactionSync`:** Canlı açık artırmanın son saniyelerinde iki yabancının anlık ortaklık kurup birleşik teklif basabilmesi Ethereum'da (12s blok) mümkün değildir; Monad'da ilan kabul + ortak teklif **~1.2 sn** içinde kesinleşir.
* **`128KB` Tek Kontrat:** Tekil açık artırma + anonim havuz + ortaklık panosu + ortak sahiplik tescili proxy bölmeden tek kontratta yaşar.
* **`Optimistic Parallel Execution` (`10.000 TPS`):** Farklı açık artırmalar ve farklı `bidderTag` / `syndicateId` slotları çakışmadan paralel yürür.
* **`MIP-8` Bitişik Storage:** Paketli `Auction` ve `Syndicate` struct'ları aynı disk sayfasında okunarak gas düşürülür.
* **Post-Quantum Hazırlık (Slayt 34):** Tüm imza kontrolleri tek `_verifyAuth(...)` helper'ında izole edilir.

---

## 6. Dürüst v1 Sınırlar (`Gate 3`) & v2 Yol Haritası

* **v1 Sınırı:** Gizlilik *ephemeral key + sabit dilimli havuz + relayer* ile sağlanır (relayer off-chain ağ metadatası görebilir; fon çalamaz/sahte teklif basamaz). İki ortaklı v1 ortaklıkta kazanan `contactNote` bilgisini kontrat event'i veya güvenli kanal üzerinden karşılıklı açar *(şifreli ECDH mesajlaşma v2)*.
* **v2 Yol Haritası:** ZK üyelik kanıtı + çoklu (N>2) anonim ortaklık + **Monad Private Settlement** *(Slayt 46)* ile relayer güveninin tamamen sıfırlanması.
