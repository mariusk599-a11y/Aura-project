// Décor animé des apparences (ciel, galaxie, planètes), dessiné par la carte graphique.
// Il ralentit seul sur un petit téléphone, passe au calme pendant la conversation et ne bloque jamais Aura : sans carte graphique, un dégradé fixe le remplace.
const NUIT = ['galaxie', 'boule', 'planetes', 'obsidienne', 'vocal'];
export const estNuit = (scene) => NUIT.includes(scene);

const PRECISION = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
const BRUIT = `float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}`;
const PLEIN = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}';
// Rotation commune : angle dans le plan, inclinaison à l'écran, bascule vers la personne, perspective.
const TOURNER = `vec3 q3(vec3 p){vec3 q=vec3(p.x*cos(rot)-p.z*sin(rot),p.y,p.x*sin(rot)+p.z*cos(rot));
q.xy=vec2(q.x*cos(ya)-q.y*sin(ya),q.x*sin(ya)+q.y*cos(ya));q.yz=vec2(q.y*cos(ti)-q.z*sin(ti),q.y*sin(ti)+q.z*cos(ti));return q;}`;

const FS_CIEL = PRECISION + BRUIT + `varying vec2 v;uniform vec3 A,M,Z,L;uniform float t,cl,st,asp,sy,gr,pl,ne,br,ec;
float goutte(float k,float n0){vec2 g=vec2(v.x*asp*(26.+k*17.)+v.y*(2.5+k),v.y*(2.2+k*.7));float i=floor(g.x);g.y+=t*(3.2+k*1.1)+h(vec2(i,k))*9.;
float q=h(vec2(i,floor(g.y))+k*31.);vec2 f=fract(g);return step(1.-n0,q)*smoothstep(.09,0.,abs(f.x-.5))*smoothstep(0.,.55,f.y)*(1.-smoothstep(.55,.62,f.y));}
float flocon(float k){vec2 g=vec2(v.x*asp*(7.+k*5.)+sin(t*.5+v.y*4.+k)*.35,v.y*(7.+k*5.)+t*(.55+k*.2));vec2 i=floor(g);float q=h(i+k*17.);
vec2 o=fract(g)-.5-(vec2(h(i+3.+k),h(i+9.+k))-.5)*.6;return step(.45,q)*(1.-smoothstep(.03,.15,length(o)));}
void main(){float y=v.y;vec3 c=y>.5?mix(M,A,smoothstep(.5,1.,y)):mix(Z,M,smoothstep(0.,.5,y));
vec2 d=(v-vec2(.72,sy))*vec2(asp,1.);float r=length(d);c=mix(c,L,(.62*exp(-r*r*34.)+.3*exp(-r*3.4))*(1.-min(1.,max(gr*1.7,br))));
vec2 g=v*vec2(asp,1.)*70.,k=floor(g);float q=h(k);vec2 o=fract(g)-.5-(vec2(h(k+3.),h(k+7.))-.5)*.6;
c+=st*step(.93,q)*(1.-smoothstep(0.,.16,length(o)))*(.6+.4*sin(t*1.6+q*90.));
vec2 p=vec2(v.x*asp*2.1+t*.022,v.y*3.4-t*.003);float w=fbm(p*.7+t*.008);float f=fbm(p+w*.9);
float m=smoothstep(.46,.7,f)*cl*(.55+.45*(1.-smoothstep(.35,1.,y)));float e=fbm(p+w*.9+vec2(.10,.13));
vec3 cc=mix(mix(M,Z,.4)*.93,min(Z*.35+L*.35+.62*max(max(M.r,M.g),M.b),vec3(1.)),clamp(.62+(f-e)*3.2,0.,1.));
float lu=dot(c,vec3(.3,.5,.2));c=mix(c,vec3(lu*.86,lu*.92,lu),gr);cc=mix(cc,vec3(lu*.98,lu*1.02,lu*1.07),gr);
c=mix(c,cc,m*.92);if(br>0.)c=mix(c,mix(M,vec3(lu),.6)*1.02,br*(.45+.55*fbm(vec2(v.x*asp*1.3+t*.03,v.y*2.2))));
if(ec>0.)c+=ec*vec3(.5,.52,.62)*pow(max(0.,sin(t*.42)),90.)*smoothstep(.2,1.,y);
if(pl>0.)c+=vec3(.62,.7,.82)*(goutte(0.,.5)*.34+goutte(1.,.5)*.24+goutte(2.,.45)*.16)*pl;
if(ne>0.)c=mix(c,vec3(1.),min(1.,flocon(0.)*.95+flocon(1.)*.75+flocon(2.)*.5)*ne);
c+=(h(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(c,1);}`;
// Voie lactée vue de l'intérieur : chaque point de l'écran est une direction dans le ciel.
const FS_FOND = PRECISION + `varying vec2 v;uniform sampler2D im;uniform float asp,ya,ti,al;
void main(){vec2 s=(v*2.-1.)*vec2(asp,1.)*.85;vec3 d=normalize(vec3(s,-1.));d.xy=vec2(d.x*.82-d.y*.57,d.x*.57+d.y*.82);
d.yz=vec2(d.y*cos(ti)-d.z*sin(ti),d.y*sin(ti)+d.z*cos(ti));d.xz=vec2(d.x*cos(ya)-d.z*sin(ya),d.x*sin(ya)+d.z*cos(ya));
vec3 c=texture2D(im,vec2(atan(d.x,-d.z)/6.28318+.5,acos(clamp(d.y,-1.,1.))/3.14159)).rgb;gl_FragColor=vec4(c*c*vec3(1.,.97,1.12)*al+vec3(.008,.01,.026),1);}`;
const VS_POINTS = `attribute vec3 p;attribute vec4 c;uniform float rot,ti,ya,pers,px,tw,t;uniform vec2 ec;uniform float oy;varying vec4 k;` + TOURNER + `
void main(){vec3 q=q3(p);float d=1./(1.-q.z*pers);gl_Position=vec4(q.xy*ec*d+vec2(0.,oy),0,1);gl_PointSize=max(1.,c.a*px*d);k=vec4(c.rgb,1.-tw*(.5+.5*sin(t*2.+p.x*80.)));}`;
const FS_POINTS = PRECISION + 'varying vec4 k;uniform float al;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k.rgb*exp(-r*r*4.)*(1.-smoothstep(.8,1.,r))*k.a*al,1);}';
const VS_CARRE = 'attribute vec2 p;uniform vec2 o,ec;varying vec2 v;void main(){v=p;gl_Position=vec4(o+p*ec,0,1);}';
// Planète : vraie photo enroulée sur une boule, éclairée ; anneaux de Saturne passant devant et derrière.
const FS_PLANETE = PRECISION + `varying vec2 v;uniform sampler2D im,an;uniform vec3 li,at;uniform float t,pen,anneau;
void main(){float R=anneau>.5?.44:.96;vec2 u=v/R;u=vec2(u.x*cos(pen)-u.y*sin(pen),u.x*sin(pen)+u.y*cos(pen));float d=length(u);vec4 o=vec4(0);
if(d<1.){vec3 N=vec3(u,sqrt(1.-d*d));vec2 e=vec2(fract(atan(N.x,N.z)/6.28318+t),acos(clamp(N.y,-1.,1.))/3.14159);
vec3 c=texture2D(im,e).rgb;vec3 l=normalize(li);l.xy=vec2(l.x*cos(pen)-l.y*sin(pen),l.x*sin(pen)+l.y*cos(pen));float k=max(dot(N,l),0.);
c*=.09+1.35*k;c+=at*pow(d,4.)*(.12+k);o=vec4(c,1.-smoothstep(.965,1.,d));}
if(anneau>.5){vec2 e=vec2(u.x,u.y*3.2)*R;float z=length(e);vec4 a=texture2D(an,vec2((z-.54)/.42,.5));a.a*=step(.54,z)*(1.-smoothstep(.95,.96,z));
if(d<1.&&u.y>0.)a.a=0.;o=vec4(mix(o.rgb,a.rgb*1.05,a.a),max(o.a,a.a));}
if(o.a<.01)discard;gl_FragColor=o;}`;
const FS_SOLEIL = PRECISION + `varying vec2 v;uniform sampler2D im;uniform float t;void main(){float r=length(v),R=.5;vec3 s=vec3(1.,.6,.25);
if(r<R){vec3 N=vec3(v/R,sqrt(1.-r*r/(R*R)));s=texture2D(im,vec2(fract(atan(N.x,N.z)/6.28318+t),acos(N.y)/3.14159)).rgb*1.2+vec3(.18,.1,0.)*(1.-r/R);}
float b=1.-smoothstep(R-.02,R,r),g=exp(-max(r-R,0.)*7.)*(1.-smoothstep(.7,1.,r))*.75;gl_FragColor=vec4(mix(vec3(1.,.55,.2),s,b),max(b,g));}`;
// Sphère de verre : bord lumineux, reflets et fins méridiens qui tournent, pour sentir le volume.
const FS_VERRE = PRECISION + `varying vec2 v;uniform float ya,ti,face;
float trait(float x,float l){float f=abs(fract(x)-.5);return smoothstep(.5-l,.5,f);}
float grille(vec3 N){N.yz=vec2(N.y*cos(ti)-N.z*sin(ti),N.y*sin(ti)+N.z*cos(ti));float la=asin(clamp(N.y,-1.,1.)),lo=atan(N.x,N.z)+ya;
return max(trait(lo*2.5465,.016/max(cos(la),.12)),trait(la*2.5465,.016))*smoothstep(.02,.3,cos(la));}
void main(){float r=length(v);if(r>1.)discard;float z=sqrt(1.-r*r);float bord=1.-smoothstep(.985,1.,r);
vec3 t1=mix(vec3(.25,.6,1.),vec3(.66,.46,1.),v.x*.5+.5-v.y*.2);
if(face<.5){gl_FragColor=vec4(t1*(grille(vec3(v,-z))*.1+.05*r)*bord,1.);return;}
float f=pow(r,9.);float arc=exp(-pow((r-.93)*26.,2.))*smoothstep(.35,.95,dot(v/r,vec2(-.55,.83)))+.5*exp(-pow((r-.95)*30.,2.))*smoothstep(.6,1.,dot(v/r,vec2(.6,-.8)));
gl_FragColor=vec4((t1*(f*.95+grille(vec3(v,z))*.2)+vec3(.85,.93,1.)*arc*.6)*bord,1.);}`;
// Violet : voiles de lumière pour l'accueil Obsidienne (R = 0) ; sphère de verre où la lumière s'enroule pour la conversation orale.
const FS_OBSIDIENNE = PRECISION + BRUIT + `varying vec2 v;uniform float t,asp,ya,ti,oy,R,e0;
float fil(vec2 q,float k){return pow(1.-abs(2.*fbm(q)-1.),k);}
void main(){vec2 p=(v*2.-1.)*vec2(asp,1.)-vec2(0.,oy);p/=max(R,.2);float r=length(p);
vec3 V=vec3(.52,.2,1.),K=vec3(.95,.45,1.),B=vec3(.3,.42,1.);vec3 c=vec3(.028,.02,.052);if(R>0.)c+=V*.10*exp(-r*.9);
vec2 g=v*vec2(asp,1.)*46.,i=floor(g);float e=h(i);c+=mix(V,vec3(1.),.4)*step(.955,e)*(1.-smoothstep(0.,.13,length(fract(g)-.5)))*(.3+.3*sin(t*1.3+e*80.));
if(R<=0.){vec2 q=vec2(v.x*asp*1.5+ya*.3,v.y*1.7);float w=fbm(q+vec2(t*.03,-t*.02)),f=fbm(q*1.2+w*1.6+vec2(0.,t*.035)),k=smoothstep(.12,.75,v.y);
c+=k*(V*.42*smoothstep(.38,.85,f)+K*.30*pow(smoothstep(.45,.9,f*.6+w*.5),2.)+B*.10*w);}
else{c+=V*.55*e0*exp(-max(r-1.,0.)*4.2)*step(1.,r);}
if(R>0.&&r<1.01){float z=sqrt(max(0.,1.-r*r));vec2 q=p/(.55+.6*z);q.y+=ti*.5*z;float a=2.6*(1.-r)*(1.-r)+t*.16+ya;mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a));q=m*q;
float w=fbm(q*1.3+t*.05);vec2 s=vec2(atan(q.y,q.x),0.);float o=r*3.2-s.x*1.2732-t*.35;
float bras=.5+.5*cos(o*3.1416+w*3.);float f1=fil(q*1.9+w*1.4,7.),f2=fil(q*3.6-w*2.+9.,11.);
vec3 d=vec3(.018,.01,.04)+V*.16*w*(1.-r*.5);d+=mix(V,K,w)*f1*(.45+1.1*bras)*smoothstep(.05,.5,r);d+=mix(B,vec3(1.,.85,1.),f2*.6)*f2*.8*bras*smoothstep(.1,.6,r);
d+=K*.32*exp(-r*r*9.);float bord=pow(r,10.);d+=mix(B,K,.5+.5*p.x)*bord*1.15;
vec2 n=p/max(r,.001);d+=vec3(.95,.88,1.)*(exp(-pow((r-.9)*24.,2.))*smoothstep(.45,.97,dot(n,vec2(-.55,.83)))*.75+exp(-pow((r-.94)*30.,2.))*smoothstep(.6,1.,dot(n,vec2(.6,-.8)))*.45);
c=mix(d*e0,c,smoothstep(.985,1.01,r));}
c+=(h(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(c,1);}`;
const VS_ORBITE = 'attribute vec2 p;uniform float r,rot,ti,ya,pers,oy;uniform vec2 ec;' + TOURNER + 'void main(){vec3 q=q3(vec3(p.x*r,0.,p.y*r));float d=1./(1.-q.z*pers);gl_Position=vec4(q.xy*ec*d+vec2(0.,oy),0,1);}';

// Place de chaque photo dans planche.webp (x, y, largeur, hauteur), et anneaux de Saturne (128 couleurs avec transparence).
const PLACES = { 'voie-lactee': [0, 0, 2048, 1024], terre: [0, 1024, 1024, 512], jupiter: [1024, 1024, 1024, 512], mars: [0, 1536, 512, 256], soleil: [512, 1536, 512, 256], saturne: [1024, 1536, 512, 256], mercure: [1536, 1536, 256, 128], venus: [1792, 1536, 256, 128], uranus: [1536, 1664, 256, 128], neptune: [1792, 1664, 256, 128], lune: [0, 1792, 256, 128] };
const ANNEAUX = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAARUVKgwVFSoMHRUzIx4YNionHTU0KCg4PyomNzwqKjc8Lio5QjMtPFU1LztWNS89WzUvP2U0Mj5mNy89YDcwQG44Mz9oODY/bDcyPmY4Mz9sOzdDfTo1QW04Mz9oPDhEfjc1PWA1Lz1bODQ/cD45Qnc4M0BnPjhEf0VASJNHQUeMS0ZLn19VV8FnYF/UY1xay2ZeXM1mX13QYl1azWZfXdFjXVzPZ19d1GhhX9RnYF/UaGBf1W9lY958cm/te3Nv7X9zae6DeHLyfHNx7IJ4dfCBeHnxfHRz7nlvZ+l8b2brg3Zt74N4bfCBdWrwgHZq7oyCePSKgHbzfnRp7Ih/ePKMgn70gXhv7nhuZed6cGboenFp6Htza+iBeHLte3Jt6XtzbOh7cmzpd29q5n93cuyGf33ydXBy81tWWro1NTtWOTlAazU1PWA0MT5NNDQ7SUNDSppCQkmWSEhLpVlWWstfXF7VX1tb0FxZW85ZVVXBWldTtVhUU7VcVlK0WldRr1hWUrBZVVKwWVNSsVlTUrFZVFGwWFJRsFlWUrRXU1KxWlVRsltWVLZZVVK3S0hGcFtZVbZdWVnPXFhZyltcWstaWVzhUlBcaQAAAAA/P38EAABIBwAASAcAAGYFDBgwFRERMw8=';

// nom, rayon d'orbite, taille, vitesse, atmosphère
const SOLAIRE = [['mercure', .2, .03, 1.6, 0], ['venus', .29, .05, 1.17, 0], ['terre', .39, .056, 1, 1], ['mars', .49, .042, .8, 0], ['jupiter', .64, .12, .5, 0], ['saturne', .8, .21, .36, 0], ['uranus', .92, .07, .25, 0], ['neptune', 1.02, .068, .19, 0]];
// rayon, taille, vitesse, départ
const DEVANT = [['terre', .82, .17, .1, .7], ['saturne', .9, .42, .07, 3.8], ['mars', .62, .085, .15, 5.4], ['jupiter', 1.12, .22, .05, 2.2]];
const DEDANS = [['terre', .66, .27, .11, .75], ['saturne', .8, .56, .07, 3.35], ['jupiter', .84, .33, .055, 2.0], ['mars', .5, .12, .17, 5.0], ['neptune', .86, .15, .05, 5.2], ['lune', .4, .06, .22, 1.9]];
// heure, haut, milieu, bas, étoiles, nuages
const HEURES = [[0, '#040714', '#0b1330', '#1b2850', 1, .25], [5, '#141c46', '#4b4078', '#cf8284', .5, .45], [7, '#8fbaf0', '#d3daf0', '#ffd8c0', 0, .5], [12, '#5aa5f2', '#a3cffb', '#e4f2ff', 0, .95], [17, '#76adea', '#cfdaee', '#ffe0bd', 0, .7], [19, '#27356f', '#8f4c86', '#ff9668', .12, .6], [21, '#090f2c', '#1b204c', '#44386a', .8, .35], [24, '#040714', '#0b1330', '#1b2850', 1, .25]];
const rvb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255), meler = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
export function cielA(heure) {
  const i = HEURES.findIndex((x) => x[0] > heure) - 1, a = HEURES[i], b = HEURES[i + 1], k = (heure - a[0]) / (b[0] - a[0]);
  const [haut, milieu, bas] = [1, 2, 3].map((j) => meler(rvb(a[j]), rvb(b[j]), k));
  const lum = meler(milieu, haut, .6).map((x) => (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4));
  return { haut, milieu, bas, etoiles: a[4] + (b[4] - a[4]) * k, nuages: a[5] + (b[5] - a[5]) * k, clair: lum[0] * .2126 + lum[1] * .7152 + lum[2] * .0722 > .2 };
}
// Météo réelle : nuages, grisaille, pluie, neige, brouillard, éclairs. L'éclair est lent, doux et rare (jamais un clignotement).
const TEMPS = { clair: [.12, 0, 0, 0, 0, 0], voile: [.75, .05, 0, 0, 0, 0], couvert: [1.5, .55, 0, 0, 0, 0], brouillard: [.8, .5, 0, 0, .85, 0], pluie: [1.5, .62, 1, 0, .12, 0], neige: [1.3, .4, 0, 1, .15, 0], orage: [1.7, .75, 1, 0, .1, 1] };
export const estTemps = (x) => x in TEMPS;
/** Couleurs du ciel à cette heure et par ce temps : le fond de la page et la lisibilité suivent le décor. */
export function cielTemps(heure, temps) {
  const s = cielA(heure), t = TEMPS[temps]; if (!t) return s;
  const gris = (c) => { const l = c[0] * .3 + c[1] * .5 + c[2] * .2; return meler(c, [l * .86, l * .92, l], t[1]); };
  return { ...s, haut: gris(s.haut), milieu: gris(s.milieu), bas: gris(s.bas), nuages: t[0], etoiles: s.etoiles * (1 - Math.min(1, t[1] * 1.8)) };
}
export const heureDe = (scene, d = new Date()) => (scene === 'nuages' ? 12 : scene === 'aube' ? 7 : d.getHours() + d.getMinutes() / 60);

export class Decor {
  constructor(canvas, { scene, cible = null, fixe = false, assets = '/assets/planetes/' }) {
    Object.assign(this, { canvas, scene, cible, niveau: 0, eclat: 1, allure: 1, fixe, assets, t: 6, yaw: 0, tilt: 0, elan: 0, qualite: 1, lent: 0, reprises: 0, calme: false, temps: null, actif: true, dernier: 0, im: {}, B: {} });
    const gl = this.gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'low-power' });
    this.pret = Boolean(gl);
    if (!gl) return;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.pret = false; canvas.classList.remove('pret'); });
    canvas.addEventListener('webglcontextrestored', () => { this.preparer(); this.pret = true; canvas.classList.add('pret'); this.dessiner(); });
    this.preparer();
    this.obs = new ResizeObserver(() => this.dessiner()); this.obs.observe(canvas);
    this.boucle = this.boucle.bind(this); this.raf = requestAnimationFrame(this.boucle);
    this.dessiner(); canvas.classList.add('pret');
  }
  programme(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`décor : ${gl.getShaderInfoLog(o)}`);
      gl.attachShader(p, o);
    }
    gl.linkProgram(p); const u = {}, a = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    for (const n of ['p', 'c']) a[n] = gl.getAttribLocation(p, n);
    return { p, u, a };
  }
  tampon(d) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return b; }
  /** Photo chargée une seule fois ; en attendant (ou sans réseau), une couleur unie. */
  image(nom) {
    if (this.im[nom]) return this.im[nom];
    const gl = this.gl, t = this.im[nom] = gl.createTexture(), c = { terre: [40, 80, 140], mars: [170, 90, 55], jupiter: [190, 160, 130], saturne: [205, 180, 135], soleil: [255, 170, 70], uranus: [150, 210, 220], neptune: [60, 95, 200], 'voie-lactee': [8, 8, 14], anneaux: [200, 180, 150] }[nom] ?? [140, 135, 130];
    const regler = () => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...c, nom === 'anneaux' ? 120 : 255])); regler();
    if (nom === 'anneaux') { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array.from(atob(ANNEAUX), (x) => x.charCodeAt(0))); regler(); return t; }
    this.planche().then((i) => {
      if (!this.gl || gl.isContextLost() || this.im[nom] !== t) return;
      const [x, y, w, h] = PLACES[nom], d = Object.assign(document.createElement('canvas'), { width: w, height: h }); d.getContext('2d').drawImage(i, x, y, w, h, 0, 0, w, h);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d); regler(); this.dessiner();
    }, () => { /* réseau absent : les couleurs unies restent */ });
    return t;
  }
  /** Toutes les photos dans un seul fichier : une seule demande au réseau, retentée si elle échoue. */
  planche() {
    return this.photos ??= (async () => {
      for (const attente of [0, 3000, 12000]) {
        if (attente) await new Promise((r) => setTimeout(r, attente));
        const i = new Image(); i.src = `${this.assets}planche.webp`;
        try { await i.decode(); return i; } catch { if (!this.gl) break; }
      }
      throw new Error('photos indisponibles');
    })();
  }
  preparer() {
    this.im = {}; this.B = { carre: this.tampon([-1, -1, 1, -1, -1, 1, 1, 1]) };
    if (!estNuit(this.scene)) { this.ciel = this.programme(PLEIN, FS_CIEL); return; }
    if (this.scene === 'obsidienne' || this.scene === 'vocal') { this.obsi = this.programme(PLEIN, FS_OBSIDIENNE); return; }
    this.fond = this.programme(PLEIN, FS_FOND); this.points = this.programme(VS_POINTS, FS_POINTS);
    this.planete = this.programme(VS_CARRE, FS_PLANETE);
    let g = 4242; const al = () => (g = (g * 16807) % 2147483647) / 2147483647, cl = () => al() + al() + al() + al() - 2;
    const f = []; for (let i = 0; i < 700; i++) { const b = .15 + al() ** 5 * .85, w = al(); f.push(al() * 2 - 1, al() * 2 - 1, 0, b * (w < .2 ? 1 : .82), b * .88, b * (w < .2 ? .75 : 1), 1 + b * 2.1); }
    this.B.etoiles = this.tampon(f);
    if (this.scene === 'planetes') {
      this.soleil = this.programme(VS_CARRE, FS_SOLEIL); this.orbite = this.programme(VS_ORBITE, `${PRECISION}void main(){gl_FragColor=vec4(.17,.2,.32,1);}`);
      this.B.cercle = this.tampon(Array.from({ length: 160 }, (_, i) => [Math.cos(i / 160 * 6.2832), Math.sin(i / 160 * 6.2832)]).flat()); return;
    }
    if (this.scene === 'boule') this.verre = this.programme(VS_CARRE, FS_VERRE);
    const d = []; // galaxie : cœur, bras, disque, puis voiles lumineux
    for (let i = 0; i < 26000; i++) {
      let r, a, y, c, s; const k = al();
      if (k < .24) { r = Math.abs(cl()) * .2; a = al() * 6.283; y = cl() * .1 * (1 - r); const w = .2 + al() * .25; c = [w, w * .8, w * .56]; s = 1.7; }
      else if (k < .8) { r = .1 + al() ** .75 * .9; a = (al() < .5 ? 0 : Math.PI) + Math.log(r / .1) * 2.35 + cl() * (.42 - .12 * r); r += cl() * .05; y = cl() * .025; const w = (1 - r * .55) * (.25 + al() * .5), z = al(); c = z < .07 ? [w * 1.5, w * .42, w * .75] : z < .5 ? [w * .5, w * .7, w * 1.25] : [w * .95, w * .9, w]; s = z < .02 ? 4 : 1.1 + al() * 1.1; }
      else { r = .15 + al() * .9; a = al() * 6.283; y = cl() * .05; const w = .12 + al() * .25; c = [w, w * .85, w * .9]; s = 1.2; }
      d.push(r * Math.cos(a), y, r * Math.sin(a), ...c, s);
    }
    const nuee = []; for (let i = 0; i < 700; i++) { const r = .12 + al() * .72, a = (i % 2) * Math.PI + Math.log(r / .1) * 2.35 + cl() * .3; nuee.push(r * Math.cos(a), 0, r * Math.sin(a), ...(al() < .3 ? [.035, .012, .026] : [.012, .02, .045]), 34); }
    for (let i = 0; i < 14; i++) nuee.push(0, 0, 0, .09, .07, .045, 30 + i * 4);
    this.B.galaxie = this.tampon([...nuee, ...d]); this.nGalaxie = (nuee.length + d.length) / 7;
  }
  lier(P, b, pas, ...at) { const gl = this.gl; gl.useProgram(P.p); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [n, s, o] of at) { gl.enableVertexAttribArray(P.a[n]); gl.vertexAttribPointer(P.a[n], s, gl.FLOAT, false, pas * 4, o * 4); } }
  val(P, o) { const gl = this.gl; for (const k in o) { const v = o[k]; if (Array.isArray(v)) gl[`uniform${v.length}fv`](P.u[k], v); else gl.uniform1f(P.u[k], v); } }
  carre(P, o) { this.lier(P, this.B.carre, 2, ['p', 2, 0]); this.val(P, o); this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4); }
  texture(P, n, nom, unite = 0) { const gl = this.gl; gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, this.image(nom)); gl.uniform1i(P.u[n], unite); gl.activeTexture(gl.TEXTURE0); }
  semis(b, n, o) { this.lier(this.points, b, 7, ['p', 3, 0], ['c', 4, 3]); this.val(this.points, { t: this.t, ...o }); this.gl.drawArrays(this.gl.POINTS, 0, n); }

  dessiner() {
    const { gl, canvas } = this; if (!this.pret) return;
    const nuit = estNuit(this.scene), dp = Math.min(devicePixelRatio || 1, this.cible ? (canvas.clientHeight < 120 ? 2 : 1.2) : this.obsi ? 1 : nuit ? 2 : 1.1) * this.qualite, L = Math.round(canvas.clientWidth * dp), H = Math.round(canvas.clientHeight * dp);
    if (!L || !H) return;
    if (canvas.width !== L || canvas.height !== H) { canvas.width = L; canvas.height = H; }
    gl.viewport(0, 0, L, H);
    nuit ? this.nuit(L, H, dp) : this.jour(L / H);
  }
  jour(asp) {
    const { gl, scene } = this, h = this.heure ?? heureDe(scene), s = cielA(h), [cl, gr, pl, ne, br, ec] = TEMPS[this.temps] ?? [s.nuages, 0, 0, 0, 0, 0];
    gl.disable(gl.BLEND);
    this.carre(this.ciel, { A: s.haut, M: s.milieu, Z: s.bas, L: s.etoiles > .7 ? [.2, .24, .42] : scene === 'nuages' ? [.93, .97, 1] : s.etoiles > .05 ? [1, .66, .4] : [1, .9, .76], t: this.t, cl, gr, pl, ne, br, ec, st: s.etoiles * (1 - Math.min(1, gr * 1.8)), asp,
      sy: scene === 'ciel' || scene === 'meteo' ? Math.max(.14, .14 + .76 * Math.sin((h - 6) / 12 * Math.PI)) : scene === 'nuages' ? .92 : .3 });
  }
  nuit(L, H, dp) {
    if (this.obsi) {   // conversation orale : la sphère suit la place du cercle, sa taille et son éclat suivent la voix
      const z = this.cible?.getBoundingClientRect(), h = this.canvas.clientHeight, v = this.doux ?? 0;
      this.gl.disable(this.gl.BLEND); this.carre(this.obsi, { t: this.t, asp: L / H, ya: this.yaw, ti: this.tilt, oy: z ? 1 - 2 * (z.top - this.canvas.getBoundingClientRect().top + z.height / 2) / h : 0, R: z ? z.width / h * (.84 + .16 * v) : 0, e0: this.eclat * (1 + .5 * v) }); return;
    }
    const { gl, scene, t, yaw, tilt } = this, asp = L / H, u = Math.min(L, H * (scene === 'boule' ? .68 : .62)) / L, add = () => gl.blendFunc(gl.ONE, gl.ONE), nor = () => gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const boule = scene === 'boule', gal = scene === 'galaxie', oy = boule ? .1 : gal ? .2 : .24, ti = (boule ? .85 : gal ? .98 : 1.05) + tilt, ya = boule ? -.3 : gal ? -.42 : -.16;
    const ec = (k) => [k * u, k * u * asp], echelle = boule ? 1.16 : gal ? 1.12 : .9, pers = boule ? .42 : .22, E = ec(echelle), px = dp * u * L / dp / 390;
    gl.disable(gl.BLEND); this.texture(this.fond, 'im', 'voie-lactee'); this.carre(this.fond, { asp, ya: 1.1 + yaw * .35 + t * .006, ti: tilt * .4 - .1, al: boule ? 2.6 : 1.7 });
    gl.enable(gl.BLEND); add();
    this.semis(this.B.etoiles, 700, { rot: 0, ti: 0, ya: 0, ec: [1, 1], pers: 0, px: dp * 1.3, oy: 0, tw: .6, al: 1 });
    const place = (r, a) => { let x = r * Math.cos(a), y = 0, z = r * Math.sin(a); [x, y] = [x * Math.cos(ya), x * Math.sin(ya)]; [y, z] = [y * Math.cos(ti) - z * Math.sin(ti), y * Math.sin(ti) + z * Math.cos(ti)]; const d = 1 / (1 - z * pers); return { x: x * E[0] * d, y: y * E[1] * d, z, d }; };
    const monde = (nom, q, taille, li) => { this.texture(this.planete, 'im', nom); if (nom === 'saturne') this.texture(this.planete, 'an', 'anneaux', 1); else gl.uniform1i(this.planete.u.an, 0);
      this.carre(this.planete, { o: [q.x, q.y + oy], ec: ec(taille * q.d), li, at: nom === 'terre' ? [.25, .5, 1] : [0, 0, 0], t: t * .012, pen: nom === 'saturne' ? -.42 : nom === 'terre' ? .4 : .1, anneau: nom === 'saturne' ? 1 : 0 }); };
    if (scene === 'planetes') {
      this.lier(this.orbite, this.B.cercle, 2, ['p', 2, 0]); this.val(this.orbite, { rot: 0, ti, ya, pers, ec: E, oy }); for (const p of SOLAIRE) { gl.uniform1f(this.orbite.u.r, p[1]); gl.drawArrays(gl.LINE_LOOP, 0, 160); }
      nor();
      for (const q of [...SOLAIRE.map((p, i) => ({ ...place(p[1], i * 2.3 + .6 - t * .2 * p[3] + yaw), p })), { z: 0 }].sort((a, b) => a.z - b.z)) {
        if (q.p) monde(q.p[0], q, q.p[2], [-q.x / u * 3, -q.y / u / asp * 3, 1.3]);
        else { this.texture(this.soleil, 'im', 'soleil'); this.carre(this.soleil, { o: [0, oy], ec: ec(.27), t: t * .008 }); }
      }
      return;
    }
    if (boule) this.carre(this.verre, { o: [0, oy], ec: ec(1.5), ya: yaw - t * .05, ti: tilt + .35, face: 0 });
    this.semis(this.B.galaxie, this.nGalaxie, { rot: -t * .09 + yaw, ti, ya, ec: ec(boule ? 1.12 : echelle), pers, px: px * 1.25, oy, tw: .12, al: boule ? 1.25 : 1.15 });
    nor();
    for (const q of (boule ? DEDANS : DEVANT).map(([nom, r, s, w, a]) => ({ ...place(r, a - t * w + yaw), nom, s })).sort((a, b) => a.z - b.z)) monde(q.nom, q, q.s, [-q.x / u * 1.3 - .25, -q.y / u / asp * 1.3 + .4, 1]);
    if (boule) { add(); this.carre(this.verre, { o: [0, oy], ec: ec(1.5), ya: yaw - t * .05, ti: tilt + .35, face: 1 }); }
  }
  boucle(maintenant) {
    if (!this.gl) return;
    this.raf = requestAnimationFrame(this.boucle);
    const nuit = estNuit(this.scene), e = maintenant - this.dernier, pas = this.calme ? 62 : nuit ? 30 : 46;
    if (e < pas) return;
    this.dernier = maintenant;
    if (!this.pret || !this.actif || this.fixe || document.hidden) return;
    // Téléphone lent : l'image devient moins fine, puis se repose. Elle repart ensuite : une réponse longue à écrire ne doit pas la figer pour toujours.
    if (e < 400) { this.lent = this.lent * .92 + (e > pas * 2.4 ? .08 : 0); if (this.lent > .7) { this.lent = 0; if (this.qualite > .5) this.qualite *= .7; else this.reposer(); } }
    this.t += Math.min(e, 100) / 1000 * this.allure; this.doux = (this.doux ?? 0) + (this.niveau - (this.doux ?? 0)) * .35; this.yaw += this.elan; this.elan *= .94;
    this.dessiner();
  }
  reposer() { this.fixe = true; if (++this.reprises <= 4) setTimeout(() => { if (this.gl) { this.fixe = false; this.lent = 0; } }, 15_000 * this.reprises); }
  tourner(dx, dy) { this.elan = -dx * .0015; this.yaw -= dx * .008; this.tilt = Math.max(-.6, Math.min(.5, this.tilt + dy * .004)); if (this.fixe) this.dessiner(); }
  arreter() { cancelAnimationFrame(this.raf); this.obs?.disconnect(); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.gl = null; this.pret = false; }
}
