'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/client'
import { Input, Textarea } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Check, Upload, Scissors, Camera, Lock } from 'lucide-react'
import type { Business } from '@/types/database'

const schema = z.object({
  name: z.string().min(2, 'Mínimo 2 caracteres'),
  description: z.string().max(500).optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  city: z.string().optional(),
  cancellation_policy_hours: z.string(),
})

type FormData = {
  name: string; description?: string; phone?: string
  email?: string; address?: string; city?: string
  cancellation_policy_hours: string
}

const COVER_GRADIENTS: Record<string, string> = {
  barbershop: 'linear-gradient(135deg, #0f172a, #334155)',
  hair_salon:  'linear-gradient(135deg, #9d174d, #db2777)',
  nail_salon:  'linear-gradient(135deg, #4c1d95, #7c3aed)',
  spa:         'linear-gradient(135deg, #064e3b, #059669)',
  beauty:      'linear-gradient(135deg, #78350f, #d97706)',
}
function coverGradient(cat: string) {
  return COVER_GRADIENTS[cat] ?? 'linear-gradient(135deg, #18181b, #3f3f46)'
}

const MAX_SIDE = { logo: 512, cover: 1920 } as const

/** Resizes and re-encodes to WebP in the browser (JPEG where WebP encoding isn't supported). */
async function optimizeImage(file: File, type: 'logo' | 'cover'): Promise<{ blob: Blob; ext: string }> {
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') return { blob: file, ext: file.name.split('.').pop() ?? 'png' }
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE[type] / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()

    const encode = (mime: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality))

    const webp = await encode('image/webp', 0.85)
    if (webp && webp.type === 'image/webp') return { blob: webp, ext: 'webp' }
    // Some browsers (older Safari) silently return PNG for WebP: use JPEG instead.
    const jpeg = await encode('image/jpeg', 0.85)
    if (jpeg) return { blob: jpeg, ext: 'jpg' }
  } catch (err) {
    console.error('Image optimisation failed, uploading original', err)
  }
  return { blob: file, ext: file.name.split('.').pop() ?? 'jpg' }
}

async function uploadImage(
  supabase: ReturnType<typeof createClient>,
  file: File,
  businessId: string,
  type: 'logo' | 'cover',
): Promise<string | null> {
  const { blob, ext } = await optimizeImage(file, type)
  const path = `businesses/${businessId}/${type}.${ext}`

  const { error } = await supabase.storage
    .from('business-assets')
    .upload(path, blob, { upsert: true, contentType: blob.type || file.type, cacheControl: '31536000' })

  if (error) { console.error(error); return null }

  const { data } = supabase.storage.from('business-assets').getPublicUrl(path)
  // Bust cache with a timestamp query param
  return `${data.publicUrl}?t=${Date.now()}`
}

const BRAND_SWATCHES = ['#18181b', '#1e3a8a', '#0f766e', '#15803d', '#b45309', '#b91c1c', '#be185d', '#7c3aed']

export function BusinessSettingsForm({ business, canBrand }: { business: Business; canBrand: boolean }) {
  const router    = useRouter()
  const [saved,   setSaved]   = useState(false)
  const [brandColor, setBrandColor] = useState<string>(business.brand_color ?? '#18181b')
  const [logoSrc, setLogoSrc] = useState<string | null>(business.logo_url)
  const [coverSrc,setCoverSrc]= useState<string | null>(business.cover_url)
  const [uploading, setUploading] = useState<'logo' | 'cover' | null>(null)

  const logoRef  = useRef<HTMLInputElement>(null)
  const coverRef = useRef<HTMLInputElement>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: business.name,
      description: business.description ?? '',
      phone: business.phone ?? '',
      email: business.email ?? '',
      address: business.address ?? '',
      city: business.city ?? '',
      cancellation_policy_hours: String(business.cancellation_policy_hours),
    },
  })

  const handleImageChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'logo' | 'cover',
  ) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Local preview immediately
    const local = URL.createObjectURL(file)
    if (type === 'logo')  setLogoSrc(local)
    else                  setCoverSrc(local)

    setUploading(type)
    const supabase = createClient()
    const url = await uploadImage(supabase, file, business.id, type)

    if (url) {
      await supabase.from('businesses').update(
        type === 'logo' ? { logo_url: url } : { cover_url: url }
      ).eq('id', business.id)

      if (type === 'logo')  setLogoSrc(url)
      else                  setCoverSrc(url)
    }
    setUploading(null)
    router.refresh()
  }

  const onSubmit = async (data: FormData) => {
    const supabase = createClient()
    await supabase
      .from('businesses')
      .update({
        name: data.name,
        description: data.description || null,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
        city: data.city || null,
        cancellation_policy_hours: parseInt(data.cancellation_policy_hours, 10) || 24,
        ...(canBrand ? { brand_color: brandColor } : {}),
      } as Record<string, unknown>)
      .eq('id', business.id)

    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
    router.refresh()
  }

  const initial = business.name.trim()[0]?.toUpperCase() ?? 'B'
  const gradient = coverGradient(business.category)

  return (
    <div className="space-y-5">

      {/* Cover + Logo preview */}
      <Card>
        <CardHeader>
          <CardTitle>Imágenes del negocio</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">

          {/* Cover + logo wrapper — outer div allows logo to overflow below */}
          <div>
            <p className="mb-2 text-sm font-medium text-zinc-700">Portada</p>
            <div className="relative">
              {/* Cover strip — overflow-hidden only here to clip the image */}
              <div
                className="relative h-40 w-full overflow-hidden rounded-2xl cursor-pointer group"
                style={{ background: coverSrc ? undefined : gradient }}
                onClick={() => coverRef.current?.click()}
              >
                {coverSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={coverSrc} alt="Portada" className="h-full w-full object-cover" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-[96px] font-black text-white/10 select-none">
                    {initial}
                  </span>
                )}

                {/* Hover overlay */}
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera className="h-6 w-6 text-white" />
                  <span className="text-xs font-semibold text-white">
                    {uploading === 'cover' ? 'Subiendo…' : 'Cambiar portada'}
                  </span>
                </div>
              </div>

              {/* Logo — positioned on the OUTER div so it's not clipped */}
              <div className="absolute bottom-0 left-4 translate-y-1/2 z-10">
                <div
                  className="relative h-16 w-16 cursor-pointer group/logo"
                  onClick={() => logoRef.current?.click()}
                >
                  {logoSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoSrc}
                      alt="Logo"
                      className="h-16 w-16 rounded-2xl border-[3px] border-white shadow-md object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-16 w-16 items-center justify-center rounded-2xl border-[3px] border-white shadow-md text-2xl font-black text-white"
                      style={{ background: gradient }}
                    >
                      {initial}
                    </div>
                  )}
                  {/* Camera badge */}
                  <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900 border-2 border-white shadow-sm opacity-80 group-hover/logo:opacity-100 transition-opacity">
                    <Camera className="h-3 w-3 text-white" />
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-9 text-[11px] text-zinc-500">
              Haz clic en la portada o en el logo para cambiarlo · JPG, PNG o WebP · se optimizan automáticamente
            </p>
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-6">
            <button
              type="button"
              onClick={() => logoRef.current?.click()}
              disabled={uploading !== null}
              className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors disabled:opacity-50"
            >
              <Scissors className="h-4 w-4" />
              {uploading === 'logo' ? 'Subiendo…' : 'Cambiar logo'}
            </button>
            <button
              type="button"
              onClick={() => coverRef.current?.click()}
              disabled={uploading !== null}
              className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {uploading === 'cover' ? 'Subiendo…' : 'Cambiar portada'}
            </button>
          </div>

          {/* Hidden inputs */}
          <input
            ref={logoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleImageChange(e, 'logo')}
          />
          <input
            ref={coverRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleImageChange(e, 'cover')}
          />
        </CardContent>
      </Card>

      {/* Data form */}
      <Card>
        <CardHeader>
          <CardTitle>Datos del negocio</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input label="Nombre del negocio *" {...register('name')} error={errors.name?.message} />
            <Textarea label="Descripción" {...register('description')} error={errors.description?.message} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Teléfono" type="tel" {...register('phone')} />
              <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Dirección" {...register('address')} />
              <Input label="Ciudad" {...register('city')} />
            </div>
            <Input
              label="Política de cancelación (horas)"
              type="number" min={0} max={72}
              hint="Horas mínimas de antelación para cancelar"
              {...register('cancellation_policy_hours')}
            />

            {/* Brand color (Pro) */}
            <div>
              <div className="mb-2 flex items-center gap-2">
                <p className="text-sm font-medium text-zinc-700">Color de marca</p>
                {!canBrand && (
                  <a href="/dashboard/billing" className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                    <Lock className="h-2.5 w-2.5" /> Pro
                  </a>
                )}
              </div>
              <div className={`flex flex-wrap items-center gap-2 ${!canBrand ? 'pointer-events-none opacity-40' : ''}`}>
                {BRAND_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBrandColor(c)}
                    aria-label={`Color ${c}`}
                    className={`h-8 w-8 rounded-full ring-offset-2 transition-shadow ${brandColor === c ? 'ring-2 ring-zinc-900' : ''}`}
                    style={{ background: c }}
                  />
                ))}
                <label className="relative flex h-8 items-center gap-2 rounded-full border border-zinc-200 pl-1 pr-3 text-xs text-zinc-600 cursor-pointer">
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="h-6 w-6 cursor-pointer rounded-full border-0 bg-transparent p-0"
                  />
                  Otro
                </label>
              </div>
              <p className="mt-1.5 text-xs text-zinc-500">
                Se usa en los botones y la portada de tu página pública.
              </p>
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                loading={isSubmitting}
                className={saved ? 'bg-emerald-600 hover:bg-emerald-600' : ''}
              >
                {saved ? <><Check className="h-4 w-4 mr-1.5" />Guardado</> : 'Guardar cambios'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
