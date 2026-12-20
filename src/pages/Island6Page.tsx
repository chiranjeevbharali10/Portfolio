import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { IslandScene } from '../components/island6/IslandScene'
import { Overlay } from '../components/island6/Overlay'
import { randomSequence } from '../components/island6/model'
import '../components/island6/island.css'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const PortfolioSections = lazy(() => import('../components/island6/PortfolioSections'))

function supportsWebGL() {
  const context = document.createElement('canvas').getContext('webgl2')
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  return Boolean(context)
}

function constellation(seed: number) {
  const random = randomSequence(seed)
  return Array.from({ length: 195 }, (_, i) => {
    const x = Math.floor(random() * 1600), y = Math.floor(random() * 900)
    return 'M' + x + ' ' + y + (i % 20 === 0
      ? 'l1 3 3 1 -3 1 -1 3 -1 -3 -3 -1 3 -1z'
      : 'h1.7v1.7h-1.7z')
  }).join('')
}

const stars = [constellation(1), constellation(2), constellation(3)]

function Sky() {
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <div className="i6-dusk" />
      <div className="i6-clouds" />
      <svg className="i6-stars" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        {stars.map((path, i) => <path d={path} key={i} fill={i === 1 ? '#ffefb2' : 'white'} />)}
      </svg>
      <svg className="i6-moon" viewBox="0 0 100 100">
        <path fill="#ffefaa" d="M53 5A46 46 0 1 0 94 68A46 46 0 0 1 53 5Z" />
      </svg>
    </div>
  )
}

function JourneyTransition({ fallback }: { fallback: boolean }) {
  return (
    <div className="i6-handoff" aria-hidden="true">
      {fallback && <svg width="32" height="52" viewBox="0 0 32 52" fill="currentColor">
        <path d="M16 1 31 26 16 51 1 26Z" fillOpacity=".24" stroke="currentColor" />
        <path d="M16 1 22 26 16 51 10 26Z" fillOpacity=".82" />
        <path d="M16 1 10 26H1Z" fillOpacity=".45" />
        <path d="M22 26H31L16 51Z" fillOpacity=".32" />
        <path d="M16 1 22 26 16 51 10 26Z M1 26H31" fill="none" stroke="white" strokeOpacity=".78" />
      </svg>}
      <span>My journey</span>
    </div>
  )
}

export function Island6Page({ onReady }: { onReady: () => void }) {
  const section = useRef<HTMLElement>(null)
  const progress = useRef(0)
  const handoff = useRef({ fade: 0, center: 0, shrink: 0 })
  const [webGL, setWebGL] = useState(supportsWebGL)
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [active, setActive] = useState(true)
  const fallback = !webGL || reduced

  useEffect(() => {
    // The poster and deep links below the island don't need a WebGL frame.
    if (fallback || !active) {
      onReady()
      return
    }
    // Don't block navigation if the device stalls while initializing WebGL.
    const timeout = window.setTimeout(onReady, 2500)
    return () => window.clearTimeout(timeout)
  }, [active, fallback, onReady])

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReduced(motion.matches)
    const root = document.documentElement
    root.classList.add('no-scrollbar')
    motion.addEventListener('change', change)
    const el = section.current!
    const lost = () => setWebGL(false)
    el.addEventListener('webglcontextlost', lost, true)
    return () => {
      root.classList.remove('no-scrollbar')
      motion.removeEventListener('change', change)
      el.removeEventListener('webglcontextlost', lost, true)
    }
  }, [])

  useGSAP(() => {
    const el = section.current!
    const words = el.querySelectorAll<HTMLElement>('.i6-intro b')
    const targets = el.querySelectorAll<HTMLElement>('.i6-nav-title span')
    // Timeline units are viewport heights. The island finishes its orbit after
    // two screens and holds its night pose as the stats dissolve into Flow.
    const sync = (trigger: ScrollTrigger) => {
      progress.current = Math.min(1, trigger.progress * 1.5)
    }
    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: {
        trigger: el, start: 'top top', end: 'bottom bottom', scrub: true,
        invalidateOnRefresh: true, onUpdate: sync, onRefresh: sync,
      },
    })
    const distance = reduced ? 0 : 40
    tl.to('.i6-copy', { autoAlpha: 0, y: -distance, duration: .75 }, 0)
      .to('.i6-footer', { autoAlpha: 0, y: distance, duration: .75 }, .1)
    if (!reduced) {
      words.forEach((word, i) => {
        const origin = word.parentElement!
        const dest = targets[i]
        tl.to(word, {
          transformOrigin: '0 0',
          x: () => dest.getBoundingClientRect().left - origin.getBoundingClientRect().left,
          y: () => dest.getBoundingClientRect().top - origin.getBoundingClientRect().top,
          scale: () => dest.offsetWidth / origin.offsetWidth, duration: 1.05,
        }, 0)
      })
      tl.to('.i6-nav-title i', { opacity: 1, duration: .3 }, .76)
    }
    tl.to('.i6-intro h1, .i6-nav-title', { autoAlpha: 0, duration: .4 }, reduced ? .2 : 1.2)
      .to('.i6-clouds', { opacity: .075, duration: .6, ease: 'sine.inOut' }, .76)
      .to('.i6-dusk, .i6-clouds', { opacity: 0, duration: .36 }, 1.4)
      .to('.i6-stars', { opacity: 1, duration: .46 }, 1.08)
      .to('.i6-header, .i6-intro h1, .i6-nav-title', { color: '#fff8f0', duration: .1 }, .99)
      .to('.i6-moon', { opacity: 1, duration: .29 }, 1.46)
      .fromTo('.i6-facts', { autoAlpha: 0, y: distance }, { autoAlpha: 1, y: 0, duration: .65, ease: 'power2.out' }, 1.6)
      .to('.i6-interface', { autoAlpha: 0, duration: .6, ease: 'sine.inOut' }, 2.4)
      .to(handoff.current, { fade: 1, duration: .6, ease: 'sine.inOut' }, 2.4)
    if (fallback) {
      tl.to('.i6-poster', {
        opacity: () => matchMedia('(orientation: portrait)').matches ? .16 : .46,
        duration: .55,
      }, .95)
    }

    // Keep the same canvas alive through the gap until Flow covers the crystal.
    const syncActive = (trigger: ScrollTrigger) => setActive(trigger.progress < 1)
    const transition = gsap.timeline({
      scrollTrigger: {
        trigger: el, start: 'bottom bottom', end: 'bottom -25%', scrub: true,
        onUpdate: syncActive, onRefresh: syncActive,
      },
      defaults: { ease: 'sine.inOut' },
    })
      .to(handoff.current, { center: 1, duration: .42 }, 0)
      .to('.i6-handoff', { autoAlpha: 1, duration: .18 }, fallback ? 0 : .27)
      .to('.i6-handoff span', { opacity: 0, duration: .19 }, .74)
      .to(handoff.current, { shrink: 1, duration: .41 }, .61)
      .to('.i6-stage', { autoAlpha: 0, duration: .14 }, 1.11)
    if (fallback) {
      transition.to('.i6-handoff svg', { color: '#35fe5d', scale: reduced ? 1 : .26, duration: .41 }, .61)
    }

    let mounted = true
    document.fonts.ready.then(() => { if (mounted) ScrollTrigger.refresh() })
    return () => { mounted = false }
  }, { scope: section, dependencies: [reduced, fallback], revertOnUpdate: true })

  return (
    <div className="bg-black overflow-x-clip">
      <section ref={section} className="i6-journey" aria-label="Floating island">
        <div className="i6-stage" data-active={active}>
          <div className="i6-interface absolute inset-0"><Sky /></div>
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            {fallback
              ? <div className="i6-interface absolute inset-0"><img className="i6-poster" alt="" src="/Island_frontPage.webp" /></div>
              : <IslandScene progress={progress} active={active} handoff={handoff} onReady={onReady} />}
          </div>
          <div className="i6-interface absolute inset-0"><Overlay /></div>
          <JourneyTransition fallback={fallback} />
        </div>
      </section>
      <Suspense fallback={<div className="h-screen" />}>
        <PortfolioSections webGL={webGL} reduced={reduced} />
      </Suspense>
    </div>
  )
}
