# Initium — Fiyatı Şeffaf, Teklifçisi Anonim & Ortak Teklifli Canlı Açık Artırma

> On-chain açık artırma savaş alanı gibidir... ama cüzdanın açıksa balinalar seni hemen avlar. Tek başına cephanen yetmezse de elenirsin.
>
> **0** açıkta cüzdan adresi, **0** kaybeden ifşası, **0** sahte teklif, **0** kilitli kalan iade — **Monad Testnet (`10143`)** üzerinde anonim ortaklık havuzuyla güç birleştir, `~303 ms` ortalama onayla yarış.
>
> **Monad Blitz Kayseri v2 · 19 Aralık 2026**

---

## Canlı Linkler & Teslim

| Kalem | Bağlantı / Durum |
| :--- | :--- |
| **Canlı Uygulama (Katılımcı `/`)** | [`https://initium-auction.vercel.app`](https://initium-auction.vercel.app) |
| **Yönetici Paneli (`/host`)** | [`https://initium-auction.vercel.app/host`](https://initium-auction.vercel.app/host) *(`VITE_HOST_KEY` korumalı)* |
| **Public Relayer Backend (Render)** | [`https://initium-backend-1ydy.onrender.com/api/health`](https://initium-backend-1ydy.onrender.com/api/health) *(`200 OK`)* |
| **Kayıtlı Replay Yedeği** | [`https://initium-auction.vercel.app/?mock=1`](https://initium-auction.vercel.app/?mock=1) *(Gerçek Testnet tx hash'li Auction #3)* |
| **Demo Videosu (≤ 90 sn)** | *(Çekim sonrası eklenecek)* |
| **Doğrulanmış Kontrat (`exact_match`, `12.837 byte`)** | [`0xccb5205ac908f73eaba77c2ebfd59c162f3e0f03`](https://testnet.monadexplorer.com/address/0xccb5205ac908f73eaba77c2ebfd59c162f3e0f03) |
| **Relayer (`tx.from`)** | [`0xb09e34Dd4AA20938A9781F1a23a3b8616008c7D6`](https://testnet.monadexplorer.com/address/0xb09e34Dd4AA20938A9781F1a23a3b8616008c7D6) |
| **Deploy Tx** | [`0xb0d0ecec...3792d2`](https://testnet.monadexplorer.com/tx/0xb0d0ececebd4bf318854f93591a1694955a6538f81e43758bc2a0289203792d2) |

---

## Gerçek Monad Testnet Ölçümleri & Kanıtlar

* **Testler:** `10 / 10` Foundry testi geçti (`256 run testFuzz_ValueConservation` invariant, geçersiz imza, nonce replay, `minIncrement`, atomik outbid iadesi, anti-sniping, `claimWin`, `withdrawAnonymous`, ortaklık yaşam döngüsü, kazanma/kaybetme gizliliği).
* **Ortalama Teklif Onayı (`Auction #3`):** **`303 ms`**
* **En Hızlı Ortak Teklif (`Bid #4 · ORTAK MÜHÜR #A1C0`):** **`187 ms`**
* **On-Chain Gizlilik Kanıtı (Explorer):** Tüm işlemlerde `tx.from = Relayer`, ana cüzdan adresi zincirde yok.

| Adım | Süre | Tutar / Detay | Monad Explorer Tx |
| :--- | :--- | :--- | :--- |
| Tekil Teklif #1 (`GİZLİ MÜHÜR #D879`) | `310 ms` | `0.05 MON` (`OUTBID · İade`) | [`0x061c8e...b2b544`](https://testnet.monadexplorer.com/tx/0x061c8ea11fe49f16e44354aa03c4ef702059edf93ddeffb0541c7174b3b2b544) |
| Ortaklık #5 İlan Açılış | — | `0.065 + 0.065 MON` | [`0x8d5d92...f45213`](https://testnet.monadexplorer.com/tx/0x8d5d9241d4a653da025ea692d7d60e448ae9da0daf5f0c8bacb2f081b8f45213) |
| Ortaklık #5 Katılım | — | `0.13 MON` havuz (`%50 / %50`) | [`0x6e8078...f3def6`](https://testnet.monadexplorer.com/tx/0x6e8078c1ea50141fb905448983e9ab93b1eb66f35af75c08cb2459e379f3def6) |
| **Ortak Teklif #4 (`ORTAK MÜHÜR #A1C0 · 2 Ortak`)** | **`187 ms`** | **`0.11 MON` (`LEADING`)** | [`0x66be83...28b77a`](https://testnet.monadexplorer.com/tx/0x66be838276d58e3788d40c7d1697648c52f939e644be091213f95b5caf28b77a) |
| Karşılıklı Açılış (`Reveal`) | — | Kazanan ortakların karşılıklı teslimat tescili | [`0xbb79c2...967b3`](https://testnet.monadexplorer.com/tx/0xbb79c2b9cdeb01cd8319cbb0011ba545548d35f0f967c5811c7eb6a5cc3967b3) |

---

## Nasıl Kullanılır? (Sade Mobil Öncelikli Arayüz)

* **`/` (Katılımcı Ekranı):** Beyaz arka planlı, teknik terimden arındırılmış 3 sekmeli mobil arayüz (`Müzayede`, `Ortaklık`, `Teklifler`).
  * Katılımcılar yalnızca **anonim teklif verir**, **ortaklık ilanına katılır / ilan açar**, **teklifleri izler** ve kazanırsa **"Ortağınla Tanış!"** ekranında iletişim bilgisini paylaşır.
  * Jüri için gizlilik kanıtı (`Explorer'da doğrula`) ve dürüst v1 sınırlar (`Teknik detaylar`) varsayılan olarak kapalıdır.
* **`/host` (Yönetici Paneli):** `VITE_HOST_KEY` ile korunan özel ekran. Sadece yönetici yeni açık artırma başlatabilir, ortaklık iznini açıp kapatabilir, canlı yarışı başlatabilir ve katılımcı linkini kopyalayabilir.

---

## Mimari & Dürüst v1 Sınırlar (`Gate 3`)

* **v1 (Çalışan):** Tek kullanımlık **ephemeral keypair** + sabit dilimli havuz + **Relayer**. Relayer off-chain ağ metadatası görebilir; ancak kontrat EIP-712 imzasını on-chain doğruladığı için sahte teklif basamaz veya fon çalamaz. Ortaklar açık artırma boyunca birbirini bilmez; yalnızca kazanırlarsa `revealAndClaimSyndicateWin` ile karşılıklı bilgi açarlar, kaybederlerse anonim iade alırlar.
* **v2 Yol Haritası:** ZK üyelik kanıtı + çoklu (`N>2`) anonim ortaklık + ECDH şifreli mesajlaşma + **Monad Private Settlement** ile relayer güveninin tamamen sıfırlanması.

---

## Vercel Deploy Ayarları (`web/`)

* **Root Directory:** `web`
* **Framework Preset:** `Vite` (`web/vercel.json` içinde `/` ve `/host` için SPA rewrite tanımlıdır)
* **Environment Variables:**
  * `VITE_API_BASE_URL` → Canlı Relayer backend URL'si (ör. Railway/Render)
  * `VITE_HOST_KEY` → `/host` paneli yönetici anahtarı *(backend `X-Host-Key` header'ını destekler)*
* Backend erişilemezse veya `?mock=1` açılırsa arayüz dürüst **`Kayıt`** etiketiyle gerçek Monad Testnet Auction #3 kaydını oynatır.

---

## Geliştirme Ekibi & Monorepo

| Geliştirici | Branch | Kapsam |
| :--- | :--- | :--- |
| **Kişi A** | `feat/initium-chain` | `ShadowAuction.sol` (10/10 Foundry testi), Relayer API, 4 anonim bot, `shared/deployments.json`, gerçek hash'li `shared/mock-auction.json` |
| **Kişi B** | `feat/initium-ui` | Minimal beyaz mobil öncelikli UI (`/` + `/host`), Ortaklık Panosu, `?mock=1` replay, `README.md` & ≤90 sn video |

Detaylı dokümanlar: [01-vizyon-ve-mimari.md](./initium-hazirlik/01-vizyon-ve-mimari.md) · [02-kontrat-ve-api-sozlesmesi.md](./initium-hazirlik/02-kontrat-ve-api-sozlesmesi.md) · [03-uc-saatlik-plan-ve-video.md](./initium-hazirlik/03-uc-saatlik-plan-ve-video.md)
