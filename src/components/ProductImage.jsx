import { COLORS } from '../data/seed.js'

const shapes = {
  'T-shirts': ['M72 40 Q100 60 128 40 L172 62 L158 96 L140 88 L140 172 L60 172 L60 88 L42 96 L28 62 Z', 'M72 40 Q100 66 128 40'],
  Shirts: ['M70 40 L90 32 Q100 46 110 32 L130 40 L152 52 L176 148 L156 154 L140 92 L142 176 L58 176 L60 92 L44 154 L24 148 L48 52 Z', 'M100 46 V176 M90 32 L100 46 L110 32 M112 74 h18 v18 h-18 z'],
  Hoodies: ['M74 46 Q72 14 100 14 Q128 14 126 46 L152 56 L176 150 L154 156 L140 96 L142 174 L58 174 L60 96 L46 156 L24 150 L48 56 Z', 'M74 46 Q100 78 126 46 M76 126 h48 l10 30 h-68 z M90 66 v24 M110 66 v24'],
  Jackets: ['M72 34 L100 40 L128 34 L156 52 L178 154 L156 160 L140 96 L142 172 L58 172 L60 96 L44 160 L22 154 L44 52 Z', 'M100 40 V172 M72 34 L84 62 L100 40 L116 62 L128 34 M68 128 h18 M114 128 h18'],
  Dresses: ['M76 28 L90 28 Q100 46 110 28 L124 28 L134 64 L122 92 L164 180 L36 180 L78 92 L66 64 Z', 'M78 92 H122 M100 100 L90 180 M110 100 L130 180'],
  Skirts: ['M72 44 H128 L162 168 Q100 184 38 168 Z', 'M72 58 H128 M86 58 L70 174 M100 58 V176 M114 58 L130 174'],
  Sarees: ['M70 26 Q100 40 130 26 L140 70 L128 90 L156 182 L44 182 L72 90 L60 70 Z', 'M128 28 Q96 90 58 180 M138 62 Q112 110 88 182 M46 170 H154'],
  Jeans: ['M64 26 H136 L148 180 H114 L100 80 L86 180 H52 Z', 'M64 40 H136 M100 40 V80 M68 44 q4 16 22 14 M132 44 q-4 16 -22 14'],
  Joggers: ['M64 28 H136 L140 100 L128 172 H108 L100 82 L92 172 H72 L60 100 Z', 'M64 44 H136 M96 44 v20 M104 44 v20 M72 160 h20 M108 160 h20'],
  Sneakers: ['M24 120 L60 92 L84 110 L108 104 Q130 130 176 134 Q188 140 184 156 H24 Z', 'M24 144 H184 M86 112 l10 12 M98 110 l10 12 M110 112 l8 12'],
  Boots: ['M66 40 H112 L114 114 Q128 132 170 138 Q182 146 178 170 H66 Z', 'M66 154 H178 M66 58 H112 M90 40 v60'],
  Backpacks: ['M80 40 Q100 16 120 40 Q156 48 156 92 V172 H44 V92 Q44 48 80 40 Z', 'M68 110 H132 V156 H68 Z M68 126 H132 M80 44 Q100 30 120 44'],
  Handbags: ['M70 82 Q70 34 100 34 Q130 34 130 82 H166 L176 170 H24 L34 82 Z', 'M70 82 H130 M34 104 H166 M90 104 h20 v14 h-20 z'],
  Caps: ['M46 124 Q48 58 108 58 Q154 62 154 122 Q180 124 184 142 Q120 128 46 144 Z', 'M46 126 Q100 112 154 122 M106 58 Q92 84 94 120'],
  Scarves: ['M68 30 Q100 58 132 30 L148 44 L124 80 L138 180 H106 L100 92 L94 164 H62 L78 80 L52 44 Z', 'M68 162 h24 M108 174 h28 M80 80 L124 80'],
}

export default function ProductImage({ product, color = product.colors[0], view = 0, className = '' }) {
  const photo = product.images?.[view]
  if (product.images?.length) return <img src={photo || product.images[0]} alt={product.name} className={`aspect-square w-full object-cover ${className}`} />
  const [body, lines] = shapes[product.sub] || shapes['T-shirts']
  const light = color === 'White'
  // Views: 0 full, 1 close-up detail, 2 flat lay at an angle.
  return (
    <svg viewBox={view === 1 ? '45 30 110 110' : '0 0 200 200'} className={`aspect-square w-full ${className}`} role="img" aria-label={`${product.name} in ${color}`}>
      <g transform={view === 2 ? 'rotate(-12 100 100)' : undefined}>
        <ellipse cx="100" cy="186" rx="62" ry="5" fill="#000" opacity="0.07" />
        <path d={body} fill={COLORS[color] || '#999'} stroke={light ? '#c9c9c6' : 'none'} />
        <path d={lines} fill="none" stroke={light ? '#000' : '#fff'} strokeOpacity={light ? 0.25 : 0.5} strokeWidth="1.8" strokeLinejoin="round" />
      </g>
    </svg>
  )
}
