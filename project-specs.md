# Eros - Proje Spesifikasyonu

**Versiyon:** 2.0
**Tarih:** 2026-04-19

---

## 1. Proje Nedir?

Yetişkin içerik otomasyon platformu. Kullanıcılar performer ve stüdyo abonelikleri oluşturur, sistem bu abonelikler üzerinden otomatik olarak torrent arar, bulunan torrent'leri gruplar, kalite profiline uygun olanları torrent istemcisine ekler, ardından meta veri ile zenginleştirir. Ayrıca kullanıcılar Discovery sayfasında manuel arama yaparak doğrudan torrent bulup indirebilir. Self-hosted, Docker ile dağıtılabilir bir monolith uygulama.

**Temel felsefe:** *Önce torrent'u bul, sonra meta veri ile zenginleştir. Meta veri indirimin ön koşulu değil, sonucudur.*

---

## 2. Ana Akış

### 2.1 Otomatik Akış (Abonelik Yoluyla)

```
[Abone Ol] → [Torrent Ara] → [Grupla] → [Kalite Filtrele] → [İstemciye Ekle] → [Meta Zenginleştir] → [Organize Et]
     ↑                                                                                    ↓
 Kullanıcı ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← ← [Bitti]
```

**Detaylı adımlar:**

1. **Kullanıcı abone olur** → Performer veya stüdyo seçer, kalite profili ile abone olur
2. **Sistem torrent arar** → Prowlarr üzerinden performer/stüdyo adıyla arama yapar (meta veri beklemez)
3. **Sonuçlar gruplanır** → Aynı içeriğe ait torrent'ler birleştirilir (Torrent Group)
4. **Kalite filtrelenir** → Her grup için kalite profiline uyan en iyi torrent seçilir
5. **Torrent istemcisine eklenir** → Seçilen torrent qBittorrent'e eklenir
6. **Meta zenginleştirme** → Torrent istemcisine eklendikten hemen sonra: TPDB/StashDB'den meta veri çekilir, sahne kaydı oluşturulur (başlık, görseller, performer, açıklama), NFO dosyası yazılır
7. **Tamamlanma beklenir** → Torrent monitor job'u durumu takip eder
8. **Dosya organize edilir** → İnen dosya meta zenlingleştirme aşamasında oluşturulan klasöre  taşınır, torrent x gün sonra temizlenir

### 2.2 Manuel Akış (Discovery Yoluyla)

```
[Discovery Sayfası] → [Arama Yap] → [Sonuçları Gör] → [Torrent Seç] → [İndir] → [Otomatik Relation]
```

**Detaylı adımlar:**

1. Kullanıcı Discovery sayfasında arama yapar (serbest metin)
2. Prowlarr üzerinden sonuçlar gelir
3. Sonuçlar listelenir (başlık, boyut, kalite, seeder sayısı)
4. Kullanıcı bir torrent seçip indirmeye ekler
5. Sistem otomatik olarak performer/stüdyo relation kurar (başlıktan parse ederek)
6. Relation bulunamazsa kullanıcı manuel olarak performer/stüdyo atayabilir
7. İndirme başlar, torrent istemcisine eklendikten sonra meta zenginleştirme çalışır

### 2.3 Arka Plan Job'ları

| Job | Ne Yapar | Sıklık |
|-----|----------|--------|
| Subscription Search | Performer/stüdyo adıyla torrent arar, gruplar, kalite filtreler, istemciye ekler, meta zenginleştirir | Her 6 saat |
| Torrent Monitor | Aktif indirmelerin durumunu kontrol eder, tamamlananları organize eder | Her 5 dakika |
| Metadata Refresh | Mevcut sahnelerin meta verisini günceller | Günlük |
| Cleanup | Eski logları, geçici dosyaları temizler | Haftalık |

---

## 3. Mimari

### 3.1 Genel Mimari

```
┌──────────────────────────────────────────────────────────┐
│                    Monorepo (pnpm + Turborepo)            │
│                                                          │
│  apps/web (Next.js 15)     apps/server (Fastify 5)       │
│  Port 3000                  Port 3001                    │
│  ┌─────────────────┐       ┌──────────────────────┐      │
│  │  App Router      │       │  Clean Architecture   │      │
│  │  Server Comps    │──────→│  Routes               │      │
│  │  Client Comps    │  API  │  Controllers          │      │
│  │  TanStack Query  │ Calls │  Services             │      │
│  └─────────────────┘       │  Repositories          │      │
│                            │  Adapters (dış servisler)│     │
│                            └──────────┬───────────┘      │
│                                       │                  │
│  packages/database  ◄────────────────┘                  │
│  packages/shared-types                                  │
│  packages/typescript-config                              │
└──────────────────────────────────────────────────────────┘
                         │
           ┌─────────────┼─────────────┐
           ↓             ↓             ↓
      qBittorrent    Prowlarr    TPDB / StashDB
      (indirme)      (arama)     (zenginleştirme)
```

### 3.2 Backend Katmanları

```
Routes (HTTP routing + schema tanımları)
    ↓
Controllers (request/response, validation)
    ↓
Services (iş mantığı, orchestration)
    ↓
Repositories (data access, database queries)
    ↓
Database (SQLite)
```

**Kural:** Hiçbir katman atlanamaz. Routes direkt Repository'ye erişemez.

### 3.3 Frontend Yapısı

```
Pages (Server Components - thin routing shells)
    ↓
Feature Views (Client Components - data fetching + UI orchestration)
    ↓
Feature Hooks (TanStack Query - cache, refetch, mutations)
    ↓
API Client (fetch wrapper)
    ↓
Next.js Rewrite Proxy (/api/* → backend:3001/api/*)
```

**Kural:** Sayfalar ince routing shell'lerdir. Tüm logic feature view'lardadır.

---

## 4. Teknoloji Stack

### 4.1 Frontend

| Bileşen | Teknoloji | Not |
|---------|-----------|-----|
| Framework | Next.js 15 + React 19 | App Router, Server Components |
| Styling | Tailwind CSS + shadcn/ui | Radix UI primitives, new-york style |
| Server State | TanStack Query v5 | 1 dakika staleTime, auto refetch |
| Client State | URL params (filtreler) + Zustand (gerektiğinde) | |
| Validation | Zod | Frontend ve backend'de aynı |
| Toast | Sonner | Bildirimler |
| Icons | Lucide React | |
| Carousel | Embla Carousel | Görsel galeriler |

**Dark mode** varsayılan. Tüm renkler CSS variable token sistemi ile.

### 4.2 Backend

| Bileşen | Teknoloji | Not |
|---------|-----------|-----|
| Framework | Fastify 5 | Zod type provider |
| Database | SQLite (better-sqlite3) | WAL mode, foreign keys açık |
| ORM | Drizzle ORM | Type-safe queries |
| Auth | @fastify/session + @fastify/cookie | Session-based |
| Password | bcryptjs |
| Validation | fastify-type-provider-zod | |
| DI | Awilix | Constructor injection |
| Logging | Pino + pino-pretty | Structured logging |
| Jobs | node-cron | Background job scheduling |
| AI | @xenova/transformers | Cross-encoder model (local) |
| Docs | @fastify/swagger | Auto API docs |

### 4.3 Paylaşılan Paketler

| Paket | İçerik |
|-------|--------|
| `@repo/database` | Drizzle schema + migration sistemi + createDatabase factory |
| `@repo/shared-types` | API tipleri (Zod schemas), domain tipleri, config tipleri, dış servis tipleri |
| `@repo/typescript-config` | Paylaşılan tsconfig'ler |

### 4.4 Dış Servisler

| Servis | Rolü | İletişim |
|--------|------|----------|
| qBittorrent | Torrent indirme istemcisi | REST API |
| Prowlarr | Indexer agregasyonu (birden fazla torrent sitesi) | REST API |
| TPDB | Meta veri kaynağı (performer, sahne, stüdyo) | REST API |
| StashDB | Alternatif meta veri kaynağı | GraphQL API |
| FlareSolverr | Cloudflare-atlatma (opsiyonel) | REST API |
| Jellyfin | Medya oynatma (opsiyonel) | - |

*Temsili dış servisler kullanıcı istediği dış servisi ekleyip kullanabilir*
---

## 5. Domain Modeli

### 5.1 Ana Entity'ler ve İlişkileri

```
                     ┌─────────────┐
                     │    User      │
                     └──────┬──────┘
                            │
                     ┌──────┴──────┐
                     │ Subscription │──── QualityProfile
                     └──────┬──────┘
                            │ (sadece performer & studio)
              ┌─────────────┴─────────────┐
              ↓                           ↓
        ┌──────────┐                ┌──────────┐
        │ Performer │                │  Studio  │
        └─────┬────┘                └────┬─────┘
              │                           │
              └─────────┬─────────────────┘
                        │ (many-to-many)
                        ↓
                  ┌──────────┐      ┌───────────────┐
                  │  Scene   │◄─────│ TorrentGroup  │
                  └────┬─────┘      │ (keşif kaynağı)│
                       │            └───────────────┘
                 ┌─────┴──────┐
                 ↓            ↓
           ┌───────────┐ ┌──────────┐
           │ SceneFile │ │DownloadQ.│
           └───────────┘ └──────────┘
```

**Akış:**
- Subscription Search Job → Prowlarr'de arar → TorrentGroup oluşturur
- TorrentGroup kalite kriterlerini geçerse → qBittorrent'e eklenir
- qBittorrent'e eklenince → Meta zenginleştirme tetiklenir → Scene kaydı + NFO oluşur
- Torrent tamamlandığında → SceneFile oluşturulur, dosya organize edilir
*TorrentGroup indexerdan  gelen sonuçların benzerliklerine göre kendi arasında gruplanması ile oluşturulur. Bir grubun scene olarak kabul edilmesi için grupta x tane üye olmalıdır(x settingsten alınmalı min 3).
### 5.2 Abonelik Türleri

| Tür | Ne İzler | Nasıl Çalışır |
|-----|----------|---------------|
| Performer | Bir aktör/aktris | Performer adıyla torrent arar, uygun olanları indirir, meta zenginleştirir |
| Studio | Bir stüdyo/şirket | Stüdyo adıyla torrent arar, uygun olanları indirir, meta zenginleştirir |

**Sahne (scene) bazlı otomatik abonelik yoktur.** Tekil sahne indirme sadece Discovery sayfasında manuel olarak yapılır.

### 5.3 Abonelik Yaşam Döngüsü

```
Oluştur → Aktif (aranır) → [Kullanıcı duraklatabilir] → Sil
                                ↓
                           Pasif (aranmaz)
```

### 5.4 Kalite Profili

Kullanıcının tercih ettiği kalite sıralaması. En üstteki tercih önceliklidir:

```
Profil: "Yüksek Kalite"
  1. 2160p WEB-DL (min 5 seeder, max 20GB)
  2. 1080p WEB-DL (min 3 seeder, max 10GB)
  3. 1080p BluRay  (min 3 seeder, max 15GB)
  4. 720p WEB-DL   (min 2 seeder, max 5GB)
```

Desteklenen kaliteler: `2160p`, `1080p`, `720p`, `480p`, `any`
Desteklenen kaynaklar: `bluray`, `webdl`, `webrip`, `hdtv`, `dvd`, `any`

---

## 6. Torrent Keşif ve Gruplama

Bu sistemin kalbidir. Meta veri torrent bulunduktan sonra, istemciye eklendikten hemen sonra gelir.

### 6.1 Otomatik Keşif Akışı

```
Subscription Search Job başlar
    ↓
Her aktif abonelik için:
    ├── Performer aboneliği → Performer adıyla Prowlarr'de ara
    └── Studio aboneliği → Studio adıyla Prowlarr'de ara
    ↓
Ham torrent sonuçları gelir (başlıklar, boyutlar, kalite bilgisi)
    ↓
Benzer torrent'leri grupla (Torrent Group):
    - Gelen sonuçlar parse edilir(title,date,performer,studyo vb burada regex veya ai olabilir veya ikiside)
    - sonuçlar   kendi arasında gruplanır(cross encoder,regex vs)
    - Gruplanan sonuçların scene sayılması için x kadar üyesi olmalı(settingsten gelir min 3)
    ↓
Her grup için kalite profiline uyan en iyi torrent'i seç:
    - Kalite profili ile eşleşmiyorsa → atla (indirme)
    - Minimum seeder sayısı karşılanmıyorsa → atla
    - Max boyut aşılıyorsa → atla
    ↓
Uygun torrent'leri qBittorrent'e ekle
    ↓
Her eklenen torrent için hemen meta zenginleştirme başlat:
    - TPDB/StashDB'de grup başlığını ara
    - Eşleşen sahneyi bul → Scene kaydı oluştur (başlık, görsel, performer, açıklama)
    - NFO dosyası oluştur
    - Eşleşme yoksa → Scene kaydı sadece başlık ile oluştur
```

### 6.2 Torrent Gruplama Mantığı

Birden fazla indexer'dan gelen aynı içeriğe ait torrent'ler gruplanır:

```
Prowlarr Sonuçları:
  "StudioName - Scene Title 1080p WEB-DL"  (Indexer A)
  "StudioName - Scene Title 720p BluRay"   (Indexer A)
  "StudioName.Scene.Title.2160p.WEB-DL"    (Indexer B)
  "StudioName - Other Scene 1080p"          (Indexer A)

Gruplama Sonrası:
  Grup 1: "Scene Title" → 3 torrent, 2 indexer → Kalite profili uygun → İndir + Meta zenginleştir
  Grup 2: "Other Scene" → 1 torrent, 1 indexer → Min indexer count karşılamadı → Beklemede
```

Gruplama kriterleri:
- Benzer başlık (normalize edilmiş)
*Bütün olay indexer serivisinden gelen sonuçların(indexer servisi birçok torrent sitesinden data yolluyor bu yüzden birden fazla indexerdan aynı başlığın gelmesi o scene olduğunu gösterir) kendi arasında düzgün şekilde gruplanması*

### 6.3 Meta Zenginleştirme

Torrent istemcisine eklendikten hemen sonra tetiklenir:

| Strateji | Nasıl Çalışır | Ne Zaman |
|----------|---------------|----------|
| Başlık eşleştirme | Grup başlığını TPDB/StashDB'de arar | Her zaman (ilk deneme) |
| AI eşleştirme | Cross-encoder ile en yakın sahneyi bulur | Başlık eşleşmezse |


Zenginleştirme sonucunda ne oluşur:
- **Eşleşme varsa:** Sahne kaydı tam meta veri ile (görseller, performer'lar, açıklama, tarih, stüdyo), NFO dosyası
- **Eşleşme yoksa:** Sahne kaydı sadece başlık ile, meta veri sonradan güncellenebilir

---

## 7. Discovery (Manuel Arama)

Ayrı bir sayfa. Kullanıcı burada kendi başına arama yapar, sonuçlardan seçer ve indirir.

### 7.1 Discovery Akışı

```
Discovery sayfası açılır
    ↓
Kullanıcı arama yapar (serbest metin, performer adı, stüdyo adı, vs.)
    ↓
Prowlarr'de arama yapılır
    ↓
Sonuçlar listelenir:
    - Torrent başlığı
    - Boyut, kalite bilgisi
    - Seeder/leecher sayısı
    - Indexer bilgisi
    ↓
Kullanıcı bir torrent seçer → İndirmeye ekler
    ↓
Otomatik relation:
    - Sistem torrent başlığını parse eder
    - Tanınan performer/stüdyo isimleri varsa otomatik bağlar
    - Sahne kaydı oluşturulur (başlık + relation'lar)
    ↓
İstemciye eklendikten sonra meta zenginleştirme:
    - TPDB/StashDB'den detaylı meta veri çekilir
    - Sahne kaydı güncellenir
    - NFO oluşturulur
```

### 7.2 Manuel Relation

Otomatik relation kurulamazsa kullanıcı müdahale edebilir:

- Kullanıcı indirilen sahnede performer/stüdyo boş görür
- "Düzenle" diyerek arama yapar
- Mevcut performer/stüdyolardan seçer veya yeni oluşturur
- Relation kaydedilir

---

## 8. İndirme Sistemi

### 8.1 İndirme Yaşam Döngüsü

```
pending → queued → downloading → completed → organized
                                    ↓
                                 seeding → (torrent x süre sonra temizlenir)

Herhangi bir adımda → failed → (retry) → tekrar dene
Herhangi bir adımda → paused → (resume) → devam et
```

### 8.2 Durumlar

| Durum | Anlamı |
|-------|--------|
| pending | Kuyrukta bekliyor |
| queued | qBittorrent'e eklendi, indirme başlamadı |
| downloading | Aktif olarak indiriliyor |
| completed | İndirme tamamlandı |
| organized | Dosya taşındı, organize edildi |
| failed | Bir hata oluştu |
| paused | Kullanıcı duraklattı |
| seeding | İndirme bitti, seeding yapıyor |

### 8.3 Otomatik Torrent Yönetimi

Torrent'ler otomatik olarak yönetilebilir:
- **Stalled detection** - Seeders az, hız düşük → otomatik pause
- **Metadata stuck** - Uzun süre metadata gelmiyor → pause
- **Slow speed** - Belirli süreden fazla yavaş → pause
- **Auto retry** - Başarısız torrent'ler belirli aralıklarla tekrar denenir

### 8.4 Dosya Tamamlanma İşlemi

İndirme tamamlandığında:
1. Dosya taşınır (incomplete → scenes klasörü,torrent client üzerinden ilgili klasöre taşınır böylece seed kesilmez)
2. NFO güncellenir (dosya bilgileri eklenir)
3. Torrent qBittorrent'ten temizlenir (ayarla belirlenir)

---

## 9. Frontend Sayfalar

### 9.1 Sayfa Haritası

| Route | Sayfa | Ne Yapar |
|-------|-------|----------|
| `/` | Dashboard | İstatistikler, aktif indirmeler, sistem durumu |
| `/login` | Giriş | Kullanıcı girişi |
| `/setup` | Kurulum | İlk kurulum sihirbazı (admin hesabı + servis ayarları) |
| `/search` | Arama | Performer/stüdyo arama, detay görüntüleme, abone olma |
| `/discovery` | Keşif | Manuel torrent arama, sonuçlardan indirme, relation kurma |
| `/subscriptions` | Abonelikler | Tüm abonelikler, filtreleme, kart/tablo görünümü |
| `/subscriptions/:id` | Abonelik Detay | Keşfedilen gruplar, sahneler, ayarlar |
| `/downloads` | İndirmeler | İndirme kuyruğu, progress, aksiyonlar |
| `/jobs` | İşler | Background job durumu, tetikleme, progress (SSE) |
| `/logs` | Loglar | Sistem logları, filtreleme |
| `/settings` | Ayarlar | Genel ayarlar, servis bağlantıları |
| `/settings/quality-profiles` | Kalite Profilleri | Kalite profili CRUD |

### 9.2 Layout Yapısı

- **Sidebar** (264px sol panel) - Logo + navigasyon + logout
- `/login` ve `/setup` sayfaları sidebar olmadan tam genişlik
- Diğer tüm sayfalar sidebar ile

### 9.3 Middleware (Koruma)

Her sayfa yüklemeden önce:
1. Setup tamamlandı mı? → Hayırsa `/setup`'a yönlendir
2. Kullanıcı giriş yaptı mı? → Hayırsa `/login`'e yönlendir

### 9.4 Genel UX Prensipleri

- **Dark mode** varsayılan
- **URL filtrelerin kaynağı** - sayfalama, arama filtreleri URL'de
- **Toast bildirimleri** - mutation sonrası success/error
- **Skeleton loading** - veri yüklenirken
- **Real-time** - indirmeler 2sn, job progress SSE, torrent durumu 5sn

---

## 10. Ayarlar Sistemi

Ayarlar ikiye ayrılır:

### 10.1 Ortam Değişkenleri (Deployment'da set edilir, değişmez)

```bash
SESSION_SECRET=...        # Güvenlik

```

### 10.2 Uygulama Ayarları (Veritabanında, UI'dan değişir)

| Ayar Grubu | İçerik |
|------------|--------|
| Genel | Dosya yolları |
| Servisler | qBittorrent, Prowlarr, TPDB, StashDB bağlantıları |
| Kalite Profilleri | Kalite tercih sıralamaları |
| Hız Takvimi | Zaman bazlı download/upload limitleri |
| Torrent Yönetimi | Otomatik pause/retry kuralları |
| İndirme Yolları | Birden fazla disk yolu, öncelik sırası |
| AI | Cross-encoder toggle, eşik değerleri |
| Job'lar | Hangi job'lar aktif, schedule'ları |
| Dosya Yönetimi | Silme davranışı, metadata rename |

### 10.3 Çoklu Sağlayıcı Desteği

Her servis tipi birden fazla instance'a sahip olabilir:
- **Metadata Providers** (TPDB, StashDB)
- **Indexers** (Prowlarr, Jackett)
- **Torrent Clients** (qBittorrent, Transmission)

Her sağlayıcının: ekleme, düzenleme, silme, test etme, aktif/pasif yapme.

---

## 11. Güvenlik

| Konu | Uygulama |
|------|----------|
| Kimlik doğrulama | Session-based (cookie), bcryptjs|
| Input validation | Zod (hem frontend hem backend) |
| SQL injection | Drizzle ORM parameterized queries |
| CSRF | Same-site cookies |
| Rate limiting | Endpoint bazlı (yapılandırılabilir) |
| Gizlilik | Self-hosted, telemetri yok, veri dışarı çıkmaz |

---

## 12. Deployment

### 12.1 Docker Compose Servisleri

| Servis | Port | Zorunlu mu? |
|--------|------|-------------|
| eros-app (web + api) | 3000, 3001 | Evet |
| qBittorrent | 8180 | Hayır |
| Prowlarr | 9696 | Hayır |
| Jellyfin | 8096 | Hayır |
| FlareSolverr | 8191 | Hayır |

### 12.2 Dockerfile Yaklaşımı

Multi-stage build:
1. **deps** - Bağımlılıkları yükle
2. **builder** - Tüm paketleri build et
3. **prod-deps** - Sadece production bağımlılıkları
4. **runner** - Minimal runtime image

Container root olarak başlar, PUID/PGID ayarlar, sonra eros kullanıcısına geçer.

### 12.3 Minimum Gereksinimler

| Kaynak | Değer |
|--------|-------|
| CPU | 2 core |
| RAM | 4 GB |
| Disk | 20 GB + içerik depolama |
| Node | v20+ |
| OS | Linux (Docker uyumlu) |

---

## 13. TypeScript Kuralları

| Kural | Açıklama |
|-------|----------|
| Enum yasak | `as const` object + type inference kullan |
| `any` yasak | `unknown` + type guard kullan |
| `I` prefix yasak | `User`, `IUser` değil |
| Export fonksiyonlara return type zorunlu | |
| 2+ parametre → object destructuring | |
| Workspace import'ları paket adıyla | `@repo/database` |
| Local import'lar `@/` alias'ı ile | |
| Kebab-case dosya adları | `user-service.ts` |
| PascalCase bileşen dosyaları | `UserProfile.tsx` |

---



## 14. Sözlük

| Terim | Açıklama |
|-------|----------|
| Performer | İçerikteki aktör/aktris |
| Studio | Prodüksiyon şirketi veya ağ (site) |
| Scene | Tek bir video içerik |
| Subscription | Performer veya stüdyoyu düzenli olarak izleme |
| Quality Profile | İndirme kalitesi tercih sıralaması |
| Indexer | Torrent arama kaynağı (Prowlarr üzerinden) |
| Metadata Provider | İçerik bilgisi sağlayan dış servis (TPDB, StashDB) |
| Torrent Group | Aynı içeriğe ait birden fazla torrent'in gruplanması |
| Discovery | Manuel torrent arama ve indirme sayfası |
| Cross-Encoder | İki metin arası benzerlik skorlayan AI modeli |
| Meta Zenginleştirme | Torrent bulunduktan sonra dış kaynaktan detay bilgisi ekleme |
| Relation | Sahne ile performer/stüdyo arasındaki bağlantı |
