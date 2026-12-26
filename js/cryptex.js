/* Cryptex 3D en WebGL2, dibujado a baja resolución con paletas limitadas,
   tramado Bayer y contornos para que se vea como pixel art. Sin dependencias. */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const STEP = TAU / 26;          // ángulo de cada letra
  const RING_W = 0.43;            // ancho de cada anillo
  const CAP_L = 1.42;             // largo de cada tapa
  const DIST = 14;                // distancia de la cámara
  const FONT = 'Arial, "Helvetica Neue", Roboto, sans-serif';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- álgebra mínima ---------- */
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  function qMul(a, b) {
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
    ];
  }
  function qAxis(x, y, z, a) {
    const s = Math.sin(a / 2);
    return [x * s, y * s, z * s, Math.cos(a / 2)];
  }
  function qNorm(q) {
    const l = Math.hypot(q[0], q[1], q[2], q[3]);
    return q.map(v => v / l);
  }
  function qLerp(a, b, t) {
    const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const s = d < 0 ? -1 : 1;
    return qNorm(a.map((v, i) => v + (b[i] * s - v) * t));
  }
  // matriz de rotación 3x3 por filas
  function qMat(q) {
    const [x, y, z, w] = q;
    return [
      1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
      2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
      2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)
    ];
  }
  const rot = (m, v) => [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2]
  ];
  const rotT = (m, v) => [
    m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
    m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
    m[2] * v[0] + m[5] * v[1] + m[8] * v[2]
  ];

  /* ---------- geometría ---------- */
  // Materiales
  const M = { BRASS: 0, TILE: 1, BAND: 2, DARK: 3, PAPER: 4, AMBER: 5, BRONZE: 6, SPIRAL: 7 };

  // Revoluciona un perfil [x, radio] alrededor del eje X.
  function lathe(out, pts, mat, seg = 78, p0 = 0, p1 = TAU, facet = false) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, r0] = pts[i], [x1, r1] = pts[i + 1];
      const l = Math.hypot(x1 - x0, r1 - r0) || 1;
      const nx = -(r1 - r0) / l, nr = (x1 - x0) / l;
      for (let s = 0; s < seg; s++) {
        const a = p0 + (p1 - p0) * s / seg, b = p0 + (p1 - p0) * (s + 1) / seg;
        const m = (a + b) / 2;
        const v = (x, r, p, u) => {
          const n = facet ? m : p;
          out.push(x, r * Math.sin(p), r * Math.cos(p),
            nx, nr * Math.sin(n), nr * Math.cos(n), u, p / TAU, mat);
        };
        v(x0, r0, a, 0); v(x1, r1, a, 1); v(x1, r1, b, 1);
        v(x0, r0, a, 0); v(x1, r1, b, 1); v(x0, r0, b, 0);
      }
    }
  }
  function box(out, cx, cy, cz, sx, sy, sz, mat) {
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const n of F) {
      const u = n[0] ? [0, 1, 0] : [1, 0, 0];
      const w = n[2] ? [0, 1, 0] : [0, 0, 1];
      const c = (a, b) => out.push(
        cx + (n[0] + u[0] * a + w[0] * b) * sx,
        cy + (n[1] + u[1] * a + w[1] * b) * sy,
        cz + (n[2] + u[2] * a + w[2] * b) * sz,
        n[0], n[1], n[2], (a + 1) / 2, (b + 1) / 2, mat);
      c(-1, -1); c(1, -1); c(1, 1); c(-1, -1); c(1, 1); c(-1, 1);
    }
  }

  function ringMesh() {
    const o = [], h = RING_W / 2, t = 0.18;
    lathe(o, [[-h, 0.63], [-h, 1.0], [-h + 0.012, 1.025], [-t, 1.025], [-t, 0.985]], M.BRASS);
    lathe(o, [[-t, 0.985], [t, 0.985]], M.TILE);
    lathe(o, [[t, 0.985], [t, 1.025], [h - 0.012, 1.025], [h, 1.0], [h, 0.63]], M.BRASS);
    return o;
  }
  function capMesh() {
    const o = [];
    lathe(o, [[0, 0.0], [0, 1.03], [0.03, 1.07], [0.11, 1.07], [0.14, 1.0]], M.BRASS);
    lathe(o, [[0.14, 1.0], [0.55, 1.0]], M.BAND);
    lathe(o, [[0.55, 1.0], [0.56, 1.08], [0.6, 1.13], [0.67, 1.14], [0.72, 1.1], [0.75, 1.0], [0.75, 0.93]], M.BRASS);
    lathe(o, [[0.75, 0.93], [0.82, 0.93]], M.BRONZE);
    lathe(o, [[0.82, 0.93], [0.86, 0.91], [0.9, 0.84], [0.9, 0.76]], M.BRASS);
    lathe(o, [[0.9, 0.76], [0.95, 0.76]], M.BRONZE);
    lathe(o, [[0.95, 0.76], [1.0, 0.72], [1.02, 0.62]], M.BRASS);
    lathe(o, [[1.02, 0.62], [1.14, 0.4], [1.42, 0.0]], M.BRASS, 10, 0, TAU, true);
    return o;
  }
  // Tubo interior: media caña de latón con ventana, dientes, rollo de papiro y vial.
  function tubeMesh(len) {
    const o = [], r = 0.6, a = -0.75, b = 1.45; // la ventana va de a hasta b
    lathe(o, [[-len, r], [0, r]], M.BRONZE, 50, b, TAU + a);
    lathe(o, [[0, r - 0.06], [-len, r - 0.06]], M.DARK, 50, b, TAU + a);
    lathe(o, [[-len, 0], [-len, r], [-len + 0.12, r]], M.BRASS);
    lathe(o, [[-0.16, r], [0, r]], M.BRASS);
    const n = Math.max(2, Math.round(len / RING_W));
    for (let i = 0; i < n; i++) {
      const x = -len + 0.3 + i * (len - 0.5) / (n - 0.999);
      box(o, x, (r - 0.01) * Math.sin(a - 0.08), (r - 0.01) * Math.cos(a - 0.08), 0.045, 0.05, 0.05, M.BRASS);
    }
    const s = -len * 0.84, e = -len * 0.12;
    lathe(o, [[s, 0.16], [s, 0.45]], M.SPIRAL);
    lathe(o, [[s, 0.45], [e, 0.45]], M.PAPER);
    lathe(o, [[e, 0.45], [e, 0.16]], M.SPIRAL);
    lathe(o, [[-len + 0.1, 0.15], [0, 0.15]], M.AMBER, 24);
    return o;
  }
  function shellMesh(len) {
    const o = [];
    lathe(o, [[len / 2, 0.63], [-len / 2, 0.63], [-len / 2, 0]], M.DARK);
    return o;
  }

  /* ---------- texturas dibujadas en canvas ---------- */
  function letterAtlas() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (let i = 0; i < 26; i++) {
      const ch = String.fromCharCode(65 + i);
      g.font = '700 64px ' + FONT;
      const w = g.measureText(ch).width;
      g.save();
      g.translate((i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 54);
      if (w > 54) g.scale(54 / w, 1);
      g.fillText(ch, 0, 0);
      g.restore();
    }
    return c;
  }
  // Tira que envuelve la tapa: roleos, estrellas y el triángulo indicador.
  function bandTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 64);
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round';
    g.fillRect(0, 0, 1024, 5); g.fillRect(0, 59, 1024, 5);
    const at = (x, f) => { for (const d of [-1024, 0, 1024]) { g.save(); g.translate(x + d, 32); f(); g.restore(); } };
    // triángulo (la punta mira hacia los anillos, y = 0)
    at(0, () => {
      g.beginPath(); g.moveTo(-27, 21); g.lineTo(27, 21); g.lineTo(0, -23); g.closePath();
      g.lineJoin = 'round'; g.lineWidth = 8; g.stroke();
    });
    for (let i = 0; i < 11; i++) {
      const x = 92 + i * 84;
      if (i % 2 === 0) {
        at(x, () => { // doble espiral
          g.lineWidth = 6;
          for (const s of [1, -1]) {
            g.beginPath();
            for (let t = 0; t < 26; t++) {
              const a = t * 0.36, r = 18 - t * 0.62;
              const px = s * (17 + Math.cos(a + Math.PI) * r), py = s * Math.sin(a) * r;
              t ? g.lineTo(px, py) : g.moveTo(px, py);
            }
            g.stroke();
          }
        });
      } else {
        at(x, () => { // rosa de cinco pétalos
          for (let k = 0; k < 5; k++) {
            const a = -Math.PI / 2 + k * TAU / 5;
            g.beginPath(); g.arc(Math.cos(a) * 13, Math.sin(a) * 13, 7.5, 0, TAU); g.fill();
          }
          g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); g.fillStyle = '#fff';
        });
      }
    }
    return c;
  }

  /* ---------- paletas (8 tonos, de sombra a brillo) ---------- */
  const RAMPS = [
    ['1c140a', '3a2a12', '5c451d', '7f622a', 'a5843b', 'c9a854', 'e6cd80', 'fff3bf'], // latón envejecido
    ['3b3026', '6b5c48', '978669', 'bba98a', 'd6c8a8', 'e9dfc6', 'f6f0df', 'fffdf4'], // marfil
    ['0d0a08', '15100c', '1d1712', '261e17', '30261d', '3b2f24', '473a2d', '564737'], // tinta
    ['100b06', '1a1209', '261a0e', '342413', '44301a', '553d22', '684c2c', '7d5e38'], // interior
    ['4a2f16', '75502a', '9c7442', 'bd965d', 'd6b57d', 'e7cd9c', 'f3e0b8', 'fdf2d6'], // papiro
    ['3a1204', '6b2607', '9c400b', 'c86314', 'e58a24', 'f6b245', 'ffd77c', 'fff4c8'], // vial ámbar
    ['150f08', '2a1f0f', '43331a', '5e4923', '7a6130', '997d42', 'bb9d5c', 'e0c787'], // bronce
    ['cbb68f', 'd4c09a', 'dccaa5', 'e3d3b1', 'e9dbbd', 'eee2c8', 'f2e8d2', 'f6eedc']  // fondo beige
  ];

  /* ---------- shaders ---------- */
  const VS = `#version 300 es
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec3 aUvm;
  uniform mat3 uR; uniform vec3 uT; uniform vec4 uProj; uniform vec2 uOff;
  uniform vec3 uLocal; uniform float uSpin; uniform vec3 uScale;
  out vec3 vN; out vec3 vP; out vec2 vUV; out vec3 vL; flat out float vM;
  void main(){
    float c=cos(uSpin), s=sin(uSpin);
    vec3 p=aPos*uScale, n=normalize(aNrm*sign(uScale));
    p=vec3(p.x, c*p.y-s*p.z, s*p.y+c*p.z)+uLocal;
    n=vec3(n.x, c*n.y-s*n.z, s*n.y+c*n.z);
    vL=p; vec3 e=uR*p+uT; vP=e; vN=uR*n; vUV=aUvm.xy; vM=aUvm.z;
    gl_Position=vec4(uProj.x*e.x-uOff.x*e.z, uProj.y*e.y-uOff.y*e.z, uProj.z*e.z+uProj.w, -e.z);
  }`;

  const FS = `#version 300 es
  precision highp float;
  in vec3 vN; in vec3 vP; in vec2 vUV; in vec3 vL; flat in float vM;
  uniform sampler2D uLetters, uBand; uniform float uId, uSel, uLit, uSpin;
  layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
  float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  void main(){
    vec3 n=normalize(vN), v=normalize(-vP);
    if(dot(n,v)<0.) n=-n;
    vec3 l=normalize(vec3(-.42,.74,.62));
    float diff=max(dot(n,l),0.);
    vec3 r=reflect(-v,n);
    float spec=pow(max(dot(r,l),0.),26.);
    // reflejo falso de estudio: cielo claro, horizonte oscuro, rebote del suelo
    float env=smoothstep(.0,.55,r.y)*.55 - smoothstep(.0,-.3,r.y)*.1 + smoothstep(-.55,-.95,r.y)*.3;
    float metal=.2+diff*.34+env*.5+spec*.7;
    float rough=noise(vUV*vec2(3.,60.)+vM*7.)*.5+noise(vL.xy*9.)*.5;
    int m=int(vM+.5); float ramp=0., li=metal-(rough-.45)*.16;
    if(m==1){
      ramp=1.;
      float c=-vUV.y*26., f=fract(c+.5), cell=mod(floor(c+.5),26.);
      float pw=length(vec2(dFdx(c),dFdy(c)));
      float pu=length(vec2(dFdx(vUV.x),dFdy(vUV.x)));
      li=.36+diff*.46+spec*.12;
      li-=hash(vec2(cell,uId))*.07+smoothstep(.55,.9,noise(vL.xy*5.+uId))*.12;
      // fila de lectura
      float ang=atan(vL.y,vL.z);
      float on=step(abs(ang),${(STEP / 2).toFixed(5)})*uLit;
      li+=mix(-.07*uLit,.2,on)+uSel*.07;
      vec2 q=vec2((vUV.x-.5)*1.49+.5,f);
      vec2 cs=vec2(8.,4.);
      vec2 gx=vec2(dFdx(vUV.x)*1.49,dFdx(c))/cs, gy=vec2(dFdy(vUV.x)*1.49,dFdy(c))/cs;
      float k=0.;
      if(q.x>0.&&q.x<1.) k=textureGrad(uLetters,(vec2(mod(cell,8.),floor(cell/8.))+q)/cs,gx,gy).r;
      if(k>.42){ ramp=2.; li=.3+diff*.35+(1.-on)*.12*uLit; }
      else if(min(f,1.-f)<.55*pw){ ramp=1.; li=.2; }
      else if(min(vUV.x,1.-vUV.x)<.6*pu) li-=.22;
    } else if(m==2){
      vec2 t=vec2(vUV.y,vUV.x);
      float h=texture(uBand,t).r;
      float up=texture(uBand,t+vec2(.004,-.03)).r;
      ramp=h>.45?0.:6.;
      li=h>.45? li+.12+(h-up)*.18 : li*.55-.04;
    } else if(m==3){ ramp=3.; li=.2+diff*.4;
    } else if(m==4){ ramp=4.; li=.3+diff*.55-smoothstep(.5,.8,noise(vec2(vL.x*7.,vUV.y*30.)))*.2;
    } else if(m==5){ ramp=5.; li=.35+diff*.3+spec*.9+(1.-abs(n.z))*.25;
    } else if(m==6){ ramp=6.; li+=.02;
    } else if(m==7){ ramp=4.; li=.28+diff*.3+step(.5,fract(vUV.x*3.+vUV.y))*.3; }
    o0=vec4((ramp+.5)/8.,clamp(li,0.,1.),uId/255.,1.);
    o1=vec4(n*.5+.5,clamp((-vP.z-${(DIST - 6).toFixed(1)})/12.,0.,1.));
  }`;

  const VS2 = `#version 300 es
  void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;

  const FS2 = `#version 300 es
  precision highp float;
  uniform sampler2D uA,uB; uniform vec3 uPal[64]; uniform vec2 uRes; uniform vec4 uShadow; uniform float uUpp;
  out vec4 o;
  float bayer(ivec2 p){ int x=p.x&3,y=p.y&3; int a=x^y;
    return (float(((a&1)<<3)|((y&1)<<2)|((a&2))|((y&2)>>1))+.5)/16.; }
  void main(){
    ivec2 p=ivec2(gl_FragCoord.xy); ivec2 top=ivec2(uRes)-1;
    vec4 a=texelFetch(uA,p,0); float b=bayer(p)-.5;
    if(a.a<.5){
      vec2 uv=(gl_FragCoord.xy-uRes*vec2(.5,.56))/max(uRes.x,uRes.y);
      float g=1.02-dot(uv,uv)*2.3;
      vec2 s=(gl_FragCoord.xy-uShadow.xy)/uShadow.zw;
      g-=max(0.,1.-dot(s,s))*.62;
      int i=int(clamp(floor(g*7.+b*.95+.5),0.,7.));
      o=vec4(uPal[56+i],1); return;
    }
    vec4 n=texelFetch(uB,p,0); int ramp=int(a.r*8.);
    float nz=max(n.z*2.-1.,.12), d=n.a*12.;
    float thr=.16+2.2*uUpp*sqrt(max(0.,1.-nz*nz))/nz;
    float dark=0.; bool edge=false;
    for(int k=0;k<4;k++){
      ivec2 q=p+(k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):ivec2(0,-1));
      vec4 c=texelFetch(uA,clamp(q,ivec2(0),top),0);
      if(c.a<.5){ edge=true; continue; }
      float e=texelFetch(uB,clamp(q,ivec2(0),top),0).a*12.;
      if(d-e>thr) edge=true; else if(abs(c.b-a.b)>.002&&k<2) dark=.2;
    }
    float li=edge?0.:a.g-dark;
    float dith=ramp==2?0.:.62;
    int i=edge?0:int(clamp(floor(li*8.+b*dith),0.,7.));
    o=vec4(uPal[ramp*8+i],1);
  }`;

  /* ---------- clase principal ---------- */
  class Cryptex {
    constructor(canvas, stage) {
      this.canvas = canvas;
      this.stage = stage;
      this.n = 0;
      this.ang = []; this.goal = []; this.rvel = [];
      this.open = 0; this.openAnim = null;
      this.shakeT = 0; this.pull = 0; this.pullGoal = 0;
      this.home = qMul(qAxis(1, 0, 0, 0.16), qAxis(0, 1, 0, -0.3));
      this.q = this.home.slice();
      this.w = [0, 0]; this.recentering = false;
      this.zoom = 1; this.zoomGoal = 1;
      this.spinIdle = false; this.ringsEnabled = false;
      this.sel = -1; this.hover = -1;
      this.parts = [];
      this.rect = null; this.fitL = 0;
      this.on = { tick() {}, change() {}, turned() {} };
      this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
      if (this.gl) this.initGL();
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gl = null; });
      canvas.addEventListener('webglcontextrestored', () => {
        this.gl = canvas.getContext('webgl2'); this.size = ''; this.initGL(); this.buildFor(this.n);
      });
      this.bindInput();
      this.setCount(5);
      this.last = performance.now();
      const loop = t => {
        const real = Math.min(1, (t - this.last) / 1000); this.last = t;
        // la física avanza en pasos cortos para no volverse inestable a pocos cuadros
        const steps = Math.max(1, Math.ceil(real / 0.034));
        for (let i = 0; i < steps; i++) this.update(real / steps);
        this.frame = 1 - Math.exp(-7.5 * real);
        this.render();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    /* ----- estado ----- */
    setCount(n) {
      if (n === this.n) return;
      const old = this.word();
      this.n = n;
      this.ang.length = this.goal.length = this.rvel.length = n;
      for (let i = 0; i < n; i++) {
        if (i >= old.length) { this.ang[i] = this.goal[i] = 0; }
        this.rvel[i] = 0;
      }
      if (this.gl) this.buildFor(n);
      this.on.change(this.word());
    }
    index(i) { return mod(Math.round(-this.goal[i] / STEP), 26); }
    word() { let s = ''; for (let i = 0; i < this.n; i++) s += String.fromCharCode(65 + this.index(i)); return s; }
    setLetter(i, k, spins = 0) {
      const cur = Math.round(-this.goal[i] / STEP);
      let d = mod(k - cur, 26); if (d > 13) d -= 26;
      this.goal[i] = -(cur + d + spins * 26) * STEP;
      this.on.change(this.word());
    }
    setWord(w, spins = 0) { for (let i = 0; i < Math.min(w.length, this.n); i++) this.setLetter(i, w.charCodeAt(i) - 65, spins * (i % 2 ? -1 : 1)); }
    turn(i, d) { this.goal[i] = (Math.round(this.goal[i] / STEP) - d) * STEP; this.on.change(this.word()); }
    scramble() { for (let i = 0; i < this.n; i++) this.setLetter(i, Math.floor(Math.random() * 26), i % 2 ? 1 : -1); }
    setOpen(v, dur = 1.4) {
      if (dur === 0) { this.open = v; this.openAnim = null; return Promise.resolve(); }
      return new Promise(res => { this.openAnim = { a: this.open, b: v, t: 0, dur, res }; });
    }
    strain(on) { this.pullGoal = on ? 1 : 0; }
    clank() { this.pull = 0.4; this.pullGoal = 0; this.shakeT = reduced.matches ? 0 : 0.5; }
    recenter() { this.recentering = true; this.w = [0, 0]; this.zoomGoal = 1; }
    burst(kind) {
      const half = this.n * RING_W / 2;
      for (let i = 0; i < 70; i++) {
        const drip = kind === 'vinegar';
        this.parts.push({
          p: [(Math.random() * 2 - 1) * half, drip ? -0.9 * Math.random() : 0, (Math.random() - 0.5) * 1.2],
          v: drip ? [(Math.random() - 0.5) * 0.5, -0.2, 0.2] : [(Math.random() - 0.5) * 3, Math.random() * 2.6 + 0.4, (Math.random() - 0.5) * 3],
          g: drip ? 4 : 1.4, t: drip ? -Math.random() * 1.8 : 0, life: 1 + Math.random() * 1.2, s: 0.02 + Math.random() * 0.028
        });
      }
    }
    facing() { return rot(qMat(this.q), [0, 0, 1])[2] > 0.45 && Math.abs(rot(qMat(this.q), [1, 0, 0])[1]) < 0.75; }

    get slide() { return Math.min(this.n * RING_W * 0.92, 2.5); }
    get half() { return this.n * RING_W / 2 + CAP_L; }

    /* ----- entrada ----- */
    bindInput() {
      const c = this.canvas, ptrs = new Map();
      let drag = null, pinch = 0;
      const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      c.addEventListener('pointerdown', e => {
        if (e.button > 0) return;
        c.setPointerCapture(e.pointerId);
        const p = pos(e); ptrs.set(e.pointerId, p);
        if (ptrs.size === 2) {
          if (drag && drag.ring >= 0) this.releaseRing(drag);
          drag = null; const [a, b] = [...ptrs.values()];
          pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return;
        }
        const hit = this.pick(p[0], p[1]);
        this.recentering = false; this.w = [0, 0];
        drag = { ring: this.ringsEnabled && hit ? hit.ring : -1, v: hit && hit.v, last: p, t: performance.now(), vel: 0 };
        if (drag.ring >= 0) { this.sel = drag.ring; drag.k = Math.round(this.ang[drag.ring] / STEP); this.goal[drag.ring] = this.ang[drag.ring]; }
        c.classList.add('grabbing');
      });
      c.addEventListener('pointermove', e => {
        const p = pos(e);
        if (!ptrs.has(e.pointerId)) {
          if (e.pointerType === 'mouse') {
            const h = this.ringsEnabled ? this.pick(p[0], p[1]) : null;
            this.hover = h ? h.ring : -1;
            c.classList.toggle('ring', this.hover >= 0);
          }
          return;
        }
        ptrs.set(e.pointerId, p);
        if (ptrs.size === 2) {
          const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (pinch) this.zoomGoal = clamp(this.zoomGoal * d / pinch, 0.6, 2.4);
          pinch = d; return;
        }
        if (!drag) return;
        const now = performance.now(), dt = Math.max(0.008, (now - drag.t) / 1000);
        const dx = p[0] - drag.last[0], dy = p[1] - drag.last[1];
        drag.last = p; drag.t = now;
        if (drag.ring >= 0) {
          const [vx, vy] = drag.v, l2 = vx * vx + vy * vy;
          const da = (dx * vx + dy * vy) / l2, i = drag.ring;
          this.ang[i] += da; this.goal[i] = this.ang[i];
          drag.vel = drag.vel * 0.6 + (da / dt) * 0.4;
          const k = Math.round(this.ang[i] / STEP);
          if (k !== drag.k) { drag.k = k; this.on.tick(i); this.on.change(this.word()); }
        } else {
          const k = 1 / (this.ppu * 1.15);
          this.rotate(dy * k, dx * k);
          this.w = [this.w[0] * 0.5 + dy * k / dt * 0.5, this.w[1] * 0.5 + dx * k / dt * 0.5];
        }
      });
      const up = e => {
        if (!ptrs.delete(e.pointerId)) return;
        pinch = 0;
        c.classList.remove('grabbing');
        if (!drag) return;
        if (performance.now() - drag.t > 90) { this.w = [0, 0]; drag.vel = 0; }
        if (drag.ring >= 0) this.releaseRing(drag); else this.on.turned();
        drag = null;
      };
      c.addEventListener('pointerup', up);
      c.addEventListener('pointercancel', up);
      c.addEventListener('pointerleave', () => { this.hover = -1; });
      c.addEventListener('dblclick', e => { const p = pos(e), h = this.pick(p[0], p[1]); if (!h || h.ring < 0 || !this.ringsEnabled) this.recenter(); });
      let acc = 0;
      c.addEventListener('wheel', e => {
        e.preventDefault();
        const p = pos(e), h = this.ringsEnabled ? this.pick(p[0], p[1]) : null;
        if (h && h.ring >= 0 && !e.ctrlKey) {
          acc += e.deltaY;
          if (Math.abs(acc) >= 40) { this.sel = h.ring; this.turn(h.ring, Math.sign(acc)); this.on.tick(h.ring); acc = 0; }
        } else this.zoomGoal = clamp(this.zoomGoal * Math.exp(-e.deltaY * 0.0012), 0.6, 2.4);
      }, { passive: false });
    }
    releaseRing(d) {
      const i = d.ring;
      this.goal[i] = Math.round((this.ang[i] + clamp(d.vel, -14, 14) * 0.16) / STEP) * STEP;
      this.on.change(this.word());
    }
    rotate(ax, ay) { this.q = qNorm(qMul(qMul(qAxis(1, 0, 0, ax), qAxis(0, 1, 0, ay)), this.q)); }

    // Qué hay bajo el cursor: { ring, v } con v = píxeles por radián en pantalla.
    pick(x, y) {
      if (!this.cam) return null;
      const { f, cx, cy } = this.cam, R = qMat(this.q);
      const dir = rotT(R, [(x - cx) / f, -(y - cy) / f, -1]);
      const o = rotT(R, [0, 0, DIST]); o[0] -= this.shiftX;
      const A = dir[1] ** 2 + dir[2] ** 2, B = o[1] * dir[1] + o[2] * dir[2], C = o[1] ** 2 + o[2] ** 2 - 1.02;
      const D = B * B - A * C;
      if (D < 0 || A < 1e-6) return null;
      const t = (-B - Math.sqrt(D)) / A;
      const h = [o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t];
      const half = this.n * RING_W / 2;
      if (Math.abs(h[0]) > half) return { ring: -1 };
      const tan = rot(R, [0, -h[2], h[1]]);
      let v = [tan[0] * this.ppu, -tan[1] * this.ppu];
      const l = Math.hypot(v[0], v[1]), min = this.ppu * 0.45;
      if (l < min) v = v.map(k => k / (l || 1) * min); // cerca de la silueta
      return { ring: clamp(Math.floor((h[0] + half) / RING_W), 0, this.n - 1), v };
    }

    /* ----- simulación ----- */
    update(dt) {
      if (this.recentering) {
        this.q = qLerp(this.q, this.home, 1 - Math.exp(-7 * dt));
        const d = Math.abs(this.q.reduce((s, v, i) => s + v * this.home[i], 0));
        if (d > 0.99999) { this.recentering = false; this.on.turned(); }
      } else {
        if (Math.abs(this.w[0]) + Math.abs(this.w[1]) > 0.02 && !this.canvas.classList.contains('grabbing')) {
          this.rotate(this.w[0] * dt, this.w[1] * dt);
          const k = Math.exp(-1.7 * dt); this.w[0] *= k; this.w[1] *= k;
          this.on.turned();
        } else if (this.spinIdle && !reduced.matches && !this.canvas.classList.contains('grabbing')) this.rotate(0, 0.22 * dt);
      }
      for (let i = 0; i < this.n; i++) {
        const before = Math.round(this.ang[i] / STEP);
        const a = (this.goal[i] - this.ang[i]) * 190 - this.rvel[i] * 21;
        this.rvel[i] += a * dt; this.ang[i] += this.rvel[i] * dt;
        if (Math.abs(this.goal[i] - this.ang[i]) < 1e-4 && Math.abs(this.rvel[i]) < 1e-3) { this.ang[i] = this.goal[i]; this.rvel[i] = 0; }
        if (Math.round(this.ang[i] / STEP) !== before && Math.abs(this.rvel[i]) > 4) this.on.tick(i);
      }
      if (this.openAnim) {
        const o = this.openAnim; o.t += dt / o.dur;
        this.open = o.a + (o.b - o.a) * ease(Math.min(1, o.t));
        if (o.t >= 1) { this.openAnim = null; o.res(); }
      }
      this.pull += (this.pullGoal - this.pull) * (1 - Math.exp(-9 * dt));
      this.shakeT = Math.max(0, this.shakeT - dt);
      this.zoom += (this.zoomGoal - this.zoom) * (1 - Math.exp(-8 * dt));
      for (const p of this.parts) {
        p.t += dt; if (p.t < 0) continue;
        p.v[1] -= p.g * dt;
        for (let k = 0; k < 3; k++) p.p[k] += p.v[k] * dt;
      }
      this.parts = this.parts.filter(p => p.t < p.life);
    }

    /* ----- WebGL ----- */
    initGL() {
      const gl = this.gl;
      const prog = (v, f) => {
        const p = gl.createProgram();
        for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
          const sh = gl.createShader(t); gl.shaderSource(sh, s.trim()); gl.compileShader(sh);
          if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
          gl.attachShader(p, sh);
        }
        gl.linkProgram(p);
        const u = {};
        for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
          const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n);
        }
        return { p, u };
      };
      this.p1 = prog(VS, FS); this.p2 = prog(VS2, FS2);
      const tex = src => {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        return t;
      };
      this.tLetters = tex(letterAtlas()); this.tBand = tex(bandTexture());
      this.pal = new Float32Array(192);
      RAMPS.flat().forEach((h, i) => { for (let k = 0; k < 3; k++) this.pal[i * 3 + k] = parseInt(h.substr(k * 2, 2), 16) / 255; });
      this.empty = gl.createVertexArray();
      this.mRing = this.mesh(ringMesh()); this.mCap = this.mesh(capMesh());
      const b = []; box(b, 0, 0, 0, 1, 1, 1, M.AMBER); this.mBit = this.mesh(b);
    }
    mesh(data) {
      const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
      return { vao, buf, count: data.length / 9 };
    }
    buildFor(n) {
      const gl = this.gl;
      for (const m of [this.mTube, this.mShell]) if (m) { gl.deleteBuffer(m.buf); gl.deleteVertexArray(m.vao); }
      this.mTube = this.mesh(tubeMesh(n * RING_W - 0.06));
      this.mShell = this.mesh(shellMesh(n * RING_W));
    }
    resize(W, H) {
      const gl = this.gl;
      this.canvas.width = W; this.canvas.height = H;
      for (const t of [this.tA, this.tB]) if (t) gl.deleteTexture(t);
      if (this.fb) { gl.deleteFramebuffer(this.fb); gl.deleteRenderbuffer(this.rb); }
      this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
      const t = i => {
        const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0);
        return x;
      };
      this.tA = t(0); this.tB = t(1);
      this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rb);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }

    render() {
      const cw = innerWidth, ch = innerHeight;
      // encuadre: el cryptex vive dentro del elemento "stage" y lo sigue con suavidad
      const s = this.stage.getBoundingClientRect();
      const want = [s.left + s.width / 2, s.top + s.height / 2, s.width, s.height];
      const snap = !this.rect || this.vw !== cw;
      this.rect = snap ? want : this.rect.map((v, i) => v + (want[i] - v) * this.frame);
      const L = this.half + this.open * this.slide / 2;
      this.fitL = this.fitL && !snap ? this.fitL + (L - this.fitL) * this.frame : L;
      this.vw = cw;
      const [cx, cy, rw, rh] = this.rect;
      const base = Math.max(20, Math.min(rw / (this.fitL * 2.28), rh / 3, 190));
      // al girarlo se aleja un poco para no tapar los controles
      const A = qMat(this.q), ext = k => Math.abs(k) * this.fitL * 1.02 + 1.2 * Math.sqrt(Math.max(0, 1 - k * k));
      const turned = Math.min(1, rh * 0.54 / ext(A[3]) / base);
      this.tight = this.tight && !snap ? this.tight + (turned - this.tight) * this.frame : turned;
      this.ppu = base * this.tight * this.zoom;
      const f = this.ppu * DIST;
      this.cam = { f, cx, cy };
      this.shiftX = -this.open * this.slide / 2;
      if (!this.gl) return;

      // tamaño del "píxel": lo bastante chico para que las letras se lean
      const dpr = window.devicePixelRatio || 1;
      const px = clamp(Math.round(base * 0.242 / 11 * dpr) / dpr, Math.ceil(1.3 * dpr) / dpr, 3);
      const W = Math.ceil(cw / px), H = Math.ceil(ch / px), key = W + 'x' + H + '@' + px;
      const gl = this.gl;
      if (this.size !== key) {
        this.size = key; this.resize(W, H);
        this.canvas.style.width = W * px + 'px'; this.canvas.style.height = H * px + 'px';
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
      gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const { p, u } = this.p1; gl.useProgram(p);
      const w = W * px, h = H * px, near = 4, far = 24;
      gl.uniform4f(u.uProj, 2 * f / w, 2 * f / h, -(far + near) / (far - near), -2 * far * near / (far - near));
      gl.uniform2f(u.uOff, 2 * cx / w - 1, 1 - 2 * cy / h);
      const R = qMat(this.q);
      gl.uniformMatrix3fv(u.uR, true, R);
      const sh = this.shakeT > 0 ? Math.sin(this.shakeT * 75) * this.shakeT * 0.16 : 0;
      const bob = reduced.matches ? 0 : Math.sin(performance.now() / 1300) * 0.035;
      gl.uniform3f(u.uT, sh, bob, -DIST);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tLetters); gl.uniform1i(u.uLetters, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tBand); gl.uniform1i(u.uBand, 1);
      const draw = (m, x, id, o = {}) => {
        gl.uniform3f(u.uLocal, x, o.y || 0, o.z || 0); gl.uniform1f(u.uSpin, o.spin || 0);
        const k = o.s || 1; gl.uniform3f(u.uScale, o.mirror ? -1 : k, k, k);
        gl.uniform1f(u.uId, id); gl.uniform1f(u.uSel, o.sel || 0); gl.uniform1f(u.uLit, o.lit || 0);
        gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.count);
      };
      const half = this.n * RING_W / 2, x0 = this.shiftX;
      const strain = this.pull * 0.05 * (1 + (reduced.matches ? 0 : Math.sin(performance.now() / 22) * 0.3));
      const slide = this.open * this.slide;
      draw(this.mCap, x0 - half - strain, 1, { mirror: true });
      draw(this.mShell, x0, 2);
      for (let i = 0; i < this.n; i++) {
        draw(this.mRing, x0 - half + (i + 0.5) * RING_W, 10 + i, {
          spin: this.ang[i], lit: this.ringsEnabled ? 1 : 0.55,
          sel: this.ringsEnabled && (this.hover >= 0 ? this.hover === i : this.sel === i) ? 1 : 0
        });
      }
      draw(this.mCap, x0 + half + slide + strain, 3);
      if (slide > 0.01 || strain > 0.001) draw(this.mTube, x0 + half + slide + strain, 4);
      gl.uniformMatrix3fv(u.uR, false, [1, 0, 0, 0, 1, 0, 0, 0, 1]);
      for (const b of this.parts) if (b.t >= 0) draw(this.mBit, b.p[0], 30, { y: b.p[1], z: b.p[2], s: b.s, spin: b.t * 5 });

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.p2.p); const v = this.p2.u;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tA); gl.uniform1i(v.uA, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tB); gl.uniform1i(v.uB, 1);
      gl.uniform3fv(v.uPal, this.pal); gl.uniform2f(v.uRes, W, H); gl.uniform1f(v.uUpp, px / this.ppu);
      const ax = Math.hypot(Math.abs(R[0]) * L, 1);
      gl.uniform4f(v.uShadow, cx / px, H - (cy + this.ppu * Math.max(1.55, ext(R[3]) + 0.2)) / px, ax * this.ppu / px, this.ppu * 0.24 / px);
      gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  window.Cryptex = Cryptex;
})();
