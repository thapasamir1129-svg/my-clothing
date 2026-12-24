import { useEffect, useState } from 'react'
import { useStore } from '../../store/store.jsx'
import * as act from '../../store/actions.js'
import { COLORS, sizesFor } from '../../data/seed.js'
import { Field, Submit, useForm } from '../../components/ui.jsx'
import { readImage } from '../../lib/utils.js'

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

export default function ProductForm({ product, onDone }) {
  const { db, run, toast } = useStore()
  const [images, setImages] = useState(product?.images || [])
  const form = useForm({
    name: product?.name || '', category: product?.category || db.categories[0].name, sub: product?.sub || db.categories[0].subs[0],
    description: product?.description || '', brand: product?.brand || '', price: product?.price ?? '', discountPrice: product?.discountPrice || '',
    sizes: product?.sizes || [], colors: product?.colors || [], fabric: product?.fabric || '', care: product?.care || '', fit: product?.fit || '', gender: product?.gender || 'Unisex',
    stock: product?.stock ?? '', sku: product?.sku || `MC-${Date.now().toString().slice(-6)}`,
    returns: product?.returns || '7-day return for unused items with tags.', shipping: product?.shipping || 'Ships within 2 working days.',
  }, {
    name: 'required', description: 'required', brand: 'required', fabric: 'required', sku: 'required', returns: 'required', shipping: 'required',
    price: 'positive', stock: 'whole',
    discountPrice: (v, all) => (!v || (Number(v) > 0 && Number(v) < Number(all.price)) ? '' : 'Discount price must be below the price.'),
    sizes: (v) => (v.length ? '' : 'Choose at least one size.'),
    colors: (v) => (v.length ? '' : 'Choose at least one colour.'),
  })
  const subs = db.categories.find((c) => c.name === form.values.category)?.subs || []
  useEffect(() => { if (!subs.includes(form.values.sub)) form.set('sub', subs[0]) }, [form.values.category])

  const addImages = async (e) => {
    const files = [...e.target.files].slice(0, 4 - images.length)
    try { setImages([...images, ...(await Promise.all(files.map((f) => readImage(f, 600))))]) } catch (err) { toast(err.message, true) }
    e.target.value = ''
  }
  const save = (v) => {
    const data = { ...v, price: Number(v.price), discountPrice: Number(v.discountPrice) || 0, stock: Number(v.stock), images, id: product?.id }
    if (run((d) => act.saveProduct(d, data), product ? 'Product updated.' : 'Product added.')) onDone()
  }
  return (
    <form noValidate onSubmit={form.submit(save)} className="card grid gap-3 sm:grid-cols-2">
      <Field form={form} name="name" label="Product name" className="sm:col-span-2" />
      <Field form={form} name="category" label="Category" options={db.categories.map((c) => c.name)} />
      <Field form={form} name="sub" label="Subcategory" options={subs} />
      <Field form={form} name="description" label="Description" rows={3} className="sm:col-span-2" />
      <Field form={form} name="brand" label="Brand" />
      <Field form={form} name="fabric" label="Fabric / material" />
      <Field form={form} name="price" label="Price (Rs.)" type="number" min="0" />
      <Field form={form} name="discountPrice" label="Discount price (Rs., optional)" type="number" min="0" />
      <Choice form={form} name="sizes" label="Available sizes" options={[...new Set([...sizesFor(form.values.category), ...form.values.sizes])]} />
      <Choice form={form} name="colors" label="Available colours" options={Object.keys(COLORS)} swatch />
      <Field form={form} name="gender" label="Gender" options={['Men', 'Women', 'Kids', 'Unisex']} />
      <Field form={form} name="stock" label="Stock quantity" type="number" min="0" />
      <Field form={form} name="sku" label="SKU" />
      <div className="sm:col-span-2">
        <label className="block text-sm font-medium">Product images (up to 4, optional)
          <input type="file" accept="image/*" multiple className="input mt-1" onChange={addImages} disabled={images.length >= 4} />
        </label>
        <p className="mt-1 text-xs text-ink/60">Without photos, a drawing of the item is shown. Images are shrunk and kept in this browser only.</p>
        <div className="mt-2 flex gap-2">{images.map((src, i) => (
          <div key={i} className="relative"><img src={src} alt={`Upload ${i + 1}`} className="size-20 rounded-xl object-cover" />
            <button type="button" aria-label={`Remove image ${i + 1}`} onClick={() => setImages(images.filter((_, j) => j !== i))} className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-ink text-xs text-white">×</button></div>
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
