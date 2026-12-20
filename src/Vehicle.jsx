import React, { useId } from 'react'

// Illustrative silhouettes. Body shape and paint come from the listing.
// Each palette supplies the highlight, base coat, shadow and studio backdrop.
const finishes = {
  Blue:   ['#b1ddfc', '#326aa3', '#0d284b', '#a2b4ca'],
  Silver: ['#ffffff', '#b1b9c1', '#454f60', '#b9c6d2'],
  Gray:   ['#d6dce3', '#626b74', '#252c37', '#c7bdaf'],
  Black:  ['#99a4b0', '#29303e', '#070c13', '#bcbfcb'],
  White:  ['#ffffff', '#f7f9fd', '#949eae', '#9bafba'],
  Green:  ['#c4d9ca', '#416c62', '#0f2f30', '#b2c3b8'],
  Red:    ['#ffc7ad', '#bd3936', '#5c141f', '#ceb7b0'],
}

const profiles = {
  RAV4: {
    roof: 'M76 196 L85 177 L113 113 L103 107 Q198 97 332 104 Q356 105 376 118 L448 166',
    glass: 'M123 115 Q212 106 330 112 Q353 113 375 127 L437 169 L104 166 Z',
    post: 'M174 109 L191 108 L180 168 L164 168 Z',
    arch: 'M103 271 L109 237 L133 211 L183 205 L211 229 L223 274 M414 274 L422 239 L452 211 L497 207 L526 232 L537 273',
    belt: 'M85 173 L346 179 L455 173 L547 190 L399 187 L210 197 Z',
    tail: 'M80 178 L162 184 L147 198 L75 201 Z',
    spokes: 5,
  },
  NX: {
    roof: 'M73 198 L101 163 L148 127 L135 120 Q239 103 323 114 Q357 118 387 134 L450 170',
    glass: 'M137 157 L175 124 Q254 112 322 121 Q354 125 385 142 L436 173 L227 170 Z',
    post: 'M190 119 L206 118 L189 167 L175 165 Z',
    arch: 'M100 270 C103 181 220 182 222 274 M415 274 C418 181 536 183 537 273',
    belt: 'M95 168 L251 189 Q364 198 447 177 L559 191 L387 203 Z',
    tail: 'M88 173 L177 190 L118 195 L73 193 Z',
    spokes: 8,
  },
  RX: {
    roof: 'M62 197 L80 164 L130 120 L112 114 Q230 97 316 106 Q353 110 376 123 L461 170',
    glass: 'M98 159 L152 119 Q233 105 315 113 Q347 115 374 132 L445 173 L244 168 Z',
    post: 'M150 117 L174 117 L154 166 L137 163 Z',
    arch: 'M100 270 C103 181 220 182 222 274 M415 274 C418 181 536 183 537 273',
    belt: 'M70 169 L248 179 L395 197 L475 178 L558 190 L398 205 L208 188 Z',
    tail: 'M72 172 L181 183 L140 190 L64 191 Z',
    spokes: 10,
  },
}

function Wheel({ x, spokes, metal, tire }) {
  return (
    <g transform={`translate(${x} 266)`}>
      <circle r="51" fill={tire} stroke="#11141b" strokeWidth="2"/>
      <circle r="46" fill="none" stroke="#171c22" strokeWidth="2"/>
      <circle r="37" fill="#171c23" stroke={metal} strokeWidth="3"/>
      <circle r="30" fill="#474e56" stroke="#262d36" strokeWidth="2"/>
      <circle r="25" fill="none" stroke="#252a32" strokeDasharray="1.5 5" strokeWidth="3"/>
      <path d="M-25 -15 H-18 V14 H-26 Q-33 0 -25 -15" fill="#1a1e26"/>
      {Array.from({ length: spokes }, (_, i) => (
        <g key={i} transform={`rotate(${i * 360 / spokes})`}>
          <path d="M-6 -5 L-8 -35 L-3 -36 L1 -17 L7 -35 L11 -34 L6 -4 Z" fill="#111820"/>
          <path d="M-4 -6 L-7 -35 L-4 -36 L0 -13 L7 -35 L10 -35 L4 -7 Z" fill={metal}/>
        </g>
      ))}
      <circle r="10" fill="#515760" stroke={metal}/>
      <circle r="6.5" fill="none" stroke="#171c22" strokeWidth="2" strokeDasharray="2 6.17"/>
      <circle r="4" fill={metal}/>
    </g>
  )
}

export default function Vehicle({ car }) {
  // Multiple cards, comparison rows and dialogs can share a document.
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = key => `vehicle-${prefix}-${key}`
  const fill = key => `url(#${id(key)})`
  const [light, base, dark, backdrop] = finishes[car.paint] || finishes.Silver
  const shape = profiles[car.model] || profiles.NX
  const square = car.model === 'RAV4'
  const rear = car.model === 'RX' ? 58 : 73
  return (
    <svg viewBox="0 0 640 390" preserveAspectRatio="xMidYMid slice" role="img"
      aria-label={`${car.paint} ${car.model} illustration`}
      style={{ width: '100%', height: '100%', display: 'block', strokeWidth: 1 }}>
      <defs>
        <linearGradient id={id('sky')} x2="0" y2="1">
          <stop stopColor={backdrop}/>
          <stop offset=".65" stopColor="#f7f8f9"/>
          <stop offset="1" stopColor={backdrop}/>
        </linearGradient>
        <linearGradient id={id('coat')} x2="0" y2="1">
          <stop stopColor={light}/>
          <stop offset=".12" stopColor={base}/>
          <stop offset=".32" stopColor={dark}/>
          <stop offset=".44" stopColor={light}/>
          <stop offset=".49" stopColor={base}/>
          <stop offset=".8" stopColor={dark}/>
          <stop offset=".86" stopColor={base}/>
          <stop offset="1" stopColor={dark}/>
        </linearGradient>
        <linearGradient id={id('glass')} x1="0" x2=".8" y2="1">
          <stop stopColor="#121b24"/>
          <stop offset=".58" stopColor="#475565"/>
          <stop offset=".59" stopColor="#28333f"/>
          <stop offset="1" stopColor="#131920"/>
        </linearGradient>
        <linearGradient id={id('metal')} x1=".3" x2=".8" y2=".95">
          <stop stopColor="#777e87"/>
          <stop offset=".35" stopColor="#f2f6fb"/>
          <stop offset=".64" stopColor="#9ea8b2"/>
          <stop offset=".92" stopColor="#ecf0f4"/>
        </linearGradient>
        <linearGradient id={id('tire')} x2="0" y2="1">
          <stop stopColor="#12161b"/>
          <stop offset=".6" stopColor="#30353b"/>
          <stop offset="1" stopColor="#15181c"/>
        </linearGradient>
        <radialGradient id={id('shade')}>
          <stop stopColor="#091324" stopOpacity=".82"/>
          <stop offset=".7" stopColor="#1b2533" stopOpacity=".45"/>
          <stop offset="1" stopColor="#15253a" stopOpacity="0"/>
        </radialGradient>
        <clipPath id={id('windows')}><path d={shape.glass}/></clipPath>
      </defs>

      <rect width="640" height="390" fill={fill('sky')}/>
      <path d="M0 255 H640 V390 H0Z" fill="white" opacity=".23"/>
      <ellipse cx="324" cy="310" rx="302" ry="17" fill={fill('shade')}/>
      <ellipse cx="320" cy="304" rx="245" ry="8" fill={fill('shade')}/>

      {/* Silhouette and lower trim */}
      <path d="M81 234 H558 V273 L526 280 H116 L83 259 Z" fill="#11141a"/>
      <path d={`${shape.roof} Q533 178 561 195 L579 210 L584 251 L579 269 L536 275 H100 L${rear - 6} 251 L${rear - 7} 230 L${rear} 220 Z`}
        fill={fill('coat')} stroke={dark}/>
      <path d={shape.belt} fill={light} opacity=".45"/>
      <path d="M213 249 Q294 246 439 205 L406 245 L229 259 Z" fill={base} opacity=".68"/>
      <path d="M228 256 L402 239 L409 248 Z" fill={light} opacity=".55"/>
      <path d={`M${rear - 7} 230 L98 238 L104 258 H534 L582 249 L584 259 L578 272 H102 L${rear - 6} 251 Z`} fill="#242a32"/>
      <path d="M216 267 L413 260 L408 266 L220 269 Z" fill={fill('metal')}/>
      <path d="M74 241 L97 245 L100 250 L75 246Z" fill="#bc2c29"/>
      <path d="M239 121 L224 172 L216 190 Q211 200 220 226 L232 258 M309 119 L300 174 L298 223 L301 258 M420 171 L425 193 L414 214 L405 254"
        stroke={dark} fill="none" opacity=".8"/>

      {/* Roof, glazing and pillars */}
      {square && <path d="M138 106 L162 98 H300 L329 104" stroke="#343d45" strokeWidth="5" fill="none"/>}
      {car.model === 'RX' && <path d="M83 163 L133 120 L161 119 L118 161 Z" fill="#17202a"/>}
      <path d={shape.glass} fill={fill('glass')} stroke={fill('metal')} strokeWidth="5"/>
      <g clipPath={fill('windows')}>
        <path d="M75 97 H204 L142 181 H68 Z M248 102 H273 L209 194 H188 Z M390 99 H401 L327 187 H301 Z" fill="white" opacity=".09"/>
        <path d="M314 112 L337 112 L317 176 L300 176 Z" fill="#111923"/>
        <path d={shape.post} fill="#151c26"/>
      </g>
      <path d={shape.glass} fill="none" stroke="#141b22" strokeWidth="2"/>
      <path d="M400 171 L388 158 L410 158 L425 174 L420 180 Z" fill="#181f25"/>
      <path d="M383 158 Q391 149 410 154 L416 162 L385 164 Z" fill={base} stroke={dark}/>
      <path d="M385 159 L413 157" stroke="#f2f6fa" strokeWidth="2"/>
      {[244, 330].map(x => (
        <g key={x} transform={`translate(${x} 189)`}>
          <ellipse rx="14" ry="4" fill={dark} opacity=".52"/>
          <rect x="-14" y="-3" width="28" height="4" rx="2" fill={fill('metal')}/>
        </g>
      ))}

      {/* Lighting and bumper */}
      <path d={shape.tail} fill="#a31625" stroke="#331825" strokeWidth="2"/>
      <path d={shape.tail} fill="none" stroke="#ff666a" strokeWidth="2" transform="translate(15 21) scale(.87 .9)"/>
      <path d="M500 190 L558 196 L577 209 L554 212 Z" fill="#1b222c"/>
      <path d="M511 193 L558 198 L574 206 L553 205 Z" fill="#f8ffff"/>
      <path d="M559 222 L580 216 L581 247 L555 252 L565 238 Z" fill="#121822"/>
      <path d="M563 248 L579 246 L578 234" stroke={fill('metal')} strokeWidth="3" fill="none"/>

      <path d={shape.arch} fill="none" stroke="#262c33" strokeWidth={square ? 14 : 9}/>
      {[161, 476].map(x => (
        <g key={x}>
          <ellipse cx={x} cy="316" rx="66" ry="7" fill={fill('shade')}/>
          <path d={`M${x - 57} 273 V266 a57 57 0 0 1 114 0 V273 Z`} fill="#0b1015"/>
          <Wheel x={x} spokes={shape.spokes} metal={fill('metal')} tire={fill('tire')}/>
        </g>
      ))}
    </svg>
  )
}
