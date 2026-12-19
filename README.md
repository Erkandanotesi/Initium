# Monad Blitz Kayseri v2 (19 Aralık 2026) — **Mizan**

> **Durum (`built_at_event` şeffaflığı):** Bu depo şu an **etkinlik öncesi araştırma arşivi, mimari planlama, sözleşme şemaları ve iki geliştirici için AI ajan başlatıcılarını** içerir (`pre-event` git etiketi `7ca03a1` korunmuştur). Tüm akıllı kontrat, backend ve arayüz kodları etkinlik saatinde kendi branch'lerinde (`feat/mizan-chain` ve `feat/mizan-ui`) eklenecektir.

---

## Aktif Proje: **Mizan** — 6 Saniyelik Schelling Noktası Mikro-Hakem Protokolü (Oyun Teorisi + `x402`)

**Mizan**, herhangi bir dApp veya AI ajanının `$0,01` (`x402`) ödeyerek bir anlaşmazlık açtığı; hakemlerin **6 saniyede** (`~20 Monad bloğu`) mühürlü oy verdiği, çoğunlukla (Schelling noktasıyla) aynı kararı verenlerin kazandığı ve yalan söyleyenlerin teminatının **anında zincir üstünde kesilip doğrulara dağıtıldığı** trustless mikro-hakem protokolüdür.

* **Rubrik Özeti (`Monad Blitz Kayseri.pdf` · Slayt 14):** 3 Kapı + `%80` Jüri + `%20` Topluluk · **90 sn kayıtlı video** · Hard Freeze **`16:30`** *(`Submission order = demo order`)*
* **Detaylı Hazırlık Paketi:** [mizan-hazirlik/README.md](./mizan-hazirlik/README.md)

---

## 2 Geliştirici & AI Ajan Hızlı Başlangıç

Depoyu klonladıktan sonra her geliştirici **kendi branch'ine geçip** ilgili başlatıcı dosyayı kendi AI ajanına verir:

| Geliştirici | Branch | Yazabileceği Klasörler | AI Ajan Başlatıcı Dosyası |
| :--- | :--- | :--- | :--- |
| **Kişi A** *(Zincir, Botlar & `x402`)* | `feat/mizan-chain` | `contracts/`, `backend/`, `shared/` | [AGENT_KISI_A_INITIATOR.md](./AGENT_KISI_A_INITIATOR.md) |
| **Kişi B** *(Arayüz, Kanıt Paneli & 90 sn Video)* | `feat/mizan-ui` | `web/`, `docs/`, `README.md` | [AGENT_KISI_B_INITIATOR.md](./AGENT_KISI_B_INITIATOR.md) |

```bash
git clone https://github.com/Erkandanotesi/monad-hackathon-2026.git
cd monad-hackathon-2026

# Kişi A:
git checkout feat/mizan-chain

# Kişi B:
git checkout feat/mizan-ui
```

> **Altın Kural:** `.env` ve private key'ler **asla Git'e eklenmez**; yalnızca [.env.example](./.env.example) şablonu repoda tutulur. Kişi B, saat `13:35`'e kadar [shared/mock-round.json](./shared/mock-round.json) ile Kişi A'yı beklemeden çalışır.

---

## Monorepo Klasör Yapısı

```text
monad-hackathon-2026/
├── README.md                    ← Bu sayfa (15:50 sonrası ürün Above-the-Fold README'sine güncellenir)
├── .env.example                 ← Ortak çevre değişkeni şablonu (gerçek key'ler hariç)
├── .gitignore                   ← .env, private key, Foundry & Node koruması
├── AGENT_KISI_A_INITIATOR.md    ← Kişi A'nın AI ajanı için başlatıcı talimat
├── AGENT_KISI_B_INITIATOR.md    ← Kişi B'nin AI ajanı için başlatıcı talimat
├── contracts/                   ← SADECE Kişi A (MizanOracle.sol + Foundry testleri)
├── backend/                     ← SADECE Kişi A (10 bot orkestratörü + x402 API + dual RPC)
├── shared/                      ← TEK ORTAK KLASÖR (Kişi A yazar, Kişi B okur)
│   ├── deployments.json         ← Deploy edilen Verified kontrat adresleri
│   └── mock-round.json          ← API veri sözleşmesi & ?mock=1 replay verisi
├── web/                         ← SADECE Kişi B (Split-screen UI + x402 konsol + ?mock=1)
├── docs/                        ← SADECE Kişi B (90 sn video varlıkları, GIF, ekran görüntüleri)
├── mizan-hazirlik/              ← Aktif Mizan planlama, şartname, iş bölümü & video rehberi
├── fayhatti-hazirlik/           ← Önceki aday proje (FayHattı) referans dokümanları
├── arsiv/                       ← 333 projelik Türkiye Monad Blitz araştırma arşivi
└── Monad Blitz Kayseri.pdf      ← Resmi etkinlik & puanlama sunumu
```
