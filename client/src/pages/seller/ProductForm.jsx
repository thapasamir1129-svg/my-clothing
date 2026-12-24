import { useEffect, useState } from 'react'
import { useStore } from '../../store/store.jsx'
import { useCatalogActions } from '../../features/catalog/useCatalogActions.js'
import { uploadPhoto } from '../../features/catalog/uploadPhoto.js'
import { COLORS, SIZES, sizesFor } from '../../data/options.js'
import { Field, Submit, useForm } from '../../components/ui.jsx'
import { sizeName } from '../../components/ProductCard.jsx'

const MAX_PHOTOS = 4
const wholeStock = (v) => v === '' || v === undefined || (Number.isInteger(Number(v)) && Number(v) >= 0)

function Choice({ form, name, label, options, swatch }) {
  const value = form.values[name]
  const toggle = (o) => form.set(name, value.includes(o) ? value.filter((x) => x !== o) : [...value, o])
  return (
    <fieldset className="sm:col-span-2">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((o) => (
          <button type="button" key={o} onClick={() => toggle(o)} aria-pressed={value.includes(o)}
            className="flex items-center gap-1.5 rounded-full border border-ink/25 px-3 py-1.5 text-sm aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white">
            {swatch && <span className="size-3 rounded-full border border-white/50" style={{ background: COLORS[o] }} />}{o}
          </button>
        ))}
      </div>
      {form.errors[name] && <span className="mt-1 block text-xs text-red-700">{form.errors[name]}</span>}
    </fieldset>
  )
}

function StockGrid({ form, colors, sizes }) {
  const { stock } = form.values
  if (!colors.length || !sizes.length) return <p className="text-sm text-ink/60 sm:col-span-2">Choose colours and sizes to enter stock.</p>
  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="text-sm font-medium">Stock for each colour and size (empty means 0)</legend>
      <div className="mt-1 overflow-x-auto">
        <table className="text-sm">
          <thead><tr><th />{sizes.map((s) => <th key={s} className="px-1 py-1 font-medium">{sizeName(s)}</th>)}</tr></thead>
          <tbody>{colors.map((c) => (
            <tr key={c}><th className="pr-3 text-left font-medium">{c}</th>{sizes.map((s) => {
              const key = `${c}/${s}`
              return <td key={s} className="p-1"><input className="input !w-20 text-center" type="number" min="0" aria-label={`Stock for ${c}, ${sizeName(s)}`} value={stock[key] ?? ''} onChange={(e) => form.set('stock', { ...stock, [key]: e.target.value })} /></td>
            })}</tr>))}
          </tbody>
        </table>
      </div>
      {form.errors.stock && <span className="mt-1 block text-xs text-red-700">{form.errors.stock}</span>}
    </fieldset>
  )
}

export default function ProductForm({ product, onDone }) {
  const { catalog, user, toast } = useStore()
  const { saveProduct } = useCatalogActions()
  const [photos, setPhotos] = useState(() => (product?.images || []).map((url, i) => ({ url, id: product.imageIds[i] })))
  const [uploading, setUploading] = useState(false)
  const first = catalog.categories.find((c) => c.subs.length)
  const form = useForm({
    name: product?.name || '', category: product?.category || first?.name || '', sub: product?.sub || first?.subs[0] || '',
    description: product?.description || '', brand: product?.brand || '', price: product?.price ?? '', discountPrice: product?.discountPrice || '',
    sizes: product?.sizes || [], colors: product?.colors || [], stock: Object.fromEntries((product?.variants || []).map((v) => [`${v.color}/${v.size}`, String(v.stock)])),
    fabric: product?.fabric || '', care: product?.care || '', fit: product?.fit || '', gender: product?.gender || 'Unisex',
    sku: product?.sku || `MC-${Date.now().toString().slice(-6)}`,
    returns: product?.returns || '7-day return for unused items with tags.', shipping: product?.shipping || 'Ships within 2 working days.',
  }, {
    name: 'required', description: 'required', brand: 'required', fabric: 'required', sku: 'required', returns: 'required', shipping: 'required', price: 'positive',
    sub: (v) => (v ? '' : 'This category has no subcategories yet. Choose another one.'),
    discountPrice: (v, all) => (!v || (Number(v) > 0 && Number(v) < Number(all.price)) ? '' : 'Discount price must be below the price.'),
    sizes: (v) => (v.length ? '' : 'Choose at least one size.'),
    colors: (v) => (v.length ? '' : 'Choose at least one colour.'),
    stock: (v) => (Object.values(v).every(wholeStock) ? '' : 'Stock must be whole numbers, 0 or more.'),
  })
  const { values } = form
  const category = catalog.categories.find((c) => c.name === values.category)
  const subs = category?.subs || []
  useEffect(() => { if (!subs.includes(values.sub)) form.set('sub', subs[0] || '') }, [values.category])
  const sizes = SIZES.filter((s) => values.sizes.includes(s))

  const addPhotos = async (e) => {
    const input = e.target
    const files = [...input.files].slice(0, MAX_PHOTOS - photos.length)
    setUploading(true)
    for (const file of files) {
      try { const photo = await uploadPhoto(file); setPhotos((all) => [...all, photo]) } catch (error) { toast(error.message, true); break }
    }
    setUploading(false)
    input.value = ''
  }
  const save = async (v) => {
    const { sizes: _, colors, stock, sub, category: __, price, discountPrice, ...rest } = v
    const saved = await saveProduct(product?.id, {
      ...rest, category: category.id, subcategory: category.subIds[sub],
      price: Math.round(price * 100), discountPrice: Number(discountPrice) ? Math.round(discountPrice * 100) : null,
      variants: colors.flatMap((color) => sizes.map((size) => ({ color, size, stock: Number(stock[`${color}/${size}`] || 0) }))),
      images: photos.map((p) => p.id),
    }, product ? 'Product updated.' : 'Product added.', form)
    if (saved) onDone()
  }
  return (
    <form noValidate onSubmit={form.submit(save)} className="card grid gap-3 sm:grid-cols-2">
      <Field form={form} name="name" label="Product name" className="sm:col-span-2" />
      <Field form={form} name="category" label="Category" options={catalog.categories.map((c) => c.name)} />
      <Field form={form} name="sub" label="Subcategory" options={subs} />
      <Field form={form} name="description" label="Description" rows={3} className="sm:col-span-2" />
      <Field form={form} name="brand" label="Brand" />
      <Field form={form} name="fabric" label="Fabric / material" />
      <Field form={form} name="price" label="Price (Rs.)" type="number" min="0" />
      <Field form={form} name="discountPrice" label="Discount price (Rs., optional)" type="number" min="0" />
      <Field form={form} name="gender" label="Gender" options={['Men', 'Women', 'Kids', 'Unisex']} />
      <Field form={form} name="sku" label="SKU" />
      <Choice form={form} name="colors" label="Available colours" options={Object.keys(COLORS)} swatch />
      <Choice form={form} name="sizes" label="Available sizes" options={[...new Set([...sizesFor(values.category), ...values.sizes])]} />
      <StockGrid form={form} colors={values.colors} sizes={sizes} />
      <div className="sm:col-span-2">
        {user.role === 'seller' && <label className="block text-sm font-medium">Product photos (up to {MAX_PHOTOS}, optional)
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="input mt-1" onChange={addPhotos} disabled={uploading || photos.length >= MAX_PHOTOS} />
        </label>}
        <p className="mt-1 text-xs text-ink/60" role="status">{uploading ? 'Uploading…' : 'Without photos, a drawing of the item is shown.'}</p>
        <div className="mt-2 flex gap-2">{photos.map((p, i) => (
          <div key={p.id} className="relative"><img src={p.url} alt={`Photo ${i + 1}`} className="size-20 rounded-xl object-cover" />
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos(photos.filter((x) => x !== p))} className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-ink text-xs text-white">×</button></div>
        ))}</div>
      </div>
      <Field form={form} name="fit" label="Fit and sizing advice (optional)" />
      <Field form={form} name="care" label="Washing instructions (optional)" />
      <Field form={form} name="returns" label="Return policy" rows={2} className="sm:col-span-2" />
      <Field form={form} name="shipping" label="Shipping information" rows={2} className="sm:col-span-2" />
      <div className="flex gap-2 sm:col-span-2"><Submit form={form}>{product ? 'Save changes' : 'Add product'}</Submit><button type="button" className="btn btn-light" onClick={onDone}>Cancel</button></div>
    </form>
  )
}
