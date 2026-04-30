'use client'
import { useState, useEffect, useRef } from 'react'
import { useSettings, useUpdateSettings } from '@/hooks/use-settings'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { Settings2, Type, Brain, Sparkles, Globe, HelpCircle, ChevronDown, ChevronUp } from 'lucide-react'

type MatchingMethod = 'text' | 'embedding' | 'llm'
type LlmProvider = 'ollama' | 'openai' | 'gemini'

interface MatchingFormData {
  matchingMethod: MatchingMethod
  textSimilarityThreshold: number
  embeddingSimilarityThreshold: number
  embeddingModel: string
  torrentGroupMinMembers: number
  prowlarrSearchLimit: number
  llmProvider: LlmProvider
  llmModel: string
  llmEndpoint: string
  llmApiKey: string
}

const DEFAULTS: MatchingFormData = {
  matchingMethod: 'embedding',
  textSimilarityThreshold: 0.40,
  embeddingSimilarityThreshold: 0.55,
  embeddingModel: 'Xenova/all-MiniLM-L6-v2',
  torrentGroupMinMembers: 2,
  prowlarrSearchLimit: 0,
  llmProvider: 'ollama',
  llmModel: 'llama3.2',
  llmEndpoint: '',
  llmApiKey: '',
}

const EMBEDDING_MODELS = [
  { value: 'Xenova/all-MiniLM-L6-v2', label: 'MiniLM-L6 (22MB)', desc: 'Hızlı, genel amaçlı' },
  { value: 'Xenova/bge-small-en-v1.5', label: 'BGE Small (67MB)', desc: 'Hızlı, kaliteli' },
  { value: 'Xenova/gte-small', label: 'GTE Small (67MB)', desc: 'Hızlı, genel amaçlı' },
  { value: 'Xenova/all-mpnet-base-v2', label: 'MPNet Base (418MB)', desc: 'Yüksek kalite, yavaş' },
]
const ENDPOINT_DEFAULTS: Record<string, string> = {
  ollama: 'http://localhost:11434',
  openai: 'https://api.openai.com/v1/chat/completions',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/models',
}

const MODEL_DEFAULTS: Record<string, string> = {
  ollama: 'llama3.2',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.0-flash',
}

function parseNum(value: unknown, fallback: number): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string') {
    const n = Number(value)
    return isNaN(n) ? fallback : n
  }
  return fallback
}

const METHOD_CARDS = [
  {
    value: 'text' as const,
    icon: Type,
    title: 'Metin Tabanlı',
    description: 'Jaccard benzerliği ile gruplama. AI gerekmez.',
  },
  {
    value: 'embedding' as const,
    icon: Brain,
    title: 'Semantic',
    description: 'Embedding ile akıllı gruplama. Daha doğru sonuçlar.',
  },
  {
    value: 'llm' as const,
    icon: Sparkles,
    title: 'LLM Seçimi',
    description: 'AI ile en iyi torrenti seçer. Gruplama yapılmaz.',
  },
] as const

export function MatchingTab(): JSX.Element {
  const { data, isLoading } = useSettings()
  const updateSettings = useUpdateSettings()
  const [saving, setSaving] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [formData, setFormData] = useState<MatchingFormData>(DEFAULTS)
  const initialized = useRef(false)

  useEffect(() => {
    if (!data?.data || initialized.current) return
    initialized.current = true
    const d = data.data
    const matchingMethod = (d.matchingMethod as MatchingMethod) || DEFAULTS.matchingMethod
    setFormData({
      matchingMethod,
      textSimilarityThreshold: parseNum(d.textSimilarityThreshold, DEFAULTS.textSimilarityThreshold),
      embeddingSimilarityThreshold: parseNum(d.embeddingSimilarityThreshold, DEFAULTS.embeddingSimilarityThreshold),
      embeddingModel: (d.embeddingModel as string) || DEFAULTS.embeddingModel,
      torrentGroupMinMembers: parseNum(d.torrentGroupMinMembers, DEFAULTS.torrentGroupMinMembers),
      prowlarrSearchLimit: parseNum(d.prowlarrSearchLimit, DEFAULTS.prowlarrSearchLimit),
      llmProvider: (d.llmProvider as LlmProvider) || DEFAULTS.llmProvider,
      llmModel: (d.llmLocalModel as string) || MODEL_DEFAULTS[(d.llmProvider as string) || 'ollama'] || DEFAULTS.llmModel,
      llmEndpoint: (d.llmEndpoint as string) || '',
      llmApiKey: (d.llmApiKey as string) || '',
    })
  }, [data])

  const handleProviderChange = (provider: LlmProvider) => {
    setFormData((prev) => ({
      ...prev,
      llmProvider: provider,
      llmModel: MODEL_DEFAULTS[provider] || '',
      llmEndpoint: ENDPOINT_DEFAULTS[provider] || '',
      llmApiKey: provider === 'ollama' ? '' : prev.llmApiKey,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateSettings.mutateAsync({
        matchingMethod: formData.matchingMethod,
        textSimilarityThreshold: formData.textSimilarityThreshold,
        embeddingSimilarityThreshold: formData.embeddingSimilarityThreshold,
        embeddingModel: formData.embeddingModel,
        torrentGroupMinMembers: formData.torrentGroupMinMembers,
        prowlarrSearchLimit: formData.prowlarrSearchLimit,
        llmProvider: formData.llmProvider,
        llmLocalModel: formData.llmModel,
        llmEndpoint: formData.llmEndpoint,
        llmApiKey: formData.llmApiKey,
      })
      toast.success('Eşleştirme ayarları kaydedildi')
    } catch {
      toast.error('Ayarlar kaydedilemedi')
    } finally {
      setSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    )
  }

  const isTextMode = formData.matchingMethod === 'text'
  const isEmbeddingMode = formData.matchingMethod === 'embedding'
  const isLlmMode = formData.matchingMethod === 'llm'
  const showGrouping = isTextMode || isEmbeddingMode

  return (
    <form onSubmit={handleSubmit} className="space-y-6">

      {/* === Documentation Card === */}
      <Card>
        <CardHeader
          className="cursor-pointer select-none"
          onClick={() => setShowHelp((v) => !v)}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <HelpCircle className="h-5 w-5 text-muted-foreground" />
              <div>
                <CardTitle className="text-base">Eşleştirme Rehberi</CardTitle>
                <CardDescription>Hangi yöntemi ne zaman seçmelisiniz?</CardDescription>
              </div>
            </div>
            {showHelp ? (
              <ChevronUp className="h-5 w-5 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
        </CardHeader>
        {showHelp && (
          <CardContent className="space-y-4">
            {/* How it works */}
            <div className="rounded-lg border p-4 space-y-3">
              <p className="text-sm font-medium">Nasıl Çalışır?</p>
              <p className="text-sm text-muted-foreground">
                Prowlarr&apos;dan gelen torrent sonuçları önce spam ve ilgisiz içeriklere karşı filtrelenir.
                Sonra kalan sonuçlar gruplandırılır (veya gruplandırılmaz) ve en iyi torrent seçilerek sahneye dönüştürülür.
                Bu sayfa, gruplandırma ve seçim aşamasının nasıl çalışacağını belirler.
              </p>
            </div>

            {/* Mode comparison */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {/* Text */}
              <div className="rounded-lg border border-border p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Type className="h-4 w-4" />
                  <p className="text-sm font-semibold">Metin Tabanlı</p>
                </div>
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <p><span className="font-medium text-foreground">Algoritma:</span> Jaccard kelime benzerliği</p>
                  <p><span className="font-medium text-foreground">AI gerekmez</span> — CPU only, anında çalışır</p>
                  <p><span className="font-medium text-foreground">Gruplama:</span> Aynı içeriğe sahip torrentleri bulur</p>
                  <p><span className="font-medium text-foreground">Seçim:</span> Kalite &rarr; seeder &rarr; boyut sıralaması</p>
                </div>
                <div className="rounded bg-emerald-500/10 px-2 py-1 text-xs text-emerald-600 dark:text-emerald-400">
                  ✅ Düşük kaynaklı sistemler
                </div>
                <div className="rounded bg-amber-500/10 px-2 py-1 text-xs text-amber-600 dark:text-amber-400">
                  ⚠️ Benzer ama farklı yazılımları kaçırabilir (&quot;Scene.Title.1080p&quot; vs &quot;Scene Title 1080p&quot;)
                </div>
              </div>

              {/* Embedding */}
              <div className="rounded-lg border-2 border-primary/30 p-4 space-y-2 relative">
                <div className="absolute -top-2.5 left-3 rounded bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                  ÖNERİLEN
                </div>
                <div className="flex items-center gap-2">
                  <Brain className="h-4 w-4" />
                  <p className="text-sm font-semibold">Semantic (Embedding)</p>
                </div>
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <p><span className="font-medium text-foreground">Algoritma:</span> Vektör benzerliği (cosine)</p>
                  <p><span className="font-medium text-foreground">İlk çalıştırmada model indirilir</span> (22–418MB)</p>
                  <p><span className="font-medium text-foreground">Gruplama:</span> Anlamsal olarak aynı içeriği bulur</p>
                  <p><span className="font-medium text-foreground">Seçim:</span> Kalite &rarr; seeder &rarr; boyut sıralaması</p>
                </div>
                <div className="rounded bg-emerald-500/10 px-2 py-1 text-xs text-emerald-600 dark:text-emerald-400">
                  ✅ Farklı yazımları yakalar (en iyi denge)
                </div>
                <div className="rounded bg-amber-500/10 px-2 py-1 text-xs text-amber-600 dark:text-amber-400">
                  ⚠️ İlk çalıştırmada model indirme süresi
                </div>
              </div>

              {/* LLM */}
              <div className="rounded-lg border border-border p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  <p className="text-sm font-semibold">LLM Seçimi</p>
                </div>
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <p><span className="font-medium text-foreground">Algoritma:</span> Büyük dil modeli karar verir</p>
                  <p><span className="font-medium text-foreground">Gruplama yapılmaz</span> — tüm sonuçlar tek liste</p>
                  <p><span className="font-medium text-foreground">Seçim:</span> AI kalite profilini + seeder/boyutu değerlendirir</p>
                  <p><span className="font-medium text-foreground">Yerel veya bulut</span> modeller desteklenir</p>
                </div>
                <div className="rounded bg-emerald-500/10 px-2 py-1 text-xs text-emerald-600 dark:text-emerald-400">
                  ✅ En akıllı seçim, kalite profiline en uygun torrenti bulur
                </div>
                <div className="rounded bg-amber-500/10 px-2 py-1 text-xs text-amber-600 dark:text-amber-400">
                  ⚠️ Yavaş (yerel: saniyeler, bulut: API maliyeti)
                </div>
              </div>
            </div>

            {/* Threshold explanation */}
            <div className="rounded-lg border p-4 space-y-2">
              <p className="text-sm font-medium">Benzerlik Eşiği Nedir?</p>
              <p className="text-sm text-muted-foreground">
                İki torrent başlığının &quot;aynı sahneye ait&quot; sayılması için gereken benzerlik skoru (0.0 — 1.0 arası).
              </p>
              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                <div className="rounded bg-blue-500/10 p-2">
                  <span className="font-medium">Düşük eşik (0.2–0.4):</span> Gevşek eşleştirme. Farklı yazımları yakalar ama yanlış gruplar oluşabilir.
                </div>
                <div className="rounded bg-green-500/10 p-2">
                  <span className="font-medium">Önerilen (0.40–0.55):</span> Dengeli. Çoğu durumda en iyi sonucu verir.
                </div>
                <div className="rounded bg-orange-500/10 p-2">
                  <span className="font-medium">Yüksek eşik (0.6–0.9):</span> Sıkı eşleştirme. Yalnızca neredeyse aynı başlıkları gruplar.
                </div>
              </div>
            </div>

            {/* LLM provider guide */}
            <div className="rounded-lg border p-4 space-y-2">
              <p className="text-sm font-medium">LLM Sağlayıcı Karşılaştırması</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="pb-2 pr-4 font-medium">Sağlayıcı</th>
                      <th className="pb-2 pr-4 font-medium">Maliyet</th>
                      <th className="pb-2 pr-4 font-medium">Hız</th>
                      <th className="pb-2 font-medium">Gereksinim</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b">
                      <td className="py-2 pr-4 font-medium text-foreground">Ollama</td>
                      <td className="py-2 pr-4">Ücretsiz</td>
                      <td className="py-2 pr-4">Orta–Hızlı</td>
                      <td className="py-2">Ollama kurulumu + model indirme</td>
                    </tr>
                    <tr className="border-b">
                      <td className="py-2 pr-4 font-medium text-foreground">OpenAI</td>
                      <td className="py-2 pr-4">Kullanıma göre</td>
                      <td className="py-2 pr-4">Hızlı</td>
                      <td className="py-2">API anahtarı</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-4 font-medium text-foreground">Google Gemini</td>
                      <td className="py-2 pr-4">Ücretsiz katman var</td>
                      <td className="py-2 pr-4">Hızlı</td>
                      <td className="py-2">API anahtarı</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* === Card 1: Method Selection === */}
      <Card>
        <CardHeader>
          <CardTitle>Eşleştirme Yöntemi</CardTitle>
          <CardDescription>Torrent eşleştirme ve seçim yöntemini belirleyin</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {METHOD_CARDS.map((card) => {
              const Icon = card.icon
              const isActive = formData.matchingMethod === card.value
              return (
                <button
                  key={card.value}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, matchingMethod: card.value }))}
                  className={`
                    relative flex flex-col items-start gap-3 rounded-lg border-2 p-4 text-left transition-all
                    ${isActive
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border hover:border-primary/50 hover:bg-muted/50'
                    }
                  `}
                >
                  <Icon className={`h-6 w-6 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                  <div>
                    <p className="font-semibold">{card.title}</p>
                    <p className="text-sm text-muted-foreground">{card.description}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* === Card 2: Grouping Settings (text/embedding only) === */}
      {showGrouping && (
        <Card>
          <CardHeader className="flex flex-row items-center gap-3">
            <Settings2 className="h-5 w-5" />
            <div>
              <CardTitle>Gruplama Ayarları</CardTitle>
              <CardDescription>
                {isTextMode
                  ? 'Jaccard metin benzerliği parametreleri'
                  : 'Embedding benzerliği ve model parametreleri'}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">

            {/* Text mode: Jaccard threshold */}
            {isTextMode && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Metin Benzerlik Eşiği (Jaccard)</Label>
                  <span className="text-sm font-mono text-muted-foreground">
                    {formData.textSimilarityThreshold.toFixed(2)}
                  </span>
                </div>
                <Input
                  type="range"
                  min={0.1}
                  max={0.8}
                  step={0.05}
                  value={formData.textSimilarityThreshold}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, textSimilarityThreshold: parseFloat(e.target.value) }))
                  }
                  className="pt-2"
                />
                <p className="text-xs text-muted-foreground">
                  Düşük = gevşek eşleştirme (fazla grup), Yüksek = sıkı eşleştirme (az grup)
                </p>
              </div>
            )}

            {/* Embedding mode: Embedding threshold + model */}
            {isEmbeddingMode && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Embedding Benzerlik Eşiği</Label>
                    <span className="text-sm font-mono text-muted-foreground">
                      {formData.embeddingSimilarityThreshold.toFixed(2)}
                    </span>
                  </div>
                  <Input
                    type="range"
                    min={0.2}
                    max={0.9}
                    step={0.05}
                    value={formData.embeddingSimilarityThreshold}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, embeddingSimilarityThreshold: parseFloat(e.target.value) }))
                    }
                    className="pt-2"
                  />
                  <p className="text-xs text-muted-foreground">
                    İki başlık arasındaki vektör benzerliği eşiği. Düşük = gevşek, Yüksek = sıkı
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Embedding Modeli</Label>
                  <Select
                    value={EMBEDDING_MODELS.some(m => m.value === formData.embeddingModel) ? formData.embeddingModel : 'custom'}
                    onValueChange={(v) => {
                      if (v !== 'custom') {
                        setFormData((prev) => ({ ...prev, embeddingModel: v }))
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EMBEDDING_MODELS.map((model) => (
                        <SelectItem key={model.value} value={model.value}>
                          {model.label} — {model.desc}
                        </SelectItem>
                      ))}
                      <SelectItem value="custom">Özel model...</SelectItem>
                    </SelectContent>
                  </Select>
                  {!EMBEDDING_MODELS.some(m => m.value === formData.embeddingModel) && (
                    <Input
                      placeholder="Xenova/all-MiniLM-L6-v2"
                      value={formData.embeddingModel}
                      onChange={(e) => setFormData((prev) => ({ ...prev, embeddingModel: e.target.value }))}
                      className="mt-2"
                    />
                  )}
                  <p className="text-xs text-muted-foreground">
                    @huggingface/transformers ile çalışan ONNX modeli. İlk çalıştırmada indirilir.
                  </p>
                </div>
              </>
            )}

            {/* Common grouping settings */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Min Grup Boyutu</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  step={1}
                  value={formData.torrentGroupMinMembers}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      torrentGroupMinMembers: parseInt(e.target.value, 10) || 1,
                    }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Bir sahne oluşturmak için gereken minimum torrent sayısı
                </p>
              </div>

              <div className="space-y-2">
                <Label>Arama Limiti</Label>
                <Input
                  type="number"
                  min={0}
                  max={500}
                  step={10}
                  value={formData.prowlarrSearchLimit}
                  onChange={(e) =>
                    setFormData((prev) => {
                      const parsed = parseInt(e.target.value, 10)
                      return {
                        ...prev,
                        prowlarrSearchLimit: isNaN(parsed) ? 0 : parsed,
                      }
                    })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Arama başına maksimum sonuç sayısı (0 = sınırsız)
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* === Card 3: LLM Settings (llm mode only) === */}
      {isLlmMode && (
        <Card>
          <CardHeader className="flex flex-row items-center gap-3">
            <Sparkles className="h-5 w-5" />
            <div>
              <CardTitle>LLM Ayarları</CardTitle>
              <CardDescription>AI sağlayıcı ve model yapılandırması</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Provider */}
            <div className="space-y-2">
              <Label>Sağlayıcı</Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {([
                  { value: 'ollama' as const, icon: Globe, label: 'Ollama', desc: 'Yerel API sunucusu' },
                  { value: 'openai' as const, icon: Globe, label: 'OpenAI', desc: 'GPT-4o, GPT-4o-mini' },
                  { value: 'gemini' as const, icon: Globe, label: 'Gemini', desc: 'Google Gemini API' },
                ]).map((p) => {
                  const Icon = p.icon
                  const isActive = formData.llmProvider === p.value
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => handleProviderChange(p.value)}
                      className={`
                        flex items-center gap-3 rounded-lg border-2 p-3 text-left transition-all
                        ${isActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}
                      `}
                    >
                      <Icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                      <div>
                        <p className="text-sm font-medium">{p.label}</p>
                        <p className="text-xs text-muted-foreground">{p.desc}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* External model + endpoint */}
            <>
                <div className="space-y-2">
                  <Label>API Endpoint</Label>
                  <Input
                    placeholder={ENDPOINT_DEFAULTS[formData.llmProvider] || ''}
                    value={formData.llmEndpoint}
                    onChange={(e) => setFormData((prev) => ({ ...prev, llmEndpoint: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Model</Label>
                  <Input
                    placeholder={MODEL_DEFAULTS[formData.llmProvider] || ''}
                    value={formData.llmModel}
                    onChange={(e) => setFormData((prev) => ({ ...prev, llmModel: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    {formData.llmProvider === 'ollama' && 'Ollama model adı (örn: llama3.2, mistral)'}
                    {formData.llmProvider === 'openai' && 'OpenAI model adı (örn: gpt-4o-mini, gpt-4o)'}
                    {formData.llmProvider === 'gemini' && 'Gemini model adı (örn: gemini-2.0-flash, gemini-1.5-pro)'}
                  </p>
                </div>

                {formData.llmProvider !== 'ollama' && (
                  <div className="space-y-2">
                    <Label>API Anahtarı</Label>
                    <Input
                      type="password"
                      placeholder={formData.llmProvider === 'openai' ? 'sk-...' : 'AIza...'}
                      value={formData.llmApiKey}
                      onChange={(e) => setFormData((prev) => ({ ...prev, llmApiKey: e.target.value }))}
                    />
                  </div>
                )}
              </>

            {/* Info note */}
            <div className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
              LLM modunda gruplama yapılmaz. Tüm indexer sonuçları AI&apos;e gönderilir, en iyi torrent kalite profiline göre seçilir.
            </div>

            {/* Search limit */}
            <div className="space-y-2">
              <Label>Arama Limiti</Label>
              <Input
                type="number"
                min={0}
                max={500}
                step={10}
                value={formData.prowlarrSearchLimit}
                onChange={(e) =>
                  setFormData((prev) => {
                    const parsed = parseInt(e.target.value, 10)
                    return {
                      ...prev,
                      prowlarrSearchLimit: isNaN(parsed) ? 0 : parsed,
                    }
                  })
                }
              />
              <p className="text-xs text-muted-foreground">
                Arama başına maksimum sonuç sayısı (0 = sınırsız)
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Button type="submit" disabled={saving}>
        {saving && <Sparkles className="mr-2 h-4 w-4 animate-spin" />}
        Kaydet
      </Button>
    </form>
  )
}
