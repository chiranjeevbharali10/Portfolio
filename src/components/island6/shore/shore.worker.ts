import { createShore, type ShoreView } from './render'

let update: ReturnType<typeof createShore>

self.onmessage = ({ data }: MessageEvent<{ canvas?: OffscreenCanvas, view: ShoreView | null }>) => {
  if (data.canvas) update = createShore(data.canvas)
  update(data.view)
}
