# 01 · Proje Vizyonu, Resmi Rubrik Uyumu ve Sistem Mimarisi (Kod Hariç)

## 1. 1.942 Küresel + 333 Türkiye Blitz Analizinden Çıkan Boşluk

`https://blitz.devnads.com/api/showcase` üzerinden doğrulanan (19 Aralık 2026) küresel ve Türkiye verisi, **Mizan**'ın neden tamamen bakir ve kazanan DNA'lı bir kesişimde oturduğunu net şekilde gösterir:

* **Veri Seti Özeti:** Küreselde **1.942 proje / 71 etkinlik**, toplam **101** `is_winner=true` kaydı *(5'i iç QA/test kaydı → **96 gerçek kazanan**, 31 etiketli etkinlikte **851 proje**, `%11,28` kazanma oranı; tüm 1.942 projede `%5,20`)*. Türkiye'de **10 etkinlik · 333 proje · 21 doğrulanmış kazanan**.
* **Sıfır Doğrudan Çakışma (Bakir Alan):**
  * `schelling`: **0 proje** (küresel + Türkiye).
  * `commit-reveal` + finansal slashing + `x402` mikro-ödeme kombinasyonu: **0 proje** (küresel + Türkiye).
  * En yakın kavramsal denemeler (*Value Oracle*, *VERITAS*, *Synod*, *Yiling-Protocol*, *Proof of Reality*, *MODAO*) tamamı **kazanamamış** AI-konsey projeleridir; hiçbiri `x402` + `~6 sn` commit-reveal + deterministik on-chain slashing sunmaz.
* **Kazanan DNA Kombinasyonu (Ankara v4'ün #1 ve #2 Mekanikleri):**
  * **#1 Kapalı Zarf** (*Ankara v4*): Commit-reveal oyun teorisini Monad hızıyla birkaç saniyede çalıştırarak 1. oldu.
  * **#2 Mavera** (*Ankara v4*): `$0,01` `x402` mikro-ödeme + tek blokta gelir paylaşımı ile 2. oldu.
  * **31 etiketli etkinlikte kategori kazanma oranları:** `x402` (tam metin) **`%14,00`** (`7/50`), `Commit-Reveal / Oyun Teorisi / Sealed-Bid` **`%15,15`** (`5/33`).
* **Gerçek Türkiye Ekosistem Acıları:**
  * *FlyNads* (**İstanbul v2 · 2.'lik**) ve *Tribün* (**Antalya v1**), sonuçları tek imzalı merkezî operatörle bildirdikleri için güvenilirlik eleştirisi yaşadı.
  * *MONOSFER* (**Kayseri v1 · 1.'lik**) ve *LostChain*, anlaşmazlık çözümü için hızlı ve tarafsız mikro-hakem katmanına ihtiyaç duydu.
  * *Obscura* (**İstanbul v1**), commit-reveal akışında gizli `salt` değerini `localStorage`'da tuttuğu için tarayıcı verisi silindiğinde kullanıcı stake'inin kilitlenmesi tuzağına düştü.

---

## 2. Resmi Kayseri v2 Rubriği & 3 Kapı Uyumu (`Monad Blitz Kayseri.pdf` · Slayt 11–16)

### A. Zorunlu 3 Kapı (*Pass the Gates — Slayt 12*)
Jürinin yarısından fazlası bir kapıya "hayır" derse proje sıralamaya giremez:

| Kapı | Resmi Kural | Mizan Nasıl Geçer? |
| :--- | :--- | :--- |
| **01 · Built at the event** | Repo geçmişi etkinlikte yazıldığını gösterir; önceki işler açıkça beyan edilir. | `pre-event` etiketi korunur; tüm kontrat/backend/UI kodu etkinlik saatinde yeni commit'lerle yazılır. |
| **02 · Deployed on Monad** | Monad Testnet (`10143`) üzerinde kodu olan gerçek kontrat adresi. | `MizanOracle.sol` testnet'e deploy edilip doğrulanır ve videoda canlı Explorer tx hash'leri gösterilir. |
| **03 · Honest pitch** | Ana iddia (*headline claim*) gerçekten çalışır. | *"6 sn bot turu + yalancı slashing + `$0,01` x402 çağrısı"* birebir canlı çalışır; açık havuz / binary kapsam sınırları açıkça beyan edilir. |

### B. 6 Ağırlıklı Puanlama Alanı (*Slayt 14–15*)
Jüri her alanı `1–5` arası puanlar (`1=0, 2=25, 3=50, 4=75, 5=100`); eşitlikte **1. Execution**, **2. On-chain necessity / Monad fit** bozar:

| Alan (Ağırlık) | Resmi Tanım | Mizan'ın Stratejisi |
| :--- | :--- | :--- |
| **Execution (`24%`)** *(1. tiebreaker)* | Demoda gerçekte ne kadar çalışıyor? | Tek çekirdek kontrat (~200–220 satır) + 10 botlu canlı 6 sn tur + gerçek `x402` endpoint'i → sıfır kırılgan ek modül. |
| **On-chain necessity / Monad fit (`20%`)** *(2. tiebreaker)* | Proje yalnızca ödeme rayı olarak değil, **doğruluk için** zincire muhtaç olmalı. | Mühürleme (`keccak256`), açığa çıkarma, yalancı stake'ini kesme (slashing) ve dağıtım sahipsiz kontratta atomik çalışır; veritabanında kör taahhüt ve tarafsız ceza güven gerektirir. |
| **Community vote (`20%`)** | En çok oy alan projeye göre ölçeklenir. | 90 sn videoda solda 1 tıkla manipüle edilen Admin Oracle vs sağda 3 trol botun kırmızıyla kesilip doğrulara MON dağıtan canlı akış. |
| **Problem & promise (`16%`)** | Net kullanıcı ve bugünden sonraya kalma sebebi. | AI ajanları (`Monad API Hub`), escrow kontratları (*MONOSFER*) ve tahmin piyasaları (*FlyNads*, *Tribün*) için tek HTTP çağrısıyla `$0,01` mikro-hakemlik. |
| **Originality (`12%`)** | Tanıdık şablonlar yerine taze fikirler. | 1.942 küresel projede `schelling = 0` ve `commit-reveal + slash + x402 = 0` → maksimum özgünlük. |
| **Presentation (`8%`)** | Net demo; bitmemiş kısımlar hakkında açık sözlülük. | 90 sn kayıtlı video (`submission freeze 16:30`), ilk 15 sn'de çalışan sonuç + son 10 sn'de dürüst v1 sınırları. |

---

## 3. Ölçülebilir Monad Sayısı & Resmi Primitifler (`port` Sunumu)

### A. Benchmark Kıyas Tablosu *(Slayt 28: Monad `0.3s` blok / `0.6s` finality vs Ethereum `12s` / `~13m`)*

| Metrik | Klasik / Alternatif Çözüm | **Mizan (Monad Testnet `10143`)** | Somut Fark |
| :--- | :--- | :--- | :--- |
| **Anlaşmazlık Çözüm Süresi** | UMA Optimistic Oracle: **2–48 saat** | **~20 blok** (`8 commit + 8 reveal + 1 settle`) **≈ 6 saniye** | **~1.200× hızlı** *(2 saat tabanına göre)* |
| **50 Hakemli Commit+Reveal Maliyeti** | Ethereum L1: **$120+** gas | **<$0,02** toplam maliyet *(canlı testnet ölçümüyle güncellenecek)* | **~6.000× ucuz** |
| **Ajan Entegrasyonu** | ABI / çok adımlı cüzdan imzası | Tek `HTTP 402` çağrısı (**`$0,01`** · `x402`) | API çağrısı kadar basit |

> **Dürüstlük Notu (`Gate 3`):** Videoda ve README'de *hedef* teorik sayılarla *testnet'te gerçekten ölçülen* sayıları ayrı gösterin. Örneğin 10 botlu canlı turda ölçülen gerçek `elapsedMs` ve `totalGasUsed` doğrudan Explorer linkiyle verilecektir.

### B. Doğru Monad Primitifleri *(Slayt 33, 36, 38, 41, 45, 46)*

| Primitif | Yanlış İfade *(KULLANMA!)* | **Doğru Teknik Kullanım *(KULLAN!)*** |
| :--- | :--- | :--- |
| **Optimistic Parallel Execution (OCC)** *(Slayt 33)* | *"MIP-8 çakışmasını mapping sharding ile engelliyoruz."* | Her hakemin mühürlü oyu izole `commits[roundId][juror]` slotuna yazılır; `commit()` sırasında **ortak sayaç (`commitCount++`) güncellenmez**. Böylece 50 hakem tek blokta OCC çakışması olmadan paralel taahhüt verir. |
| **MIP-8** *(Slayt 36)* | *"MIP-8 paralelliği bozar."* *(Yanlış — MIP-8 disk sayfa gas fiyatlamasıdır!)* | `Round` struct alanları (`commitEndBlock`, `revealEndBlock`, `stakeAmount`, `votesA`, `votesB`, `settled`, `winningChoice`) bitişik slotlara paketlenir; aynı 4KB disk sayfasındaki komşu slotlar daha düşük gas ile okunur. |
| **`eth_sendRawTransactionSync`** *(Slayt 38)* | Sadece async polling beklemek. | Commit ve reveal işlemleri senkron tam makbuzla gönderilerek `~600 ms` finality anında UI'a yansıtılır. Public RPC `503`/`429` verirse otomatik `eth_sendRawTransaction` + `cacheTime: 0` polling fallback devreye girer. |
| **`x402 on Monad`** *(Slayt 41 & 45)* | Özel/uydurma ödeme protokolü. | Resmi **`https://x402-facilitator.molandak.org`** hosted facilitator ile `$0,01` mikro-ödeme (`HTTP 402 Payment Required`); AI ajanları tek HTTP çağrısıyla hakem turu açar. |
| **Obscura Post-Mortem Koruması** | Gizli `salt`'ı yalnızca `localStorage`'da tutmak. | Gizli `salt`, kullanıcının deterministik **EIP-712 imzasından** türetilir (`salt = keccak256(sig)`). Sayfa yenilense veya tarayıcı verisi silinse de hakem aynı `roundId` için aynı `salt`'ı yeniden üretir ve stake asla kilitlenmez. |

---

## 4. Üst Düzey Sistem Mimarisi

```mermaid
flowchart LR
  A["AI Ajani / dApp (x402 $0.01)"] -->|"HTTP 402 + Imza"| F["x402 Facilitator (molandak.org)"]
  U["Demo Web Arayuzu (Kisi B)"] -->|"POST /api/demo/start & Polling"| B["Backend Orkestrator (10 Bot + Dual RPC)"]
  F -->|"Odeme Dogrulama"| B
  B -->|"eth_sendRawTransactionSync (cacheTime=0)"| C["MizanOracle.sol (Monad Testnet 10143)"]
  C -->|"RoundSettled / JurorSlashed / RewardPaid"| E["Monad Testnet Explorer"]
  C -->|"Canli Tur & Slashing Durumu"| U
```

---

## 5. Bilinçli v1 Kapsam Kesintileri & Dürüst Sınırlamalar (`Gate 3` Koruması)

### A. 4 Saatte Kesin Bitirmek İçin v1'den Çıkarılanlar
* ❌ Çoktan seçmeli karmaşık sorular → **Sadece ikili (`0 / 1` veya `A / B`) sorular.**
* ❌ ERC-20 `approve` sürtünmesi → **Doğrudan native `MON` stake** (`0.01 MON`). *(x402 ücret katmanı backend'de resmi facilitator ile ayrı çalışır.)*
* ❌ Veritabanı (Postgres / Redis) → **Tek gerçek kaynak zincirdir**; backend'de yalnızca hafif bellek içi RPC/durum önbelleği bulunur.
* ❌ Zorunlu 75 kişilik canlı sahne QR altyapısı → Kayseri v2 **90 saniyelik kayıtlı video** kullandığı için zorunlu kapsam dışıdır *(vakit artarsa bonus `/arena` sekmesi eklenebilir)*.

### B. Dürüst Sınırlamalar & v2 Yol Haritası *(README sonu + video son 10 sn)*
1. **Açık Hakem Havuzu (VRF Henüz Yok):** v1'de isteyen cüzdan stake yatırıp tura katılabilir; sunumda *"rastgele VRF hakemleri"* iddiası **kurulmaz**.
2. **Ekonomik Sybil Sınırı:** Mizan v1 yalnızca **mikro-anlaşmazlıklar** (`disputeValue < totalJurorStake`, örn. `$0,01–$10`) için güvenlidir; yüksek değerli kararlar v2'de VRF komite seçimi ve itibar ağırlığı gerektirir.
3. **İkili Kararlar:** v1 yalnızca binary (`EVET/HAYIR` veya `A/B`) uyuşmazlıkları çözer.
4. **Keeper'lı `settle()` Çağrısı:** v1'de `revealEndBlock` sonrasında herkesin çağırabileceği `settle(roundId)` tetiklemesini demo backend'i atar. **v2 yol haritası:** Monad yol haritasındaki **Scheduled Transactions *(Slayt 46)*** ile keeper gerektirmeyen otomatik `settle` ve **VRF rastgele komite seçimi**.
