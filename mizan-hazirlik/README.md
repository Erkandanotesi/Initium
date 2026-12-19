# Mizan — Monad Blitz Kayseri v2 Hazırlık Paketi

> **Etkinlik:** Monad Blitz Kayseri v2 · 19 Aralık 2026 (`3 Kapı (Gates) + %80 Jüri + %20 Topluluk`)  
> **Format:** **90 saniyelik kayıtlı ekran videosu** *(canlı sahne sunumu yok)* · **Teslim Kilidi (`Submission freeze`):** `16:30` · *(`Submission order = demo order`)*  
> **Ekip:** 2 Geliştirici (Kişi A: Kontrat, Botlar & x402 · Kişi B: Arayüz, Kanıt Paneli & 90 sn Video) *(tek kişi + AI akışı da dahildir)*  
> **Altın Kural (`built_at_event`):** Bu klasör **yalnızca planlama, mimari şartname, veri sözleşmesi, iş bölümü ve video/jüri dokümantasyonu** içerir. Ürün veya akıllı kontrat kodu **bu pakete dahil edilmemiştir** ve etkinlik saatinde yazılacaktır.

---

## Proje Tek Cümlede Nedir?

**Mizan**, herhangi bir dApp veya AI ajanının `$0,01` (`x402`) ödeyerek bir anlaşmazlık açtığı; hakemlerin **6 saniyede** (`~20 Monad bloğu`) mühürlü oy verdiği, çoğunlukla (Schelling noktasıyla) aynı kararı verenlerin kazandığı ve yalan söyleyenlerin teminatının **anında zincir üstünde kesilip doğrulara dağıtıldığı** trustless mikro-hakem protokolüdür.

---

## Klasör Haritası

| Sıra | Dosya | İçerik | Kim Okumalı? |
| :--- | :--- | :--- | :--- |
| 1 | [README.md](./README.md) | Özet, resmi rubrik puanı (`89.5 vs 67.0`), klasör haritası ve 10 dk kodlama öncesi kontrol listesi | İki kişi birlikte |
| 2 | [01-proje-vizyonu-ve-mimari.md](./01-proje-vizyonu-ve-mimari.md) | 1.942 küresel + 333 TR proje boşluğu, resmi 3 Kapı & 6 kriter uyumu, doğru Monad primitifleri (`OCC` + `MIP-8` + `Sync` + `x402`), mimari şema ve dürüst v1 sınırları | İki kişi birlikte |
| 3 | [02-kontrat-ve-api-sozlesmesi.md](./02-kontrat-ve-api-sozlesmesi.md) | `MizanOracle.sol` şartnamesi (~200–220 satır, kodsuz), Schelling matematiği, 8 zorunlu Foundry testi, ikili süre modu ve 5 backend API ucu + `x402` akışı | Kişi A & Kişi B |
| 4 | [03-dort-saatlik-plan-ve-is-bolumu.md](./03-dort-saatlik-plan-ve-is-bolumu.md) | `11:25–15:25` saat saat 4 saatlik inşa planı, çakışmasız klasör sahipliği, Solo + AI adaptasyonu, 4 senkronizasyon kapısı ve Git hijyeni | İki kişi birlikte |
| 5 | [04-90sn-video-ve-juri-rehberi.md](./04-90sn-video-ve-juri-rehberi.md) | Saniye saniye 90 sn video senaryosu, yasak/altın kelimeler, README ilk ekran şablonu, 8 sert jüri sorusu ve `16:00–16:30` teslim kontrol listesi | İki kişi (özellikle video & README) |

---

## Resmi Rubrik Karşılaştırması (`Monad Blitz Kayseri.pdf` · Slayt 14–15)

| Kriter (Ağırlık) | **Mizan** | **FayHattı** | Kısa Gerekçe |
| :--- | :---: | :---: | :--- |
| **Execution (`24%`)** *(1. tiebreaker)* | **21.0 / 24** (`4.5/5`) | 15.0 / 24 (`3.5/5`) | Tek temiz kontrat (~200–220 satır) + 10 bot turu + gerçek `x402`; 4 saatte patlamadan biter |
| **On-chain necessity / Monad fit (`20%`)** *(2. tiebreaker)* | **20.0 / 20** (`5.0/5`) | 12.5 / 20 (`3.5/5`) | Zincir ödeme aracı değil doğruluk motorudur (commit-reveal + trustless slashing) |
| **Community vote (`20%`)** | **~17.5 / 20** | ~13.5 / 20 | 90 sn videoda *"manipüle admin vs 3 trolün MON'u 6 sn'de kesildi"* sahnesi akılda kalır |
| **Problem & promise (`16%`)** | **12.0 / 16** (`4.0/5`) | 14.0 / 16 (`4.5/5`) | AI ajanları (`Monad API Hub`), escrow (*MONOSFER*) ve tahmin piyasaları (*FlyNads/Tribün*) |
| **Originality (`12%`)** | **12.0 / 12** (`5.0/5`) | 6.0 / 12 (`3.0/5`) | 1.942 projede **0 çakışma**; FayHattı *Demonstra* (#1 Antalya) + *HotSlot* (#3 Ankara) ile komşu |
| **Presentation (`8%`)** | **7.0 / 8** (`4.5/5`) | 6.0 / 8 (`4.0/5`) | 90 sn'lik tek videoya net şok + canlı tx + ölçüm + dürüst sınırlar rahatça sığar |
| **TOPLAM** | **89.5 / 100** | 67.0 / 100 | **On-chain necessity + Originality + Community** üçlüsünde açık ara önde |

> **Önemli Kural Notu (`Slayt 11 & 13`):** Kayseri v2'de canlı sahne sunumu yerine **90 saniyelik kayıtlı demo videosu** izlenecek. Bu nedenle 75 kişilik canlı sahne QR altyapısı **zorunlu v1 kapsamından çıkarılmıştır** (vakit kalırsa bonus `/arena` sekmesi olarak eklenir); tüm efor çalışan ürüne ve kusursuz 90 saniyelik videoya ayrılır.

---

## Kodlamaya Başlamadan Önce 10 Dakikalık Kontrol Listesi

Bu aşamada **sıfır ürün kodu** yazarak yalnızca ortam ve servis doğrulamalarını tamamlayın:

- [ ] `node` (`v24.14.0` doğrulandı) ve `npm` (`11.9.0` doğrulandı) her iki bilgisayarda hazır.
- [ ] Foundry (`forge`, `cast`) kurulu mu kontrol edin (`~/.foundry/bin` PATH kontrolü; yoksa **Monad Foundry** kurulumu `curl -L https://foundry.category.xyz | bash` *(Slayt 44)* veya vakit kaybetmemek için **Hardhat** B planı).
- [ ] `https://x402-facilitator.molandak.org` canlı mı doğrulayın *(`HTTP 200 Hello from x402-facilitator-local!` doğrulandı)*.
- [ ] Monad Testnet (`chainId: 10143`) için **2 ayrı RPC ucu** hazırlayın: `testnet-rpc.monad.xyz` + yedek `rpc-testnet.monadinfra.com`.
- [ ] Musluktan (faucet / `blitz.devnads.com`) test MON çekip **1 deployer + 10 bot cüzdanı** (`7 dürüst + 3 yalancı trol`) planını hazırlayın.
- [ ] Git hijyeni: `pre-event` etiketini koruyun, `.env` dosyasını asla repoya eklemeyin.
