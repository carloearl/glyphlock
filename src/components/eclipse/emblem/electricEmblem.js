/*
 * GlyphLock Games: a deterministic twelve-second studio ident built from the real GL emblem.
 *
 * The emblem is cut into eight solid parts along the panel seams already in the artwork. Parts
 * only slide (uShift) and the camera only moves or zooms evenly (uView), so nothing here can bend,
 * twist, shear or redraw the brand. Carlo rejected the earlier shattering version for exactly that:
 * keep it this way when you edit.
 *
 * No framework inside. Call destroy() when the host unmounts.
 */
import { CUES, GEOMETRY } from './electricEmblemData';

/** Length of the ident, and the moments a page may want to follow. */
export const EMBLEM_SECONDS = 12;
export const EMBLEM_LOCK = CUES.lock;
export const EMBLEM_NAME = CUES.name;

const OPEN_AMOUNT = 1; // 1 = parts slide open and lock shut. 0 = the emblem stays one solid piece the whole way.

const ART = { width: 1536, height: 864, crop: [276, 52, 1260, 808], center: [768, 429.84] };
// Where each part sits when fully open, in artwork pixels.
//              shoulder   top bar    hinge     stem      foot     G arm     curve     block
const SLIDE = [
  [-80, -60],
  [-12, -60],
  [48, -32],
  [90, -28],
  [72, 32],
  [-20, 28],
  [-82, 34],
  [-94, -12],
];

const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
// How much a light covers what is behind it. The faintest glow covers nothing, so it can never dim the page around the logo.
float cover(vec3 light){ return clamp(max(light.r,max(light.g,light.b))-.045,0.,1.); }
`;
const VERTEX_SCREEN = `
attribute vec2 aPoint;
varying vec2 vUv;
void main(){ vUv=aPoint*.5+.5; gl_Position=vec4(aPoint,0.,1.); }
`;
const FRAGMENT_BACKDROP =
  PRECISION +
  `
varying vec2 vUv;
uniform float uAspect,uSeconds,uOpen,uPower,uCharge,uShock,uZoom;
uniform vec4 uCore; // x, y, radius (picture heights), heat
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 p=(vUv-.5)*vec2(uAspect,1.);
  vec2 q=p/uZoom;
  float d=dot(q*vec2(.80,1.),q*vec2(.80,1.));
  // the glow reaches exactly zero on an oval inside the canvas, so no box edge can ever show
  vec3 color=vec3(.004,.032,.082)*max(0.,exp(-d*6.)-.2232)*uCharge;
  color+=vec3(.005,.085,.215)*max(0.,exp(-d*9.)-.1054)*uOpen*(.75+uPower*.18);
  for(int i=0;i<2;i++){ // slow dust, two depths
    float k=float(i);
    vec2 g=q*(15.+k*11.)+vec2(uSeconds*(.10+.06*k),uSeconds*(.16-.05*k))+k*17.3;
    vec2 c=floor(g); float h=hash(c);
    vec2 o=fract(g)-.5-(vec2(hash(c+3.1),hash(c+7.7))-.5)*.7;
    color+=vec3(.16,.46,.72)*exp(-dot(o,o)*(520.-k*160.))*step(.86,h)*(.25+.35*sin(uSeconds*1.3+h*40.))*uCharge*(.55+uOpen*.6);
  }
  // the power core: a small star of plasma in the opening of the G, with light fanning out behind the panels
  if(uCore.w>.001){
    vec2 c=q-uCore.xy; float r=length(c),a=atan(c.y,c.x),R=max(uCore.z,.0015);
    float boil=sin(a*5.+uSeconds*7.+sin(a*3.-uSeconds*4.1)*1.7)*.5+sin(a*9.-uSeconds*9.3+2.)*.32+sin(a*2.+uSeconds*3.1)*.3;
    float edge=R*(1.+.085*boil);
    float body=1.-smoothstep(edge*.72,edge*1.08,r);
    float fan=pow(.5+.5*sin(a*7.+uSeconds*.55+sin(a*3.-uSeconds*.36)*2.),5.)*.75+pow(.5+.5*sin(a*11.-uSeconds*.47+1.3),7.)*.6;
    float ring=exp(-abs(r-edge*(1.50+.10*sin(a*4.-uSeconds*5.)))/(R*.10))*.35;
    vec3 heat=mix(vec3(.10,.70,1.),vec3(1.),1.-smoothstep(edge*.25,edge*.95,r));
    color+=heat*body*min(uCore.w,1.25);
    color+=vec3(.08,.58,1.)*(exp(-max(0.,r-edge*.8)/(R*.72))*(1.-body)*.95+ring)*uCore.w;
    color+=vec3(.015,.20,.62)*exp(-r/(R*2.9+.02))*uCore.w*.85;
    color+=vec3(.03,.34,.86)*fan*exp(-r*4.6)*smoothstep(edge*.7,edge*2.,r)*uCore.w*.42*smoothstep(.25,.9,uOpen);
  }
  if(uShock>0.&&uShock<1.){ // one clean pressure ring when the emblem locks
    float reach=.36+.20*(1.-pow(1.-uShock,2.));
    float ring=abs(length(q*vec2(.80,1.))-reach);
    float fade=(1.-uShock)*(1.-uShock)*(1.-smoothstep(.40,.50,reach));
    color+=(vec3(.30,.78,1.)*exp(-ring*150.)+vec3(.02,.26,.62)*exp(-ring*26.))*fade*.80;
  }
  vec2 e=abs(vUv-.5)*2.;
  color*=(1.-smoothstep(.70,1.,e.x))*(1.-smoothstep(.70,1.,e.y));
  color+=(hash(gl_FragCoord.xy)-.5)/255.*step(.002,color.b);
  color=max(color,0.);
  gl_FragColor=vec4(color,cover(color));
}
`;
const VERTEX_LOGO = `
attribute vec2 aPoint;
uniform vec2 uShift;
uniform vec4 uView;
varying highp vec2 vPoint;
varying highp vec2 vPlace;
void main(){
  vPoint=aPoint;
  vPlace=aPoint+uShift;
  gl_Position=vec4((vPlace-uView.zw)*uView.xy,0.,1.);
}
`;
const FRAGMENT_LOGO =
  PRECISION +
  `
varying highp vec2 vPoint;
varying highp vec2 vPlace;
uniform sampler2D uArt,uMap;
uniform float uMode; // 0 = solid metal and glass, 1 = the soft light around it
uniform float uPart,uPresence,uNeon,uTrace,uHead,uFace,uSheen,uSheenPower,uSeam,uRest;
uniform vec3 uCoreLight; // x, y in artwork pixels, strength
float mapAt(vec2 p){ return texture2D(uMap,p/vec2(984.,1702.)).r; }
// the route the current takes is stored at 16 bit, so its leading edge stays smooth
float routeTexel(vec2 p){ return dot(texture2D(uMap,(clamp(p,vec2(0.),vec2(245.,188.))+vec2(.5,756.5))/vec2(984.,1702.)).rg,vec2(.99610389,.00389105)); }
float routeAt(vec2 p){
  p=p*.25-.5; vec2 i=floor(p),f=p-i;
  return mix(mix(routeTexel(i),routeTexel(i+vec2(1.,0.)),f.x),mix(routeTexel(i+vec2(0.,1.)),routeTexel(i+1.),f.x),f.y);
}
void main(){
  vec3 art=texture2D(uArt,vPoint/vec2(1536.,864.),-.6).rgb; // slight negative bias keeps the engraving crisp when scaled down
  vec2 q=vPoint-vec2(276.,52.);
  vec2 inside=step(vec2(0.),q)*step(q,vec2(984.,756.));
  q=clamp(q,vec2(1.),vec2(983.,755.));
  float solid=mapAt(q);
  vec2 mid=clamp(q*.5,vec2(3.),vec2(489.,375.));
  float seam=mapAt(mid+vec2(492.,756.));
  vec2 low=clamp(q*.125,vec2(.5),vec2(122.5,94.5));
  float neon=max(smoothstep(.06,.34,max(art.g,art.b)-art.r),mapAt(mid+vec2(0.,1134.)));
  float metal=1.-neon;

  // current climbs the neon first, then a single light passes over the metal
  float lit=1.,head=0.;
  if(uTrace<1.){
    float travelled=uTrace*1.10-routeAt(q);
    lit=smoothstep(0.,.045,travelled);
    head=exp(-travelled*travelled*3600.)*uHead;
  }
  float across=(q.x*.86+q.y*.30)/984.;
  float swept=smoothstep(0.,.30,uFace*1.42-across);
  float glint=exp(-pow((uFace*1.42-.17-across)/.075,2.))*step(.001,uFace)*step(uFace,.999);
  vec3 color=art*neon*lit*uNeon;
  color+=art*metal*swept*(1.+glint*1.1);
  color+=(art*1.3+vec3(.20,.42,.46))*neon*head;
  float shown=clamp(neon*lit+metal*swept,0.,1.); // unlit metal stays invisible instead of reading as a black cut-out
  color=max(color,art*(neon*.62+metal*.24)*uRest); // standby on the start screen: the real emblem, powered down
  shown=max(shown,uRest);

  // sheen is a reflection: it follows the metal's own brightness instead of fogging over it
  float band=exp(-pow(((q.x-q.y*.42)/984.-uSheen)/.060,2.))*uSheenPower*solid;
  color+=band*(art*metal*1.05+vec3(.030,.038,.045)*metal+art*neon*.30);

  // light leaking out of the seams just before they open and just after they lock
  vec3 heat=mix(vec3(.05,.62,1.),vec3(.86,.98,1.),clamp(uSeam-1.,0.,1.));
  color+=heat*smoothstep(.24,.95,seam)*uSeam+vec3(.02,.36,.92)*min(seam,.28)*uSeam*.55;

  // the core lights the metal and glass nearest to it
  vec2 reach=vPlace-uCoreLight.xy;
  float near=exp(-dot(reach,reach)/76000.)*uCoreLight.z;
  color+=near*(art*neon*.42+art*metal*vec3(.26,.70,1.)*.60+vec3(.004,.030,.060)*solid);

  float keep=inside.x*inside.y*uPresence;
  if(uMode<.5){ gl_FragColor=vec4(color*solid*keep,min(1.,max(shown,max(color.r,max(color.g,color.b))))*solid*keep); return; }
  float own=uPart<0.?1.:mapAt(low+vec2(uPart*123.,1512.));
  vec3 glow=color*(1.-solid)*(uPart<0.?1.:1.-solid)*own*keep; // squared when split: only soft glow, never a ghost of a hard edge
  gl_FragColor=vec4(glow,cover(glow));
}
`;
const AURA_BOX = [126, -78, 1410, 938];
const FRAGMENT_AURA =
  PRECISION +
  `
varying highp vec2 vPoint;
uniform sampler2D uMap;
uniform float uBloom;
void main(){
  vec2 k=(vPoint-vec2(126.,-78.))/vec2(1284.,1016.);
  vec2 p=clamp(k*vec2(123.,95.),vec2(.5),vec2(122.5,94.5))+vec2(0.,1607.);
  float bloom=texture2D(uMap,p/vec2(984.,1702.)).r*.5+texture2D(uMap,(p+vec2(123.,0.))/vec2(984.,1702.)).r*.5;
  vec2 e=smoothstep(vec2(0.),vec2(.09),k)*smoothstep(vec2(0.),vec2(.09),1.-k);
  vec3 color=vec3(.03,.36,.86)*bloom*uBloom*e.x*e.y;
  gl_FragColor=vec4(color,cover(color));
}
`;
const VERTEX_WALL = `
attribute vec2 aPoint;
attribute vec2 aFace;
uniform vec2 uShift;
uniform vec4 uView;
varying highp vec2 vFace;
void main(){ vFace=aFace; gl_Position=vec4((aPoint+uShift-uView.zw)*uView.xy,0.,1.); }
`;
const FRAGMENT_WALL =
  PRECISION +
  `
varying highp vec2 vFace;
uniform float uPower,uBright;
void main(){
  float along=vFace.x,depth=vFace.y;
  float bands=.5+.5*sin(along*.085+1.7*sin(along*.031+.6));
  bands=mix(bands,.5+.5*sin(along*.23+2.1),.30);
  vec3 color=vec3(.004,.016,.036);
  color+=mix(vec3(.0,.055,.165),vec3(.0,.33,.60),bands*bands)*smoothstep(.14,.80,depth)*(.72+.45*uPower);
  color+=vec3(.03,.62,.88)*pow(depth,7.)*(.75+.5*uPower);
  color=mix(color,vec3(.50,1.,1.),smoothstep(.885,.945,depth));
  color=mix(color,mix(vec3(.01,.87,.985),vec3(.50,1.,1.),smoothstep(.80,.90,depth)),uBright);
  gl_FragColor=vec4(color,1.);
}
`;
// Lightning, circuit traces, sparks and flares are all soft ribbons and dots drawn by one small program.
const VERTEX_LIGHT = `
attribute vec2 aPoint;
attribute vec2 aEdge;
attribute vec3 aLight;
uniform vec4 uView;
varying highp vec2 vEdge;
varying vec3 vLight;
void main(){ vEdge=aEdge; vLight=aLight; gl_Position=vec4((aPoint-uView.zw)*uView.xy,0.,1.); }
`;
const FRAGMENT_LIGHT =
  PRECISION +
  `
varying highp vec2 vEdge;
varying vec3 vLight; // power, violet, kind
void main(){
  float a=length(vEdge),soft=max(0.,1.-a);
  vec3 color;
  if(vLight.z<.5) color=vec3(.88,.98,1.)*(1.-smoothstep(.10,.30,a))+mix(vec3(.14,.78,1.),vec3(.46,.42,1.),vLight.y)*pow(soft,1.7)*.85; // bolt
  else if(vLight.z<1.5) color=mix(vec3(.02,.36,1.),vec3(.26,.14,1.),vLight.y)*pow(soft,2.6)*.62;                                       // its halo
  else if(vLight.z<2.5) color=vec3(.90,1.,1.)*(1.-smoothstep(.10,.34,a))+vec3(.05,.55,1.)*pow(soft,2.4)*.9;                             // pulse
  else if(vLight.z<3.5) color=vec3(.06,.52,.92)*(1.-smoothstep(.45,.95,a));                                                             // trace
  else color=vec3(.10,.68,1.)*(1.-smoothstep(.12,.26,abs(a-.62)));                                                                      // pad
  color*=vLight.x;
  gl_FragColor=vec4(color,cover(color));
}
`;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const random = (a, b = 0, c = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const EASE = {
  linear: (x) => x,
  out: (x) => 1 - Math.pow(1 - x, 3),
  both: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  in: (x) => x * x,
  slam: (x) => x * x * x,
};
function track(time, keys) {
  if (time <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [at, value, ease = 'both'] = keys[i],
      [from, start] = keys[i - 1];
    if (time < at) return start + (value - start) * EASE[ease]((time - from) / (at - from));
  }
  return keys[keys.length - 1][1];
}
const LOCK = CUES.lock;
// [time, strength, how long it rings]. The early ones are ticks already in the soundtrack.
const HITS = [
  [0.98, 0.55, 0.07],
  [1.1, 0.75, 0.09],
  [1.33, 0.45, 0.07],
  [1.45, 0.85, 0.24],
  [1.93, 0.16, 0.4],
  [CUES.charge, 0.3, 0.16],
  ...CUES.unlock.map((t) => [t, 0.12, 0.09]),
  [CUES.open, 0.45, 0.3],
  ...CUES.strikes.map((t) => [t, 0.62, 0.17]),
  ...CUES.crackles.map((t) => [t, 0.12, 0.1]),
  ...CUES.dock.map((t) => [t, 0.14, 0.1]),
  [LOCK, 1.6, 0.34],
  [CUES.sparkle, 0.4, 0.4],
];
const hits = (time) =>
  HITS.reduce((sum, [at, power, ring]) => (time < at ? sum : sum + power * Math.exp(-(time - at) / ring)), 0);
const SEAMS = [
  [2.3, 0],
  [CUES.charge, 0.55, 'out'],
  [2.66, 0.3],
  [2.88, 1.25],
  [3.3, 0.75],
  [4.0, 0.3],
  [6.1, 0.3],
  [7.5, 0.85],
  [7.94, 1.25],
  [8.0, 2.3, 'out'],
  [8.22, 1.65],
  [9.4, 0, 'out'],
];
const CORE_HEAT = [
  [2.42, 0],
  [2.56, 0.55, 'out'],
  [2.9, 0.7],
  [3.4, 0.8],
  [4.0, 0.9],
  [4.09, 1.15, 'out'],
  [4.5, 1.0],
  [6.1, 1.0],
  [7.5, 1.12],
  [7.9, 1.45],
  [7.955, 1.5],
  [LOCK, 0],
];
const CORE_SIZE = [
  [2.42, 0],
  [2.56, 8, 'out'],
  [2.9, 13],
  [3.38, 16],
  [4.02, 38],
  [4.1, 45, 'out'],
  [4.5, 39],
  [6.1, 39],
  [7.4, 20],
  [7.62, 17],
  [7.8, 21],
  [7.95, 3, 'slam'],
  [LOCK, 1],
];
const REST = 0.16; // gap between "unlocked" and "fully open", and again between "docked" and "locked"
const TIMING = GEOMETRY.parts.map((_, i) => {
  const pop = CUES.unlock[i],
    dock = CUES.dock[i];
  return [
    [pop, 0],
    [pop + 0.12, REST, 'out'],
    [CUES.slide, REST - 0.01],
    [CUES.open - 0.02, 1],
    [dock - 0.3, 1],
    [dock, REST - 0.02, 'in'],
    [dock + 0.05, REST + 0.005, 'out'],
    [dock + 0.12, REST - 0.02],
    [Math.max(CUES.draw, dock + 0.13), REST - 0.02],
    [CUES.draw + 0.2, REST + 0.02],
    [LOCK, 0, 'slam'],
  ];
});
const openness = (time, part) => OPEN_AMOUNT * track(time, TIMING[part]);

/**
 * Draws the ident onto a canvas. It waits for both pictures, then calls onReady.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {object} options
 * @param {string} options.logoSrc the official artwork, 1536 x 864, black background
 * @param {string} options.lightMapSrc baked light, relief and part edges for that artwork
 * @param {number} [options.startAt] seconds
 * @param {boolean} [options.startPaused]
 * @param {boolean} [options.standby] idle dim and breathing until play()
 * @param {() => void} [options.onReady]
 * @param {(error: Error) => void} [options.onError] no WebGL, a lost context or missing artwork
 * @param {(seconds: number) => void} [options.onFrame]
 * @param {() => void} [options.onComplete]
 * @param {() => number | null} [options.getTime] a soundtrack's clock for the picture to follow
 */
export function createElectricEmblem(
  canvas,
  {
    logoSrc,
    lightMapSrc,
    startAt = 0,
    startPaused = false,
    standby = false,
    onReady = () => {},
    onError = () => {},
    onFrame = () => {},
    onComplete = () => {},
    getTime = () => null,
  },
) {
  /** @type {any} */
  let gl;
  /** @type {any} */
  let programs = {};
  let buffers = {},
    artTexture,
    mapTexture,
    images = [];
  let resizeObserver,
    intersectionObserver,
    raf = 0,
    loadTimer;
  let loaded = false,
    failed = false,
    destroyed = false,
    visible = true,
    paused = Boolean(startPaused);
  let elapsed = startAt,
    last = 0,
    lastPaint = 0,
    completed = false,
    quality = 1,
    slow = 0;
  let resting = Boolean(standby),
    fromRest = false,
    restClock = 0;
  const partRanges = [],
    glowRanges = [],
    wallRanges = [];
  const FLOATS = 7,
    back = { data: new Float32Array(FLOATS * 3000), count: 0 },
    front = { data: new Float32Array(FLOATS * 15000), count: 0 };

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }
  function program(vertex, fragment) {
    const vs = compile(gl.VERTEX_SHADER, vertex);
    let fs, p;
    try {
      fs = compile(gl.FRAGMENT_SHADER, fragment);
      p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const at = {},
        uniform = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) {
        const { name } = gl.getActiveAttrib(p, i);
        at[name] = gl.getAttribLocation(p, name);
      }
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const { name } = gl.getActiveUniform(p, i);
        uniform[name] = gl.getUniformLocation(p, name);
      }
      return { p, at, uniform };
    } catch (error) {
      if (p) gl.deleteProgram(p);
      throw error;
    } finally {
      gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
    }
  }
  function buffer(data, usage = gl.STATIC_DRAW) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return b;
  }
  function buildGeometry() {
    const [x0, y0, x1, y1] = ART.crop,
      logo = [],
      walls = [];
    const quad = (a, b, c, d) => {
      logo.push(a, b, c, b, a, d, a, d, c, b, c, d);
    };
    quad(x0, y0, x1, y1); // the whole, uncut emblem: vertices 0-5
    quad(...AURA_BOX); // soft bloom around it: vertices 6-11
    GEOMETRY.parts.forEach((part) => {
      const start = logo.length / 2;
      part.tri.forEach((i) => logo.push(part.points[i * 2], part.points[i * 2 + 1]));
      partRanges.push([start, part.tri.length]);
    });
    GEOMETRY.parts.forEach((part) => {
      const xs = part.points.filter((_, i) => i % 2 === 0),
        ys = part.points.filter((_, i) => i % 2 === 1),
        pad = 30,
        start = logo.length / 2;
      quad(
        Math.max(x0, Math.min(...xs) - pad),
        Math.max(y0, Math.min(...ys) - pad),
        Math.min(x1, Math.max(...xs) + pad),
        Math.min(y1, Math.max(...ys) + pad),
      );
      glowRanges.push([start, 6]);
    });
    GEOMETRY.walls.forEach((wall) => {
      const start = walls.length / 4,
        n = wall.line.length / 2;
      let along = wall.part * 137;
      const total = [...Array(n - 1)].reduce(
        (s, _, i) =>
          s + Math.hypot(wall.line[i * 2 + 2] - wall.line[i * 2], wall.line[i * 2 + 3] - wall.line[i * 2 + 1]),
        0,
      );
      let done = 0;
      for (let i = 0; i < n - 1; i++) {
        const [ax, ay, bx, by] = wall.line.slice(i * 2, i * 2 + 4),
          length = Math.hypot(bx - ax, by - ay),
          u = done / total,
          v = (done + length) / total;
        const ex = wall.from[0] + (wall.to[0] - wall.from[0]) * u,
          ey = wall.from[1] + (wall.to[1] - wall.from[1]) * u;
        const fx = wall.from[0] + (wall.to[0] - wall.from[0]) * v,
          fy = wall.from[1] + (wall.to[1] - wall.from[1]) * v;
        walls.push(
          ax,
          ay,
          along,
          0,
          bx,
          by,
          along + length,
          0,
          ax + ex,
          ay + ey,
          along,
          1,
          ax + ex,
          ay + ey,
          along,
          1,
          bx,
          by,
          along + length,
          0,
          bx + fx,
          by + fy,
          along + length,
          1,
        );
        along += length;
        done += length;
      }
      wallRanges.push([start, walls.length / 4 - start, wall.part]);
    });
    buffers.screen = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]));
    buffers.logo = buffer(new Float32Array(logo));
    buffers.walls = buffer(new Float32Array(walls));
    back.buffer = buffers.back = buffer(back.data, gl.DYNAMIC_DRAW);
    front.buffer = buffers.front = buffer(front.data, gl.DYNAMIC_DRAW);
  }
  function cleanup() {
    cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(loadTimer);
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener('resize', fit);
    canvas.removeEventListener('webglcontextlost', lost);
    images.forEach((image) => {
      image.onload = null;
      image.onerror = null;
    });
    images = [];
    if (gl) {
      [artTexture, mapTexture].forEach((t) => t && gl.deleteTexture(t));
      Object.values(buffers).forEach((b) => gl.deleteBuffer(b));
      Object.values(programs).forEach(({ p }) => gl.deleteProgram(p));
    }
    artTexture = mapTexture = null;
    buffers = {};
    programs = {};
  }
  function fail(error) {
    if (failed || destroyed) return;
    failed = true;
    cleanup();
    onError(error);
  }
  function lost(event) {
    event.preventDefault();
    fail(new Error('WebGL context lost.'));
  }
  function fit() {
    if (!gl || destroyed || failed) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    // Full screen sharpness on phones, with a ceiling so big retina monitors stay smooth.
    const dpr = Math.min(window.devicePixelRatio || 1, 3, 1500 / bounds.width) * quality;
    const width = Math.max(1, Math.round(bounds.width * dpr)),
      height = Math.max(1, Math.round(bounds.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    if (loaded) draw(elapsed);
  }

  /* ---- light: ribbons and dots ---- */
  const BOLT = 0,
    HALO = 1,
    PULSE = 2,
    TRACE = 3,
    PAD = 4;
  function corner(batch, x, y, side, end, power, violet, kind) {
    const o = batch.count * FLOATS,
      d = batch.data;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = side;
    d[o + 3] = end;
    d[o + 4] = power;
    d[o + 5] = violet;
    d[o + 6] = kind;
    batch.count++;
  }
  function dot(batch, x, y, radius, power, kind, violet = 0) {
    if ((batch.count + 6) * FLOATS > batch.data.length) return;
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ].forEach(([a, b]) => corner(batch, x + a * radius, y + b * radius, a, b, power, violet, kind));
  }
  // one continuous ribbon: joints share corners, so bends never double up or gap, and both ends are round
  function ribbon(batch, points, width, power, kind, violet = 0) {
    const n = points.length;
    if (n < 2 || (batch.count + (n + 1) * 6) * FLOATS > batch.data.length) return;
    const at = typeof power === 'function' ? power : () => power,
      normal = [];
    for (let i = 0; i < n; i++) {
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(n - 1, i + 1)],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy) || 1;
      normal.push([(-dy / l) * width, (dx / l) * width]);
    }
    const quad = (ax, ay, na, ea, pa, bx, by, nb, eb, pb) => {
      corner(batch, ax + na[0], ay + na[1], 1, ea, pa, violet, kind);
      corner(batch, ax - na[0], ay - na[1], -1, ea, pa, violet, kind);
      corner(batch, bx + nb[0], by + nb[1], 1, eb, pb, violet, kind);
      corner(batch, bx + nb[0], by + nb[1], 1, eb, pb, violet, kind);
      corner(batch, ax - na[0], ay - na[1], -1, ea, pa, violet, kind);
      corner(batch, bx - nb[0], by - nb[1], -1, eb, pb, violet, kind);
    };
    const [sx, sy] = points[0],
      [ex, ey] = points[n - 1],
      s = normal[0],
      e = normal[n - 1];
    quad(sx - s[1], sy + s[0], s, 1, at(0), sx, sy, s, 0, at(0));
    for (let i = 0; i < n - 1; i++)
      quad(
        points[i][0],
        points[i][1],
        normal[i],
        0,
        at(i / (n - 1)),
        points[i + 1][0],
        points[i + 1][1],
        normal[i + 1],
        0,
        at((i + 1) / (n - 1)),
      );
    quad(ex, ey, e, 0, at(1), ex + e[1], ey - e[0], e, 1, at(1));
  }
  function jag(route, seed, sway = 0.15) {
    const out = [route[0]];
    route.slice(1).forEach((to, leg) => {
      let points = [route[leg], to];
      const span = Math.hypot(to[0] - route[leg][0], to[1] - route[leg][1]);
      let bend = span * sway;
      const levels = Math.max(2, Math.min(5, Math.round(Math.log2(span / 7))));
      for (let level = 0; level < levels; level++) {
        const next = [];
        for (let i = 0; i < points.length - 1; i++) {
          const [px, py] = points[i],
            [qx, qy] = points[i + 1],
            l = Math.hypot(qx - px, qy - py) || 1,
            o = (random(seed + leg * 9.1, level, i) - 0.5) * 2 * bend;
          next.push(points[i], [(px + qx) / 2 - ((qy - py) / l) * o, (py + qy) / 2 + ((qx - px) / l) * o]);
        }
        next.push(points[points.length - 1]);
        points = next;
        bend *= 0.55;
      }
      out.push(...points.slice(1));
    });
    return out;
  }
  function lightning(route, seed, power, width, { violet = 0, forks = 2, sway = 0.15 } = {}) {
    if (power < 0.02) return;
    const path = jag(route, seed, sway),
      n = path.length - 1,
      step = Math.max(2, Math.round(n / 7)),
      spine = path.filter((_, i) => i % step === 0 || i === n);
    ribbon(front, spine, width * 4.3, power * 0.85, HALO, violet);
    ribbon(front, path, width, (k) => power * (0.82 + 0.18 * Math.sin(k * 19 + seed)), BOLT, violet);
    for (let f = 0; f < forks; f++) {
      const i = Math.floor(n * (0.18 + 0.62 * random(seed, f, 3))),
        [px, py] = path[i],
        [qx, qy] = path[Math.min(n, i + 2)],
        turn = (random(seed, f, 8) < 0.5 ? -1 : 1) * (0.45 + 0.65 * random(seed, f, 1));
      const base = Math.atan2(qy - py, qx - px) + turn,
        length =
          (0.2 + 0.24 * random(seed, f, 2)) *
          Math.hypot(route[route.length - 1][0] - route[0][0], route[route.length - 1][1] - route[0][1]);
      const twig = jag(
        [
          [px, py],
          [px + Math.cos(base) * length, py + Math.sin(base) * length],
        ],
        seed + f * 23.3 + 5,
        0.2,
      );
      ribbon(front, twig, width * 0.62, (k) => power * 0.62 * (1 - k), BOLT, violet);
    }
  }
  const seamLines = GEOMETRY.walls.map((wall) => wall.line);
  const acrossGap = [7, 6, 1, 2, 3, 4, 4, 5, 2]; // which part faces each cut across the gap (same order as GEOMETRY.walls)
  function pointOn(line, at) {
    const n = line.length / 2,
      lengths = [];
    let total = 0;
    for (let i = 0; i < n - 1; i++) {
      const l = Math.hypot(line[i * 2 + 2] - line[i * 2], line[i * 2 + 3] - line[i * 2 + 1]);
      lengths.push(l);
      total += l;
    }
    let left = at * total;
    for (let i = 0; i < n - 1; i++) {
      if (left <= lengths[i] || i === n - 2) {
        const k = Math.min(1, left / lengths[i]);
        return [
          line[i * 2] + (line[i * 2 + 2] - line[i * 2]) * k,
          line[i * 2 + 1] + (line[i * 2 + 3] - line[i * 2 + 1]) * k,
        ];
      }
      left -= lengths[i];
    }
  }
  // Where the core can reach each part: points on the neon edge facing the opening of the G. The stem and foot sit behind
  // their neighbours, so power jumps to them across the nearest gap.
  const REACH = {
    0: {
      to: [
        [592, 341],
        [566, 378],
        [636, 312],
      ],
    },
    1: {
      to: [
        [800, 284],
        [718, 296],
        [872, 268],
      ],
    },
    2: {
      to: [
        [910, 318],
        [934, 262],
        [897, 350],
      ],
    },
    5: {
      to: [
        [712, 389],
        [806, 375],
        [654, 399],
      ],
    },
    6: {
      to: [
        [498, 560],
        [492, 604],
      ],
      via: [584, 420],
    },
    7: {
      to: [
        [530, 468],
        [514, 508],
      ],
      via: [604, 382],
    },
    3: { hop: [2, [974, 311], 3], hop2: [2, [900, 474], 3] },
    4: { hop: [2, [806, 660], 4], hop2: [5, [741, 742], 4] },
  };
  // Circuit traces: they follow the emblem's own slants, sit behind the panels and feed each one from the core.
  const TRACES = [
    {
      part: 0,
      route: [
        [-52, 4],
        [-128, 22],
        [-154, 8],
      ],
      end: [580, 325],
    },
    {
      part: 7,
      route: [
        [-46, 20],
        [-132, 40],
        [-176, 92],
      ],
      end: [516, 456],
    },
    {
      part: 6,
      route: [
        [-40, 34],
        [-122, 54],
        [-196, 196],
      ],
      end: [482, 571],
    },
    {
      part: 1,
      route: [
        [18, -50],
        [26, -70],
      ],
      end: [796, 266],
    },
    {
      part: 1,
      route: [
        [44, -30],
        [92, -44],
      ],
      end: [870, 250],
    },
    {
      part: 2,
      route: [
        [52, 4],
        [112, -10],
      ],
      end: [924, 317],
    },
    {
      part: 4,
      route: [
        [46, 26],
        [108, 16],
        [140, 34],
        [62, 214],
        [36, 272],
      ],
      end: [794, 680],
    },
    { part: 5, route: [[-16, 52]], end: [742, 398] },
  ];
  // short crawls along the outer neon while it ignites and right after it locks
  const CRAWLS = [
    [
      [398, 392],
      [470, 290],
    ],
    [
      [352, 498],
      [333, 592],
    ],
    [
      [560, 196],
      [668, 160],
    ],
    [
      [760, 132],
      [900, 94],
    ],
    [
      [1136, 196],
      [1118, 268],
    ],
    [
      [1060, 398],
      [1020, 500],
    ],
    [
      [1060, 566],
      [1164, 560],
    ],
    [
      [1176, 676],
      [1144, 742],
    ],
    [
      [800, 764],
      [940, 756],
    ],
    [
      [420, 742],
      [520, 772],
    ],
    [
      [556, 384],
      [620, 320],
    ],
    [
      [700, 300],
      [830, 276],
    ],
  ];

  function feed(part, core, shift, seed, power, width, violet = 0) {
    const target = REACH[part],
      [sx, sy] = shift[part];
    if (target.to) {
      const [x, y] = target.to[Math.floor(random(seed, part, 2) * target.to.length)];
      const via =
        target.via && openness(currentTime, part) > 0.35
          ? [[target.via[0] - 34 * openness(currentTime, part), target.via[1]]]
          : [];
      lightning([core, ...via, [x + sx, y + sy]], seed, power, width, { violet, forks: 2 });
      return;
    }
    [target.hop, target.hop2].forEach(([from, [x, y], to], i) => {
      const [ax, ay] = shift[from],
        [bx, by] = shift[to],
        slide = (random(seed, i, 6) - 0.5) * 70;
      lightning(
        [
          [x + ax - slide * 0.42, y + ay + slide * 0.9],
          [x + bx - slide * 0.42, y + by + slide * 0.9],
        ],
        seed + i * 7.7,
        power,
        width * 0.72,
        { violet, forks: 1, sway: 0.26 },
      );
    });
  }
  let currentTime = 0;
  function buildLight(time, shift, core) {
    back.count = front.count = 0;
    currentTime = time;
    const amounts = GEOMETRY.parts.map((_, i) => openness(time, i)),
      open = amounts.reduce((a, b) => a + b, 0) / 8,
      energy = hits(time),
      center = [core[0], core[1]];
    // ignition: a thin line of light lands where the current enters, then races up the neon
    const strike = time - CUES.ignite;
    if (strike > -0.1 && strike < 0.62) {
      const grow = EASE.out(clamp01((strike + 0.1) / 0.34)),
        fade = smooth(-0.1, -0.02, strike) * (1 - smooth(0.1, 0.62, strike)),
        half = 60 + 500 * grow,
        y = 762,
        line = [];
      for (let i = 0; i <= 12; i++) line.push([757 + (i / 6 - 1) * half, y]);
      const taper = (k) => fade * Math.pow(1 - Math.abs(k * 2 - 1), 1.6);
      ribbon(front, line, 30, (k) => taper(k) * 1.1, HALO);
      ribbon(front, line, 5, taper, BOLT);
    }
    if (open > 0.004) {
      // circuit traces, revealed outward as the emblem opens
      const reveal = smooth(0.1, 0.85, open) * (1 - smooth(7.35, 7.75, time));
      if (reveal > 0.01)
        TRACES.forEach((trace, i) => {
          const [sx, sy] = shift[trace.part],
            route = [
              [center[0], center[1]],
              ...trace.route.map(([x, y]) => [center[0] + x, center[1] + y]),
              [trace.end[0] + sx, trace.end[1] + sy],
            ];
          const lengths = route.slice(1).map((p, k) => Math.hypot(p[0] - route[k][0], p[1] - route[k][1])),
            total = lengths.reduce((a, b) => a + b, 0);
          /** @returns {[number[], number]} the point that far along the trace, and which leg it is on */
          const along = (distance) => {
            let k = 0;
            while (k < lengths.length - 1 && distance > lengths[k]) {
              distance -= lengths[k];
              k++;
            }
            const f = clamp01(distance / lengths[k]);
            return [
              [route[k][0] + (route[k + 1][0] - route[k][0]) * f, route[k][1] + (route[k + 1][1] - route[k][1]) * f],
              k,
            ];
          };
          const [tip, leg] = along(total * reveal),
            shown = [...route.slice(0, leg + 1), tip];
          ribbon(back, shown, 2.5, reveal * (0.62 + 0.16 * Math.min(energy, 1)), TRACE);
          ribbon(back, shown, 15, reveal * 0.3, HALO);
          dot(back, route[1][0], route[1][1], 6.5, reveal * 0.8, PAD); // solder point beside the core
          for (let k = 0; k < 2; k++) {
            const at = (time * (0.95 + 0.13 * i) + i * 0.37 + k * 0.5) % 1;
            if (at < reveal) {
              const [[x, y]] = along(total * at);
              dot(back, x, y, 10, reveal * Math.sin(Math.PI * at) * 0.95, PULSE);
            }
          }
        });
      // glowing back edge of every cut face
      GEOMETRY.walls.forEach((wall) => {
        const amount = smooth(0.25, 0.8, amounts[wall.part]);
        if (amount <= 0) return;
        const [sx, sy] = shift[wall.part],
          n = wall.line.length / 2,
          line = [];
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1);
          line.push([
            wall.line[i * 2] + (wall.from[0] + (wall.to[0] - wall.from[0]) * u) * 0.96 + sx,
            wall.line[i * 2 + 1] + (wall.from[1] + (wall.to[1] - wall.from[1]) * u) * 0.96 + sy,
          ]);
        }
        ribbon(front, line, 17, amount * (0.34 + Math.min(energy, 1) * 0.12), HALO);
      });
    }
    if (OPEN_AMOUNT) {
      const flicker = Math.floor(time / 0.046);
      // the five big strikes: the core throws power to every panel at once
      CUES.strikes.forEach((at, s) => {
        const age = time - at;
        if (age < -0.01 || age > 0.42) return;
        const power =
          Math.min(1, (age + 0.01) / 0.02) *
          (Math.exp(-Math.max(0, age) / 0.13) + 0.45 * Math.exp(-Math.pow((age - 0.15) / 0.035, 2)));
        for (let part = 0; part < 8; part++)
          feed(
            part,
            center,
            shift,
            s * 31.7 + part * 5.3 + flicker * 1.9,
            power * (0.72 + 0.28 * random(s, part, 4)),
            part === 3 || part === 4 ? 6.4 : 8.6,
            part === 3 ? 0.55 : 0,
          );
      });
      // between strikes it stays restless: one or two thinner bolts, never the same panel twice in a row
      const storm = smooth(3.86, 4.1, time) * (1 - smooth(6.15, 6.45, time));
      if (storm > 0)
        for (let b = 0; b < 3; b++) {
          const period = 0.23 + 0.04 * b,
            slot = Math.floor((time + b * 0.09) / period),
            age = (time + b * 0.09) / period - slot,
            part = [0, 7, 5, 1, 6, 2, 4, 3][(slot * 3 + b * 2) % 8];
          feed(
            part,
            center,
            shift,
            b * 17.3 + slot * 3.1 + flicker * 1.1,
            storm * (1 - age * 0.8) * (0.34 + 0.16 * random(slot, b, 1)),
            4.6,
            b === 2 ? 0.5 : 0,
          );
        }
      // docking: a bolt catches each panel and pulls it home
      CUES.dock.forEach((at, part) => {
        const age = time - (at - 0.2);
        if (age < 0 || age > 0.27) return;
        feed(
          part,
          center,
          shift,
          part * 13.1 + flicker * 2.3,
          Math.min(1, age / 0.05) * (age < 0.2 ? 0.9 : 0.9 * (1 - (age - 0.2) / 0.07)),
          6.6,
        );
      });
      // small arcs inside the gaps
      if (open > 0.03)
        for (let b = 0; b < 7; b++) {
          const period = 0.085 + 0.06 * random(b, 4),
            slot = Math.floor((time + b * 0.037) / period),
            age = (time + b * 0.037) / period - slot;
          if (random(b, slot, 1) > 0.26 + Math.min(energy, 1) * 0.45) continue;
          const g = Math.floor(random(b, slot, 2) * seamLines.length),
            wall = GEOMETRY.walls[g],
            at = 0.08 + 0.84 * random(b, slot, 3);
          const [ax, ay] = pointOn(seamLines[g], at),
            [bx, by] = pointOn(seamLines[g], clamp01(at + (random(b, slot, 6) - 0.5) * 0.16)),
            [sx, sy] = shift[wall.part],
            [tx, ty] = shift[acrossGap[g]];
          lightning(
            [
              [ax + sx, ay + sy],
              [bx + tx, by + ty],
            ],
            b * 17.3 + slot * 3.1,
            (1 - age * 0.75) * Math.min(1, 0.5 + energy * 0.5) * smooth(0.03, 0.12, open),
            3.4,
            { violet: random(b, slot, 7) > 0.76 ? 0.8 : 0, forks: 1, sway: 0.2 },
          );
        }
    }
    const crawl = Math.max(
      smooth(0.85, 1.0, time) * (1 - smooth(1.55, 1.75, time)),
      smooth(LOCK, LOCK + 0.02, time) * (1 - smooth(8.45, 8.8, time)),
    );
    if (crawl > 0)
      for (let b = 0; b < 6; b++) {
        const period = 0.07 + 0.03 * random(b, 14),
          slot = Math.floor((time + b * 0.029) / period),
          age = (time + b * 0.029) / period - slot;
        if (random(b + 80, slot, 1) > 0.24 + energy * 0.5) continue;
        const [a, c] = CRAWLS[Math.floor(random(b + 80, slot, 2) * CRAWLS.length)];
        lightning([a, c], b * 13.7 + slot * 2.3, crawl * (1 - age * 0.7) * 0.95, 3.6, {
          violet: b === 4 ? 0.8 : 0,
          forks: 1,
          sway: 0.17,
        });
      }
    // lock: a thin flare across the middle, gone in a third of a second
    const after = time - LOCK;
    if (after >= 0 && after < 0.5) {
      const fade = Math.exp(-after / 0.11),
        half = 320 + 420 * EASE.out(clamp01(after / 0.3)),
        line = [];
      for (let i = 0; i <= 14; i++) line.push([768 + (i / 7 - 1) * half, 430]);
      const taper = (k) => fade * Math.pow(1 - Math.abs(k * 2 - 1), 1.5);
      ribbon(back, line, 64, (k) => taper(k) * 1.3, HALO);
      ribbon(front, line, 26, (k) => taper(k) * 0.75, HALO);
      ribbon(front, line, 3.4, (k) => taper(k) * 0.8, BOLT);
    }
    // sparks: a few as the panels seat, a few from each dock, a full burst on the lock
    const bursts = [
      [CUES.open, 18, 0.6, 300, -1],
      ...CUES.dock.map((at, part) => [at, 9, 0.55, 230, part]),
      [LOCK, 96, 1, 600, -1],
    ];
    if (OPEN_AMOUNT)
      bursts.forEach(([at, count, strength, speed, only], set) => {
        const age = time - at;
        if (age <= 0 || age > 1.05) return;
        const lines =
          only < 0
            ? seamLines.map((_, g) => g)
            : seamLines.map((_, g) => g).filter((g) => GEOMETRY.walls[g].part === only || acrossGap[g] === only);
        for (let i = 0; i < count; i++) {
          const life = 0.36 + 0.62 * random(i, set, 1);
          if (age > life) continue;
          const g = lines[Math.floor(random(i, set, 2) * lines.length)],
            [px, py] = pointOn(seamLines[g], random(i, set, 3)),
            [sx, sy] = shift[GEOMETRY.walls[g].part];
          const angle = random(i, set, 4) * Math.PI * 2,
            v = speed * (0.25 + 0.75 * random(i, set, 5)),
            drag = (t) => (1 - Math.exp(-3.2 * t)) / 3.2;
          const place = (t) => [
              px + sx + Math.cos(angle) * v * drag(t),
              py + sy + Math.sin(angle) * v * drag(t) + 240 * t * t,
            ],
            fade = Math.pow(1 - age / life, 1.4) * strength;
          ribbon(
            front,
            [place(Math.max(0, age - 0.034)), place(age)],
            3.1,
            (k) => fade * (0.25 + k),
            BOLT,
            random(i, set, 6) > 0.9 ? 0.6 : 0,
          );
        }
      });
  }

  function attributes(entries, stride) {
    entries.forEach(([at, size, offset]) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, offset);
    });
    return () => entries.forEach(([at]) => gl.disableVertexAttribArray(at));
  }
  function drawLight(batch, view) {
    if (!batch.count) return;
    const { p, at, uniform } = programs.light;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, batch.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.data.subarray(0, batch.count * FLOATS));
    const release = attributes(
      [
        [at.aPoint, 2, 0],
        [at.aEdge, 2, 8],
        [at.aLight, 3, 16],
      ],
      FLOATS * 4,
    );
    gl.uniform4fv(uniform.uView, view);
    gl.drawArrays(gl.TRIANGLES, 0, batch.count);
    release();
  }
  const paint = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // solid parts cover what is behind them
  const shine = () => gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // light only ever adds
  function draw(seconds) {
    if (!loaded || failed || destroyed) return false;
    const time = Math.max(0, Math.min(seconds, 12)),
      aspect = canvas.width / canvas.height;
    const rest = resting ? 1 + 0.1 * Math.sin(restClock * 1.7) : fromRest ? 1 - smooth(0, 0.27, time) : 0;
    const amounts = GEOMETRY.parts.map((_, i) => openness(time, i)),
      open = amounts.reduce((a, b) => a + b, 0) / 8,
      apart = Math.max(...amounts) > 0.0004;
    const energy = hits(time),
      after = time - LOCK;
    const drift = smooth(0.6, 1, open);
    const shift = SLIDE.map(([x, y], i) => {
      const a = amounts[i] * (1 + drift * 0.03 * Math.sin(time * 1.9 + i * 1.3));
      return [x * a, y * a];
    });
    // camera: even zoom only. It eases back as the emblem opens and takes one short knock when it locks.
    const knock = after > 0 ? Math.exp(-6.5 * after) * Math.sin(Math.min(after * 45, Math.PI / 2)) : 0;
    const zoom = (1 - 0.105 * open) * (1 + 0.034 * knock);
    const shakeX = after > 0 ? 6 * Math.exp(-9 * after) * Math.sin(after * 78) : 0,
      shakeY = after > 0 ? 5 * Math.exp(-9 * after) * Math.sin(after * 61 + 1) : 0;
    const tall = ART.crop[3] - ART.crop[1],
      scale = (1.7 / tall) * zoom;
    const view = [scale / aspect, -scale, ART.center[0] + shakeX, ART.center[1] + shakeY];
    // the core floats in the opening of the G, and moves with it
    const strike = CUES.strikes.reduce((s, at) => (time < at ? s : s + Math.exp(-(time - at) / 0.12)), 0);
    const heat = OPEN_AMOUNT * track(time, CORE_HEAT) * (1 + 0.1 * strike + 0.035 * Math.sin(time * 31)),
      size = track(time, CORE_SIZE) * (1 + 0.09 * strike);
    const core = [768 - 14 * open + 2 * Math.sin(time * 2.3), 330 - 15 * open + 2 * Math.cos(time * 1.9)];
    const px = 0.85 / tall;

    gl.clear(gl.COLOR_BUFFER_BIT);
    shine();
    let { p, at, uniform } = programs.backdrop;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.screen);
    let release = attributes([[at.aPoint, 2, 0]], 0);
    gl.uniform1f(uniform.uAspect, aspect);
    gl.uniform1f(uniform.uSeconds, time);
    gl.uniform1f(uniform.uOpen, open);
    gl.uniform1f(uniform.uPower, Math.min(energy, 1.6));
    gl.uniform1f(uniform.uCharge, smooth(0.2, 1.6, time));
    gl.uniform1f(uniform.uShock, clamp01(after / 0.8));
    gl.uniform1f(uniform.uZoom, zoom);
    gl.uniform4f(uniform.uCore, (core[0] - view[2]) * px, (view[3] - core[1]) * px, size * px, heat);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    release();
    buildLight(time, shift, core);
    drawLight(back, view);

    paint();
    if (apart) {
      ({ p, at, uniform } = programs.wall);
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.walls);
      release = attributes(
        [
          [at.aPoint, 2, 0],
          [at.aFace, 2, 8],
        ],
        16,
      );
      gl.uniform4fv(uniform.uView, view);
      gl.uniform1f(uniform.uPower, Math.min(energy * 0.6 + heat * 0.35, 1.1));
      wallRanges.forEach(([start, count, part]) => {
        gl.uniform1f(uniform.uBright, part === 5 ? 1 : 0);
        gl.uniform2fv(uniform.uShift, shift[part]);
        gl.drawArrays(gl.TRIANGLES, start, count);
      });
      release();
    }

    ({ p, at, uniform } = programs.logo);
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.logo);
    release = attributes([[at.aPoint, 2, 0]], 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, mapTexture);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, artTexture);
    gl.uniform1i(uniform.uArt, 0);
    gl.uniform1i(uniform.uMap, 1);
    gl.uniform4fv(uniform.uView, view);
    const breathe = 0.035 * Math.sin((time - 9) * 1.6) * smooth(9, 10, time) * (1 - smooth(11.2, 12, time));
    const spark = smooth(0.3, 0.55, time) * (time < 1.45 ? 0.62 + 0.38 * clamp01(energy * 1.4) : 1);
    const sweeps = [
      [2.02, 2.72, 0.55],
      [8.42, 9.35, 0.95],
      [10.2, 11.3, 0.4],
    ].find(([a, b]) => time >= a && time <= b);
    gl.uniform1f(uniform.uPresence, Math.max(smooth(0.05, 0.6, time), rest > 0 ? 1 : 0));
    gl.uniform1f(uniform.uNeon, spark * (1 + breathe + Math.min(energy, 1.2) * 0.16));
    gl.uniform1f(
      uniform.uTrace,
      track(time, [
        [CUES.ignite, 0],
        [CUES.meet, 1],
      ]),
    );
    gl.uniform1f(uniform.uHead, smooth(0.3, 0.4, time) * (1 - smooth(1.4, 1.56, time)));
    gl.uniform1f(
      uniform.uFace,
      track(time, [
        [1.04, 0],
        [1.92, 1],
      ]),
    );
    gl.uniform1f(uniform.uSheen, sweeps ? -0.45 + 1.65 * ((time - sweeps[0]) / (sweeps[1] - sweeps[0])) : -9);
    gl.uniform1f(uniform.uSheenPower, sweeps ? sweeps[2] : 0);
    gl.uniform1f(uniform.uSeam, OPEN_AMOUNT * track(time, SEAMS));
    gl.uniform1f(uniform.uRest, rest);
    gl.uniform3f(
      uniform.uCoreLight,
      core[0],
      core[1],
      Math.min(heat, 1.4) * (0.22 + 0.78 * Math.min(1, size / 38)) * (1 + 0.35 * Math.min(strike, 1)),
    );
    if (!apart) {
      gl.uniform2f(uniform.uShift, 0, 0);
      gl.uniform1f(uniform.uPart, -1);
      gl.uniform1f(uniform.uMode, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      shine();
      gl.uniform1f(uniform.uMode, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else {
      gl.uniform1f(uniform.uMode, 0);
      partRanges.forEach(([start, count], i) => {
        gl.uniform2fv(uniform.uShift, shift[i]);
        gl.drawArrays(gl.TRIANGLES, start, count);
      });
      shine();
      gl.uniform1f(uniform.uMode, 1);
      glowRanges.forEach(([start, count], i) => {
        gl.uniform2fv(uniform.uShift, shift[i]);
        gl.uniform1f(uniform.uPart, i);
        gl.drawArrays(gl.TRIANGLES, start, count);
      });
    }
    release();

    const bloom = smooth(0.4, 1.5, time) * Math.min(energy, 1.6) * 0.46 * (1 - 0.8 * open);
    if (bloom > 0.004) {
      ({ p, at, uniform } = programs.aura);
      gl.useProgram(p);
      release = attributes([[at.aPoint, 2, 0]], 0);
      gl.uniform1i(uniform.uMap, 1);
      gl.uniform4fv(uniform.uView, view);
      gl.uniform2f(uniform.uShift, 0, 0);
      gl.uniform1f(uniform.uBloom, bloom);
      gl.drawArrays(gl.TRIANGLES, 6, 6);
      release();
    }
    drawLight(front, view);
    onFrame(time);
    return true;
  }
  const canRun = () => loaded && !destroyed && !failed && (!paused || resting) && visible && !document.hidden;
  function tick(now) {
    raf = 0;
    if (!canRun()) {
      last = 0;
      return;
    }
    if (resting) {
      // start screen: the emblem idles, dim and breathing, and the clock stays at zero
      restClock += last ? Math.min((now - last) / 1000, 0.08) : 0;
      last = now;
      if (!lastPaint || now - lastPaint >= 32) {
        draw(0);
        lastPaint = now;
      }
      raf = requestAnimationFrame(tick);
      return;
    }
    const external = getTime(),
      step = last ? Math.min((now - last) / 1000, 0.08) : 0;
    if (Number.isFinite(external)) {
      // Phone audio clocks tick in uneven steps. Glide with the screen and steer toward the sound; jump only if far off.
      const gap = external - (elapsed + step);
      elapsed = Math.abs(gap) > 0.12 ? external : Math.max(elapsed, elapsed + step + gap * 0.1);
    } else elapsed += step;
    // If a slower phone can't keep up, lower the sharpness a notch instead of letting the motion stutter.
    if (last) {
      slow = now - last > 30 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 24 && quality > 0.5) {
        quality *= 0.75;
        slow = 0;
        fit();
      }
    }
    elapsed = Math.min(elapsed, 12);
    last = now;
    if (!lastPaint || now - lastPaint >= 10) {
      draw(elapsed);
      lastPaint = now;
    }
    if (elapsed >= 12) {
      draw(12);
      paused = true;
      if (!completed) {
        completed = true;
        onComplete();
      }
      return;
    }
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    if (canRun() && !raf) {
      last = 0;
      raf = requestAnimationFrame(tick);
    } else if (!canRun()) {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }
  }
  const handle = {
    renderAt(seconds) {
      paused = true;
      resting = fromRest = false;
      sync();
      elapsed = Number.isFinite(seconds) ? Math.max(0, Math.min(12, seconds)) : 0;
      completed = false;
      return draw(elapsed);
    },
    pause() {
      paused = true;
      sync();
    },
    play() {
      if (resting) {
        resting = false;
        fromRest = true;
      }
      paused = false;
      sync();
    },
    reset() {
      elapsed = 0;
      last = 0;
      lastPaint = 0;
      completed = false;
      if (!resting) {
        fromRest = false;
        draw(0);
      }
      sync();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cleanup();
    },
  };
  function texture(unit, image, mipmaps) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (!mipmaps) gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    const mip = mipmaps && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function load(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      images.push(image);
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Logo could not load.'));
      image.src = src;
    });
  }
  try {
    const options = {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      depth: false,
      stencil: false,
    };
    gl = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
    if (!gl) throw new Error('WebGL unavailable.');
    programs.backdrop = program(VERTEX_SCREEN, FRAGMENT_BACKDROP);
    programs.logo = program(VERTEX_LOGO, FRAGMENT_LOGO);
    programs.aura = program(VERTEX_LOGO, FRAGMENT_AURA);
    programs.wall = program(VERTEX_WALL, FRAGMENT_WALL);
    programs.light = program(VERTEX_LIGHT, FRAGMENT_LIGHT);
    buildGeometry();
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    canvas.addEventListener('webglcontextlost', lost);
    document.addEventListener('visibilitychange', sync);
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(fit);
      resizeObserver.observe(canvas);
    } else window.addEventListener('resize', fit);
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        ([entry]) => {
          visible = entry.isIntersecting;
          sync();
        },
        { rootMargin: '80px' },
      );
      intersectionObserver.observe(canvas);
    }
    fit();
    loadTimer = setTimeout(() => fail(new Error('Logo load timed out.')), 10000);
    Promise.all([load(logoSrc), load(lightMapSrc)])
      .then(([art, map]) => {
        if (destroyed || failed) return;
        clearTimeout(loadTimer);
        artTexture = texture(0, art, true);
        mapTexture = texture(1, map, false);
        loaded = true;
        fit();
        draw(elapsed);
        onReady();
        sync();
      })
      .catch(fail);
  } catch (error) {
    fail(error);
  }
  return handle;
}
