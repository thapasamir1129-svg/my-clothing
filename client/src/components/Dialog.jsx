import { useLayoutEffect, useRef } from 'react'

// The browser's own dialog: it keeps keyboard focus inside, closes on Escape and gives focus back afterwards.
export function Dialog({ label, onClose, className = '', children, ...rest }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={label} className={`bg-white text-ink backdrop:bg-black/40 ${className}`} {...rest}
      onCancel={(e) => { if (e.target !== ref.current) return; e.preventDefault(); onClose() }}
      onMouseDown={(e) => { // a press outside the box
        if (e.target !== ref.current) return
        const r = ref.current.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose()
      }}>
      {children}
    </dialog>
  )
}
