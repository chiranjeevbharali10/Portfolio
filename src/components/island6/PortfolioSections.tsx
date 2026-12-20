import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { FlowJourney } from '../FlowJourney'
import { SkillsShooter } from '../skills-shooter/SkillsShooter'
import { ProjectsInvite } from '../ProjectsInvite'
import { RelaxInvite } from '../RelaxInvite'
import { AsciiShore } from './shore/AsciiShore'
import { lenis } from '../../utils/smoothScroll'

export default function PortfolioSections({ webGL, reduced }: { webGL: boolean, reduced: boolean }) {
  const flow = useRef<HTMLDivElement>(null)
  const [nearRoad, setNearRoad] = useState(false)
  const { hash, key } = useLocation()

  useEffect(() => {
    // The car and roadside sprites each create a renderer. Wait until the road is nearby.
    const observer = new IntersectionObserver(([entry]) => setNearRoad(entry.isIntersecting), {
      rootMargin: '50% 0px',
    })
    observer.observe(flow.current!)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      ScrollTrigger.refresh()
      const target = document.getElementById(hash.slice(1))
      if (!target) return
      const offset = hash === '#flow' ? window.innerHeight * 1.5 : 0
      const top = target.getBoundingClientRect().top + window.scrollY + offset
      if (lenis) lenis.scrollTo(top, { immediate: true, force: true })
      else window.scrollTo({ top, behavior: 'instant' })
    })
    return () => cancelAnimationFrame(frame)
  }, [hash, key])

  return (
    <>
      <div id="flow" ref={flow} className="overflow-x-clip"><FlowJourney render3D={webGL && nearRoad} /></div>
      <div id="skills"><SkillsShooter staticOnly={!webGL} /></div>
      <div className="grid gap-4 bg-[#050505] px-3 pb-16 pt-12 sm:px-6 md:gap-5 md:pb-24 md:pt-24 lg:h-[100svh] lg:grid-rows-2 lg:px-10">
        <ProjectsInvite />
        <RelaxInvite />
      </div>
      <AsciiShore reduced={reduced} />
    </>
  )
}
