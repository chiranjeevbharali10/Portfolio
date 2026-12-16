import { randomSequence, type Block } from './model'

// A second seed keeps the original island stable when adding garden details.
export function dressGarden(blocks: Block[], marble: Block[], gold: Block[]) {
  const random = randomSequence(107)
  for (const side of [-1, 1]) {
    // Amphorae with two loop handles, a dark neck and a gilded belly.
    for (const [x, y, z] of [[side*1.35, 1.015, .91], [side*2.53, .018, -1.3]]) {
      for (const [dy, width, h] of [[.045,.22,.09],[.16,.28,.17],[.28,.35,.15],[.39,.26,.09],[.48,.15,.12],[.55,.23,.05]]) {
        blocks.push([x,y+dy,z,width,h,width,dy === .48 ? '#482733' : '#bb5b35'])
      }
      gold.push([x,y+.3,z,.36,.055,.36,'#ffbd53'])
      for (const s of [-1,1]) {
        blocks.push([x+s*.2,y+.421,z,.048,.19,.057,'#803d25'])
        blocks.push([x+s*.145,y+.51,z,.15,.042,.06,'#a54d24'])
      }
    }
    // Short paths branch around the shrine toward the rear terrace.
    for (let i=0; i<13; i++) {
      const a = i*.18
      const x = side*(1.33+1.79*Math.sin(a))
      marble.push([x,.026,2.97-i*.48,.29+random()*.16,.056,.31+random()*.08,'#ad9f96'])
    }
    for (const [x,z] of [[3.22,2.52],[1.53,3.39],[2.38,.05],[2.92,-2.63],[.86,-3.16],[3.91,.19]]) {
      for (let i=0; i<12; i++) {
        const dx = side*x + random()*.71-.35, dz=z+random()*.41-.2
        const h=.09+random()*.22
        blocks.push([dx,h/2,dz,.15,h,.17,i%4===0?'#4c494a':i%2?'#496b28':'#608422'])
        if (i%3===0) blocks.push([dx,h+.038,dz,.091,.11,.098,i%2?'#ff79a3':'#ffd287'])
      }
    }
    // Copper-bearing seams, amethyst clusters and vines on the exposed cliffs.
    for (const [x,z] of [[1.29,3.87],[2.24,3.83],[3.61,3.26],[4.54,1.23],[4.43,-1.82],[1.86,-3.86]]) {
      for (let i=0; i<6; i++) {
        const h=.21+random()*.6
        blocks.push([side*(x-.27+i*.095),-.68-h*.5,z-.06,.15,h,.17,
          ['#682e52','#b05180','#df8d89','#984269'][i%4],side*(i-3)*.08])
      }
      for (let i=0; i<13; i++) {
        const w=.16-i*.008
        blocks.push([side*(x+.12*Math.sin(i)), -.09*i, z+.073, w,.13,.14,i%2?'#637832':'#3b5a25'])
      }
    }
  }
}

// Small outcrops share the main island's voxel scale and tapered profile.
export function outcrop(kind: 'ruin' | 'grove' | 'spire') {
  const random = randomSequence(kind==='ruin'?21:73)
  const blocks: Block[] = []
  const box = (...args: Block) => blocks.push(args)
  for (let i=-5; i<=5; i++) for (let j=-4; j<=4; j++) {
    const r = Math.hypot(i/5.6,j/4.3)
    if (r>1) continue
    const h=.38+(1-r)*1.42+random()*.29
    box(i*.29,-h*.5,j*.29,.293,h,.293,random()>.5?'#5e354f':'#40223f')
    box(i*.29,0,j*.29,.293,.14,.293,random()>.5?'#748537':'#88973c')
  }
  for (let i=0; i<9; i++) {
    const a=i*2.4
    const w=.065+random()*.16
    box(Math.cos(a)*1.83,-.45-random()*1.14,Math.sin(a)*1.44,w,w*1.32,w,'#72546a')
  }
  if (kind==='grove') {
    box(0,.68,0,.24,1.36,.23,'#442235')
    for (const s of [-1,1]) box(s*.32,.95,0,.15,.87,.15,'#542535',-s*.89)
    for (let i=-5; i<=5; i++) for (let j=-3; j<=3; j++) {
      const h=1-Math.hypot(i/6,j/4)
      if(h<=0) continue
      box(i*.206,1.35+h*.51,j*.205,.21,.37+h*.52,.21,random()>.5?'#f589ac':'#c4547c')
    }
  } else {
    for (const x of [-.79,0,.79]) {
      const h=kind==='spire' ? (x===0?2.4:.54) : (x<0?.64:1.63)
      box(x,.14,0,.56,.24,.55,'#c7a594')
      box(x,h/2+.22,0,.3,h,.32,'#f2dece')
      box(x,h+.22,0,.47,.14,.46,'#ffebcd')
    }
    if(kind==='ruin') {
      box(.39,2.04,0,1.54,.24,.56,'#e5ccb4')
      box(.42,2.21,0,1.65,.1,.62,'#847d3e')
      for(let i=0;i<7;i++) box(.93+random()*.17,2.13-i*.12,.26,.12,.16,.15,'#657236')
    }
  }
  return blocks
}
