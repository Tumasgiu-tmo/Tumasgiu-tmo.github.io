/* ETS Command : fonds d'écran dynamiques. Module autonome, sans dépendance ni réseau.
   Un paysage fixe, un ciel calculé : soleil, crépuscule, nuit, lune et étoiles suivent l'heure réelle.
   Mode d'emploi : LISEZMOI.md */
(function (global) {
  'use strict';
  var RAD = Math.PI / 180;

  /* ---------- paysages ----------
     sol : hauteur de l'horizon (0 = haut de l'image) ; gain et teinte : remise à niveau de la photo ;
     brume : voile sur les lointains ; ancre : point de l'image gardé visible quand l'écran la recadre ;
     eau : 0 aucune, 1 mer, 2 lac miroir */
  var FONDS = [
    { id: 'parata', nom: 'Côte de la Parata', lieu: 'Ajaccio, Corse', sol: 0.4389, gain: [2.0, 1.9, 1.75], brume: 0.9, ancre: [0.35, 0.5], eau: 1, soleil: [0.30, 0.86] },
    { id: 'arbre', nom: "L'arbre", lieu: 'Prairie', sol: 0.823, gain: [1.05, 1.1, 1.15], brume: 0.7, ancre: [0.6, 0.8], eau: 0, soleil: [0.06, 0.94], cache: true },
    { id: 'canyon', nom: 'Les canyons', lieu: 'Monument Valley', sol: 0.70, gain: [1.0, 1.02, 1.08], brume: 0.75, ancre: [0.4, 0.8], eau: 0, soleil: [0.16, 0.72] },
    { id: 'montagne', nom: 'La montagne au loin', lieu: 'Sommet enneigé', sol: 0.62, gain: [1.55, 1.5, 1.45], brume: 0.5, ancre: [0.5, 0.7], eau: 0, soleil: [0.05, 0.95] },
    { id: 'lac', nom: 'Le lac', lieu: 'Arbre dans l’eau', sol: 0.6309, gain: [1.35, 1.75, 1.0], brume: 0.8, ancre: [0.35, 0.65], eau: 2, soleil: [0.12, 0.9], cache: true },
    /* photos fixes en haute définition (Unsplash), montrées telles quelles */
    { id: 'cimes', nom: 'Au-dessus des nuages', lieu: 'Alpes', photo: true },
    { id: 'plage', nom: 'La plage au soleil', lieu: 'Bord de mer', photo: true },
    { id: 'moraine', nom: 'Le lac rose', lieu: 'Montagnes', photo: true },
    { id: 'ecosse', nom: 'Les collines', lieu: 'Soleil et brume', photo: true },
    { id: 'chalet', nom: 'Le chalet sur l’eau', lieu: 'Lac de montagne', photo: true },
    { id: 'vallee', nom: 'La grande vallée', lieu: 'Sommets et sapins', photo: true },
    { id: 'voielactee', nom: 'La voie lactée', lieu: 'Nuit étoilée', photo: true }
  ];

  /* ---------- astronomie (formules usuelles, précision de l'ordre du degré) ---------- */
  function jours(d) { return d.valueOf() / 864e5 - 0.5 + 2440588 - 2451545; }
  var OBL = RAD * 23.4397;
  function equatorial(l, b) {
    return { ad: Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)),
      dec: Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)) };
  }
  function soleilEq(j) {
    var M = RAD * (357.5291 + 0.98560028 * j);
    var C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    return equatorial(M + C + RAD * 102.9372 + Math.PI, 0);
  }
  function luneEq(j) {
    var L = RAD * (218.316 + 13.176396 * j), M = RAD * (134.963 + 13.064993 * j), F = RAD * (93.272 + 13.229350 * j);
    return equatorial(L + RAD * 6.289 * Math.sin(M), RAD * 5.128 * Math.sin(F));
  }
  function sideral(j, lon) { return RAD * (280.16 + 360.9856235 * j) + RAD * lon; }
  function hauteur(eq, j, lat, lon) {
    var H = sideral(j, lon) - eq.ad, p = RAD * lat;
    return Math.asin(Math.sin(p) * Math.sin(eq.dec) + Math.cos(p) * Math.cos(eq.dec) * Math.cos(H)) / RAD;
  }
  /* Passage d'un astre autour de l'instant t : lever, coucher, hauteur maximale. */
  function passage(fn, t, lat, lon) {
    var pas = 6 * 6e4, h = function (ms) { var j = jours(new Date(ms)); return hauteur(fn(j), j, lat, lon); };
    var haut = h(t) > 0, a = t, b = t, i, n = 150, max = -90;
    if (haut) {
      for (i = 0; i < n && h(a) > 0; i++) a -= pas;
      for (i = 0; i < n && h(b) > 0; i++) b += pas;
    } else { /* sous l'horizon : le passage le plus proche */
      var av = t, ap = t;
      for (i = 0; i < 2 * n && h(av) <= 0; i++) av -= pas;
      for (i = 0; i < 2 * n && h(ap) <= 0; i++) ap += pas;
      if (t - av < ap - t) { b = av; a = av; for (i = 0; i < n && h(a) > 0; i++) a -= pas; }
      else { a = ap; b = ap; for (i = 0; i < n && h(b) > 0; i++) b += pas; }
    }
    for (i = 0; i <= 24; i++) max = Math.max(max, h(a + (b - a) * i / 24));
    return { h: h(t), max: max, part: (t - a) / Math.max(1, b - a) };
  }

  /* ---------- atmosphère : table des couleurs du ciel, calculée sur le processeur ---------- */
  var LX = 40, LY = 36, HFOV = 95, EMAX = 62, R0 = 6360e3, R1 = 6420e3;
  var BR = [5.802e-6, 13.558e-6, 33.1e-6], BM = 4.4e-6, BO = [0.65e-6, 1.881e-6, 0.085e-6];
  function sortie(px, py, pz, dx, dy, dz, R) {
    var b = px * dx + py * dy + pz * dz, c = px * px + py * py + pz * pz - R * R, d = b * b - c;
    return d < 0 ? null : [-b - Math.sqrt(d), -b + Math.sqrt(d)];
  }
  function ozone(h) { return Math.max(0, 1 - Math.abs(h - 25e3) / 15e3); }
  function versSoleil(px, py, pz, s) { /* épaisseurs optiques vers le soleil, ou null dans l'ombre de la Terre */
    var t = sortie(px, py, pz, s[0], s[1], s[2], R0);
    if (t && t[1] > 0 && t[0] > 0) return null;
    var L = sortie(px, py, pz, s[0], s[1], s[2], R1)[1], n = 7, dl = L / n, r = 0, m = 0, o = 0;
    for (var i = 0; i < n; i++) {
      var q = (i + 0.5) * dl, x = px + s[0] * q, y = py + s[1] * q, z = pz + s[2] * q, h = Math.max(0, Math.sqrt(x * x + y * y + z * z) - R0);
      r += Math.exp(-h / 8000) * dl; m += Math.exp(-h / 1200) * dl; o += ozone(h) * dl;
    }
    return [r, m, o];
  }
  function atmosphere(el) {
    var s = [0, Math.sin(el * RAD), Math.cos(el * RAD)], T = new Float32Array(LX * LY * 4), moy = [0, 0, 0], poids = 0;
    for (var j = 0; j < LY; j++) {
      var e = (0.4 + Math.pow(j / (LY - 1), 1.6) * EMAX) * RAD;
      for (var i = 0; i < LX; i++) {
        var az = Math.pow(i / (LX - 1), 1.5) * HFOV * RAD, d = [Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)];
        var L = sortie(0, R0 + 60, 0, d[0], d[1], d[2], R1)[1], n = 14, r = 0, m = 0, o = 0, c = [0, 0, 0];
        var mu = d[1] * s[1] + d[2] * s[2], g = 0.76;
        var pr = 0.0597 * (1 + mu * mu), pm = 0.1194 * (1 - g * g) * (1 + mu * mu) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
        var prec = 0;
        for (var k = 0; k < n; k++) {
          var fin = L * Math.pow((k + 1) / n, 2), dl = fin - prec, q = (fin + prec) / 2; prec = fin;
          var y = R0 + 60 + d[1] * q, x = d[0] * q, z = d[2] * q, h = Math.max(0, Math.sqrt(x * x + y * y + z * z) - R0);
          var hr = Math.exp(-h / 8000) * dl, hm = Math.exp(-h / 1200) * dl; r += hr; m += hm; o += ozone(h) * dl;
          var v = versSoleil(x, y, z, s);
          for (var a = 0; a < 3; a++) {
            if (v) c[a] += Math.exp(-(BR[a] * (r + v[0]) + BM * 1.1 * (m + v[1]) + BO[a] * (o + v[2]))) * (BR[a] * hr * (pr + 0.035) + BM * hm * (pm + 0.02));
          }
        }
        var ix = (j * LX + i) * 4, w = Math.cos(e);
        for (a = 0; a < 3; a++) { T[ix + a] = c[a] * 20; moy[a] += c[a] * 20 * w; }
        T[ix + 3] = 1; poids += w;
      }
    }
    var dir = [0, 0, 0], vs = versSoleil(0, R0 + 60, 0, [0, Math.sin(Math.max(el, -0.6) * RAD + 0.012), Math.cos(el * RAD)]);
    if (vs) for (a = 0; a < 3; a++) dir[a] = Math.exp(-(BR[a] * vs[0] + BM * 1.1 * vs[1] + BO[a] * vs[2]));
    return { table: T, moyenne: moy.map(function (v) { return v / poids; }), direct: dir };
  }
  function lum(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function pas(a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  /* ---------- rendu ---------- */
  var VS = '#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var COMMUN = `#version 300 es
precision highp float;
in vec2 v;out vec4 sortie;
uniform sampler2D uImg,uMsk,uCiel,uNuA,uNuB;
uniform vec2 uTaille,uEch,uDec;            // écran, recadrage de l'image
uniform float uSol,uTemps,uNuees,uBrume,uExpo,uNuit,uSid,uCouv,uGraine,uVit,uFondu;
uniform int uEau,uScene;                    // uScene : 0 côte, 1 arbre, 2 canyons, 3 montagne, 4 lac
uniform vec3 uGain,uAmb,uDir,uVoile,uFondNuit,uBleu;
uniform vec2 uSoleil;uniform float uElS;    // soleil : x (0..1), hauteur (degrés)
uniform vec4 uLune;uniform vec3 uPhase;     // lune : x, hauteur, éclat, taille ; direction de sa lumière
uniform vec4 uFil;uniform float uFilT;      // étoile filante : départ, direction ; avancement (-1 = aucune)
uniform vec4 uAvion;uniform float uAvT;     // avion : position, direction ; âge en secondes (-1 = aucun)
uniform vec4 uOis;                          // oiseaux : position, taille, présence
const float HF=95.,EM=62.,DEG=62.;          // DEG : degrés de ciel sur une hauteur d'image
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p,int n){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<n;i++){s+=a*bruit(p);p=m*p+7.1;a*=.5;}return s;}
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
vec3 ciel(float x,float e){float az=abs(x-uSoleil.x)*HF;
  vec2 u=vec2(pow(clamp(az/HF,0.,1.),1./1.5),pow(clamp((e-.4)/EM,0.,1.),1./1.6));
  return texture(uCiel,(u*vec2(39.,35.)+.5)/vec2(40.,36.)).rgb*uExpo;}
`;
  /* 1er dessin : ciel et nuages, dans une petite image refaite chaque seconde (la partie lourde). */
  var FS_CIEL = `float nuages(vec2 p,out float fin){          // p : (x, hauteur en degrés)
  float e=max(p.y,0.);vec2 q=vec2((p.x-.5)*3.4,1.9)/(e/42.+.20);
  q+=vec2(uGraine+uNuees,uGraine*.37);
  vec2 w=vec2(fbm(q*.55+3.3,3),fbm(q*.55+9.1,3));
  float voile=fbm(q*vec2(.42,1.05)+w*1.7,6);
  float amas=fbm(q*1.15+w*1.1+20.,6);
  fin=smoothstep(.50,.80,voile+uCouv*.12)*.60;
  float gros=smoothstep(.64-uCouv*.17,.80-uCouv*.10,amas);
  return clamp(gros+fin*(1.-gros),0.,1.)*smoothstep(.3,5.,p.y);}
void main(){
  float x=v.x,e=v.y*uSol*DEG,fin;vec3 c=ciel(x,e);
  c+=uFondNuit*(.55+.75*exp(-e/11.))+uBleu*(.35+.65*smoothstep(2.,26.,e));
  float hs=length(vec2((x-uSoleil.x)*16./9.*DEG,e-uElS)),ll=length(vec2((x-uLune.x)*16./9.,(e-uLune.y)/DEG));
  c+=vec3(.55,.68,.95)*uLune.z*uNuit*(.075*exp(-ll*9.)+.16*exp(-ll*42.));
  c+=uDir*(3.2*exp(-hs*1.15)+.9*exp(-hs*.42)+.22*exp(-hs*.12))*smoothstep(-3.,1.,uElS);
  float n=nuages(vec2(x,e),fin),op=n*mix(.70,.55,uNuit);
  if(n>0.){
    float vers=exp(-hs*.045),bord=1.-n;vec3 amb=ciel(x+.18*sign(x-uSoleil.x),e+14.);
    vec3 cl=mix(vec3(dot(amb,vec3(.333))),amb,.80)*1.12+uAmb*.10;
    cl+=uVoile*(.30+1.15*vers*(.35+bord*.9));
    cl+=uFondNuit*.8+vec3(.55,.68,.95)*uLune.z*uNuit*(.012+.12*exp(-ll*7.));
    c=mix(c,cl,op);
  }
  sortie=vec4(c,1.-op);}`;
  /* 2e dessin, à chaque image : astres, premier plan, eau, vent, avion, oiseaux. */
  var FS = `vec3 etoiles(vec2 p){                       // p : hauteur d'image = 1, tourne autour du pôle
  float c=cos(uSid),s=sin(uSid);vec2 q=mat2(c,-s,s,c)*(p-vec2(.62,.86));
  vec3 t=vec3(0.);float px=uTaille.y;
  for(int k=0;k<3;k++){
    float ech=k==0?16.:(k==1?38.:84.);vec2 g=q*ech+float(k)*31.7,id=floor(g);
    float a=h1(id+3.1),seuil=k==0?.55:(k==1?.62:.70);if(a<seuil)continue;
    vec2 o=vec2(h1(id+7.7),h1(id+19.3))*.7+.15;float d=length(g-id-o)/ech*px;
    float m=pow(h1(id+41.),k==0?5.:3.);
    float eclat=(k==0?.12+1.5*m:(k==1?.06+.42*m:.03+.16*m));
    float vis=smoothstep(1.-clamp(eclat*1.6+.12,0.,1.),1.02,uNuit*1.02);
    float sc=1.+uVit*(k==0?.42:.55)*sin(uTemps*(1.6+4.*a)+a*90.)*(.6+.4*sin(uTemps*.7+a*50.));
    float r=k==0?.62+.55*m:.56;float co=h1(id+77.);
    vec3 teinte=mix(vec3(1.,.80,.60),vec3(.72,.84,1.),smoothstep(.12,.6,co));
    t+=teinte*eclat*vis*sc*(exp(-d*d/(r*r*1.3))+(k==0?m*.035*exp(-d*.55):0.));
  }
  float bande=dot(q,normalize(vec2(.55,1.)))-.08,n=fbm(q*5.+2.,5);   // Voie lactée, très discrète
  float vl=exp(-bande*bande*26.)*smoothstep(.28,.85,n)*(1.-.75*smoothstep(.45,.75,fbm(q*9.+11.,4))*exp(-bande*bande*150.));
  t+=vec3(.55,.62,.85)*vl*.050*pow(uNuit,3.)*(1.-.75*uLune.z);
  return t;}
float mers(vec2 p){                         // grandes taches sombres de la lune
  float m=0.;vec4 T[8]=vec4[8](vec4(-.32,.42,.30,1.),vec4(.18,.38,.20,.9),vec4(.36,.14,.23,1.),vec4(-.58,.05,.34,.8),vec4(.72,.24,.10,.9),vec4(.46,-.18,.15,.7),vec4(-.22,-.36,.20,.7),vec4(-.50,-.34,.14,.7));
  for(int i=0;i<8;i++){vec2 d=(p-T[i].xy)/T[i].z;m=max(m,T[i].w*(1.-smoothstep(.55,1.15,length(d)+.35*(bruit(p*7.+float(i))-.5))));}return m;}
vec4 lune(vec2 p){                          // rend couleur et masque du disque
  float r=uLune.w;vec2 q=p/r;float d=length(q),px=1./(r*uTaille.y);
  float m=1.-smoothstep(1.-px,1.+px,d);if(m<=0.)return vec4(0.);
  vec3 n=vec3(q,sqrt(max(0.,1.-d*d)));float l=smoothstep(-.04,.30,dot(n,uPhase));
  float al=.95-.42*mers(q)+.16*(fbm(q*6.+3.,4)-.5);
  return vec4(vec3(1.,.97,.90)*al*(l+.012),m);}
vec4 fondCiel(float x,float e){vec2 u=vec2(x,clamp(e/(uSol*DEG),0.,1.));return mix(texture(uNuA,u),texture(uNuB,u),uFondu);}
/* vent : décale la lecture de l'image là où se trouvent feuilles et herbes ; .z = reflet des rafales */
vec3 vent(vec2 uv){
  if(uVit<=0.)return vec3(uv,1.);
  float t=uTemps,h=uSol-uv.y;vec2 d=vec2(0.);float lu=1.;
  float raf=.45+.9*bruit(vec2(t*.23,3.7))+.3*sin(t*.41);
  if(uScene==1){
    float cime=smoothstep(.12,.55,h);
    d.x+=(sin(t*.85+uv.x*2.)+.45*sin(t*1.9+uv.y*7.))*.0030*cime*raf;
    float feuille=smoothstep(.10,.20,h)*max(smoothstep(.022,.06,abs(uv.x-.632)),smoothstep(.24,.34,h));
    vec2 q=uv*vec2(74.,46.);d+=(vec2(bruit(q+vec2(t*1.5,t*.6)),bruit(q+vec2(31.-t*1.2,t*.9)))-.5)*vec2(.0048,.0044)*feuille*raf;
    float g=smoothstep(.012,-.02,h);
    if(g>0.){float o=bruit(vec2(uv.x*7.-t*.75,uv.y*9.+t*.12))*.7+bruit(vec2(uv.x*23.-t*1.7,uv.y*20.))*.3;
      d.x+=(o-.5)*.0105*g*smoothstep(1.02,.80,uv.y)*raf;lu+=(o-.5)*.75*g;}
  }else if(uScene==3){
    float g=smoothstep(.885,.93,uv.y);
    if(g>0.){float o=bruit(vec2(uv.x*8.-t*.8,uv.y*14.))*.65+bruit(vec2(uv.x*30.-t*1.9,uv.y*40.))*.35;d.x+=(o-.5)*.0050*g;lu+=(o-.5)*.70*g;}
  }else if(uScene==4){
    vec2 c=(uv-vec2(.135,.50))/vec2(.095,.155);float g=smoothstep(1.25,.75,length(c))*smoothstep(.655,.60,uv.y);
    if(g>0.){vec2 q=uv*vec2(120.,75.);d+=(vec2(bruit(q+vec2(t*1.3,t*.5)),bruit(q+vec2(17.-t,t*.8)))-.5)*vec2(.0030,.0026)*g*raf;d.x+=sin(t*.9+uv.y*9.)*.0011*g*smoothstep(.62,.40,uv.y);}
  }else if(uScene==2){                        // buissons du désert (les pixels les moins rouges)
    float g=smoothstep(.80,.84,uv.y);
    if(g>0.){vec3 q=textureLod(uImg,uv,2.).rgb;g*=smoothstep(.24,.10,q.r-q.g);d+=(vec2(bruit(uv*vec2(80.,50.)+vec2(t*1.9,t*.5)),bruit(uv*vec2(80.,50.)+vec2(5.-t*1.5,t)))-.5)*vec2(.0070,.0034)*g*raf;}
  }else if(uScene==0){
    float g=smoothstep(.925,.965,uv.y);if(g>0.)d+=(vec2(bruit(uv*vec2(60.,40.)+vec2(t*1.7,t*.4)),bruit(uv*vec2(70.,40.)+vec2(9.-t*1.3,t)))-.5)*vec2(.0060,.0036)*g*raf;
  }
  return vec3(uv+d,lu);}
/* houle : x = hauteur, y = pente ; les rangées avancent vers la côte */
vec2 houle(vec2 uv,float prof){
  float z=1./(prof*1.9+.04),fx=z*z*1.9/uTaille.y*uEch.y,t=uTemps;vec2 P=vec2((uv.x-.5)*1.78*z,z),r=vec2(0.);
  float tr=bruit(P*vec2(.9,.6)+vec2(0.,t*.10))*2.6;
  float k=2.6,a=1.;
  for(int i=0;i<5;i++){float w=float(i);vec2 di=normalize(vec2(.30*sin(w*2.4+.6),1.));
    float ph=dot(P,di)*k+t*sqrt(k)*.95+tr*(1.+w*.5)+w*1.7,f=a*clamp(1.-k*fx*.75,0.,1.);
    float s=sin(ph);r.x+=f*s;r.y+=f*cos(ph)*(1.+.35*s);k*=1.72;a*=.70;}
  return r*(.55+.75*bruit(P*vec2(.35,.5)+t*.05));}
void main(){
  vec2 uv0=vec2(v.x,1.-v.y)*uEch+uDec;       // image : origine en haut à gauche
  vec3 vt=vent(uv0);vec2 uv=vt.xy;
  vec4 M=texture(uMsk,uv);float a=smoothstep(.04,.96,M.r),eau=uEau>0?M.g:0.;
  float e=(uSol-uv0.y)*DEG;vec2 p=vec2((uv0.x-.5)*16./9.+.5,(uSol-uv0.y));
  float px=uTaille.y/uEch.y;                 // pixels par hauteur d'image
  vec3 c=vec3(0.);
  if(a<.999){
    float x=uv0.x,ee=max(e,0.);vec4 F=fondCiel(x,ee);c=F.rgb;
    vec4 L=lune(vec2((x-uLune.x)*16./9.,(ee-uLune.y)/DEG));
    if(uNuit>0.)c+=etoiles(p)*(1.-L.a)*F.a*F.a*smoothstep(0.,9.,ee)*(1.-.6*exp(-ee/6.));
    c+=L.rgb*L.a*mix(.34,1.,uNuit)*1.15*F.a;
    float hs=length(vec2((x-uSoleil.x)*16./9.*DEG,ee-uElS));
    c+=uDir*smoothstep(1.02,.84,hs)*26.*smoothstep(-1.2,-.2,uElS+.6)*F.a;
    if(uAvT>=0.){                             // avion de ligne, très haut
      vec2 q=p-uAvion.xy;float s=dot(q,uAvion.zw),n=(q.x*uAvion.w-q.y*uAvion.z)*px,der=-s*px;
      float jour=1.-smoothstep(.25,.8,uNuit),lg=min(uAvT*.030,.34)*px;
      vec3 blanc=(uAmb*1.25+uDir*.95+uVoile*1.3);
      if(der>5.&&der<lg){float f=der/lg,la=.55+2.6*f+.7*bruit(vec2(der*.05,3.));float ecart=min(1.3,.4+f*2.);
        float tr=(exp(-pow((n-ecart)/la,2.))+exp(-pow((n+ecart)/la,2.)))*.5*pow(1.-f,1.4)*smoothstep(5.,14.,der)*(.75+.5*bruit(vec2(der*.035,n*.15)));
        c=mix(c,blanc,clamp(tr*.80,0.,1.)*mix(.10,1.,jour)*F.a);}
      float corps=exp(-(n*n/.55+der*der/7.))+.6*exp(-(n*n/7.+pow(der-.6,2.)/.9));
      c=mix(c,blanc*1.1,clamp(corps,0.,1.)*jour*.9*F.a);
      float cl=fract(uTemps*.82),ec=smoothstep(.0,.02,cl)*smoothstep(.10,.05,cl)+smoothstep(.16,.18,cl)*smoothstep(.26,.21,cl);
      float ro=.35+.65*smoothstep(.5,.6,fract(uTemps*.82+.5));
      c+=(vec3(1.,.97,.92)*ec*2.4*exp(-dot(q,q)*px*px/2.6)+vec3(1.,.16,.10)*ro*.75*exp(-(pow(n-1.8,2.)+der*der)/1.5)+vec3(.15,1.,.45)*.40*exp(-(pow(n+1.8,2.)+der*der)/1.3))*(1.-jour)*F.a;
    }
    if(uOis.w>0.){                            // quelques oiseaux
      for(int i=0;i<6;i++){float w=float(i),t=uTemps+w*3.1;if(uScene==2&&i>1)break;
        vec2 o=vec2(-.030*w+.011*sin(t*.5+w*2.),.017*(mod(w,2.)*2.-1.)*(.5+w*.28)+.006*sin(t*.8+w))*uOis.z/.012;
        vec2 q=(p-uOis.xy-o)/(uOis.z*(.72+.28*h1(vec2(w,4.))));if(abs(q.x)>1.1||abs(q.y)>1.1)continue;
        float bat=uScene==2?.10+.10*sin(t*.9):mix(.12,sin(t*(8.5+w*.4))*.62,smoothstep(-.35,.25,sin(t*.55+w*1.9)));
        float ax=abs(q.x),y=q.y-ax*bat-.20*sin(ax*3.1)*(.6+bat*.4)+.05,ep=mix(.13,.02,ax);
        float px1=1./(uOis.z*px),m=smoothstep(ep+px1,ep-px1*.4,abs(y))*smoothstep(1.,.93,ax);
        m=max(m,1.-smoothstep(.10,.10+px1,length(q*vec2(1.,.8)+vec2(0.,.04))));
        c=mix(c,uAmb*.16+uDir*.05,m*uOis.w*.88);}
    }
  }
  if(uScene==3&&uVit>0.&&uv0.y<.45){          // neige soufflée au sommet
    vec2 q=uv0-vec2(.519,.243);if(q.x>-.01&&q.x<.16){float la=.006+q.x*.16,y=q.y+q.x*.16;
      float n=fbm(vec2(q.x*34.-uTemps*.85,q.y*60.+uTemps*.10),4);
      float d=exp(-y*y/(la*la))*smoothstep(-.01,.012,q.x)*pow(1.-clamp(q.x/.16,0.,1.),1.6)*smoothstep(.30,.75,n)*(.55+.45*sin(uTemps*.33));
      c=mix(c,uAmb*1.05+uDir*1.0,clamp(d*.75,0.,.6));}
  }
  if(a>.001){
    vec3 s=vec3(0.);
    float ombre=1.;                           // ombres des nuages qui glissent sur le sol
    if(uVit>0.&&uElS>1.&&uEau!=2){float pr=max(uv.y-.30,.0);vec2 q=vec2((uv.x-.5)*2.2/(pr+.35),1.4/(pr+.35))+vec2(uTemps*(uScene==2?.075:.045),0.);
      ombre=1.-smoothstep(.44,.66,fbm(q*1.3+uGraine,3))*(uScene==1?.30:uScene==2?.68:.55)*smoothstep(1.,9.,uElS);}
    if(eau<.999){
      vec3 t=lin(texture(uImg,uv).rgb)*uGain*vt.z;
      // relief : la face tournée vers le soleil s'éclaire, l'autre s'assombrit
      vec2 ds=normalize(vec2(uSoleil.x-uv.x,-.35-uElS*.012)+1e-4)*vec2(.0022,.0039);
      float l0=dot(textureLod(uImg,uv+ds,2.2).rgb,vec3(.4)),l1=dot(textureLod(uImg,uv-ds,2.2).rgb,vec3(.4));
      float rel=clamp((l1-l0)/(l0+l1+.08)*2.2,-1.,1.);
      float g=dot(t,vec3(.3,.6,.1)),mo=dot(lin(textureLod(uImg,uv,6.).rgb)*uGain,vec3(.3,.6,.1));
      float direct=smoothstep(-2.,8.,uElS);
      t*=mix(pow(clamp(mo/max(g,.004),.2,5.),.22),1.,direct);   // sans soleil, contrastes adoucis
      s=t*(uAmb+uDir*ombre*(1.+rel*.75)*mix(.55,1.,smoothstep(0.,25.,uElS)));
      s=mix(s,vec3(dot(s,vec3(.25,.6,.15)))*vec3(.82,.95,1.25),uNuit*.55);
      vec3 hor=ciel(uv.x,9.);hor=mix(vec3(dot(hor,vec3(.3,.5,.2))),hor,.7)*.92+uFondNuit*1.1;
      float az=abs(uv.x-uSoleil.x),br=1.-exp(-M.b*uBrume*(1.+.9*exp(-az*5.)*smoothstep(-4.,2.,uElS)*(1.-smoothstep(8.,25.,uElS))));
      if(uVit>0.&&uScene==3){float b=smoothstep(.56,.72,uv.y)*smoothstep(.90,.82,uv.y);if(b>0.)br=max(br,b*.55*smoothstep(.42,.80,fbm(vec2(uv.x*3.6-uTemps*.022,uv.y*13.+uTemps*.006),4)));}
      s=mix(s,min(hor,vec3(1.6))*.82,br);
      if(uVit>0.&&uScene==2){float b=smoothstep(.72,.80,uv.y)*smoothstep(1.02,.86,uv.y);
        if(b>0.){float n=fbm(vec2(uv.x*4.2-uTemps*.19,uv.y*19.-uTemps*.03),4);s=mix(s,vec3(.95,.60,.40)*(uAmb*.85+uDir*.65),b*.72*smoothstep(.42,.76,n)*(.6+.4*sin(uTemps*.21)));}}
    }
    if(eau>.001){
      float prof=max(uv.y-uSol,0.),k=.18+prof*2.2,rr;vec2 ho=vec2(0.);
      if(uEau==1){
        if(uVit>0.)ho=houle(uv,prof)*smoothstep(.0,.16,prof+.012);
        float f=fract(uTemps*.16),f2=fract(f+.5);vec2 fl=vec2(-.0150,.0105)*k*uVit,dh=vec2(ho.y*.0012,-ho.x*.0036)*k;
        vec2 u1=uv+fl*(f-.5)+dh,u2=uv+fl*(f2-.5)+dh;
        float r1=texture(uImg,u1).r,r2=texture(uImg,u2).r,r0=texture(uImg,uv).r;
        if(texture(uMsk,u1).g<.97)r1=r0;if(texture(uMsk,u2).g<.97)r2=r0;
        rr=uVit>0.?mix(r1,r2,abs(f*2.-1.)):r0;
      }else{
        if(uVit>0.){float z=1./(prof*2.4+.05);vec2 P=vec2(uv.x*z*2.,z);float ri=smoothstep(.35,.75,bruit(P*vec2(.7,1.1)+vec2(uTemps*.12,-uTemps*.05)));
          float al=clamp(1.-z*z*.035,0.,1.);ho.y=((bruit(P*vec2(7.,15.)+vec2(uTemps*.5,uTemps*1.3))-.5)*1.3+(bruit(P*vec2(15.,34.)-vec2(uTemps*.6,-uTemps*1.9))-.5))*al*(.35+1.3*ri);}
        rr=texture(uImg,uv+vec2(ho.y*.0050,ho.y*.0016)).r;}
      rr*=2.55;                                 // 1 = eau moyenne
      vec3 w;
      if(uEau==1){
        rr*=max(.35,1.+ho.y*.20);
        float er=5.+prof*62.+max(ho.y,-.25)*7.;vec3 rc=ciel(uv.x,max(er,1.))+uFondNuit*(.6+.5*exp(-er/11.));
        float fr=mix(.62,.20,smoothstep(0.,.45,prof))*(1.+ho.y*.16);
        vec3 fondm=vec3(.010,.060,.085)*(uAmb*1.1+uDir*.9*ombre)*(1.+max(ho.x,0.)*.45)+uFondNuit*.12;
        w=(rc*fr+fondm)*mix(1.,rr,.95);
        vec3 ecume=vec3(.74,.86,.94)*(uAmb*.95+uDir*.45);float ec=smoothstep(1.55,2.3,rr)*.55;
        if(uVit>0.){                             // ressac : l'écume monte et se retire contre les rochers
          // seulement au pied des rochers situés derrière l'eau : devant, ils la cachent
          vec2 ha=vec2(0.,-.010*(.5+k*1.6));float bord=(1.-textureLod(uMsk,uv+ha,4.).g)*.75+(1.-textureLod(uMsk,uv+ha*2.4,5.).g)*.45;
          bord*=1.-smoothstep(.10,.55,1.-textureLod(uMsk,uv-ha*1.6,4.).g);
          if(bord>.01){float z=1./(prof*1.9+.04);vec2 P=vec2((uv.x-.5)*1.78*z,z);
            float cy=uTemps*.62+bruit(vec2(uv.x*9.,uv.y*6.))*6.3,vag=.5+.5*sin(cy),n=fbm(P*vec2(9.,13.)+vec2(uTemps*.20,uTemps*.33),4);
            float front=smoothstep(.75-.55*vag,1.05-.50*vag,bord+(n-.5)*.9);
            ec=max(ec,front*smoothstep(.42,.66,n+.12*vag)*(.35+.65*smoothstep(.6,1.5,rr))*.80*smoothstep(.0,.03,prof));}
          ec=max(ec,smoothstep(1.25,2.1,ho.x+ho.y*.5)*smoothstep(1.0,1.7,rr)*.40*smoothstep(.03,.12,prof));
        }
        w=mix(w,ecume,ec*(1.-.35*uNuit));
      }else{
        vec2 ur=vec2(uv.x+ho.y*.0040,2.*uSol-uv.y+ho.y*.016*(.25+prof*2.));float er=max((uSol-ur.y)*DEG,0.);
        vec3 rc=fondCiel(ur.x,er).rgb;
        float am=0.;vec3 mc=vec3(0.);
        for(int i=0;i<5;i++){vec2 u3=ur+vec2(0.,(float(i)-2.)*.010*(1.+prof*4.));u3.y=min(u3.y,uSol-.004);vec4 mm=textureLod(uMsk,u3,3.);float af=mm.r;mc+=lin(textureLod(uImg,u3,3.).rgb)*uGain*af;am+=af;}
        mc/=max(am,.001);am/=5.;
        vec3 ms=mc*(uAmb+uDir*.7);ms=mix(ms,vec3(dot(ms,vec3(.25,.6,.15)))*vec3(.82,.95,1.25),uNuit*.7);vec3 hr=ciel(uv.x,9.);ms=mix(ms,(mix(vec3(dot(hr,vec3(.3,.5,.2))),hr,.7)+uFondNuit)*.8,.35);
        w=mix(rc,ms,am)*mix(.80,.52,smoothstep(0.,.4,prof))*mix(1.,rr,.9)*(1.+ho.y*.30);
        w+=vec3(.006,.022,.030)*(uAmb+uDir*.6);
      }
      // traînées de lumière du soleil et de la lune
      float br=uEau==1?pow(clamp(rr-.55+max(ho.y,0.)*.22,0.,2.2),2.2):max(.55*rr+.35*pow(bruit(vec2(uv.x*60.,prof*900./(1.+prof*5.)-uTemps*1.1*uVit)),3.)+ho.y*.55,0.);
      float ls=.018+prof*.20,dx=uv.x-uSoleil.x,dm=uv.x-uLune.x;
      w+=uDir*exp(-dx*dx/(ls*ls))*br*1.7*smoothstep(-1.,1.5,uElS)*(1.-.75*smoothstep(12.,34.,uElS));
      w+=vec3(.62,.75,1.)*uLune.z*uNuit*exp(-dm*dm/(ls*ls))*br*.17;
      s=mix(s,w,eau);
    }
    float hs=length(vec2((uv.x-uSoleil.x)*16./9.*DEG,e-uElS));
    s+=uDir*.10*exp(-hs*.16)*smoothstep(-2.,1.,uElS)*(1.-eau*.6);
    c=mix(c,s,a);
  }
  if(uFilT>=0.&&a<.5){                        // étoile filante : fine, brève
    vec2 q=p-uFil.xy;float L=length(uFil.zw);vec2 d=uFil.zw/L;float t=dot(q,d),n=abs(q.x*d.y-q.y*d.x)*px;
    float tete=uFilT*L*1.25,q2=(tete-t)/(L*.42);
    if(q2>0.&&q2<1.&&t<L){float vie=sin(3.14159*clamp(t/L,0.,1.));
      c+=vec3(.85,.93,1.)*pow(1.-q2,2.6)*exp(-n*n/.55)*.95*(.25+.75*vie)*(1.-smoothstep(.82,1.,uFilT))*(1.-a);}
  }
  c=max(c,0.);c=c*(1.+c*.16)/(1.+c*.78);      // courbe douce des hautes lumières
  c=pow(c,vec3(1./2.2));float g=dot(c,vec3(.3,.59,.11));c=clamp(mix(vec3(g),c,1.16),0.,1.);c=mix(c,c*c*(3.-2.*c),.22);
  c+=(h1(gl_FragCoord.xy+.37)+h1(gl_FragCoord.yx+1.9)-1.)/255.;   // évite les paliers dans les dégradés
  sortie=vec4(c,1.);
}`;

  var etat = null;
  function pareil(o) { for (var i = 0; i < FONDS.length; i++) if (FONDS[i].id === o) return FONDS[i]; return null; }
  function hasard(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
  function jourLocal(d) { return Math.floor((d.valueOf() - d.getTimezoneOffset() * 6e4) / 864e5); }

  /* Tout ce qui dépend de l'heure, pour un paysage donné. */
  function calculer(date, F, lat, lon) {
    var t = date.valueOf(), S = passage(soleilEq, t, lat, lon), L = passage(luneEq, t, lat, lon), j = jours(date);
    var place = Math.min(F.sol, 0.70) * 62 * 0.80;  /* hauteur du soleil de midi dans l'image, en degrés */
    var eS = S.h > 0 ? S.h * Math.min(1.6, place / Math.max(8, S.max)) : S.h, xS = F.soleil[0] + (F.soleil[1] - F.soleil[0]) * S.part;
    var eL = L.h * Math.min(1.6, place * 0.96 / Math.max(8, L.max)), xL = 0.10 + 0.80 * L.part;
    var se = soleilEq(j), le = luneEq(j);
    var el = Math.acos(Math.sin(se.dec) * Math.sin(le.dec) + Math.cos(se.dec) * Math.cos(le.dec) * Math.cos(se.ad - le.ad));
    var crois = Math.sin(le.ad - se.ad) > 0;       /* premier croissant : éclairée à droite */
    var inc = Math.PI - el, sx = Math.sin(inc) * (crois ? 1 : -1), pen = (crois ? -0.5 : 0.5) * (1 - 0.6 * Math.max(0, Math.min(1, L.part)));
    var phase = [sx * Math.cos(pen), sx * Math.sin(pen), Math.cos(inc)], part = (1 + Math.cos(inc)) / 2;
    var A = atmosphere(eS), nuit = pas(-3.5, -15, S.h), moy = lum(A.moyenne);
    var expo = (0.36 + 0.10 * pas(-7, 0, S.h) + 0.10 * pas(0, 12, S.h)) / Math.pow(moy + 0.0009, 0.80) * (1 - 0.35 * pas(-2, -9, S.h)) * Math.pow(1.0, 1);
    var amb = A.moyenne.map(function (v) { return v * expo; }), la = lum(amb);
    var lune = pas(-1, 10, L.h) * Math.pow(part, 1.4);
    var force = pas(-2.5, 14, S.h);
    var dir = A.direct.map(function (v) { return v * pas(-1.6, 3.5, S.h) * (0.55 + 0.45 * force); });
    var eclat = [0.030, 0.042, 0.075].map(function (v, i) { return v * nuit + [0.075, 0.105, 0.165][i] * lune * nuit; });
    return { S: S, L: L, xS: xS, eS: eS, xL: xL, eL: eL, phase: phase, part: part, table: A.table, nuit: nuit, expo: expo,
      amb: amb.map(function (v, i) { return (v * 0.35 + la * 0.36) * (1 - 0.25 * pas(0, -8, S.h)) + eclat[i] + [0.02, 0.035, 0.07][i] * pas(3, -4, S.h) * pas(-13, -5, S.h); }), dir: dir.map(function (v) { return v * 1.05; }),
      voile: A.direct.map(function (v) { return v * pas(-4.5, 1.5, S.h) * 0.62; }), lune: lune,
      fondNuit: [0.0075, 0.0125, 0.0270].map(function (v, i) { return nuit * (v + lune * [0.006, 0.011, 0.022][i]); }),
      /* heure bleue : lumière diffusée plusieurs fois, que le calcul simple ne donne pas */
      bleu: [0.035, 0.085, 0.215].map(function (v) { return v * pas(3, -4, S.h) * pas(-13, -5, S.h); }),
      sid: -(sideral(j, lon) % (2 * Math.PI)) };
  }

  function shader(gl, type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function programme(gl, fs) {
    var P = gl.createProgram(), u = {};
    gl.attachShader(P, shader(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(P, shader(gl, gl.FRAGMENT_SHADER, COMMUN + fs));
    gl.bindAttribLocation(P, 0, 'p'); gl.linkProgram(P); gl.useProgram(P);
    var n = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS) || 0;
    for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(P, i); u[a.name] = gl.getUniformLocation(P, a.name); }
    ['uImg', 'uMsk', 'uCiel', 'uNuA', 'uNuB'].forEach(function (k, i) { if (u[k]) gl.uniform1i(u[k], i); });
    return { p: P, u: u };
  }
  var NL = 1280, NH = 640, BANDES = 8;   /* image du ciel, refaite par bandes pour ne jamais saccader */
  function preparer(E) {
    var gl = E.gl, flottant = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    if (!flottant && !gl.isContextLost()) throw new Error('carte graphique trop ancienne');
    E.P1 = programme(gl, FS_CIEL); E.P2 = programme(gl, FS);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    E.tCiel = texture(gl, 2, false);
    E.cieux = [0, 1, 2].map(function () {
      var t = texture(gl, 3, false), b = gl.createFramebuffer();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, NL, NH, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t: t, b: b };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); E.bande = -1; E.calcul = null; E.pret = null; E.tex = null;
  }
  function texture(gl, unite, mip) {
    var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function image(url) {
    return new Promise(function (ok, non) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { non(new Error('image du fond introuvable : ' + String(url).slice(0, 80))); }; i.src = url; });
  }
  function charger(E, id) {
    E.voulu = id;
    var F = pareil(id);
    if (F && F.photo) return image(E.fichier(id + '.webp')).then(function (im) {
      if (E.voulu !== id || E !== etat) return;
      if (!E.photo) { E.photo = document.createElement('div'); E.photo.className = 'ets-fond ets-photo'; E.photo.setAttribute('aria-hidden', 'true'); E.photo.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;background:center/cover no-repeat;transition:filter .8s'; E.toile.after(E.photo); }
      E.photo.style.backgroundImage = 'url("' + im.src + '")'; E.photo.hidden = false; E.toile.style.display = 'none'; E.pret = id; annoncer(E);
    });
    if (E.photo) E.photo.hidden = true; E.toile.style.display = '';
    return Promise.all([image(E.fichier(id + '.webp')), image(E.fichier(id + '-m.webp'))]).then(function (I) {
      if (E.voulu !== id || E !== etat) return;
      var gl = E.gl, anc = E.tex; E.tex = I.map(function (im, k) {
        var t = texture(gl, k, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); return t;
      });
      if (anc) anc.forEach(function (t) { gl.deleteTexture(t); });
      E.pret = id; E.calcul = null; E.bande = -1; E.oiseaux = E.avion = null; E.net = true; dessiner(E); if (E.clarteUtile) relever(E); E.toile.style.opacity = 1; annoncer(E);
    });
  }

  /* Lumière du paysage : 'couchant' (de base) tient le même coucher de soleil toute la journée, 'reel' suit l'heure. */
  var COUCHANT = Date.UTC(2026, 11, 26, 15, 27);
  function present(E) { return E.moment === 'reel' ? Date.now() : COUCHANT; }
  function maintenant(E) {
    if (E.heure) return new Date(E.heure.valueOf());
    var N = E.nuit; if (!N) return new Date(present(E));
    var k = pas(0, 1, (performance.now() - N.debut) / N.duree), vers = N.vers == null ? present(E) : N.vers;
    return new Date(N.de + (vers - N.de) * k);
  }
  /* ---------- nuit étoilée à la demande, à part de l'heure réelle et du mode nuit des modules ---------- */
  function glisse(E) { return !!E.nuit && !E.heure && performance.now() - E.nuit.debut < E.nuit.duree; }
  function hauteurSoleil(E, t) { var j = jours(new Date(t)); return hauteur(soleilEq(j), j, E.lat, E.lon); }
  function hauteurLune(E, t) { var j = jours(new Date(t)); return hauteur(luneEq(j), j, E.lat, E.lon); }
  /* l'heure de nuit noire la plus proche, le même jour pour garder le même fond ; avec la lune si elle est levée */
  function heureDeNuit(E, t) {
    if (hauteurSoleil(E, t) < -13) return t;
    var d = new Date(t), matin = d.getHours() < 12, choix = null, sec = null;
    for (var i = 0; i < 24 && choix === null; i++) {
      var c = new Date(t); c.setHours(matin ? 6 : 18, matin ? -15 * i : 15 * i, 0, 0);
      if (hauteurSoleil(E, c.valueOf()) > -13 || c.getDate() !== d.getDate()) continue;
      if (sec === null) sec = c.valueOf(); if (hauteurLune(E, c.valueOf()) > 8) choix = c.valueOf();
    }
    if (choix !== null || sec !== null) return choix !== null ? choix : sec;
    d.setHours(matin ? 0 : 23, matin ? 30 : 45, 0, 0); return d.valueOf();
  }

  /* ---------- clarté du paysage, relevée sur l'image affichée ---------- */
  var CL = 48, CH = 27;
  function lin(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function lumiere(r, g, b) { return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
  function relever(E) {   /* juste après dessiner(), tant que l'image est encore dans le canevas */
    if (!E.petit) { var c = document.createElement('canvas'); c.width = CL; c.height = CH; E.petit = c.getContext('2d', { willReadFrequently: true }); E.petit.imageSmoothingQuality = 'medium'; }
    E.petit.drawImage(E.toile, 0, 0, CL, CH); var px = E.petit.getImageData(0, 0, CL, CH).data, v = E.vue, direct = !v || E.net; E.net = false;
    if (!v) v = E.vue = new Float32Array(CL * CH * 3);
    for (var i = 0, k = 0; i < px.length; i += 4) for (var j = 0; j < 3; j++, k++) v[k] = direct ? px[i + j] : v[k] * 0.65 + px[i + j] * 0.35;  /* les reflets des vagues ne font pas clignoter */
    E.releve = performance.now();
    var a = E.annonce, somme = 0, pire = 0; if (a) for (i = 0; i < v.length; i++) { var e = Math.abs(v[i] - a[i]); somme += e; if (e > pire) pire = e; }
    if (!a || somme / v.length > 4 || pire > 34) { E.annonce = v.slice(); document.dispatchEvent(new CustomEvent('ets-clarte')); }
  }
  /* cases du relevé derrière un élément, ou un rectangle { left, top, right, bottom } de la fenêtre */
  function derriere(E, x) {
    if (!E || !E.pret) return null; if (!E.vue) { dessiner(E); relever(E); }
    var b = x && x.getBoundingClientRect ? x.getBoundingClientRect() : x || { left: 0, top: 0, right: global.innerWidth, bottom: global.innerHeight };
    var kx = CL / global.innerWidth, ky = CH / global.innerHeight, borne = function (v, m) { return Math.max(0, Math.min(m, v)); };
    var x0 = borne(Math.floor(b.left * kx), CL - 1), x1 = borne(Math.ceil(b.right * kx), CL), y0 = borne(Math.floor(b.top * ky), CH - 1), y1 = borne(Math.ceil(b.bottom * ky), CH), L = [];
    for (var y = y0; y < Math.max(y1, y0 + 1); y++) for (var c = x0; c < Math.max(x1, x0 + 1); c++) { var i = (y * CL + c) * 3; L.push([E.vue[i], E.vue[i + 1], E.vue[i + 2]]); }
    return L.map(function (q) { return { c: q, l: lumiere(q[0], q[1], q[2]) }; }).sort(function (m, n) { return m.l - n.l; });
  }
  function mesurer(E) {
    var c = E.toile, r = Math.min(global.devicePixelRatio || 1, 2) * E.qualite, l = c.clientWidth || global.innerWidth, h = c.clientHeight || global.innerHeight;
    r = Math.min(r, 3840 / l); var w = Math.max(2, Math.round(l * r)), k = Math.max(2, Math.round(h * r));
    if (c.width !== w || c.height !== k) { c.width = w; c.height = k; }
  }
  function reglerCiel(E, K, F, u, d) {
    var gl = E.gl, g = jourLocal(d);
    gl.uniform1f(u.uSol, F.sol); gl.uniform1f(u.uExpo, K.expo); gl.uniform1f(u.uNuit, K.nuit); gl.uniform1f(u.uGraine, 10 + 80 * hasard(g));
    if (u.uCouv) gl.uniform1f(u.uCouv, E.nuages != null ? E.nuages : 0.15 + 0.75 * hasard(g + 0.5));
    gl.uniform3fv(u.uAmb, K.amb); gl.uniform3fv(u.uDir, K.dir); gl.uniform3fv(u.uVoile, K.voile); gl.uniform3fv(u.uFondNuit, K.fondNuit);
    if (u.uBleu) gl.uniform3fv(u.uBleu, K.bleu);
    gl.uniform2f(u.uSoleil, K.xS, 0); gl.uniform1f(u.uElS, K.eS); gl.uniform4f(u.uLune, K.xL, K.eL, K.lune, 0.0185);
  }
  function peindreCiel(E, F, d, cible, b0, b1) {
    var gl = E.gl, u = E.P1.u, y0 = Math.floor(NH * b0 / BANDES), y1 = Math.floor(NH * b1 / BANDES);
    gl.useProgram(E.P1.p); reglerCiel(E, E.calcul, F, u, d); gl.uniform1f(u.uNuees, E.nuees);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, E.tCiel);
    gl.bindFramebuffer(gl.FRAMEBUFFER, cible.b); gl.viewport(0, 0, NL, NH); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, NL, y1 - y0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /* cieux[0] et [1] sont affichés en fondu, cieux[2] se prépare bande par bande. */
  function avancerCiel(E, F, d, n) {
    var C = E.cieux;
    if (E.bande < 0 || E.mode !== 'vivant') {      /* tout de suite : premier dessin, heure choisie à la main, mode calme */
      E.nuees = nuees(E); peindreCiel(E, F, d, C[1], 0, BANDES); E.bande = 0; E.nuees = nuees(E, 1.2); E.fondu0 = -1; return 1;
    }
    if (E.bande < BANDES) { if (E.bande === 0) E.nuees = nuees(E, 1.2); peindreCiel(E, F, d, C[2], E.bande, E.bande + 1); E.bande++; }
    var k = E.fondu0 < 0 ? 1 : Math.min(1, (n - E.fondu0) / 1200);
    if (k >= 1 && E.bande >= BANDES) { C.push(C.shift()); E.bande = 0; E.fondu0 = n; k = 0; }
    return k;
  }
  function nuees(E, avance) { return ((E.essai != null ? E.essai : Date.now() / 1000) % 86400 + (avance || 0)) * (E.mode === 'vivant' ? 0.0085 : 0.0022); }
  function dessiner(E) {
    var gl = E.gl, F = pareil(E.pret); if (!F || F.photo || gl.isContextLost()) return;
    mesurer(E); var d = maintenant(E), ms = d.valueOf(), n = performance.now();
    if (!E.calcul || Math.abs(ms - E.calcul.ms) > 15e3) {
      if (E.calcul && Math.abs(ms - E.calcul.ms) > 6e4) E.bande = -1;
      var k = calculer(d, F, E.lat, E.lon); k.ms = ms; E.calcul = k;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, E.tCiel);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, LX, LY, 0, gl.RGBA, gl.FLOAT, k.table);
      ambiance(E, k);
    }
    var fondu = avancerCiel(E, F, d, n), K = E.calcul, u = E.P2.u;
    var W = E.toile.width, H = E.toile.height, re = W / H, ri = 16 / 9, ex = re < ri ? re / ri : 1, ey = re < ri ? 1 : ri / re;
    gl.useProgram(E.P2.p); gl.viewport(0, 0, W, H); reglerCiel(E, K, F, u, d);
    gl.uniform2f(u.uTaille, W, H); gl.uniform2f(u.uEch, ex, ey); gl.uniform2f(u.uDec, (1 - ex) * F.ancre[0], (1 - ey) * F.ancre[1]);
    gl.uniform1i(u.uEau, F.eau); gl.uniform1i(u.uScene, FONDS.indexOf(F)); gl.uniform1f(u.uBrume, F.brume); gl.uniform3fv(u.uGain, F.gain);
    gl.uniform1f(u.uTemps, E.essai != null ? E.essai : (n / 1000) % 3600); gl.uniform1f(u.uVit, E.mode === 'vivant' ? 1 : 0);
    gl.uniform1f(u.uSid, K.sid); gl.uniform3fv(u.uPhase, K.phase); gl.uniform1f(u.uFondu, fondu);
    var f = E.filante, a = E.avion, o = E.oiseaux;
    gl.uniform1f(u.uFilT, f ? f.t : -1); if (f) gl.uniform4fv(u.uFil, f.v);
    gl.uniform1f(u.uAvT, a ? a.t : -1); if (a) gl.uniform4f(u.uAvion, a.x + a.dx * a.t * a.v, a.y + a.dy * a.t * a.v, a.dx, a.dy);
    if (o) gl.uniform4f(u.uOis, o.x + o.v * o.t, o.y + 0.02 * Math.sin(o.t * 0.35 + o.p), o.s, Math.min(1, pas(-1, 4, K.S.h) * 1.0)); else gl.uniform4f(u.uOis, 0, 0, 1, 0);
    [E.tex[0], E.tex[1], E.tCiel, E.cieux[0].t, E.cieux[1].t].forEach(function (t, i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.drawArrays(gl.TRIANGLES, 0, 3); E.images++;
  }
  /* Indique à la feuille de style si le fond est clair ou sombre, pour garder les textes lisibles. */
  function ambiance(E, K) {
    var a = K.S.h > 6 ? 'jour' : (K.S.h > -5 ? 'crepuscule' : 'nuit');
    if (E.ambiance !== a) { E.ambiance = a; document.documentElement.setAttribute('data-fond', a); annoncer(E); }
  }
  function annoncer(E) { document.dispatchEvent(new CustomEvent('ets-fond', { detail: { fond: E.pret, ambiance: E.ambiance, mode: E.mode } })); }

  /* ---------- passages : étoile filante, avion, oiseaux ---------- */
  function lancerFilante(E) {
    if (E.filante) return;
    var g = Math.random() < 0.5 ? -1 : 1, F = pareil(E.pret), ang = (18 + Math.random() * 34) * RAD, L = 0.07 + Math.random() * 0.09;
    E.filante = { v: [(0.12 + Math.random() * 0.76 - 0.5) * 16 / 9 + 0.5, F.sol * (0.62 + Math.random() * 0.30), Math.cos(ang) * L * g, -Math.sin(ang) * L], t: 0, debut: performance.now(), duree: 420 + Math.random() * 420 };
    planifier(E, 0);
  }
  function lancerAvion(E) {
    var g = Math.random() < 0.5 ? -1 : 1, F = pareil(E.pret), pente = (Math.random() - 0.35) * 0.12, n = Math.hypot(1, pente);
    E.avion = { x: 0.5 - g * 0.93, y: F.sol * (0.70 + Math.random() * 0.20), dx: g / n, dy: pente / n, v: 0.030 + Math.random() * 0.010, t: 0, debut: performance.now() };
  }
  function lancerOiseaux(E) {
    var g = Math.random() < 0.5 ? -1 : 1, F = pareil(E.pret);
    E.oiseaux = { x: 0.5 - g * 1.12, y: F.sol * (0.38 + Math.random() * 0.42), v: g * (0.032 + Math.random() * 0.018), s: 0.0095 + Math.random() * 0.005, p: Math.random() * 6, t: 0, debut: performance.now() };
  }
  function dans(a, b) { return performance.now() + (a + Math.random() * (b - a)) * 1000; }
  function prochaine(E) { E.apres = E.mode === 'vivant' ? dans(20, 80) : dans(45, 195); }
  function passages(E, n) {
    var f = E.filante, a = E.avion, o = E.oiseaux, K = E.calcul; if (!K) return;
    if (f) { f.t = (n - f.debut) / f.duree; if (f.t >= 1) { E.filante = null; prochaine(E); } }
    else if (E.mode !== 'fixe' && K.nuit > 0.7 && n > E.apres) lancerFilante(E);
    if (E.mode !== 'vivant') { E.avion = E.oiseaux = null; return; }
    if (a) { a.t = (n - a.debut) / 1000; if (a.t * a.v > 2.25) { E.avion = null; E.aAvion = dans(70, 210); } }
    else if (n > E.aAvion) lancerAvion(E);
    if (o) { o.t = (n - o.debut) / 1000; if (o.t * Math.abs(o.v) > 2.5) { E.oiseaux = null; E.aOiseaux = dans(30, 110); } }
    else if (n > E.aOiseaux && K.S.h > 0) lancerOiseaux(E);
  }

  /* ---------- cadence : 30 images par seconde en animé, une toutes les 2 s en calme ----------
     Si l'ordinateur ne suit pas, l'animation continue avec une image plus légère. */
  var PALIERS = [[1, 30], [0.75, 30], [0.6, 24], [0.5, 15], [0.4, 10]];
  function palier(E, n) { E.palier = Math.min(PALIERS.length - 1, n); E.qualite = PALIERS[E.palier][0]; E.suivi = []; }
  function tour(E) {
    E.prevu = 0; if (E !== etat || document.hidden) return;
    var n = performance.now(), pasMs = 1000 / PALIERS[E.palier][1]; passages(E, n);
    if (E.choix === 'auto' && resoudre(E, 'auto') !== E.voulu) charger(E, resoudre(E, 'auto')).catch(function () {});
    dessiner(E); if (E.nuit && E.nuit.vers == null && !glisse(E)) { E.nuit = null; }
    if (glisse(E)) E.net = true;
    if (E.clarteUtile && n - (E.releve || 0) > (E.net ? 250 : 1500)) relever(E);
    if (E.mode === 'vivant' && !E.heure && !glisse(E)) {
      if (E.vu && n - E.vu < 1000) { E.suivi.push(n - E.vu); if (E.suivi.length >= 60) { E.suivi.sort(function (a, b) { return a - b; }); if (E.suivi[30] > pasMs * 1.45) palier(E, E.palier + 1); E.suivi = []; } }
      E.vu = n;
    } else E.vu = 0;
    planifier(E, E.filante || glisse(E) ? 0 : (E.mode === 'vivant' ? Math.max(0, pasMs - (performance.now() - n)) : (E.clarteUtile && E.net ? 260 : E.mode === 'calme' ? 2000 : 30000)));
  }
  function planifier(E, ms) {
    clearTimeout(E.minuterie); if (E.prevu) { cancelAnimationFrame(E.prevu); E.prevu = 0; }
    var go = function () { E.prevu = requestAnimationFrame(function () { tour(E); }); };
    if (ms > 20) E.minuterie = setTimeout(go, ms - 10); else go();
  }
  /* Au départ, mesure le coût d'une image et choisit le palier. */
  function jauger(E) {
    var gl = E.gl, px = new Uint8Array(4), lire = function () { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    dessiner(E); lire(); var t = performance.now(); dessiner(E); lire(); E.cout = performance.now() - t;
    palier(E, E.cout < 22 ? 0 : E.cout < 40 ? 1 : E.cout < 70 ? 2 : E.cout < 130 ? 3 : 4);
  }

  var CLE = 'ets-fond-2';   /* 2 : l'animation est devenue le réglage de départ */
  function lireChoix(o) { try { return o.memoire ? o.memoire.lire() : JSON.parse(localStorage.getItem(CLE)); } catch (e) { return null; } }
  function garder() { if (!etat) return; var c = { fond: etat.choix, mode: etat.voulue || etat.mode, moment: etat.moment }; try { etat.memoire ? etat.memoire.ecrire(c) : localStorage.setItem(CLE, JSON.stringify(c)); } catch (e) { /* choix non gardé */ } }
  /* Économie d'énergie : image fixe, sans perdre l'animation choisie (E.voulue), qui revient ensuite. */
  function economiser(E, v) {
    if (!E || !!v === !!E.voulue) return;
    if (v) { E.voulue = E.mode; E.mode = 'fixe'; E.filante = E.avion = E.oiseaux = null; if (E.nuit) E.nuit.duree = 1; } else { E.mode = E.voulue; E.voulue = null; }
    E.bande = -1; prochaine(E); planifier(E, 0); annoncer(E);
  }
  function enEco() { return !!(global.ETSEnergie && global.ETSEnergie.eco()); }
  document.addEventListener('ets-energie', function () { economiser(etat, enEco()); });
  document.addEventListener('ets-energie-essai', function (e) { economiser(etat, e.detail || enEco()); });
  function resoudre(E, id) { var L = FONDS.filter(function (f) { return !f.cache; }); return id === 'auto' ? L[jourLocal(E.moment === 'reel' ? maintenant(E) : new Date()) % L.length].id : id; }

  var API = {
    fonds: FONDS.filter(function (f) { return !f.cache; }).map(function (f) { return { id: f.id, nom: f.nom, lieu: f.lieu }; }),
    demarrer: function (o) {
      o = o || {}; if (etat) API.arreter();
      var garde = lireChoix(o) || {}, c = document.createElement('canvas'), dossier = o.dossier || 'fonds/';
      c.className = 'ets-fond'; c.setAttribute('aria-hidden', 'true');
      c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:0;transition:opacity .6s';
      var gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: !!o.capture });
      if (!gl) return Promise.resolve(false);           /* l'image fixe du CRM reste en place */
      var E = etat = { toile: c, gl: gl, lat: o.lat == null ? 42.1 : o.lat, lon: o.lon == null ? 9.5 : o.lon, heure: null, images: 0, qualite: 1, memoire: o.memoire,
        palier: 0, suivi: [], bande: -1, fondu0: -1, essai: null, mode: garde.mode || o.mode || 'vivant', moment: garde.moment || o.moment || 'couchant', choix: garde.fond || o.fond || 'parata', nuages: o.nuages, fichier: o.fichier || function (n) { return dossier + n; },
        repos: !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches) };
      if (E.choix !== 'auto' && (!pareil(E.choix) || pareil(E.choix).cache)) E.choix = 'parata';
      if (E.repos && !garde.mode) E.mode = 'calme';   /* réglage « moins d'animations » de l'ordinateur, sauf choix contraire ici */
      try { preparer(E); } catch (e) { console.warn(e.message); etat = null; return Promise.resolve(false); }
      prochaine(E); E.aAvion = dans(12, 40); E.aOiseaux = dans(3, 12); (o.cible || document.body).prepend(c);
      E.taille = function () { E.net = true; planifier(E, 0); }; global.addEventListener('resize', E.taille);
      E.visible = function () { if (!document.hidden) { E.calcul = null; if (E.choix === 'auto' && resoudre(E, 'auto') !== E.voulu) charger(E, resoudre(E, 'auto')).catch(function () {}); planifier(E, 0); } };
      document.addEventListener('visibilitychange', E.visible);
      c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
      c.addEventListener('webglcontextrestored', function () { if (E === etat) { preparer(E); charger(E, resoudre(E, E.choix)).then(E.taille).catch(function () {}); } });
      return charger(E, resoudre(E, E.choix)).then(function () { if (E !== etat) return false; jauger(E); planifier(E, 0); economiser(E, enEco()); return true; },
        function (e) { console.warn(e.message); API.arreter(); return false; });
    },
    arreter: function () {
      var E = etat; if (!E) return; etat = null; clearTimeout(E.minuterie); if (E.prevu) cancelAnimationFrame(E.prevu);
      global.removeEventListener('resize', E.taille); document.removeEventListener('visibilitychange', E.visible);
      E.toile.remove(); var x = E.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
      document.documentElement.removeAttribute('data-fond');
    },
    choisir: function (id) { if (!etat || (id !== 'auto' && !pareil(id))) return Promise.resolve(false); etat.choix = id; garder(); var r = resoudre(etat, id); return r === etat.pret ? Promise.resolve(true) : charger(etat, r).then(function () { return true; }); },
    mode: function (m) { if (!etat || ['calme', 'vivant', 'fixe'].indexOf(m) < 0) return; if (etat.voulue) { etat.voulue = m; garder(); return annoncer(etat); } etat.mode = m; etat.bande = -1; prochaine(etat); garder(); planifier(etat, 0); annoncer(etat); },
    /* Aperçu d'une autre heure : une Date, ou null pour revenir à l'heure réelle. */
    heure: function (d) { if (!etat) return; etat.heure = d; etat.net = true; if (!d) etat.bande = -1; planifier(etat, 0); },
    /* 'couchant' ou 'reel'. Sans argument : le choix gardé, même avant demarrer(). */
    moment: function (m) {
      if (m === undefined) return etat ? etat.moment : (lireChoix({}) || {}).moment || 'couchant';
      if (!etat || ['couchant', 'reel'].indexOf(m) < 0 || m === etat.moment) return; etat.moment = m; etat.heure = null; etat.nuit = null; etat.net = true; etat.bande = -1; garder(); planifier(etat, 0); annoncer(etat);
    },
    present: function () { return new Date(present(etat || { moment: API.moment() })); },
    /* 'jour', 'crepuscule' ou 'nuit' à l'heure montrée, même avant demarrer(). */
    dehors: function () { var E = etat || { lat: 42.1, lon: 9.5, moment: API.moment() }, h = hauteurSoleil(E, present(E)); return h > 6 ? 'jour' : h > -5 ? 'crepuscule' : 'nuit'; },
    /* Fait tomber la nuit étoilée (true) ou revient à l'heure réelle (false). Une heure choisie à la main reste prioritaire. */
    nuit: function (v) {
      var E = etat; if (!E) return false; if (v === undefined) return !!E.nuit && E.nuit.vers != null; if (!!v === (!!E.nuit && E.nuit.vers != null)) return !!v;
      var tenue = E.heure; E.heure = null; var t = maintenant(E).valueOf(); E.heure = tenue;
      E.nuit = { de: t, vers: v ? heureDeNuit(E, present(E)) : null, debut: performance.now(), duree: E.repos || E.voulue ? 1 : 2600 };
      E.net = true; planifier(E, 0); annoncer(E); return !!v;
    },
    /* Luminance WCAG (0 à 1) du paysage derrière un élément. */
    clarte: function (x) {
      var E = etat, L = derriere(E, x); if (!L) return null; E.clarteUtile = true;
      return { bas: L[0].l, moyenne: L.reduce(function (s, q) { return s + q.l; }, 0) / L.length, haut: L[L.length - 1].l };
    },
    /* La plus petite opacité d'un verre de couleur `fond` qui garde le texte lisible derrière cet élément. */
    voile: function (x, o) {
      var E = etat, L = derriere(E, x); if (!L) return null; E.clarteUtile = true; o = o || {};
      var T = o.texte === 'anthracite' ? [32, 39, 37] : Array.isArray(o.texte) ? o.texte : [255, 255, 255], F = o.fond || [26, 34, 38], lt = lumiere(T[0], T[1], T[2]), clair = lt > 0.4;
      var vise = o.contraste || 4.5, P = clair ? L[L.length - 1].c : L[0].c, a = o.mini == null ? 0.5 : o.mini, maxi = o.maxi == null ? 0.92 : o.maxi, k;
      for (;; a = Math.min(maxi, a + 0.01)) {
        var lf = lumiere(F[0] * a + P[0] * (1 - a), F[1] * a + P[1] * (1 - a), F[2] * a + P[2] * (1 - a)); k = clair ? (lt + 0.05) / (lf + 0.05) : (lf + 0.05) / (lt + 0.05);
        if (k >= vise || a >= maxi) return { opacite: Math.round(a * 100) / 100, contraste: Math.round(k * 100) / 100 };
      }
    },
    etoileFilante: function () { if (etat && etat.pret && !etat.voulue) lancerFilante(etat); },
    avion: function () { if (etat && etat.pret && etat.mode === 'vivant') { lancerAvion(etat); planifier(etat, 0); } },
    oiseaux: function () { if (etat && etat.pret && etat.mode === 'vivant') lancerOiseaux(etat); },
    etat: function () { return etat && etat.calcul ? { fond: etat.pret, choix: etat.choix, moment: etat.moment, mode: etat.voulue || etat.mode, eco: !!etat.voulue, ambiance: etat.ambiance, nuit: API.nuit(), palier: etat.palier, repos: etat.repos, cout: etat.cout, images: etat.images, soleil: etat.calcul.S.h, lune: etat.calcul.L.h, luneEclairee: etat.calcul.part } : null; },
    _image: function (o) { var E = etat; clearTimeout(E.minuterie); if (E.prevu) cancelAnimationFrame(E.prevu); if (o.heure) E.heure = o.heure; if ('nuages' in o) E.nuages = o.nuages; if (o.mode) E.mode = o.mode; if ('t' in o) E.essai = o.t; if (o.qualite) E.qualite = o.qualite; E.filante = o.filante || null; E.avion = o.avion || null; E.oiseaux = o.oiseaux || null; E.calcul = null; E.bande = -1; dessiner(E); }
  };
  global.ETSFonds = API;
})(window);
