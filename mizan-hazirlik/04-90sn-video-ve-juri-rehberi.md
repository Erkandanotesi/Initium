# 04 · 90 Saniyelik Video Senaryosu, README Şablonu ve Jüri Rehberi

> **Resmi Format (`Monad Blitz Kayseri.pdf` · Slayt 11, 13 & 54):** Canlı sahne sunumu **yoktur**. Her proje **en fazla 90 saniyelik kayıtlı ekran videosu** gönderir; videolar teslim sırasına göre oynatılır (`Submission order = demo order`). **Hard Freeze: `16:30`.**

---

## 1. Tek Cümlelik Ana Mesaj (README En Üstü & Videonun İlk Mesajı)

> **"Mizan, herhangi bir dApp veya AI ajanının `$0,01` (`x402`) ödeyerek anlaşmazlık açtığı; hakemlerin 6 saniyede mühürlü oy verip yalan söyleyenlerin teminatını anında doğrulara dağıttığı trustless mikro-hakem protokolüdür."**

### Yasak Kelimeler vs. Altın Kelimeler

| ❌ YASAK *(Jüride Puan Kaybettirir)* | ✅ ALTIN *(Teknik Doğruluk & Rubrik Çarpanı)* |
| :--- | :--- |
| *"MIP-8 çakışmasını mapping sharding ile engelliyoruz."* *(Teknik olarak yanlış!)* | **`OCC izole slot` (`commits[roundId][juror]`, ortak sayaç yok) + `MIP-8` paketli `Round` struct** |
| *"Rastgele seçilen hakemler"* *(VRF yazılmadıysa Gate 3 riski!)* | **"v1'de açık stake havuzu ve mikro-tutar sınırı; v2'de VRF komite seçimi"** |
| *"Hızlı, ucuz ve devrimsel oracle"* | **`~20 blok (~6 sn)` ve `<$0,02` toplam maliyet (`UMA 2–48 saat` / `ETH $120+` kıyasıyla)** |
| *"Yapay zekâ destekli hakemlik"* | **Saf oyun teorisi (Schelling noktası) + `keccak256` commit-reveal + deterministik on-chain slashing** |
| *"Özel anahtarınızı / `localStorage`'ı silmeyin"* | **Obscura post-mortem koruması: deterministik `EIP-712` imzasından türetilen `salt`** |

---

## 2. Saniye Saniye 90 Saniyelik Video Senaryosu (`≤ 90 sn` Kesin Sınır)

*(Kural: Logo/ekip hikâyesi **0 saniye**! Doğrudan çalışan sonuçla aç, videoda yalnızca 1 kez Explorer sekmesine geç, ses net ve 1080p zoomed arayüzle kaydet.)*

### `0:00 – 0:15` · İlk 15 Saniye Şoku *(Community Vote %20 + Execution %24)*
* **Ekranda:** İkiye bölünmüş ekran hazır.
  * **Sol panel (`Tek İmzalı Admin Oracle`):** *"1 Tıkla Manipüle Et"* düğmesine basılır → sonuç anında değişir (*FlyNads / Tribün* acısı).
  * **Sağ panel (`Mizan · Monad Testnet 10143`):** `10 bot` (`7 dürüst + 3 trol`) canlı `COMMIT → REVEAL → SETTLE` koşar; **~6 saniyede 3 trolün MON teminatı kırmızıyla kesilir ve 7 dürüst cüzdana yeşille bölünür.**
* **Anlatım:**
  > *"Soldaki klasik admin oracle tek tıkla manipüle edildi. Sağdaki Mizan'da ise 10 hakem 6 saniyede mühürlü oy verdi; 3 yalancı botun MON'u anında kesilip doğru oy verenlere dağıtıldı."*

### `0:15 – 0:45` · Canlı `x402` Ajan Çağrısı + Monad Explorer Kanıtı *(On-chain Necessity 20% + Gate 2)*
* **Ekranda:**
  1. `0:15 – 0:30`: **`x402` AI Ajan Test Konsolu** — ajan `POST /api/x402/dispute` çağırır → **`HTTP 402`** → `x402-facilitator.molandak.org` üzerinden `$0,01` ödeme imzası → yeni tur açılır, **`eth_sendRawTransactionSync`** makbuzları canlı akar.
  2. `0:30 – 0:45`: **Tek sekme geçişi — Monad Testnet Explorer** — `settle` tx hash'ine tıklanır; gerçek `RoundSettled`, `JurorSlashed` ve `RewardPaid` event'leri zoomed olarak gösterilir.
* **Anlatım:**
  > *"Bir AI ajanı sadece `$0,01` ödeyerek resmi `x402` facilitator üzerinden tek HTTP çağrısıyla hakem çağırıyor. İşlemler `eth_sendRawTransactionSync` ile anlık onaylanıyor. İşte Monad Explorer'da kesilen ve dağıtılan gerçek MON event'leri — tüm mühürleme, ceza ve ödül sahipsiz kontratta atomik çalışıyor."*

### `0:45 – 1:05` · Ölçülmüş Sayı & Mühendislik *(Monad Fit 20%)*
* **Ekranda:** Ekrandaki benchmark bandı + kısa mimari özet kartı:
  * **Ölçüm:** `UMA: 2–48 saat` / `Ethereum 50 hakem: $120+` vs **`Mizan (Monad): ~6 sn (~20 blok) · <$0,02`** *(canlı testnet ölçümüyle yazılır)*.
  * **3 Teknik Rozet:** `OCC İzole Slot (ortak sayaç yok)` · `MIP-8 Paketli Round Struct` · `Deterministik EIP-712 Salt (Obscura korumalı)` + `8/8 Foundry Test Geçti`.
* **Anlatım:**
  > *"UMA saatler sürerken ve Ethereum'da 50 hakem `$120+` tutarken Monad'da 20 blokluk tur yaklaşık 6 saniyede ve 2 sentin altında bitiyor. İzole commit slotlarıyla OCC çakışması yok, `Round` struct'ı MIP-8 uyumlu paketli ve gizli salt `localStorage` yerine deterministik EIP-712 imzasından türetiliyor."*

### `1:05 – 1:20` · Gerçek Kullanıcılar & Ekosistem Bağı *(Problem & Promise 16%)*
* **Ekranda:** 3 kısa kullanım kartı: **AI Ajanları (`Monad API Hub`)** · **Escrow (*MONOSFER*)** · **Tahmin Piyasaları (*FlyNads / Tribün*)**.
* **Anlatım:**
  > *"Bunu kim kullanır? Tek imzalı operatöre güvenmek istemeyen tahmin piyasaları, mikro-escrow kontratları ve otonom AI ajanları — hepsi tek bir `$0,01` HTTP çağrısıyla güvenilir mikro-karar alıyor."*

### `1:20 – 1:30` · Dürüst Sınırlar & v2 Yol Haritası *(Presentation 8% + Gate 3 Honest Pitch)*
* **Ekranda:** Sade kapanış kartı: **v1 Sınırları** + **Verified Kontrat & Repo URL**.
* **Anlatım:**
  > *"Açık sınırlarımız: v1 ikili sorularla, açık hakem havuzuyla ve mikro-tutarlarda çalışıyor. v2'de VRF komite seçimi ve Monad'ın Scheduled Transactions özelliğiyle keeper'sız settle gelecek. Teşekkürler!"*

---

## 3. README İlk Ekranı (*Above the Fold*) Şablonu

Jüri scroll etmeden ilk 5 saniyede şu 5 bloğu tek ekranda görmeli:
1. **Başlık + Tek Cümle** *(Bölüm 1'deki cümle)*
2. **Çalışan 15 sn GIF / Ekran Görüntüsü** *(Sol Admin Oracle manipülasyonu vs Sağ Mizan 6 sn kırmızı slashing)*
3. **Canlı Kanıt Şeridi:** Live Demo URL · 90 sn Video Linki · Verified `MizanOracle.sol` (`10143`) · Gerçek `RoundSettled` Tx Hash'i · `x402` Endpoint
4. **Tek Satırlık Ölçüm Tablosu:** `UMA (2–48 sa)` / `ETH ($120+)` vs `Mizan (gerçek ölçülmüş süre & gas)`
5. **En Altta Dürüst *Safety & Limitations* Bölümü:** Binary kapsam, açık havuz (VRF yok), mikro-tutar ekonomik sınırı (`disputeValue < totalStake`), `x402` fallback notu, `pre-event` git etiketi şeffaflığı ve v2 yol haritası (*Scheduled Transactions*).

---

## 4. Jürinin Sorabileceği 8 Sert Soru & 1 Cümlelik Hazır Cevaplar

1. **"Sybil / %51 saldırısıyla tek kişi çoğunluğu ele geçirmez mi?"**
   > *"v1 açık hakem havuzunda olduğu için yalnızca `disputeValue < totalJurorStake` olan mikro-anlaşmazlıklara uygundur; yüksek değerli kararlar v2'de VRF rastgele komite seçimi ve itibar ağırlığıyla korunacaktır."*
2. **"Neden UMA veya Kleros yerine Mizan?"**
   > *"UMA ve Kleros yüksek değerli anlaşmazlıklar için saatler/günler ve yüksek teminat ister; Mizan ise `$0,01` x402 ödemeyle 6 saniyede biten mikro-karar katmanıdır."*
3. **"MIP-8 burada nasıl kullanılıyor, paralellikle ilişkisi ne?"**
   > *"MIP-8 disk sayfa gas fiyatlaması içindir; bu yüzden `Round` struct alanlarını bitişik slotlara paketledik. OCC paralelliğini ise ortak sayaç yazmayan izole `commits[roundId][juror]` mapping'i ile sağladık."*
4. **"Neden Base veya Arbitrum değil de Monad?"**
   > *"6 saniyelik 20 blokluk (`8 commit + 8 reveal + 1 settle`) tur ve `eth_sendRawTransactionSync` ile ~600 ms finality UX'i `0.3s` blok süreli Monad'ın doğal ürünüdür; `2s` bloklu bir L2'de aynı tur 40 saniyenin üstüne çıkar."*
5. **"Kullanıcı commit atıp tarayıcıyı kapatırsa veya `localStorage` silinirse ne olur?"**
   > *"Obscura'daki tuzağı aşmak için gizli `salt` tarayıcı belleğinde tutulmaz; deterministik EIP-712 imzasından yeniden türetildiği için stake asla kilitlenmez."*
6. **"Hakem commit atıp kasıtlı reveal etmezse (`griefing`)?"**
   > *"Reveal etmeyen hakemin teminatı `%100` kesilir ve çoğunlukla doğru oy verenlere dağıtılır; ayrıca kötü niyetli alıcı kontratlar `claim()` pull fallback nedeniyle `settle()` işlemini kilitleyemez."*
7. **"`x402-facilitator.molandak.org` çökerse veya rate-limit verirse?"**
   > *"Backend aynı `HTTP 402` sözleşmesini native Testnet MON ödeme doğrulamasına düşüren fallback ile çalışır ve yanıtta bunu açıkça etiketler."*
8. **"Bunun için gerçek hayatta kim `$0,01` öder?"**
   > *"Sonucu tek operatöre bırakamayan tahmin piyasaları (*FlyNads, Tribün*), küçük tutarlı freelancer/kurye escrow'ları (*MONOSFER*) ve `Monad API Hub` üzerinden çalışan otonom AI ajanları."*

---

## 5. `16:00 – 16:30` Final Video & Teslim Kontrol Listesi

- [ ] Video süresi **`≤ 90 saniye`** (ör. `1:24 – 1:29` arası; 91 sn bile kesilebilir/risklidir).
- [ ] İlk 15 saniyede **çalışan sonuç** net görünüyor (logo/intro yok).
- [ ] 1080p, tarayıcı `%125–150` zoom'lu, ses net, arka plan gürültüsü yok.
- [ ] 3 Kapı videonun içinde açıkça kanıtlanıyor: **`Built at the event`**, **`Deployed on Monad` (Explorer tx)**, **`Honest pitch` (v1 sınırları)**.
- [ ] `blitz.devnads.com` üzerinde **video linki, canlı URL, GitHub reposu ve verified kontrat adresi** gizli sekmede (incognito) test edildi.
- [ ] **`16:05 – 16:15` arası teslim edildi** (*`Submission order = demo order`*; `16:30` freeze beklenmedi!).
