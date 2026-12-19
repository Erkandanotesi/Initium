# Initium — Fiyatı Şeffaf, Teklifçisi Anonim & Ortak Teklifli Canlı Açık Artırma

> **Monad Blitz Kayseri v2 · 19 Aralık 2026**
> **Durum (`built_at_event` şeffaflığı):** Bu `main` branch'i proje şartnamesini, ortak API/deploy sözleşmelerini, iş bölümünü ve iki geliştiriciye özel AI ajan başlatıcılarını içerir. Uygulama kodları `13:45` itibarıyla kendi branch'lerinde (`feat/initium-chain` ve `feat/initium-ui`) geliştirilecektir. *(Önceki Mizan deneme branch'leri `feat/mizan-chain` ve `feat/mizan-ui` tarihçe bütünlüğü için silinmeden korunmuştur.)*

---

## Nedir?

**Initium**, herkesin **güncel en yüksek fiyatı Monad Testnet üzerinde 0.6 saniyede canlı görebildiği**, teklifçilerin kimliğinin blok gezgininde bile gizli kaldığı ve satıcı izin verdiğinde **birbirini tanımayan kişilerin anonim ortaklık panosunda para birleştirip ortak teklif verebildiği** kriptografik canlı açık artırma protokolüdür.

* **Anonim Teklif:** Tarayıcıda üretilen tek kullanımlık **ephemeral keypair** (`bidderTag = keccak256(auctionId, ephemeralAddr)`) + sabit dilimli havuz + **Relayer** (`tx.from` = Relayer, on-chain lider = `bytes32 bidderTag`).
* **Anonim Ortaklık Panosu (Syndicate):** Satıcı `allowSyndicate` açarsa, tek başına bütçesi yetmeyen teklifçi (ör. ürün `20.000`, elinde `10.000` var) kendi payını kilitleyip panoya ilan açar. Başka bir anonim katılımcı **0.6 saniyede** kabul edip ortak olur; sonraki teklifler birleşik havuzdan ortak verilir. **Ortaklar bile açık artırma boyunca birbirini bilmez** — yalnızca kazanırlarsa teslim/sahiplik için karşılıklı açılırlar; kaybederlerse ömür boyu anonim kalıp paylarını çekerler.
* **Özgünlük Doğrulaması:** `https://blitz.devnads.com/api/showcase` üzerinden taranan **1.942 Blitz projesi** arasında *"canlı şeffaf fiyat + anonim teklifçi + anonim ortaklık panosu"* kombinasyonu daha önce yapılmamıştır.
* **Detaylı Hazırlık Paketi:** [01-vizyon-ve-mimari.md](./initium-hazirlik/01-vizyon-ve-mimari.md) · [Kontrat & API](./initium-hazirlik/02-kontrat-ve-api-sozlesmesi.md) · [İş Bölümü, Plan & Video](./initium-hazirlik/03-uc-saatlik-plan-ve-video.md)

---

## 2 Geliştirici & AI Ajan İş Bölümü (Sıfır Merge Conflict)

| Geliştirici | Branch | Yazabileceği Klasörler | Sorumluluk | Başlatıcı Dosya |
| :--- | :--- | :--- | :--- | :--- |
| **Kişi A** | `feat/initium-chain` | `contracts/`, `backend/`, `shared/` | `ShadowAuction.sol` (tekil + ortaklık), 10 Foundry testi, Relayer, 11 API ucu, 4 anonim bot (`demo-war`), gerçek tx hash kaydı | [AGENT_KISI_A_INITIATOR.md](./AGENT_KISI_A_INITIATOR.md) |
| **Kişi B** | `feat/initium-ui` | `web/`, `docs/`, `README.md` | Split-Screen UI, **Anonim Ortaklık Panosu**, "Ortağınla Tanış!" modalı, Explorer gizlilik kanıtı, `?mock=1`, Vercel deploy, ≤90 sn video | [AGENT_KISI_B_INITIATOR.md](./AGENT_KISI_B_INITIATOR.md) |

```bash
git clone https://github.com/Erkandanotesi/Initium.git
cd Initium

# Kişi A:
git checkout feat/initium-chain

# Kişi B:
git checkout feat/initium-ui
```

> **Altın Kural:** `.env` ve private key'ler **asla Git'e eklenmez**; yalnızca [.env.example](./.env.example) repoda tutulur. Kişi B, saat `15:15`'e kadar [shared/mock-auction.json](./shared/mock-auction.json) ile Kişi A'yı beklemeden çalışır.

---

## Monorepo Klasör Yapısı

```text
Initium/
├── README.md                    ← Bu sayfa (16:10 sonrası final Above-the-Fold README'ye güncellenir)
├── .env.example                 ← Ortak çevre değişkeni şablonu (gerçek key'ler hariç)
├── AGENT_KISI_A_INITIATOR.md    ← Kişi A AI ajanı başlatıcısı (feat/initium-chain)
├── AGENT_KISI_B_INITIATOR.md    ← Kişi B AI ajanı başlatıcısı (feat/initium-ui)
├── initium-hazirlik/            ← Vizyon, ShadowAuction + Syndicate şartnamesi, iş bölümü & video
├── contracts/                   ← SADECE Kişi A (ShadowAuction.sol + 10 Foundry testi)
├── backend/                     ← SADECE Kişi A (Relayer + Ortaklık API + 4 anonim bot)
├── shared/                      ← TEK ORTAK KLASÖR (Kişi A yazar, Kişi B okur)
│   ├── deployments.json         ← Verified kontrat ve Relayer adresleri
│   └── mock-auction.json        ← bids + syndicates API sözleşmesi & ?mock=1 replay verisi
├── web/                         ← SADECE Kişi B (Split-screen + Ortaklık Panosu + Explorer kanıtı)
└── docs/                        ← SADECE Kişi B (90 sn video varlıkları, ekran görüntüleri)
```

---

## Takvim & Teslim (`Monad Blitz Kayseri.pdf`)

* **Geliştirme Penceresi:** `13:45 → 15:50` (**Feature Freeze:** `15:50`, **Hard Freeze:** `16:30`)
* **3 Zorunlu Kapı:** Etkinlikte yazılmış repo · Monad Testnet (`10143`) canlı kontrat · Dürüst çalışan iddia
* **Puanlama:** `%80` Jüri (*Execution `%24` · On-chain Fit `%20` · Problem `%16` · Originality `%12` · Presentation `%8`*) + `%20` Topluluk Oyu
* **Teslim:** `blitz.devnads.com` · **≤ 90 sn kayıtlı video** *(`Submission order = demo order`)*
