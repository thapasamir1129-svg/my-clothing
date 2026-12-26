const cm = (inches) => Math.round(inches * 2.54)
const range = (a, b) => `${a} in / ${cm(a)} cm${b || ''}`

const charts = {
  clothes: {
    title: 'Men, women and unisex', head: ['Size', 'Chest', 'Waist'],
    rows: [['XS', 34, 27], ['S', 36, 29], ['M', 38, 31], ['L', 40, 33], ['XL', 42, 35], ['XXL', 44, 37]].map(([s, c, w]) => [s, range(c), range(w)]),
    tip: 'Measure around the fullest part of your chest and the narrowest part of your waist. Keep the tape level and not tight.',
  },
  kids: {
    title: 'Kids', head: ['Age', 'Height', 'Chest'],
    rows: [['2-3Y', '92 to 98 cm', '53 cm'], ['4-5Y', '104 to 110 cm', '57 cm'], ['6-7Y', '116 to 122 cm', '61 cm'], ['8-9Y', '128 to 134 cm', '66 cm']],
    tip: 'Go by height first. If your child is between two sizes, choose the larger one.',
  },
  shoes: {
    title: 'Shoes', head: ['EU size', 'Foot length'],
    rows: [['36', '23 cm'], ['37', '23.5 cm'], ['38', '24 cm'], ['39', '25 cm'], ['40', '25.5 cm'], ['41', '26 cm'], ['42', '26.5 cm'], ['43', '27.5 cm'], ['44', '28 cm'], ['45', '29 cm']],
    tip: 'Stand on paper, mark your heel and longest toe, and measure between them. Do this in the evening, when feet are largest.',
  },
}

const kindOf = (p) => (p.category === 'Shoes' ? 'shoes' : p.gender === 'Kids' ? 'kids' : 'clothes')
export const hasSizes = (p) => !(p.sizes.length === 1 && p.sizes[0] === 'Free')

// With a product, shows only the chart that fits it. Without one, shows all three.
export default function SizeGuide({ product }) {
  return (product ? [kindOf(product)] : Object.keys(charts)).map((k) => {
    const c = charts[k]
    return (
      <section key={k} className="mb-8 last:mb-0">
        {!product && <h2 className="mb-3 text-2xl">{c.title}</h2>}
        <table className="w-full text-left text-sm">
          <thead className="bg-mist"><tr>{c.head.map((h) => <th key={h} className="p-2.5 font-medium">{h}</th>)}</tr></thead>
          <tbody>{c.rows.map((r) => <tr key={r[0]} className={`border-b border-ink/10 ${product && !product.sizes.includes(r[0]) ? 'text-ink/60' : ''}`}>{r.map((v, i) => <td key={i} className="p-2.5">{v}</td>)}</tr>)}</tbody>
        </table>
        <p className="mt-3 text-sm text-ink/70">{c.tip}</p>
        {product?.fit && <p className="mt-2 text-sm"><b className="font-medium">This item:</b> {product.fit}</p>}
      </section>
    )
  })
}
