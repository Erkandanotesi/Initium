# Initium — Fiyatı Şeffaf, Teklifçisi Anonim Canlı Açık Artırma (Monad Blitz Kayseri v2)

> **Durum (`built_at_event` şeffaflığı):** Bu `main` branch'i **19 Aralık 2026 Monad Blitz Kayseri v2** için proje şartnamesini, ortak API/deploy sözleşmelerini ve iki geliştiriciye özel AI ajan başlatıcılarını içerir. Uygulama kodları `13:30` itibarıyla kendi branch'lerinde (`feat/initium-chain` ve `feat/initium-ui`) geliştirilecektir. *(Önceki Mizan deneme branch'leri `feat/mizan-chain` ve `feat/mizan-ui` tarihçe bütünlüğü için silinmeden korunmuştur.)*

---

## Nedir?

**Initium**, herkesin **güncel en yüksek fiyatı Monad Testnet üzerinde 0.6 saniyede canlı görebildiği**, ancak **en yüksek teklifi verenin kimliğinin blok gezgininde bile görünmediği** kriptografik canlı açık artırma protokolüdür.

* **Problem:** Açık artırmalarda fiyatın görünmesi şarttır; fakat teklifçinin kimliği açığa çıkınca ünlü alıcılar/rakipler hedeflenir, fiyat yapay şişer ve kaybedenlerin bütçeleri sonsuza dek zincirde kalır.
* **Çözüm (Dürüst v1):** Tarayıcıda üretilen tek kullanımlık **ephemeral keypair** (`bidderTag = keccak256(auctionId, ephemeralAddr)`) + sabit dilimli anonim bakiye havuzu + **Relayer** ile imzalı teklif (`tx.from` = Relayer, on-chain en yüksek teklifçi = `bytes32 bidderTag`). Kazanan ödülü istediği temiz adrese çeker; kaybedenlerin kimliği ömür boyu açığa çıkmaz.
* **Özgünlük Doğrulaması:** `https://blitz.devnads.com/api/showcase` üzerinden taranan **1.942 Blitz projesi** arasında *"canlı şeffaf fiyat + anonim teklifçi"* kombinasyonu daha önce yapılmamıştır *(canlı açık artırmalar kimliği açık bırakır, kapalı zarflar ise fiyatı da gizler)*.
* **Detaylı Hazırlık Paketi:** [initium-hazirlik/01-vizyon-ve-mimari.md](./initium-hazirlik/01-vizyon-ve-mimari.md) · [Kontrat & API](./initium-hazirlik/02-kontrat-ve-api-sozlesmesi.md) · [3 Saatlik Plan & Video](./initium-hazirlik/03-uc-saatlik-plan-ve-video.md)

---

## 2 Geliştirici & AI Ajan Hızlı Başlangıç

Depoyu klonladıktan sonra her geliştirici **kendi branch'ine geçip** ilgili başlatıcı dosyayı kendi AI ajanına verir:

| Geliştirici | Branch | Yazabileceği Klasörler | AI Ajan Başlatıcı Dosyası |
| :--- | :--- | :--- | :--- |
| **Kişi A** *(Kontrat, Relayer & Botlar)* | `feat/initium-chain` | `contracts/`, `backend/`, `shared/` | [AGENT_KISI_A_INITIATOR.md](./AGENT_KISI_A_INITIATOR.md) |
| **Kişi B** *(Arayüz, Explorer Kanıtı & 90 sn Video)* | `feat/initium-ui` | `web/`, `docs/`, `README.md` | [AGENT_KISI_B_INITIATOR.md](./AGENT_KISI_B_INITIATOR.md) |

```bash
git clone https://github.com/Erkandanotesi/Initium.git
cd Initium

# Kişi A:
git checkout feat/initium-chain

# Kişi B:
git checkout feat/initium-ui
```

> **Altın Kural:** `.env` ve private key'ler **asla Git'e eklenmez**; yalnızca [.env.example](./.env.example) şablonu repoda tutulur. Kişi B, saat `15:10`'a kadar [shared/mock-auction.json](./shared/mock-auction.json) ile Kişi A'yı beklemeden çalışır.

---

## Monorepo Klasör Yapısı

```text
Initium/
├── README.md                    ← Bu sayfa (16:05 sonrası final Above-the-Fold README'ye güncellenir)
├── .env.example                 ← Ortak çevre değişkeni şablonu (gerçek key'ler hariç)
├── AGENT_KISI_A_INITIATOR.md    ← Kişi A AI ajanı başlatıcısı (feat/initium-chain)
├── AGENT_KISI_B_INITIATOR.md    ← Kişi B AI ajanı başlatıcısı (feat/initium-ui)
├── initium-hazirlik/            ← Initium vizyon, ShadowAuction şartnamesi, 3 saatlik plan & video
├── contracts/                   ← SADECE Kişi A (ShadowAuction.sol + 8 Foundry testi)
├── backend/                     ← SADECE Kişi A (Relayer + 4 anonim bot + dual RPC + sync tx)
├── shared/                      ← TEK ORTAK KLASÖR (Kişi A yazar, Kişi B okur)
│   ├── deployments.json         ← Verified kontrat ve Relayer adresleri
│   └── mock-auction.json        ← API JSON sözleşmesi & ?mock=1 replay verisi
├── web/                         ← SADECE Kişi B (Split-screen UI + Explorer gizlilik kanıtı + ?mock=1)
└── docs/                        ← SADECE Kişi B (90 sn video varlıkları, ekran görüntüleri)
```

---

## Takvim & Teslim Kuralları (`Monad Blitz Kayseri.pdf`)

* **3 Zorunlu Kapı:** Etkinlikte yazılmış repo geçmişi · Monad Testnet (`10143`) canlı kontrat · Dürüst çalışan iddia
* **Puanlama:** `%80` Jüri (*Execution `%24` · On-chain Fit `%20` · Problem `%16` · Originality `%12` · Presentation `%8`*) + `%20` Topluluk Oyu
* **Teslim:** `blitz.devnads.com` · **≤ 90 sn kayıtlı ekran videosu** · **Hard Freeze `16:30`** *(`Submission order = demo order`)*
