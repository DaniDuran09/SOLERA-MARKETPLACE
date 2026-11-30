import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ImageOff, Plus, Trash2, Upload } from 'lucide-react'
import { ApiError } from '@/api/client'
import { catalogApi, sellerApi } from '@/api/services'
import {
  Button,
  FormField,
  Input,
  Select,
} from '@/components/ui/Primitives'
import { useToast } from '@/context/ToastContext'
import { flattenCategories, formatCurrency } from '@/lib/format'

interface AttributeRow {
  id: string
  key: string
  value: string
  isList: boolean
}

async function compressImageToDataUrl(file: File, maxDimension = 640, quality = 0.72): Promise<string> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error(`No se pudo leer la imagen "${file.name}".`))
      el.src = objectUrl
    })

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height))
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No se pudo procesar la imagen en este navegador.')

    ctx.drawImage(img, 0, 0, width, height)
    const webp = canvas.toDataURL('image/webp', quality)
    if (webp.startsWith('data:image/webp')) return webp
    return canvas.toDataURL('image/jpeg', quality)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function SellerNewProductPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()

  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [price, setPrice] = useState('')
  const [initialStock, setInitialStock] = useState('10')
  const [warehouseId, setWarehouseId] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [processingImages, setProcessingImages] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [attributes, setAttributes] = useState<AttributeRow[]>([
    { id: '1', key: 'Color', value: '', isList: false },
    { id: '2', key: 'Material', value: '', isList: false },
  ])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
    staleTime: 5 * 60_000,
  })

  const { data: warehouses = [] } = useQuery({
    queryKey: ['seller', 'warehouses'],
    queryFn: sellerApi.getWarehouses,
  })

  const flatCategories = flattenCategories(categories)

  const createMutation = useMutation({
    mutationFn: sellerApi.createProduct,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success('Producto publicado', `"${created.name}" ya está disponible en el catálogo.`)
      navigate(`/products/${created.public_id}`)
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo publicar el producto.')
    },
  })

  const addTag = () => {
    const cleaned = tagInput.trim()
    if (!cleaned || tags.includes(cleaned)) return
    setTags((prev) => [...prev, cleaned])
    setTagInput('')
  }

  const addImage = () => {
    const raw = imageUrlInput.trim()
    if (!raw) return
    const normalized = /^https?:\/\//i.test(raw) || raw.startsWith('data:image/')
      ? raw
      : `https://${raw}`
    try {
      new URL(normalized)
    } catch {
      setErrorMsg('Ingresa una URL de imagen válida (por ejemplo, https://...).')
      return
    }
    setErrorMsg(null)
    if (!images.includes(normalized)) {
      setImages((prev) => [...prev, normalized])
    }
    setImageUrlInput('')
  }

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (files.length === 0) return

    setErrorMsg(null)
    setProcessingImages(true)
    try {
      const remainingSlots = Math.max(0, 5 - images.length)
      if (remainingSlots === 0) {
        setErrorMsg('Puedes agregar hasta 5 imágenes por producto.')
        return
      }
      const toProcess = files.slice(0, remainingSlots)
      const encoded: string[] = []
      for (const file of toProcess) {
        if (!file.type.startsWith('image/')) {
          setErrorMsg(`El archivo "${file.name}" no es una imagen válida.`)
          continue
        }
        const dataUrl = await compressImageToDataUrl(file)
        encoded.push(dataUrl)
      }
      if (encoded.length > 0) {
        setImages((prev) => [...prev, ...encoded])
        toast.success(
          encoded.length === 1 ? 'Imagen añadida' : `${encoded.length} imágenes añadidas`
        )
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No pudimos procesar la imagen.')
    } finally {
      setProcessingImages(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const resolvedCategory = (categoryId || flatCategories[0]?.category_id || 'CAT-GENERAL').trim()
    const resolvedWarehouse = Number(warehouseId || warehouses[0]?.id)
    const parsedPrice = Number(price)
    const parsedStock = Number(initialStock)

    if (!name.trim()) {
      setErrorMsg('El nombre del producto es obligatorio.')
      return
    }
    if (!resolvedCategory) {
      setErrorMsg('Selecciona una categoría para el producto.')
      return
    }
    if (!resolvedWarehouse) {
      setErrorMsg('Debes registrar y seleccionar un almacén antes de publicar.')
      return
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0.01) {
      setErrorMsg('El precio debe ser mayor o igual a 0.01.')
      return
    }
    if (Number.isNaN(parsedStock) || parsedStock < 0) {
      setErrorMsg('El inventario inicial debe ser 0 o mayor.')
      return
    }
    // Si el usuario pegó una URL en el input pero olvidó pulsar "Añadir", incluirla automáticamente
    let finalImages = [...images]
    if (imageUrlInput.trim()) {
      const raw = imageUrlInput.trim()
      const normalized = /^https?:\/\//i.test(raw) || raw.startsWith('data:image/')
        ? raw
        : `https://${raw}`
      try {
        new URL(normalized)
        if (!finalImages.includes(normalized)) {
          finalImages = [...finalImages, normalized]
        }
      } catch {
        setErrorMsg('La URL de imagen escrita no es válida.')
        return
      }
    }

    if (finalImages.length === 0) {
      setErrorMsg('Agrega al menos una imagen desde tu dispositivo o mediante URL.')
      return
    }

    const attributesMap: Record<string, unknown> = {}
    for (const row of attributes) {
      const k = row.key.trim()
      const v = row.value.trim()
      if (!k || !v) continue
      if (row.isList) {
        const list = v
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
        if (list.length > 0) attributesMap[k] = list
      } else {
        attributesMap[k] = v
      }
    }

    createMutation.mutate({
      name: name.trim(),
      category_id: resolvedCategory,
      price: parsedPrice,
      initial_stock: parsedStock,
      warehouse_id: resolvedWarehouse,
      tags: tags.length > 0 ? tags : undefined,
      images: finalImages,
      attributes: attributesMap,
    })
  }

  const previewPrice = Number(price) > 0 ? Number(price) : 0

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="border-b border-line pb-5">
        <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
          Publicación en catálogo
        </p>
        <h1 className="mt-1 font-editorial text-3xl font-normal text-ink">
          Publicar nuevo producto
        </h1>
      </div>

      {warehouses.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-[#E7CFA2] bg-[#FBF3E4] p-4 text-xs">
          <span className="text-ink">
            Necesitas al menos un almacén registrado para asignar el inventario inicial.
          </span>
          <Link to="/seller/warehouses" className="font-semibold text-terracotta hover:underline">
            Registrar almacén →
          </Link>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="space-y-8 lg:col-span-8">
          {errorMsg && (
            <div className="rounded-[4px] border border-[#F2C3C3] bg-[#FDF6F6] px-4 py-3 text-xs text-danger">
              {errorMsg}
            </div>
          )}

          {/* Section 1: Basic Info */}
          <section className="space-y-4 rounded-[6px] border border-line bg-surface p-6">
            <h2 className="font-editorial text-xl font-normal text-ink">
              1. Información general
            </h2>
            <FormField label="Nombre del producto" htmlFor="prod_name" required>
              <Input
                id="prod_name"
                maxLength={100}
                placeholder="Playera Algodón Orgánico Corte Boxy"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </FormField>

            <FormField
              label="Categoría"
              htmlFor="prod_cat"
              required
              hint={
                flatCategories.length === 0
                  ? 'Ingresa un código de categoría para clasificar tu producto (ej. CAT-GENERAL, CAT-TECH-01).'
                  : undefined
              }
            >
              {flatCategories.length > 0 ? (
                <Select
                  id="prod_cat"
                  value={categoryId || flatCategories[0]?.category_id || ''}
                  onChange={(e) => setCategoryId(e.target.value)}
                  required
                >
                  {flatCategories.map((cat) => (
                    <option key={cat.category_id} value={cat.category_id}>
                      {'— '.repeat(cat.depth)}
                      {cat.name} ({cat.category_id})
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="prod_cat"
                  placeholder="CAT-GENERAL"
                  value={categoryId || 'CAT-GENERAL'}
                  onChange={(e) => setCategoryId(e.target.value.toUpperCase())}
                  className="font-mono"
                  required
                />
              )}
            </FormField>

            <FormField
              label="Etiquetas (tags)"
              htmlFor="prod_tags"
              hint="Ayudan a los compradores a descubrir tu producto en búsquedas."
            >
              <div className="flex gap-2">
                <Input
                  id="prod_tags"
                  placeholder="Ej. Algodón, Verano, Minimalista"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addTag()
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={addTag}>
                  Agregar
                </Button>
              </div>
              {tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1.5 rounded-[3px] border border-line bg-canvas px-2.5 py-1 text-xs text-ink"
                    >
                      {t}
                      <button
                        type="button"
                        onClick={() => setTags((prev) => prev.filter((item) => item !== t))}
                        className="text-ink-subtle hover:text-danger"
                        aria-label={`Quitar ${t}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </FormField>
          </section>

          {/* Section 2: Pricing & Inventory */}
          <section className="space-y-4 rounded-[6px] border border-line bg-surface p-6">
            <h2 className="font-editorial text-xl font-normal text-ink">
              2. Precio e inventario inicial
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="Precio (MXN)" htmlFor="prod_price" required>
                <Input
                  id="prod_price"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="499.00"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="font-mono"
                  required
                />
              </FormField>

              <FormField label="Stock inicial" htmlFor="prod_stock" required>
                <Input
                  id="prod_stock"
                  type="number"
                  min="0"
                  value={initialStock}
                  onChange={(e) => setInitialStock(e.target.value)}
                  className="font-mono"
                  required
                />
              </FormField>

              <FormField label="Almacén de origen" htmlFor="prod_wh" required>
                <Select
                  id="prod_wh"
                  value={warehouseId || (warehouses[0] ? String(warehouses[0].id) : '')}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  required
                >
                  {warehouses.length === 0 ? (
                    <option value="">Sin almacenes</option>
                  ) : (
                    warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} (#{w.id})
                      </option>
                    ))
                  )}
                </Select>
              </FormField>
            </div>
          </section>

          {/* Section 3: Image Gallery (Device Upload + URL) */}
          <section className="space-y-4 rounded-[6px] border border-line bg-surface p-6">
            <div>
              <h2 className="font-editorial text-xl font-normal text-ink">3. Galería de imágenes</h2>
              <p className="mt-1 text-xs text-ink-muted">
                Sube fotos directamente desde tu dispositivo o pega un enlace. La primera imagen será
                la portada del producto (máx. 5 imágenes).
              </p>
            </div>

            {/* Direct device file picker */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
                id="prod_img_file"
              />
              <button
                type="button"
                disabled={processingImages || images.length >= 5}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[4px] border border-dashed border-line-strong bg-canvas px-4 py-7 text-center transition-colors hover:border-ink hover:bg-stone/50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload className="h-5 w-5 text-ink-muted" strokeWidth={1.6} />
                <span className="text-sm font-medium text-ink">
                  {processingImages
                    ? 'Optimizando imágenes...'
                    : 'Seleccionar imágenes desde tu dispositivo'}
                </span>
                <span className="text-xs text-ink-subtle">
                  JPG, PNG o WebP · Se optimizan automáticamente
                </span>
              </button>
            </div>

            {/* Optional URL input */}
            <FormField label="O pegar URL de imagen" htmlFor="prod_img_url">
              <div className="flex gap-2">
                <Input
                  id="prod_img_url"
                  type="text"
                  placeholder="https://ejemplo.com/imagen-producto.jpg"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addImage()
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={addImage}>
                  <Plus className="h-4 w-4" />
                  Añadir
                </Button>
              </div>
            </FormField>

            {images.length > 0 && (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                {images.map((url, idx) => (
                  <div
                    key={url}
                    className="group relative aspect-square overflow-hidden rounded-[4px] border border-line bg-stone"
                  >
                    <img src={url} alt={`Imagen ${idx + 1}`} className="h-full w-full object-cover" />
                    {idx === 0 && (
                      <span className="absolute left-1.5 top-1.5 rounded-[2px] bg-ink/85 px-1.5 py-0.5 text-[10px] text-surface">
                        Portada
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((u) => u !== url))}
                      aria-label="Eliminar imagen"
                      className="absolute right-1.5 top-1.5 rounded bg-surface/90 p-1 text-danger opacity-90 hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 4: Dynamic Attributes (DynamoDB map) */}
          <section className="space-y-4 rounded-[6px] border border-line bg-surface p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-editorial text-xl font-normal text-ink">
                  4. Atributos dinámicos y variantes
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Marca &ldquo;Opciones&rdquo; si el comprador puede elegir una variante (separa por
                  comas, ej. <span className="font-mono">S, M, L, XL</span>).
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setAttributes((prev) => [
                    ...prev,
                    { id: String(Date.now()), key: '', value: '', isList: false },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Atributo
              </Button>
            </div>

            <div className="space-y-3">
              {attributes.map((row) => (
                <div key={row.id} className="grid grid-cols-12 items-center gap-2">
                  <Input
                    placeholder="Nombre (ej. SizeOptions)"
                    value={row.key}
                    onChange={(e) =>
                      setAttributes((prev) =>
                        prev.map((a) => (a.id === row.id ? { ...a, key: e.target.value } : a))
                      )
                    }
                    className="col-span-4 text-xs"
                  />
                  <Input
                    placeholder={row.isList ? 'S, M, L, XL' : 'Valor (ej. 100% Algodón)'}
                    value={row.value}
                    onChange={(e) =>
                      setAttributes((prev) =>
                        prev.map((a) => (a.id === row.id ? { ...a, value: e.target.value } : a))
                      )
                    }
                    className="col-span-5 text-xs"
                  />
                  <label className="col-span-2 flex items-center gap-1.5 text-[11px] text-ink-muted">
                    <input
                      type="checkbox"
                      checked={row.isList}
                      onChange={(e) =>
                        setAttributes((prev) =>
                          prev.map((a) =>
                            a.id === row.id ? { ...a, isList: e.target.checked } : a
                          )
                        )
                      }
                      className="accent-ink"
                    />
                    Opciones
                  </label>
                  <button
                    type="button"
                    onClick={() => setAttributes((prev) => prev.filter((a) => a.id !== row.id))}
                    aria-label="Eliminar atributo"
                    className="col-span-1 flex justify-end text-ink-subtle hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <div className="flex items-center justify-end gap-3">
            <Link to="/seller/products">
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </Link>
            <Button
              type="submit"
              variant="secondary"
              size="lg"
              loading={createMutation.isPending}
              disabled={warehouses.length === 0}
            >
              Publicar producto en catálogo
            </Button>
          </div>
        </form>

        {/* Live Editorial Preview */}
        <aside className="lg:col-span-4">
          <div className="sticky top-8 space-y-3">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-ink-subtle uppercase">
              Vista previa en tienda
            </p>
            <div className="rounded-[6px] border border-line bg-surface p-4">
              <div className="aspect-[4/5] w-full overflow-hidden rounded-[4px] border border-line bg-stone/70">
                {images[0] ? (
                  <img src={images[0]} alt="Preview" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-subtle">
                    <ImageOff className="h-7 w-7" strokeWidth={1.3} />
                    <span className="text-[11px] uppercase tracking-widest">Sin portada</span>
                  </div>
                )}
              </div>
              <div className="mt-3 space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-ink-subtle">
                  {categoryId || flatCategories[0]?.name || 'Categoría'}
                </p>
                <p className="text-sm font-medium text-ink">
                  {name.trim() || 'Nombre de tu producto'}
                </p>
                <p className="pt-1 font-mono text-sm font-semibold text-ink tabular-nums">
                  {formatCurrency(previewPrice)}
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
