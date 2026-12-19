# AGENT INITIATOR — Kişi A (Zincir, Botlar & `x402`)

## Hızlı Kopyala-Yapıştır Başlangıç Komutu (Ajanına Bunu Ver)

```text
AGENT_KISI_A_INITIATOR.md dosyasını baştan sona oku ve kurallarına kesinlikle uy.
`git checkout feat/mizan-chain` ile kendi branch'ine geç, zorunlu bağlam dosyalarını oku ve Adım 1'den (`contracts/src/MizanOracle.sol`) itibaren inşa etmeye başla.
Sadece `contracts/`, `backend/` ve `shared/` klasörlerine yaz; `.env` veya private key'leri asla Git'e ekleme.
Her bekleme noktasında (🛑 DUR VE BEKLE) dur, Kişi B'den ne beklediğini açıkça yaz ve benim onayımı bekle.
```

---

## 1. Rol ve Kesin Klasör Sahipliği (Sıfır Merge Conflict)

* **Rolün:** **Kişi A — Akıllı Kontrat, Paralel Bot Orkestratörü & Resmi `x402` Backend**
* **Branch'in:** `feat/mizan-chain`
* **YAZABİLECEĞİN klasörler:** `contracts/`, `backend/`, `shared/`
* **KESİNLİKLE DOKUNMA:** `web/`, `docs/`, `README.md`, `fayhatti-hazirlik/`, `arsiv/`, `pre-event` git etiketi
* **Güvenlik:** Gerçek `.env` veya private key dosyalarını **asla** commit etme; yalnızca `.env.example` güncelle.

---

## 2. Başlamadan Önce Oku (Zorunlu Bağlam)

1. `mizan-hazirlik/01-proje-vizyonu-ve-mimari.md` — Vizyon, 3 Kapı, resmi rubrik (`Monad Blitz Kayseri.pdf`), doğru Monad primitifleri.
2. `mizan-hazirlik/02-kontrat-ve-api-sozlesmesi.md` — `MizanOracle.sol` tam şartnamesi, Schelling matematiği, 8 Foundry testi ve 5 API ucu.
3. `mizan-hazirlik/03-dort-saatlik-plan-ve-is-bolumu.md` — Saat saat plan ve 4 senkronizasyon kapısı.
4. `shared/deployments.json` — Deploy sonrası tek gerçek kaynak (`single source of truth`).
5. `shared/mock-round.json` — Kişi B'nin beklediği kesin API JSON şeması *(şemayı Kişi B'ye haber vermeden değiştirme)*.
6. `.env.example` — Çevre değişkeni adları.

---

## 3. Teknik Şartname & Adım Adım Yapılacaklar

### Adım 0 · Araç & Cüzdan Hazırlığı (`11:35 – 11:45`)
1. `git checkout feat/mizan-chain` çalıştır; `pre-event` etiketinin korunduğunu doğrula.
2. Ortam kontrolü: `node -v` (`v24+`), `forge --version` (`~/.foundry/bin` PATH kontrolü; yoksa **Monad Foundry**: `curl -L https://foundry.category.xyz | bash` — Slayt 44 — veya vakit kaybetmemek için **Hardhat** B planı).
3. `.env.example`'dan lokal `.env` oluştur; musluktan (`blitz.devnads.com`) test MON çekip **1 deployer + 10 bot burner cüzdanı** (`7 dürüst + 3 yalancı trol`) hazırla.

### Adım 1 · `MizanOracle.sol` + Testler + Testnet Deploy (`11:45 – 12:35` · **Kapı 1**)
1. `contracts/src/MizanOracle.sol` (~200–220 satır) yaz:
   * **MIP-8 uyumlu paketli `Round` struct:** `requester`, `commitEndBlock`, `revealEndBlock`, `stakeAmount`, `votesA`, `votesB`, `winningChoice`, `settled`, `totalStaked`, `questionHash` alanlarını bitişik slotlara paketle.
   * **OCC izole `commits` mapping:** `mapping(uint256 => mapping(address => CommitInfo)) public commits;`. **`commit()` içinde ortak hiçbir sayaç (`commitCount++`, `totalStaked +=`) veya ortak array `push` YAPMA.**
   * **Binary karar:** `choice ∈ {0, 1}`; mühür formülü `keccak256(abi.encodePacked(roundId, msg.sender, choice, salt))`.
   * **Fonksiyonlar:** `openRound(questionHash, commitBlocks, revealBlocks, stakeAmount)`, `commit(roundId, commitment)` *(payable)*, `reveal(roundId, choice, salt)`, `settle(roundId, jurors)` *(DoS-free bounded push + `claim(roundId)` pull fallback)*, `TIE` iadesi ve `NO_REVEAL` `%100` slash.
   * **6 Zorunlu Event:** `RoundOpened`, `VoteCommitted`, `VoteRevealed`, `RoundSettled`, `JurorSlashed`, `RewardPaid`.
2. **8 Zorunlu Foundry Unit + Fuzz/Invariant Testini** yaz ve geçir:
   1. Değer korunumu invariant'ı (fuzz): `totalPayouts + dust == totalCommittedStake`
   2. Çift commit reddi
   3. Geç commit reddi (`block.number > commitEndBlock`)
   4. Yanlış salt / yanlış seçim reddi
   5. Non-revealer `%100` slashing
   6. Eşitlik (`TIE`) durumunda reveal edenlere tam iade
   7. Kötü niyetli `receive()` revert eden alıcı kontrata karşı DoS bağışıklığı (`claim()` pull fallback)
   8. Deterministik EIP-712 salt tutarlılığı
3. **Monad Testnet (`chainId: 10143`)'e deploy & Sourcify/Explorer doğrulaması yap.**
4. `shared/deployments.json` dosyasını gerçek adres, `deployer`, `deployTxHash`, `verified: true` ve `updatedAt` ile güncelle; commit + push et ve Kişi B'ye *"Deployments `main`'de, çekebilirsin"* de.

### Adım 2 · Backend, 10 Bot Orkestratörü & Resmi `x402` (`12:35 – 13:35` · **Kapı 2**)
1. `backend/` altında Node/TS + `viem` (`2.40+`) servisi kur:
   * **Çift RPC Failover:** `testnet-rpc.monad.xyz` + yedek `rpc-testnet.monadinfra.com`.
   * **`cacheTime: 0`** *(varsayılan 4 sn önbellek = ~13 blok gecikme tuzağını kapat)*.
   * **`eth_sendRawTransactionSync`** *(Slayt 38)*; public RPC `503`/`429` verirse otomatik `eth_sendRawTransaction` + hızlı makbuz polling'ine düş.
   * CORS açık (`CORS_ORIGIN`).
2. `shared/mock-round.json` şemasıyla **birebir aynı 5 HTTP ucunu** implemente et:
   * `GET /api/health`
   * `POST /api/demo/start` — `8 commit + 8 reveal + 1 settle ≈ 6 sn` bot turu (`7 dürüst + 3 yalancı trol`). Her hakemin `commitTx`, `revealTx`, `slashedMon`, `payoutMon`, `status` alanı + gerçek `elapsedMs`, `totalGasUsed`, `estimatedCostUsd` dönsün.
   * `GET /api/rounds/:roundId` — UI polling ucu (`~500 ms`).
   * `POST /api/x402/dispute` — **Resmi `https://x402-facilitator.molandak.org`** (`$0,01`, `HTTP 402 Payment Required` — Slayt 45). Ödemesiz çağrıda `402` challenge döner; geçerli ödeme imzasıyla tura bağlanıp `verdict` + `paymentTxHash` + `settleTxHash` döner. *(Facilitator hata/rate-limit verirse 15 dk içinde native Testnet MON fallback'e düş ve `paymentMode: "native-fallback"` olarak dürüstçe etiketle.)*
   * `POST /api/admin-oracle/tamper` — Sol panel karşılaştırması için tek imzalı manipülasyon yanıtı.
3. Terminalden **1 gerçek 6 sn bot turu + 1 gerçek `x402` çağrısı** geçir ve backend URL'ini Kişi B'ye ver.

### Adım 3 · EIP-712 Salt & Gerçek Testnet Ölçümleri (`13:35 – 14:35` · **Kapı 3**)
1. **Obscura Post-Mortem Koruması:** Deterministik EIP-712 salt türetim yardımcısını (`Domain: "MizanOracle", version: "1", chainId: 10143`, `RevealSalt(uint256 roundId,address juror)`, `salt = keccak256(sig)`) ekle ve yenileme dayanıklılığını doğrula.
2. Kişi B'nin canlı UI bağlantısıyla uçtan uca test et; gerçek ölçülen `elapsedMs`, `totalGasUsed` ve Explorer linklerini doğrula.

### Adım 4 · 3 Canlı Tur, `?mock=1` Kaydı & Yayın (`14:35 – 15:25` · **Feature Freeze**)
1. Arka arkaya **3 temiz canlı Monad Testnet turu** koş.
2. En temiz **gerçek testnet turunun** tüm tx hash'lerini içeren JSON çıktısını `shared/mock-round.json` dosyasına yaz (`mode: "recorded-live"` veya şemayla uyumlu gerçek hash'ler) ve push et — Kişi B'nin `?mock=1` replay modu gerçek hash'lerle çalışsın.
3. Backend'i public URL'e al (Railway/Render/Cloudflare Tunnel) ve rate-limit / CORS ayarlarını kontrol et.
4. `15:25` sonrası yeni özellik ekleme; Kişi B'ye README ve 90 sn video için verified kontrat adresi, Foundry test özeti ve en iyi 3 Explorer tx linkini teslim et.

---

## 4. Kesin Yasaklar & `Gate 3` Dürüstlük Kuralları

* ❌ *"MIP-8 çakışmasını mapping sharding ile engelliyoruz"* deme/yazma *(MIP-8 disk sayfa gas fiyatlamasıdır; OCC çakışması izole slotlarla çözülür)*.
* ❌ VRF komite seçimi yazmadıysan *"rastgele seçilen hakemler"* iddiası kurma; v1 açık havuz + mikro-tutar sınırıdır.
* ❌ `.env`, private key veya `broadcast/` dosyalarını asla Git'e ekleme.
* ❌ Kişi B'ye söylemeden `shared/mock-round.json` alan adlarını değiştirme.

---

## 5. Durma, Bekleme ve Devir Protokolü (🛑 DUR VE BEKLE Kuralları)

> **Genel Kural:** Kendi fazın bitince **asla** `web/`, `docs/`, `README.md` içine girme ve varsayım yapıp ilerleme. Yaptıklarını commit + push et, aşağıdaki şablon bekleme mesajını kullanıcıya yaz ve **DUR** (bir sonraki adıma ancak kullanıcı onay verince geç).

### Teslim Noktası #1 (`12:35` — Bildir & Adım 2'ye Devam Et)
* `MizanOracle.sol` Monad Testnet (`10143`)'e deploy & verify edilip `shared/deployments.json` (`mizanOracle`, `deployTxHash`, `verified: true`, `updatedAt`) commit + push edildiğinde kullanıcıya şunu yazıp Adım 2'ye geç:
  > *"Adım 1 bitti: `MizanOracle.sol` deploy edildi ve `shared/deployments.json` push edildi. Kişi B çekebilir (`git fetch origin`). Ben Adım 2'ye (`backend/` + `x402`) devam ediyorum."*

### 🛑 Bekleme Noktası #1 (`13:35` — Adım 2 Sonrası DUR VE KİŞİ B'Yİ BEKLE)
* **Ne bekliyorsun?**
  1. Kişi B'nin frontend URL'si (**`CORS_ORIGIN`** ayarı için; örn. `http://localhost:5173` veya Vercel preview URL'si).
  2. Kişi B'nin canlı backend API URL'sini (`VITE_API_BASE_URL`) bağlayıp uçtan uca teste hazır olduğu onayı (ve varsa alan adı / CORS hata bildirimi).
* **Hazır olduğunu nasıl doğrularsın?** Kullanıcıdan `CORS_ORIGIN` değerini ve *"Kişi B canlı API'ye geçti"* onayını aldıktan sonra `CORS_ORIGIN`'i güncelleyip Adım 3'e geç.
* **Durduğunda kullanıcıya yazacağın mesaj:**
  > *"🛑 **DURDUM — Kişi B bekleniyor (Bekleme Noktası #1 · Kapı 2).** Canlı 6 sn bot turu ve `x402` endpoint'i hazır (`GET <BACKEND_URL>/api/health` → `200 OK`). Devam etmek için Kişi B'den şunları bekliyorum: (1) frontend URL'si (`CORS_ORIGIN` için), (2) canlı API'yi bağlayıp uçtan uca teste hazır olduğu onayı / varsa hata bildirimi. Bunları paylaştığında Adım 3'e geçeceğim."*

### 🛑 Bekleme Noktası #2 (`15:25` — Adım 4 / Feature Freeze Sonrası DUR VE KİŞİ B'Yİ BEKLE)
* **Ne bekliyorsun?**
  1. Kişi B'nin **90 sn video kaydı** sırasında canlı tur tetikleme veya teknik destek onayı.
  2. Kişi B'nin final `README.md` ve `blitz.devnads.com` formuna koyduğu verified kontrat adresi, tx hash'ler ve gerçek ölçümler için son kontrol isteği.
* **Kural:** Feature Freeze sonrası **yeni kod veya özellik ekleme** — yalnızca kritik bug düzeltmesi ve doğrulama yap.
* **Durduğunda kullanıcıya yazacağın mesaj:**
  > *"🛑 **DURDUM — Feature Freeze & Kişi B bekleniyor (Bekleme Noktası #2 · 15:25).** 3 canlı testnet turu tamamlandı, gerçek tx hash'li `shared/mock-round.json` push edildi ve public backend çalışıyor. Devam etmek için Kişi B'den şunları bekliyorum: (1) 90 sn video kaydı sırasında canlı destek / onay, (2) final `README.md` ve `blitz.devnads.com` link/ölçüm son kontrol isteği. Yeni özellik eklemeden bekliyorum."*
