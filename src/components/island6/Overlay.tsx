import { ArrowLeft, ArrowUpRight, Mouse } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useRef } from 'react'

const GithubIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" /><path d="M9 18c-4.51 2-5-2-7-2" /></svg>
);

const LinkedinIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect width="4" height="12" x="2" y="9" /><circle cx="4" cy="4" r="2" /></svg>
);
const linkedin = 'https://www.linkedin.com/in/chiranjeev-bharali-2885aa323/'
const github = 'https://github.com/chiranjeevbharali10'
const links = [
  ['My journey', '#flow'], ['Skills', '#skills'], ['Projects', '/projects'], ['Relax', '/relax'],
]
const facts = [
  ['Precision', 92, '✦'], ['Engineering', 88, '✕'], ['Design thinking', 90, '◇'], ['Creativity', 85, '✧'],
] as const

export function Overlay() {
  const menu = useRef<HTMLDetailsElement>(null)
  const close = () => { if (menu.current) menu.current.open = false }

  return (
    <>
      <header className="i6-header font-kefir">
        <a className="i6-pill" href={linkedin} target="_blank" rel="noopener noreferrer">
          Let's work <span className="text-lg leading-none">+</span>
        </a>
        <details ref={menu} className="relative ml-auto"
          onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close() }}
          onKeyDown={e => { if (e.key === 'Escape') close() }}>
          <summary className="i6-pill list-none cursor-pointer">Menu</summary>
          <nav className="absolute right-0 top-full mt-2 w-44 rounded-2xl border border-white/60 bg-white/95 p-2 text-black shadow-xl">
            {links.map(([label, to]) => (
              <Link key={to} className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-pink-100"
                to={to} onClick={close}>
                {label}<ArrowUpRight size={15} />
              </Link>
            ))}
          </nav>
        </details>
        <Link to="/" aria-label="Back to home" className="i6-pill i6-back"><ArrowLeft size={16} /></Link>
      </header>
      <div className="i6-nav-title font-incompleeta-light" aria-hidden="true">
        <span>CREATIVE</span><i>✦</i><span>DEVELOPER</span>
      </div>
      <div className="i6-intro font-kefir">
        <div className="i6-copy flex items-center gap-2 tracking-widest uppercase">✦ Welcome to my world</div>
        <h1 className="font-incompleeta-light glow-text" aria-label="Creative Developer">
          <span><b>CREATIVE</b></span>
          <span><b>DEVELOPER</b></span>
        </h1>
        <p className="i6-copy">I build experiences that merge creativity with code.</p>
        <a href={linkedin} className="i6-copy i6-cta" target="_blank" rel="noopener noreferrer">
          Let's work together <ArrowUpRight size={16} />
        </a>
      </div>
      <footer className="i6-footer font-kefir">
        <div className="flex gap-2">
          <a href={github} target="_blank" rel="noopener noreferrer" className="i6-pill"><GithubIcon /> GitHub</a>
          <a href={linkedin} target="_blank" rel="noopener noreferrer" className="i6-pill"><LinkedinIcon /> LinkedIn</a>
        </div>
        <div className="i6-scroll"><Mouse size={20} strokeWidth={1.5} /> Scroll to explore</div>
        <div className="i6-pill"><span className="h-2 w-2 rounded-full bg-pink-500 shadow-[0_0_8px_#ec4899]" /> Available for work</div>
      </footer>
      <section aria-label="Developer facts" className="i6-facts font-minecraft">
        <div className="i6-edition flex justify-between tracking-widest uppercase">
          <div>Developer facts <span className="block mt-1 text-[#ffb6c1]">01 / 01</span></div>
          <div>v1.0 <span className="text-[#ffb6c1]">+</span></div>
        </div>
        <div className="i6-bio">
          <div>
            <strong>100%</strong>
            <p>dedicated to pixel-perfect execution,<br /> immersive animations, and<br /> flawless web performance.</p>
          </div>
          <div className="i6-divider" aria-hidden="true">◆</div>
          <div>
            <h2>A developer who thinks<br /> like a <span>designer.</span></h2>
            <p>I craft digital experiences by blending engineering, creativity, and thoughtful design — turning ideas into products that feel intuitive, human, and memorable.</p>
          </div>
        </div>
        <div className="i6-stats">
          {facts.map(([label, value, icon]) => (
            <div className="i6-stat" key={label}>
              <div className="flex justify-between gap-1">
                <div><span aria-hidden="true">{icon} </span>{label}</div>
                <span className="text-[#ffb6c1]">{value}%</span>
              </div>
              <div className="i6-meter"><div style={{ width: value + '%' }} /></div>
            </div>
          ))}
          <div className="i6-hint">Scroll to explore +</div>
        </div>
      </section>
    </>
  )
}
