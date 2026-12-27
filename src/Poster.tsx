function Reel({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r='75' fill='#131d2b' stroke='#ffbc70' strokeWidth='3' />
      <circle r='65' fill='#263443' stroke='#965244' strokeWidth='3' />
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i} transform={`rotate(${60 * i})`}>
          <circle
            cy='-42'
            r='17'
            fill='#0b1421'
            stroke='#0c1522'
            strokeWidth='3'
          />
          <path
            d='M-16-40 A16 16 0 0 0 15-38'
            stroke='#c07a57'
            fill='none'
            strokeWidth='2'
          />
          <circle cy='-23' r='2' fill='#f6ad64' />
        </g>
      ))}
      <circle r='18' fill='#111c2a' stroke='#b2684d' strokeWidth='2' />
      <circle r='8' fill='#fac379' />
      <circle r='4' fill='#121927' />
    </g>
  )
}

export function Poster() {
  return (
    <svg
      className='poster'
      viewBox='0 0 480 720'
      role='img'
      aria-label='Now showing. A vintage film projector under the stars.'
    >
      <defs>
        <linearGradient id='night' x2='0' y2='1'>
          <stop stopColor='#0d2036' />
          <stop offset='.4' stopColor='#234766' />
          <stop offset='.73' stopColor='#ce6246' />
          <stop offset='1' stopColor='#ed9a52' />
        </linearGradient>
        <linearGradient id='light'>
          <stop stopColor='#fffdc2' />
          <stop offset='1' stopColor='#ffd789' />
        </linearGradient>
        <pattern id='lines' width='3' height='4' patternUnits='userSpaceOnUse'>
          <path stroke='#12243e' strokeOpacity='.3' d='M0 0h3' />
        </pattern>
        <filter id='grain'>
          <feTurbulence
            type='fractalNoise'
            baseFrequency='.69'
            numOctaves='3'
            stitchTiles='stitch'
          />
        </filter>
        <path
          id='spark'
          d='M0 -11 Q1 -1 8 0 Q1 1 0 11 Q-1 1 -8 0 Q-1 -1 0 -11'
          fill='#ffe3a4'
        />
      </defs>
      <rect width='480' height='720' fill='url(#night)' />
      {Array.from({ length: 104 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 73.53) % 480}
          cy={(i * i * 11.16) % 490}
          r={i % 4 === 0 ? 1.65 : 0.85}
          fill='#ffdeb0'
          opacity='.7'
        />
      ))}
      <g stroke='#f5ad6c' strokeWidth='2'>
        <path d='M39 99H132M39 106H120M348 99H441M360 106H441' />
      </g>
      <g
        fill='#ffe5b1'
        fontFamily='Big Shoulders Display'
        fontWeight='900'
        textAnchor='middle'
      >
        <text x='246' y='137' fontSize='96' letterSpacing='12'>
          NOW
        </text>
        <text
          x='240'
          y='263'
          fill='#c4553b'
          fontSize='136'
          textLength='405'
          lengthAdjust='spacingAndGlyphs'
        >
          SHOWING
        </text>
        <text
          x='240'
          y='257'
          fontSize='136'
          textLength='405'
          lengthAdjust='spacingAndGlyphs'
        >
          SHOWING
        </text>
      </g>
      <use href='#spark' x='83' y='65' />
      <use href='#spark' x='396' y='65' />
      <use href='#spark' x='58' y='336' />
      <use href='#spark' x='330' y='301' />
      <path
        fill='#e49054'
        d='M0 505q80 38 160-9l85 34 118-51 61 25 56-47v263H0'
      />
      <path
        fill='#a74537'
        d='m0 547 74-34 140 34 97-84 56-15 14-16 36 28 63-42v302H0'
      />
      <path
        fill='#61303a'
        d='m0 560 57-21 79 30 134-26 40 26 90-68 42-7 38-27v253H0'
      />
      <path fill='#243043' d='M0 565 180 590 269 559 339 578 480 515V720H0' />
      <path fill='url(#light)' d='M278 445 480 286V505L297 525Z' />
      <path fill='#fff5c2' d='M284 464 480 334V426L290 498Z' />
      <path
        fill='#ea954b'
        opacity='.55'
        d='M295 511 480 460V468ZM283 455 480 317V310Z'
      />
      <rect width='480' height='720' fill='url(#lines)' />
      <g transform='rotate(-14 154 541)'>
        <path fill='#101b29' d='M92 496 4 385h26l99 74 64-66h18l-39 113' />
        <Reel x={63} y={375} />
        <Reel x={218} y={375} />
        <rect
          x='30'
          y='452'
          width='195'
          height='136'
          rx='14'
          fill='#0e1929'
          stroke='#ef9657'
          strokeWidth='3'
        />
        <rect
          x='45'
          y='469'
          width='160'
          height='98'
          rx='7'
          fill='#263440'
          stroke='#8d5244'
          strokeWidth='2'
        />
        <path
          fill='#101a29'
          d='M224 490h45v61h-45zM265 487l36-10v85l-36-10zM16 479h14v86H16z'
        />
        <path
          stroke='#f5b265'
          strokeWidth='4'
          d='M299 478v83M231 500v42M259 500v42M242 500v42'
        />
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            d={`M61 ${487 + i * 12}h66`}
            stroke='#101929'
            strokeWidth='6'
          />
        ))}
        <circle
          cx='167'
          cy='519'
          r='23'
          fill='#0b1423'
          stroke='#a75a3e'
          strokeWidth='3'
        />
        <circle cx='167' cy='519' r='13' fill='#eead5c' />
      </g>
      <path
        fill='#0e1826'
        d='M109 574h95v42h-95zM131 607 68 720H44l65-113Zm34 0h21l75 113h-29zM143 616h19v104h-19zM0 647l76-28 54 21 69-16 79 8 104-38 65 10 33-21v137H0Z'
      />
      <g stroke='#edac64' strokeWidth='2'>
        <path fill='none' d='M16 16H464V704H16Z' />
        <path d='M40 665H197M283 665H440' />
      </g>
      <use href='#spark' x='240' y='665' />
      <use href='#spark' x='218' y='665' />
      <use href='#spark' x='262' y='665' />
      <rect
        width='480'
        height='720'
        filter='url(#grain)'
        opacity='.21'
        style={{ mixBlendMode: 'screen' }}
      />
    </svg>
  )
}
