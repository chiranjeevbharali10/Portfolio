import { useEffect, useRef } from 'react'
import type { ShoreView } from './render'
import { roles } from './lettering'

export function AsciiShore({ reduced }: { reduced: boolean }) {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = container.current!
    let visible = false, disposed = false, started = false
    let worker: Worker | undefined
    let update: ((view: ShoreView | null) => void) | undefined

    let densityCheck: number

    const createCanvas = () => {
      const canvas = document.createElement('canvas')
      canvas.className = 'block h-full w-full'
      host.replaceChildren(canvas)
      return canvas
    }

    // Older browsers can run the same canvas renderer without a worker.
    const drawLocally = async () => {
      worker?.terminate()
      worker = undefined
      update = undefined
      const { createShore } = await import('./render')
      if (disposed) return
      update = createShore(createCanvas())
      sync()
    }

    function sync() {
      const width = host.clientWidth, height = host.clientHeight
      const inView = visible && !document.hidden && width > 0 && height > 0
      clearInterval(densityCheck)
      if (!inView) {
        update?.(null)
        return
      }
      const view = { width, height, dpr: window.devicePixelRatio, reduced }
      // A display change may update DPR without firing a CSS resize event.
      densityCheck = window.setInterval(() => {
        if (window.devicePixelRatio !== view.dpr) sync()
      }, 500)
      if (started) {
        update?.(view)
        return
      }
      started = true
      if (typeof Worker !== 'undefined' && typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function') {
        try {
          worker = new Worker(new URL('./shore.worker.ts', import.meta.url), { type: 'module' })
          worker.onerror = drawLocally
          const canvas = createCanvas().transferControlToOffscreen()
          worker.postMessage({ canvas, view }, [canvas])
          update = (view) => worker?.postMessage({ view })
          return
        } catch {
          // Canvas transfer can be unavailable even when the method exists.
        }
      }
      void drawLocally()
    }

    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio > 0
      sync()
    }, { threshold: .001 })
    // Let the existing canvas fill the space while a phone's address bar moves.
    // Rebuild the grid once the viewport has settled.
    let timer: number
    const resize = new ResizeObserver(() => {
      if (!visible) return
      clearTimeout(timer)
      timer = window.setTimeout(sync, 120)
    })
    visibility.observe(host)
    resize.observe(host)
    document.addEventListener('visibilitychange', sync)
    return () => {
      disposed = true
      clearTimeout(timer)
      clearInterval(densityCheck)
      visibility.disconnect()
      resize.disconnect()
      document.removeEventListener('visibilitychange', sync)
      update?.(null)
      worker?.terminate()
      host.replaceChildren()
    }
  }, [reduced])

  return (
    <div
      ref={container}
      id="waves"
      role="img"
      aria-label={`Waves of blue ASCII characters break on a golden shore behind the words ${roles.join(', ')}.`}
      className="i6-shore"
    />
  )
}
