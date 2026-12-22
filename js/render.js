// Aeon renderer: a procedural painted planet with its history on the surface. three.js r128 (global THREE).
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const mix = (a, b, t) => a + (b - a) * t;
  const RELIEF = 0.058, relief = (h) => (h > 0 ? 1 + RELIEF * Math.pow(h, 1.18) : 1);
  const TW = 128, TH = 81, MAXCITY = 256, NP = 16, SLOTS = 60, RP = 36, NA = 40, AW = 26, NE = 96;

  /* ------------------------------------------------------------------ art direction, one per world */
  // land order: ice, tundra, boreal, temperate, grass, desert, savanna, rainforest, mountain, wetland
  // Believable nature throughout: worlds differ in climate and season of light, not in strangeness.
  const ART = [
    { name: "lush", ocean: ["#5fc0b4", "#1f6f92", "#0f335c"], land: ["#f4f4ee", "#a39c7e", "#3f6644", "#5b8a42", "#94a852", "#d8b47a", "#c0a052", "#2f7038", "#8d8276", "#6f8c56"], atm: "#7db4ea", sun: "#ffeccb", sky: ["#070b16", "#22304e"], accent: "#e8b765", cov: 0.52 },
    { name: "autumn", ocean: ["#6fb8ac", "#28668a", "#122f54"], land: ["#f6f1e6", "#a8936c", "#6b6a3a", "#c0752f", "#cfa148", "#dcb67c", "#cc9a44", "#8a6a2c", "#8c7d70", "#94834a"], atm: "#8db6e2", sun: "#ffe2b4", sky: ["#0b0b14", "#3a2f42"], accent: "#e59a4c", cov: 0.53 },
    { name: "savanna", ocean: ["#66c2b2", "#1f7590", "#123a5a"], land: ["#f7f0e2", "#b09a74", "#71733f", "#8d8f45", "#c9a650", "#cf7f4a", "#d39d46", "#5f7f38", "#9c6a50", "#8f8f50"], atm: "#8fb8dc", sun: "#ffe0b0", sky: ["#0c0a10", "#40302e"], accent: "#e08a4a", cov: 0.56 },
    { name: "golden", ocean: ["#5fbfc0", "#2076a8", "#123f74"], land: ["#f7f3ea", "#a89d78", "#4a6b42", "#759044", "#c4b052", "#e2b878", "#d2a24a", "#3f7a3a", "#94826f", "#809050"], atm: "#80b4e8", sun: "#ffe6bc", sky: ["#090b16", "#2f3048"], accent: "#efb25c", cov: 0.53 },
    { name: "nordic", ocean: ["#7fb4b4", "#34607e", "#16304c"], land: ["#fbfaf6", "#a5a089", "#3f5d4a", "#5f7d50", "#9fa56a", "#c9b894", "#b0a468", "#3f6b48", "#85827e", "#74866a"], atm: "#94bce4", sun: "#fff0da", sky: ["#070c18", "#26364e"], accent: "#e6c07c", aurora: 0.55, cov: 0.5, band: 1 },
    { name: "lagoon", ocean: ["#79cfc0", "#1f86a4", "#0f4470"], land: ["#fbf7ec", "#a8a07c", "#3f7348", "#4f9644", "#8fb452", "#eed0a0", "#cdb45c", "#2a7c3a", "#8d8274", "#68985a"], atm: "#7cc0ee", sun: "#fff0d2", sky: ["#060c18", "#1f3a54"], accent: "#f0c070", cov: 0.55, wisp: 1 },
    { name: "steppe", ocean: ["#80bdb4", "#336f8c", "#1a3a58"], land: ["#f8f5ec", "#b3a684", "#66754c", "#8c9858", "#c8bc80", "#e0c699", "#cdb272", "#5f8048", "#998b7c", "#919a6c"], atm: "#9cbede", sun: "#ffebcc", sky: ["#0a0c15", "#333844"], accent: "#e4b46c", cov: 0.55, wisp: 1, band: 1 },
    { name: "olive", ocean: ["#66c0c2", "#1f64a0", "#103064"], land: ["#f7f3ea", "#ab9c78", "#5a6b45", "#7b8a4e", "#b8ac60", "#e0b27c", "#cf9c56", "#52783f", "#a08672", "#84905a"], atm: "#84b6ec", sun: "#ffe8c2", sky: ["#080b17", "#2a3150"], accent: "#e8a860", cov: 0.56 },
  ];
  const ERA = { // sun, sun tint, haze amount, haze tint, tint amount, saturation, exposure, ember, dark, smoke, web
    dawn: [1.06, "#ffe3c4", 1.45, "#f2d8bd", 0.32, 0.92, 1.04, 0, 0, 0, 0],
    growth: [1.05, "#fff8ec", 1, "#ffffff", 0, 1, 1, 0, 0, 0, 0],
    golden: [1.12, "#ffe6bd", 1.25, "#ffd9a0", 0.3, 1.05, 1.03, 0, 0, 0, 0],
    strife: [0.85, "#ffb286", 1.4, "#b0683c", 0.5, 0.84, 0.95, 1, 0, 0.6, 0],
    dark: [0.17, "#93a6e0", 0.5, "#20243c", 0.65, 0.5, 0.95, 0.12, 1, 0.25, 0],
    industrial: [1.0, "#ffe6c4", 1.4, "#c8a880", 0.35, 0.9, 1, 0, 0, 0.45, 0.35],
    stellar: [1.05, "#f4f8ff", 1.15, "#ffffff", 0, 1.08, 1.02, 0, 0, 0, 1],
  };
  const TYPES = { // shader branch, colour, seconds
    birth: [0, "#ffd890", 5], city: [1, "#ffe6b8", 2.2], war: [2, "#ff5a2a", 4.5], conquest: [3, "#ff3a24", 4], peace: [4, "#cfeaff", 4], plague: [5, "#a6d84a", 6], famine: [6, "#d8a050", 5],
    discovery: [7, "#a8f0ff", 4], wonder: [8, "#ffcf66", 7], voyage: [9, "#66e0e0", 4], schism: [10, "#c08cff", 4.5], golden: [11, "#ffc850", 7], collapse: [12, "#b0a8a4", 6], prophet: [13, "#e6c8ff", 5], disaster: [14, "#ff7a30", 9], trade: [15, "#7ce0c0", 2.6], clash: [17, "#ffb066", 5],
  };

  /* ------------------------------------------------------------------ shared GLSL */
  const PREC = `precision highp sampler3D; precision highp sampler2D; precision highp samplerCube;
  `;
  const HEAD = PREC + `
  uniform vec3 uSun,uSunCol,uSunLow,uSun2,uSunCol2,uAmb,uNight,uAtm,uAccent,uCam; uniform float uTime,uLife,uDark,uHaze,uAir,uDirect,uExp,uNear,uPix;
  uniform vec3 uMode; uniform sampler3D tN;
  vec3 tone(vec3 c){ c*=uExp; c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); return pow(c,vec3(1./2.2)); }
  float sat(float x){ return clamp(x,0.,1.); }
  float lum(vec3 c){ return dot(c,vec3(.25,.65,.1)); }
  float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
  float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float dayAt(vec3 up){ return smoothstep(-.14,.2,dot(up,uSun)); }
  vec3 lit(vec3 alb,vec3 N,vec3 up,float sh,float ao){
    float g=dot(up,uSun), day=smoothstep(-.14,.2,g), d=max(0.,dot(N,uSun)*.88+.12);
    vec3 sc=mix(uSunLow,uSunCol,smoothstep(.0,.42,g));
    vec3 V=normalize(uCam-up);
    vec3 c=sc*d*sh*day+uAmb*ao*(.16+.84*day)*(.7+.3*dot(N,up))+uNight*ao*(.35+.65*max(0.,dot(N,V)))*(1.-day*.8);
    float g2=dot(up,uSun2); c+=uSunCol2*max(0.,dot(N,uSun2))*smoothstep(-.1,.2,g2)*mix(1.,sh,.5);
    return alb*c;
  }
  bool behind(vec3 up){ float l=length(uCam); return dot(up,uCam)/l<1./l-.16; }
  vec4 fin(vec3 c,float a){ if(uDirect>.5) c=tone(c); return vec4(c,a); }
  `;
  const CLOUD = `
  uniform samplerCube tSky; uniform vec4 uRot; uniform float uCov,uSmoke;
  float cloudRaw(vec3 d){  vec3 a=vec3(d.x*uRot.x-d.z*uRot.y,d.y,d.x*uRot.y+d.z*uRot.x), b=vec3(d.x*uRot.z-d.z*uRot.w,d.y,d.x*uRot.w+d.z*uRot.z);
    return textureCube(tSky,a).r*.86+textureCube(tSky,b).g*.2; }
  float cloud(vec3 d){ return smoothstep(uCov,uCov+.3,cloudRaw(d)); }
  float cloudSh(vec3 up){ return 1.-.6*cloud(normalize(up+uSun*.05))*uAir*(1.-uNear*.55); }`;
  const CELLS = `
  uniform sampler2D tCol,tClim,tOwn,tCiv,tWar,tHot;
  vec2 cuv(float id){ id=floor(id+.5); return (vec2(mod(id,128.),floor(id/128.))+.5)/vec2(128.,81.); }
  vec3 civ(float i){ return texture2D(tCiv,vec2((i+.5)/64.,.5)).rgb; }`;

  const terrainV = `
  attribute vec3 aC; attribute vec2 aB; attribute vec4 aS;
  varying vec3 vP,vN,vB; varying vec3 vC; varying vec3 vS; uniform float uGrow,uRelief;
  void main(){ vec3 d=normalize(position); float r=length(position); vec3 p=d*(1.+(r-1.)*uRelief)*uGrow; vP=p; vN=normal; vC=aC; vB=vec3(1.-aB.x-aB.y,aB); vS=aS.xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const terrainF = `
  varying vec3 vP,vN,vB; varying vec3 vC; varying vec3 vS;
  uniform vec3 uOc0,uOc1,uOc2,uSand,uRock,uSnow,uRing; uniform float uSea,uMolten,uGlow,uFar,uPlayer,uSel,uSel2,uHov,uRingAmt;
  vec3 hd(float i){ return vec3(h11(i),h11(i+7.7),h11(i+15.1))-.5; }
  float mir(float w,vec3 n,float id){ return w*sqrt(w)*exp(dot(n,hd(id))*7.); }
  void main(){
    vec3 up=normalize(vP), V=normalize(uCam-vP), bw=max(vB,0.); float dist=length(uCam-vP), px=uPix*dist;
    vec4 n1=texture(tN,up*2.6), n2=texture(tN,up*8.3+.31), n3=texture(tN,up*27.+.7), n4=texture(tN,up*83.+.2);
    vec4 w1=texture(tN,up*17.+vec3(0.,uTime*.006,uTime*.004)), w2=texture(tN,up*41.-vec3(uTime*.009,0.,uTime*.007));
    vec4 o0=texture2D(tOwn,cuv(vC.x)), o1=texture2D(tOwn,cuv(vC.y)), o2=texture2D(tOwn,cuv(vC.z));
    vec4 clim=texture2D(tClim,cuv(vC.x))*vB.x+texture2D(tClim,cuv(vC.y))*vB.y+texture2D(tClim,cuv(vC.z))*vB.z;
    float fine=(n2.a-.5)*.035+(n3.a-.5)*.018+(n4.a-.5)*.006;
    float h=vS.x+fine, hs=h-uSea, fw=max(fwidth(hs),1e-5), land=smoothstep(-fw,fw,hs);
    float day=dayAt(up), nightV=1.-smoothstep(-.12,.12,dot(up,uSun)); nightV=max(nightV,uDark*.55);
    float sh=cloudSh(up);
    if(uRingAmt>0.){ float rt=-dot(up,uRing)/dot(uSun,uRing); if(rt>0.){ float rr=length(up+uSun*rt); float q=smoothstep(1.3,1.36,rr)*smoothstep(1.78,1.7,rr); sh*=1.-uRingAmt*.6*q*(.45+.55*texture(tN,vec3(rr*2.3,.3,.6)).a); } }
    vec3 cL=vec3(0.), cW=vec3(0.), em=vec3(0.);

    /* territory: every fragment knows its three cells, their old and new owners, and how far the change has got */
    float idA=0.,idB=-1.,fA=1.,fB=0.;
    vec3 oa=floor(vec3(o0.r,o1.r,o2.r)*255.+.5), ob=floor(vec3(o0.g,o1.g,o2.g)*255.+.5), pg=vec3(o0.b,o1.b,o2.b);
    if(oa.x==oa.y&&oa.y==oa.z&&dot(pg,vec3(1.))>2.99) idA=oa.x;
    else { fA=-1.; idA=-1.; vec3 wa=vB*pg, wb=vB*(1.-pg); float ids[6],ws[6]; ids[0]=oa.x;ids[1]=oa.y;ids[2]=oa.z;ids[3]=ob.x;ids[4]=ob.y;ids[5]=ob.z; ws[0]=wa.x;ws[1]=wa.y;ws[2]=wa.z;ws[3]=wb.x;ws[4]=wb.y;ws[5]=wb.z;
      for(int i=0;i<6;i++){ float f=0.; for(int j=0;j<6;j++) if(ids[j]==ids[i]) f+=ws[j]; if(ids[i]==idA) continue; if(f>fA){ fB=fA;idB=idA;fA=f;idA=ids[i]; } else if(f>fB&&ids[i]!=idB){ fB=f;idB=ids[i]; } } }
    float m=1.;
    if(idB>=0.&&fB>0.){ m=fA-fB+(idA<idB?1.:-1.)*((n2.a-.5)*1.1+(n3.a-.5)*.5)*.8*min(1.,fB*3.); if(m<0.){ float t=idA;idA=idB;idB=t;m=-m; } }
    float depth=dot(vec3(o0.a,o1.a,o2.a),vB);
    float pxM=58.*px, border=0., glow=0.;
    if(m<1.&&max(idA,idB)>.5){ float lw=max(.06*(1.-.55*uNear),1.1*pxM); border=1.-smoothstep(lw,lw+pxM*1.2,m); glow=exp(-m*2.6); }
    vec3 cv=civ(idA>.5?idA-1.:max(idB-1.,0.)); float has=step(.5,idA);
    float selF=uSel<-.5?1.:(idA-1.==uSel||(idA>.5&&idA-1.==uSel2)?1.35:.42); float hot=dot(vec3(texture2D(tHot,cuv(vC.x)).r,texture2D(tHot,cuv(vC.y)).r,texture2D(tHot,cuv(vC.z)).r),vB); if(idA>.5&&idA-1.==uHov) selF*=1.18;

    if(land>0.){
      vec3 G=(n2.rgb-.5)*.55+(n3.rgb-.5)*.8+(n4.rgb-.5)*.7*(.3+uNear); G-=up*dot(G,up);
      float rough=.35+smoothstep(.15,.5,h)*1.9;
      vec3 N=normalize(vN-G*rough*.75);
      vec3 nn=(n1.rgb-.5)*1.3+(n2.rgb-.5)*1.2;
      vec3 w=vec3(mir(bw.x,nn,vC.x),mir(bw.y,nn,vC.y),mir(bw.z,nn,vC.z)); w/=w.x+w.y+w.z+1e-6;
      vec4 t0=texture2D(tCol,cuv(vC.x)),t1=texture2D(tCol,cuv(vC.y)),t2=texture2D(tCol,cuv(vC.z));
      vec3 a=t0.rgb*t0.rgb*w.x+t1.rgb*t1.rgb*w.y+t2.rgb*t2.rgb*w.z;
      float slope=1.-dot(normalize(vN),up);
      float crag=1.-abs(n3.a-.5)*4.2, strata=.5+.5*sin(h*95.+n2.a*7.);
      vec3 rock=mix(uRock*vec3(.62,.56,.52),uRock*vec3(1.18,1.1,1.),sat(crag*.55+strata*.25+(n4.a-.5)*1.2+vS.y*.5));
      a=mix(a,rock,sat(smoothstep(.10,.34,slope+(n3.a-.5)*.22)*.85+smoothstep(.42,.62,h+(n2.a-.5)*.2)*.7));
      float sn=sat(smoothstep(.17,.08,clim.x+(n2.a-.5)*.16+(n3.a-.5)*.08+slope*.12)+smoothstep(.56,.7,h+(n2.a-.5)*.22-slope*.75+vS.y*.12+(.35-clim.x)*.3));
      a=mix(a,uSnow,sn);
      a=mix(a,uSand,smoothstep(.028,.006,hs)*.8*(1.-sn)*(1.-smoothstep(.04,.1,slope)));
      a*=.98/(1.+.8*lum(a)); a=mix(vec3(lum(a)),a,.9); a*=1.+(n3.a-.5)*.42+(n2.a-.5)*.34+(n4.a-.5)*.3;                       /* brush marks */
      a=mix(a,a*vec3(1.12,1.03,.88),smoothstep(.45,.8,n1.a));
      if(uNear>.01){ vec4 n5=texture(tN,up*210.+.4), n6=texture(tN,up*640.); float gr=(1.-sn)*(1.-smoothstep(.10,.3,slope))*smoothstep(.02,.06,hs)*uNear; a*=1.+((n5.a-.5)*.55+(n6.a-.5)*.7)*uNear*.8; a=mix(a,a*vec3(.78,.98,.66),gr*smoothstep(.5,.64,n3.a*.5+n4.a*.5)*.75); a=mix(a,a*vec3(1.35,1.16,.76),gr*smoothstep(.56,.68,n4.a*.6+n5.a*.4)*.5); N=normalize(N-((n5.rgb-.5)*.8+(n6.rgb-.5)*.8)*.32*uNear); a=mix(a,uRock*(.7+.6*n6.a),smoothstep(.70,.78,n5.a)*uNear*.35*(1.-gr*.6)); }
      float ao=clamp(1.+vS.y*.9,.42,1.3);
      a=mix(a,a*1.35+.035,sat(vS.y*1.5)*.7);                               /* dry brush on the ridges */
      a*=mix(vec3(.62,.6,.72),vec3(1.),sat(ao));                           /* wash in the hollows */
      vec3 bas=mix(vec3(.075,.052,.042),vec3(.17,.105,.07),n2.a)*(.7+.9*n3.a); a=mix(bas,a,smoothstep(0.,.18,uLife*1.25-n1.a*.6-n2.a*.4));
      /* modes */
      float L=lum(a);
      vec3 parch=mix(vec3(L),vec3(.62,.57,.48)*(.35+1.1*L),.72);
      a=mix(a,parch,uMode.y);
      if(uMode.z>0.){ float t=clim.x+(n2.a-.5)*.04; vec3 cc=mix(vec3(.55,.75,.95),vec3(.09,.42,.55),smoothstep(0.,.33,t)); cc=mix(cc,vec3(.85,.62,.18),smoothstep(.33,.66,t)); cc=mix(cc,vec3(.72,.13,.06),smoothstep(.66,.98,t));
        float iso=abs(fract(clim.x*10.)-.5)/max(fwidth(clim.x*10.),1e-4); cc*=mix(.55,1.,sat(iso-.4)); cc=mix(vec3(lum(cc))*vec3(1.15,1.,.8),cc,.45+.55*clim.y); cc*=.75+.5*L; cc=mix(cc,cc*vec3(.6,.85,.75),smoothstep(.45,.9,clim.y+(n3.a-.5)*.3)*.7); a=mix(a,cc,uMode.z); }
      /* translucent wash, strongest near the frontier, like a hand tinted map */
      if(max(idA,idB)>.5){ float edge=mix(1.,mix(.34,.62,uMode.y),depth); float wash=has*edge*mix(mix(.3,.86,uMode.y),.0,uMode.z)*min(selF,1.15)*uLife;
        vec3 tint=mix(vec3(lum(cv)),cv,.8)*mix(vec3(1.),vec3(1.08,1.,.86),.7)*(.32+1.5*min(L,.6)); a=mix(a,tint,sat(wash));
        vec3 lineC=mix(cv,vec3(1.,.86,.62),.42); a=mix(a,cv*.55,sat(glow*.5*selF*has)*(1.-uMode.z)*uLife);
        float mine=step(.5,has)*step(abs(idA-1.-uPlayer),.1); lineC=mix(lineC,vec3(1.35,1.0,.55),mine*.6); em+=vec3(1.,.70,.32)*mine*(glow*glow*.10+.012)*uLife*(1.-uMode.z)*(.4+.6*day); em+=lineC*(border*(.8+.6*uMode.y+.5*mine)*(.45+.55*day)+glow*glow*.16*(1.+uMode.y))*selF*mix(1.,.25,uMode.z)*uLife*mix(1.,.4,uDark); a=mix(a,vec3(0.),border*.6*uLife); }
      if(m<.75&&idA>.5&&idB>.5){ float heat=texture2D(tWar,vec2(idA-.5,idB-.5)/64.).r; if(heat>.01){
        float fl=texture(tN,up*30.+vec3(uTime*.05,-uTime*.09,uTime*.04)).a, f=heat*smoothstep(.75,.0,m+(fl-.5)*1.1); a=mix(a,vec3(.012),sat(f*1.3)); em+=mix(vec3(1.1,.16,.02),vec3(1.9,.72,.14),fl*f)*f*f*mix(.8,1.7,uFar)*smoothstep(.42,.8,fl+f*.2)*mix(1.,.6,day); } }
      if(hot>.004){ float sc=smoothstep(.25,.8,hot+(n2.a-.5)*.7+(n3.a-.5)*.5)*uLife; a=mix(a,vec3(.055,.045,.04),sc*.62); float gl=texture(tN,up*46.+vec3(uTime*.03,uTime*.05,0.)).a; em+=vec3(1.7,.36,.05)*sc*smoothstep(.62,.78,gl)*smoothstep(.5,.66,n3.a); }
      em*=land; cL=lit(a,N,up,sh,ao);
    }
    if(land<1.){
      float d=max(-hs,0.);
      vec3 a=mix(uOc0,uOc1,1.-exp(-d*19.)); a=mix(a,uOc2,smoothstep(.12,.62,d+(n1.a-.5)*.14));
      float bz=d*16.+(n1.a-.5)*.8; a*=1.-.10*smoothstep(.35,.5,abs(fract(bz)-.5))*exp(-d*3.);      /* bathymetric steps */
      a*=(.9+.25*n1.a+.12*(n2.a-.5))*.85;
      a=mix(a,a*.55+vec3(lum(a))*.45,uMode.y*.7+uMode.z*.5);
      vec3 G=(w1.rgb-.5)*.5+(w2.rgb-.5)*.6; G-=up*dot(G,up); vec3 N=normalize(up-G*(.10+.16*uNear));
      float ice=smoothstep(.165,.075,clim.x+(n1.a-.5)*.16+(n2.a-.5)*.03); float floe=smoothstep(.40,.60,n2.a*.72+n3.a*.28+(.125-clim.x)*2.2); ice*=mix(.16+.84*floe,1.,smoothstep(.10,.03,clim.x))*.86*uLife;
      float foam=exp(-d*70.)*smoothstep(.3,.75,.5+.5*sin(d*190.-uTime*.9+n2.a*9.)+(n3.a-.5)*.9)+smoothstep(.007,.0,d)*.8; foam*=uLife;
      if(uNear>.01){ float sdist=d*1.7+(n3.a-.5)*.0032+(n4.a-.5)*.0016; float wv=fract(sdist*260.+uTime*.16+n2.a*3.), crest=smoothstep(.0,.10,wv)*smoothstep(.42,.12,wv); float f2=smoothstep(.0013,.0,sdist)*.9+crest*smoothstep(.0135,.002,sdist)*smoothstep(.30,.62,w2.a*.5+n4.a*.5)*.62; foam=mix(foam,f2*uLife,uNear); a=mix(a,mix(uSand*.62,uOc0,.55),exp(-sdist*330.)*uNear*.75); }
      a=mix(a,mix(uSnow,vec3(1.),.4),sat(foam*.75)); a=mix(a,uSnow*mix(vec3(.60,.71,.77),vec3(.86),floe)*(.92+.12*n3.a),ice);
      vec3 c=lit(a,mix(N,up,.4),up,sh,1.);
      vec3 H=normalize(uSun+V); float nh=max(dot(N,H),0.), fr=pow(1.-max(dot(N,V),0.),5.);
      vec3 sc=mix(uSunLow,uSunCol,smoothstep(0.,.42,dot(up,uSun)));
      c+=mix(sc,uSunLow+uAtm*.3,.45)*(pow(nh,900.)*.45+pow(nh,60.)*.05)*sh*day*(1.-ice)*(1.-sat(foam));
      vec3 H2=normalize(uSun2+V); c+=uSunCol2*pow(max(dot(N,H2),0.),90.)*2.*(1.-ice);
      c+=uAtm*uAtm*fr*.4*day;
      float fil=smoothstep(.42,.75,n2.a*.6+n1.a*.4)*.9+smoothstep(.5,.8,w1.a)*.25;
      em+=(1.-land)*mix(uOc0*uOc0,uAccent,.35)*uGlow*(fil*(.10+.75*exp(-d*5.))+exp(-d*20.)*.75)*nightV*(1.-ice)*uLife*mix(1.,.55,uDark);
      if(idA>.5) c=mix(c,c*.6+cv*.25*(.15+day),has*.35*exp(-d*30.)*uLife*(1.-uMode.z));
      cW=c;
    }
    vec3 c=mix(cW,cL,land);
    if(uMolten>0.){ float k=n1.a*.45+n2.a*.35+n3.a*.2, vein=1.-smoothstep(.0,.05+.05*uMolten,abs(n1.a*.5+n2.a*.5-.5)), pool=smoothstep(.72-uMolten*.38,.9-uMolten*.30,k); float hot=max(pool,vein*sat(uMolten*2.2)*(.35+.65*n3.a));
      vec3 lava=mix(vec3(.55,.035,.004),vec3(1.7,.42,.05),smoothstep(.15,.7,hot)); lava=mix(lava,vec3(3.,1.7,.6),smoothstep(.75,1.,hot*(.6+.6*n3.a))); lava*=vec3(.62,.36,.22); c=mix(c,vec3(.03,.018,.015)*(.6+1.3*n3.a),sat(uMolten*2.)); em=em*(1.-sat(uMolten*2.))+lava*smoothstep(.02,.35,hot)*sat(uMolten*3.); }
    /* air */
    float rim=pow(1.-max(dot(up,V),0.),3.2); vec3 hz=uAtm*uAtm; float dn=.03+.97*smoothstep(-.25,.3,dot(up,uSun));
    c=mix(c,hz*dn*(uSunCol*.42),sat(rim*.62*uHaze)*uAir); c+=hz*rim*.22*uHaze*uAir*dn;
    c+=em*(1.-sat(rim*.5));
    gl_FragColor=fin(c,1.);
  }`;

  const EAST = `vec3 east(vec3 u){ return normalize(cross(vec3(0.,1.,.0001),u)); }`;
  const HIDE = `gl_Position=vec4(2.,2.,2.,1.)`;
  const treeV = `
  attribute vec3 iP; attribute vec4 iD; attribute float aTop; varying vec3 vCol,vPw,vUp; varying float vT; uniform float uTree,uShadow,uDet; uniform vec3 uSnow,uFoc; ${EAST}
  void main(){ vec3 up=normalize(iP); vec2 uv=cuv(iD.w); vec4 cl=texture2D(tClim,uv); vUp=up; vT=aTop; vPw=iP; vCol=vec3(0.);
    float nr=smoothstep(.170,.150,length(up-uFoc))*uDet; if(behind(up)||uTree<.01||nr>.97){ ${HIDE}; return; }
    vec3 e=east(up), n=cross(up,e); float s=iD.x*uTree*(1.-nr)*smoothstep(.55,1.,uLife*1.45-iD.z*.4), cr=cos(iD.y), sr=sin(iD.y); vec3 q=position*s; 
    vec3 p;
    if(uShadow>.5){ float g=max(dot(up,uSun),.16); vec3 t=uSun-up*dot(up,uSun); float tl=length(t); p=iP-t/max(tl,1e-3)*(position.y*s*min(tl/g,3.4))+(e*q.x+n*q.z)*.8+up*.0006; }
    else p=iP+(e*(q.x*cr-q.z*sr)+n*(q.x*sr+q.z*cr))+up*q.y;
    vec4 t=texture2D(tCol,uv); vec3 c=t.rgb*t.rgb; c*=.62+.6*iD.z; c=mix(c,c*vec3(1.3,1.05,.7),step(.8,iD.z)*.7); c*=.7+.55*aTop;
    c=mix(c,uSnow,smoothstep(.27,.14,cl.x)*aTop*.85);
    vec4 o=texture2D(tOwn,uv); float ow=floor(o.r*255.+.5); if(ow>.5) c=mix(c,civ(ow-1.)*(.2+lum(c)),(.12+.55*uMode.y)*(1.-uMode.z)); c=mix(c,vec3(lum(c)),uMode.z*.6);
    vCol=c; vPw=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const flatF = `varying vec3 vCol,vPw,vUp; varying float vT;
  void main(){ vec3 N=normalize(cross(dFdx(vPw),dFdy(vPw))); vec3 V=normalize(uCam-vPw); if(dot(N,V)<0.) N=-N; N=normalize(N+vUp*.45); 
    vec3 c=lit(vCol,N,vUp,cloudSh(vUp),.75+.35*vT); float rim=pow(1.-max(dot(vUp,V),0.),3.2); c=mix(c,uAtm*uAtm*dayAt(vUp)*uSunCol*.42,sat(rim*.6*uHaze)); gl_FragColor=fin(c,1.); }`;
  const shadowF = `varying vec3 vUp; void main(){ float g=dot(vUp,uSun); gl_FragColor=vec4(.02,.015,.05,.50*smoothstep(.02,.16,g)*uNear*(1.-uDark*.6)); }`;

  const CITY = `uniform sampler2D tCity; vec4 cs(float i,float r){ return texture2D(tCity,vec2((i+.5)/256.,(r+.5)/5.)); }`;
  // iP: place, iC: city centre, iD: city, rank, seed, rotation; iE: kind, value
  // kinds: 0 building, 1 wonder, 2 wall, 3 wall tower, 4 pier, 5 keep, 6 landmark (temple, chimney or tower by age), 7 siege tent
  const bldV = `
  attribute vec3 iP,iC; attribute vec4 iD; attribute vec2 iE; attribute float aK; varying vec3 vCol,vPw,vUp; varying vec4 vI; varying vec3 vW; uniform float uShadow,uYear,uCity; ${EAST} ${CITY}
  void main(){ vec3 up=normalize(iC); vCol=vec3(0.); vPw=iP; vUp=up; vI=vec4(0.); vW=vec3(0.); if(behind(up)){ ${HIDE}; return; }
    vec4 s=cs(iD.x,0.), s1=cs(iD.x,1.), s2=cs(iD.x,2.); float kind=floor(iE.x+.5), seed=iD.z, tech=s.z, sz=s.x, tier=s1.w, r1=fract(seed*17.), r2=fract(seed*7.3), r3=fract(seed*13.7);
    if(sz+s.w<.004){ ${HIDE}; return; }
    float on=smoothstep(iD.y,iD.y+.045,sz)*step(.004,sz), ru=step(.01,s.w)*step(iD.y,s.w*.62)*(1.-on)*smoothstep(0.,.3,s.w), core=1.-iD.y;
    float md=smoothstep(.72,.93,tech), ind=smoothstep(.5,.64,tech)*(1.-md), hut=1.-smoothstep(.10,.26,tech*.8+tier*.045);
    float w=mix(.0060,.0082,r1), l=w*mix(1.45,1.05,md), H=mix(.0046,.0074,r2)+core*.005, roof=mix(.0036,.0056,r3), tip=.12, tz=.92;
    H=mix(H,.0022,hut); roof=mix(roof,.0062,hut); w=mix(w,w*.8,hut); l=mix(l,w,hut); tz=mix(tz,.12,hut);
    H=mix(H,.009+core*core*(.016+.046*r3)*(.35+sz),md); roof=mix(roof,.0005,md); w=mix(w,w*.92,md); l=mix(l,w,md);
    vec3 cv=civ(s1.x), wall=mix(mix(vec3(.70,.55,.38),vec3(.90,.82,.68),r1),mix(vec3(.62,.68,.72),vec3(.93,.90,.84),r1),md); wall=mix(wall,vec3(.55,.34,.24),ind*step(.45,r2)*.8); wall=mix(wall,vec3(.42,.29,.17),hut);
    vec3 rf=mix(mix(vec3(.60,.20,.10),vec3(.72,.34,.16),r2),vec3(.40,.44,.48),md); rf=mix(rf,vec3(.62,.47,.22),hut); rf=mix(rf,cv,.28*(1.-hut));
    float win=1.;
    if(kind==6.){ float ch=step(.5,ind); if(ch>.5){ w*=.40; l=w; H*=2.9; roof=0.; wall=vec3(.46,.24,.17); win=0.; } else if(md>.5){ w*=.85; l=w; H+=.026; roof=.022; tip=.02; tz=.02; } else if(hut<.5){ w*=1.12; l=w*1.1; H*=1.7; roof=.0165; tip=.02; tz=.02; wall=vec3(.93,.88,.76); rf=mix(vec3(.22,.36,.44),cv,.35); } }
    if(kind==5.){ on=min(on,1.)*s2.y; on*=smoothstep(.14,.24,sz); w=mix(.0125,.0095,md); l=w; H=mix(mix(.0115,.048,md),.0045,hut); roof=mix(.0095,.012,md); tip=.05; tz=.05; wall=mix(vec3(.93,.87,.74),wall,md*.5); rf=mix(cv,vec3(.95,.72,.3),.18); }
    if(kind==1.){ on=smoothstep(0.,8.,uYear-iE.y)*uLife; ru=0.; w=.0062+.0042*sz; l=w; H=.0085+.0080*sz; roof=.013+.017*sz; tip=.05; tz=.05; wall=vec3(.94,.87,.72); rf=vec3(1.,.70,.24); win=0.; }
    if(kind==2.||kind==3.){ on=clamp(s2.x*1.6-iD.y*.6,0.,1.)*step(.004,sz); ru=0.; win=0.; wall=vec3(.66,.60,.52)*(.85+.3*r1); rf=wall; if(kind==2.){ w=iE.y; l=.0024; H=.0062; roof=0.; } else { w=.0056; l=w; H=.0105; roof=.0052; tip=.05; tz=.05; rf=mix(vec3(.5,.24,.14),cv,.5); } }
    if(kind==4.){ on=smoothstep(.16,.24,sz)*s2.z; ru=0.; win=0.; w=mix(.0034,.0021,uNear); l=mix(.024,.019,uNear); H=mix(.0016,.0019,uNear); roof=0.; wall=vec3(.40,.28,.18); rf=vec3(.50,.36,.24); }
    if(kind==7.){ on=smoothstep(.12,.5,s1.z)*(1.-step(.9,iD.y)); ru=0.; win=0.; w=.0072; l=w; H=.0006; roof=.0078; tip=.03; tz=.03; rf=mix(civ(s2.w),vec3(.95,.88,.74),.25); wall=rf*.6; }
    { float lf=smoothstep(0.,.22,uLife*1.2-.25-iD.y*.45-seed*.2); on*=lf; ru*=lf; }
    if(kind<.5||kind==5.||kind==6.) on*=smoothstep(.13,.22,sz); /* until then it is a camp */
    float gone=max(on,ru); if(gone<.02){ ${HIDE}; return; }
    if(ru>on){ H*=.16+.42*r2; roof=0.; w*=.9; win=0.; wall=mix(vec3(.38,.35,.31),vec3(.26,.31,.18),r1); rf=wall; }
    float burn=smoothstep(.6,1.,s1.z)*step(kind,6.5); if(burn>.0&&kind!=1.&&kind!=2.){ float hit=step(.45,r2)*burn; H*=1.-.5*hit; roof*=1.-hit; wall=mix(wall,vec3(.10,.07,.06),burn*.75); rf=mix(rf,vec3(.09,.06,.05),burn*.8); }
    float rise=gone*(1.+.35*sin(gone*3.1416)); w*=.55+.45*gone; l*=.55+.45*gone; H*=rise; roof*=rise;
    float K=1.+uCity*iE.y*step(kind,.5)+uCity*step(.5,kind); if(kind==1.||kind==2.) K=1.+uCity; if(kind==4.) K=1.; float Kp=K; if(kind!=2.&&kind!=3.&&kind!=7.) K*=1.-(kind==0.?.40:kind==4.?.0:kind==1.?.50:.30)*uNear; w*=K;l*=K;H*=K;roof*=K;
    float y=aK<.5?H*position.y:(aK<1.5?H:H+roof), eave=aK>.5&&aK<1.5?(kind==2.||kind==4.?1.:1.14):1., wx=w*(aK>1.5?(kind==0.?mix(.98,.12,hut):tip):1.)*eave, wz=l*(aK>1.5?(kind==0.?mix(.08,tz,max(hut,md)):tz):1.)*eave; if(kind==0.&&md>.5&&aK>1.5){ wx=w*.9; wz=l*.9; } if(kind==1.&&aK<.5){ wx*=1.35-.35*position.y; wz*=1.35-.35*position.y; }
    vec3 e=east(up), n=cross(up,e); float cr=cos(iD.w), sr=sin(iD.w); vec2 q=vec2(position.x*wx,position.z*wz);
    vec3 bs=iC+(iP-iC)*Kp+e*(q.x*cr-q.y*sr)+n*(q.x*sr+q.y*cr), p=bs+up*(y-.0014*K);
    if(uShadow>.5){ float g=max(dot(up,uSun),.14); vec3 t=uSun-up*dot(up,uSun); float tl=length(t); p=bs-t/max(tl,1e-3)*(y*min(tl/g,2.4))+up*.0013; }
    vCol=aK<.5?wall:rf; vCol=mix(vCol,vec3(1.3,1.0,.6),on*(1.-on)*2.4*(1.-step(6.5,kind)));
    vI=vec4(win*s.y*(1.-s1.y*.8)*on*(1.-burn),md,seed,kind==1.?on:win<.5?-1.:0.); vW=vec3(position.x+position.z,position.y*H/(.0046*K),aK); vPw=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const bldF = `varying vec3 vCol,vPw,vUp; varying vec4 vI; varying vec3 vW;
  void main(){ vec3 N=normalize(cross(dFdx(vPw),dFdy(vPw))), V=normalize(uCam-vPw); if(dot(N,V)<0.) N=-N; vec3 N2=normalize(N+vUp*.1); vec3 al=vCol;
    if(uNear>.02&&vI.w<.5){ vec4 t=texture(tN,vPw*260.+vI.z*3.); if(vI.w<-.5) al*=.72+.5*t.a+.2*step(.12,fract(vW.y*5.))-.1; else if(vW.z<.01){ if(abs(dot(N,vUp))<.5){ vec2 g=vec2(vW.x*2.5+.5,vW.y*1.7), f=fract(g), w=fwidth(g)*.7+.001; float low=step(g.y,1.), door=low*step(abs(floor(g.x)-floor(vI.z*3.)),.1), hx=door>.5?.17:.15, y0=door>.5?0.:.34, y1=door>.5?.66:.74; float has=max(door,step(.34,h21(floor(g)+vI.z*91.)))*(1.-vI.y); vec2 lo=vec2(.5-hx,y0),hi=vec2(.5+hx,y1); float fr=smoothstep(lo.x-.07-w.x,lo.x-.07,f.x)*smoothstep(hi.x+.07+w.x,hi.x+.07,f.x)*smoothstep(lo.y-.07-w.y,lo.y-.07,f.y)*smoothstep(hi.y+.08+w.y,hi.y+.08,f.y), op=smoothstep(lo.x-w.x,lo.x,f.x)*smoothstep(hi.x+w.x,hi.x,f.x)*smoothstep(lo.y-w.y,lo.y,f.y)*smoothstep(hi.y+w.y,hi.y,f.y);
      vec3 q=al*(.80+.38*t.a); q*=mix(vec3(.66,.58,.50),vec3(1.),smoothstep(0.,.55,vW.y+(t.r-.5)*.5)); q=mix(q,vec3(.34,.21,.12),fr*has*.9); q=mix(q,door>.5?vec3(.22,.13,.07):vec3(.07,.06,.06),op*has); q=mix(q,vec3(.34,.22,.13),step(vI.z,.5)*(1.-vI.y)*smoothstep(.10+w.x,.10,abs(abs(vW.x)-1.)*2.5)*.0+step(.45,vI.z)*(1.-vI.y)*smoothstep(.05+w.y,.05,abs(g.y-1.))*.75); al=mix(al,q,uNear); } }
      else { float r=vW.z*8., w=fwidth(r); vec3 q=al*mix(1.,(.74+.36*fract(r))*(.86+.26*step(.5,h21(vec2(floor(r),floor(dot(vPw,vec3(900.,700.,1100.))))+vI.z*9.))),smoothstep(.9,.3,w))*(.82+.34*t.a); al=mix(al,q,uNear); } }
    vec3 c=lit(al,N2,vUp,cloudSh(vUp),.8+.2*vW.z); float night=max(1.-smoothstep(-.1,.16,dot(vUp,uSun)),uDark*.9);
    if(vW.z<.01&&vI.w<.5&&abs(dot(N,vUp))<.5){ vec2 g=vec2(vW.x*4.,vW.y*4.5); vec2 f=fract(g); float w=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.8)*step(.35,h21(floor(g)+vI.z*91.)); c*=1.-w*.35*vI.y; c+=mix(vec3(2.6,1.05,.28),vec3(2.,1.7,1.1),vI.y)*w*night*vI.x*1.6; }
    c+=vec3(1.6,.9,.25)*max(vI.w,0.)*(.08+.6*night)*smoothstep(.5,2.,vW.z); gl_FragColor=fin(c,1.); }`;

  const apronV = `attribute vec2 aU; attribute float aI,aH; varying vec2 vU; varying vec3 vPw,vUp; varying vec4 vS,vS1; varying float vH,vId; ${CITY}
  void main(){ vU=aU; vId=aI; vH=aH; vS=cs(aI,0.); vS1=cs(aI,1.); vPw=position; vUp=normalize(position); gl_Position=(behind(vUp)||vS.x+vS.w<.004)?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(position,1.); }`;
  const apronF = `varying vec2 vU; varying vec3 vPw,vUp; varying vec4 vS,vS1; varying float vH,vId;
  void main(){ float r=length(vU), size=vS.x, tech=vS.z; vec4 n=texture(tN,vUp*23.), n2=texture(tN,vUp*70.); float an=vId*2.4; vec2 q=mat2(cos(an),-sin(an),sin(an),cos(an))*vU; float px=uPix*length(uCam-vPw);
    float burn=smoothstep(.6,1.,vS1.z); float R=.24+.66*sqrt(size), land=smoothstep(.0,.01,vH);
    vec2 g=q*(9.+2.*tech)+(n.rg-.5)*1.4; g.x+=floor(g.y)*.37; vec2 id=floor(g), f=abs(fract(g)-.5); float k=h21(id+vId*7.), hedge=smoothstep(.5,.4,max(f.x,f.y));
    vec3 field=k<.3?vec3(.62,.5,.16):k<.55?vec3(.34,.42,.12):k<.75?vec3(.2,.32,.1):k<.9?vec3(.5,.33,.16):vec3(.7,.62,.3); field*=.8+.35*step(.5,fract((k>.5?g.x:g.y)*4.)); field=mix(field*.55,field,hedge);
    float fa=smoothstep(R,R*.6,r+(n.a-.5)*.45)*.8*step(.12,h21(id*1.7+3.))*smoothstep(.09,.17,size);
    if(uNear>.01){ float se=fract(uTime*.012+k*.35), kind=fract(k*7.3); vec2 rw=kind>.5?q:q.yx; float rows=sin(rw.x*430.+(n2.a-.5)*2.5), fwr=smoothstep(1.6,.5,430.*px/.088); vec3 crop=kind<.30?mix(vec3(.30,.40,.12),vec3(.84,.62,.20),smoothstep(.2,.6,se)):kind<.55?vec3(.26,.36,.12):kind<.75?mix(vec3(.38,.25,.15),vec3(.36,.42,.15),smoothstep(.3,.8,se)):kind<.9?vec3(.62,.58,.26):vec3(.52,.42,.55); crop=mix(crop,vec3(.40,.27,.16),smoothstep(.88,.95,se)); vec3 fn=crop*(1.+.17*rows*fwr)*(.78+.45*n2.a); fn=mix(vec3(.17,.23,.08)*(.7+.6*n2.a),fn,hedge); field=mix(field,fn,uNear); fa*=mix(1.,.92,uNear); } float town=smoothstep(R*.5,R*.2,r+(n2.a-.5)*.18);
    town=max(town,uNear*.92*smoothstep(R*.74,R*.46,r+(n2.a-.5)*.22+(n.a-.5)*.2)*smoothstep(.08,.15,size)); float modn=smoothstep(.7,.95,tech); float road=smoothstep(.03,.0,abs(sin(atan(q.y,q.x)*2.5+n.a*2.))*r)*smoothstep(R*1.15,R*.3,r);
    vec3 a=mix(field,mix(mix(vec3(.5,.4,.27),vec3(.42,.32,.21)*(.7+.6*n2.a),uNear),vec3(.42,.43,.44),modn),max(town,road*.8)); float al=max(fa,max(town*.9,road*.7))*step(.01,size); al=max(al,vS.w*smoothstep(.34,.1,r+(n.a-.5)*.4)*.5*(1.-step(.01,size))); if(size<.01) a=vec3(.33,.31,.26);
    float fr=smoothstep(.0011,.0021,px)*step(.01,size), rm=max(.055+.16*size*size,px*(1.9+3.4*size)/.062); float dot0=smoothstep(rm,rm*.72,r)*fr, rimd=smoothstep(rm*1.55,rm*1.1,r)*fr; a=mix(a,vec3(.16,.10,.06),rimd); a=mix(a,vec3(1.25,1.1,.85),dot0); al=max(al,max(rimd*.75,dot0));
    al*=max(land,rimd)*uLife*(1.-uMode.z*.6)*mix(1.,max(.55,rimd),uMode.y)*smoothstep(1.,.85,r); vec3 c=lit(a,vUp,vUp,cloudSh(vUp),.95)*al;
    c*=1.-burn*.7*smoothstep(R*.8,R*.2,r); float night=max(1.-smoothstep(-.12,.14,dot(vUp,uSun)),uDark*.9), Lt=vS.y*(1.-vS1.y*.85)*(1.-burn);
    float R2=.10+size*(.34+.62*modn); vec2 sg=q*mix(22.,40.,modn); vec2 si=floor(sg); float sp=h21(si+vId*3.), sd=length(fract(sg)-.5); float speck=smoothstep(.42,.05,sd)*step(1.-smoothstep(R2,R2*.12,r)*.85,sp);
    float grid=modn*(smoothstep(.12,.02,min(abs(fract(q.x*11.)-.5),abs(fract(q.y*11.)-.5)))*.35+road*.8)*smoothstep(R2*1.1,R2*.2,r);
    float halo=exp(-r*r/(R2*R2)*2.4)*smoothstep(1.,.7,r); vec3 lc=mix(vec3(1.5,.5,.10),mix(vec3(1.5,.95,.42),uAccent*uAccent*1.2+.25,.28*modn),smoothstep(.35,.85,tech));
    vec3 e=lc*Lt*night*(speck*2.8*mix(1.,.35,smoothstep(.0007,.0016,px))+halo*(.34+.55*smoothstep(.001,.004,px))+grid*1.5+exp(-r*r*mix(160.,60.,fr))*mix(1.3,2.2,fr))*uLife*mix(.45,1.,land);
    e+=vec3(.35,.75,.06)*vS1.y*(exp(-r*r*5.)*.35+speck*.4)*smoothstep(1.,.7,r)*(.4+night*.6)*step(.01,size);
    e+=vec3(1.5,.34,.05)*burn*smoothstep(.45,.75,n2.a*.6+.4*texture(tN,vUp*40.+vec3(0.,uTime*.12,0.)).a)*exp(-r*r*9.)*step(.01,size)*1.6; c+=e; gl_FragColor=uDirect>.5?vec4(tone(c),al):vec4(c,al); }`;

  const riverV = `attribute vec4 aD; varying vec4 vD; varying vec3 vPw; void main(){ vD=aD; vPw=position; gl_Position=behind(normalize(position))?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(position,1.); }`;
  const riverF = `varying vec4 vD; varying vec3 vPw; uniform vec3 uOc0,uOc1,uSand; uniform float uDet; void main(){ vec3 up=normalize(vPw),V=normalize(uCam-vPw); vec4 n=texture(tN,up*48.), n2=texture(tN,up*190.); float near=uNear, e=abs(vD.y)*2.3+((n.a-.5)*.9+(n2.a-.5)*.5)*near, px=uPix*length(uCam-vPw)/vD.z; float aa=max(px*1.2,.12)+1.3*smoothstep(.016,-.004,vD.w);
    float wat=1.-smoothstep(1.-aa*.5,1.+aa*.5,e), sea=max(smoothstep(.004,-.0115,vD.w+(n.a-.5)*.006),smoothstep(.985,1.,vD.x)), src=smoothstep(0.,.10,vD.x);
    vec4 w=texture(tN,up*90.-vec3(uTime*.02)), w2=texture(tN,up*310.-vec3(uTime*.05,0.,uTime*.03)); vec3 N=normalize(up+((w.rgb-.5)*.3+(w2.rgb-.5)*.35*near));
    vec3 a=mix(mix(uOc0,uOc1,.55*(1.-smoothstep(.0,1.,e))),vec3(.10,.17,.10),.30*(1.-sea)*(1.-vD.x*.6))*(.86+.2*w.a)*.85; a=mix(a,mix(mix(uSand*.62,uOc0,.72)*.9,uOc0*.88,smoothstep(.012,-.002,vD.w)),smoothstep(.022,.0,vD.w)*.9*near); vec3 c=lit(a,normalize(mix(N,up,.4)),up,cloudSh(up),1.); c+=uSunCol*(pow(max(dot(N,normalize(uSun+V)),0.),70.)*.55+pow(max(dot(N,normalize(uSun+V)),0.),900.)*.6)*dayAt(up); c+=uAtm*uAtm*pow(1.-max(dot(N,V),0.),4.)*.5*dayAt(up); c=mix(c,lit(vec3(.8,.78,.7),up,up,1.,1.),smoothstep(.80,.98,e)*smoothstep(.45,.7,w2.a)*.35*near*wat);
    vec3 bank=mix(uSand*vec3(.62,.55,.45),vec3(.16,.13,.07),smoothstep(1.35,1.,e))*(.75+.5*n2.a); bank=lit(bank,normalize(up-(n2.rgb-.5)*.6),up,cloudSh(up),.9); float ba=smoothstep(2.05,1.15,e)*.85*near*(1.-sea)*src;
    float wa=wat*src*(1.-sea)*min(1.,.55+.45/max(px,.5)); float al=wa+ba*(1.-wa); c=mix(bank,c,al>.001?wa/al:0.); gl_FragColor=fin(c,al*uLife*(1.-uMode.y*.35)); }`;

  const plainV = `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
  const cloudF = `varying vec3 vP; uniform vec3 uCloud; void main(){ vec3 up=normalize(vP),V=normalize(uCam-vP); float dist=length(uCam-vP); float q=cloudRaw(up), a=smoothstep(uCov,uCov+.3,q); vec4 n=texture(tN,up*11.+uTime*.002),n3=texture(tN,up*30.); a=sat(a*1.3-(1.-a)*(n.a*.55+n3.a*.22)*smoothstep(0.,.3,a)*1.3); 
    if(a<.004) discard; float s=cloudRaw(normalize(up+uSun*.035)); float d=sat(.62+(q-s)*4.2+(n.a-.5)*.4); vec3 N=normalize(up-(n.rgb-.5)*.7); float g=dot(up,uSun); 
    vec3 alb=.74*mix(uCloud,mix(vec3(.24,.14,.11),vec3(.3,.27,.26),.3),uSmoke*.75); vec3 sc=mix(uSunLow*1.15,uSunCol,smoothstep(.02,.4,g)); vec3 c=alb*(sc*(.28+.8*d)*max(0.,dot(N,uSun)*.6+.4)*smoothstep(-.16,.2,g)+uAmb*(.35+.65*smoothstep(-.1,.3,g))*.9+uNight*.8);
    float rim=pow(1.-max(dot(up,V),0.),3.); c=mix(c,uAtm*uAtm*uSunCol*.4*dayAt(up),sat(rim*.6*uHaze)); 
    a*=.9*uAir*mix(1.,.16,max(uMode.y*.85,uMode.z))*smoothstep(.35,1.5,dist)*(1.-uNear)*smoothstep(.10,.42,dot(up,V)); gl_FragColor=fin(c,a); }`;

  const atmF = `varying vec3 vP; void main(){ vec3 rd=normalize(vP-uCam); float t=max(-dot(uCam,rd),0.); vec3 q=uCam+rd*t; float b=max(length(q),1.), g=dot(q/b,uSun), x=b-1.; 
    float d=exp(-x*40.)*.95+exp(-x*13.)*.2; d*=smoothstep(.34,.12,x); float s=smoothstep(-.42,.35,g); vec3 col=mix(uAtm,uSunLow/max(max(uSunLow.r,uSunLow.g),uSunLow.b),smoothstep(.34,-.14,g)*.62); col*=col;
    vec3 c=col*d*s*lum(uSunCol)*.2*(.4+.6*uHaze)*uAir+uAtm*uAtm*exp(-x*40.)*.05*uAir; float s2=smoothstep(-.1,.6,dot(q/b,uSun2)); c+=uSunCol2*d*s2*.3*uAir; gl_FragColor=fin(c,1.); }`;

  const skyF = `varying vec3 vP; uniform vec3 uSk0,uSk1; void main(){ vec3 d=normalize(vP); float n=textureCube(tSky,d).b, m=textureCube(tSky,d.zxy).b; float band=exp(-pow(dot(d,normalize(vec3(.35,.8,.45)))*2.6,2.)); 
    vec3 c=uSk0*(.8+.5*d.y); c+=uSk1*(pow(n,2.2)*(.12+.95*band)); c+=uAtm*uAtm*pow(m,4.)*band*.35; c*=mix(.42,.25,uDark); c+=(h21(gl_FragCoord.xy)-.5)*.003; gl_FragColor=fin(max(c,0.),1.); }`;
  const starV = `attribute vec4 aS; varying vec4 vS; uniform float uDpr; void main(){ vS=aS; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*60.,1.); gl_PointSize=(1.+aS.x*aS.x*aS.x*4.6)*uDpr; }`;
  const starF = `varying vec4 vS; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=exp(-r*r*4.5)*(.25+.9*vS.x)*(.82+.18*sin(uTime*(1.+vS.z*2.)+vS.y*40.)); vec3 c=mix(vec3(1.,.72,.45),vec3(.62,.78,1.),vS.y); gl_FragColor=fin(c*a*1.5*(1.-.95*uNear),1.); }`;

  const bakeF = `varying vec3 vP; uniform vec4 uCS; /* band, wisp, seed xy */
  float fb(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*texture(tN,p).a; p=p*2.03+.17; a*=.5; } return s/.97; }
  void main(){ vec3 d=normalize(vP), o=vec3(uCS.z,uCS.w,uCS.z*.7); vec3 q=d*vec3(1.,2.1+uCS.x*1.6,1.); float sw=(texture(tN,d*.11+o).a-.5)*1.2; float cs=cos(sw*.6),sn=sin(sw*.6); vec3 r=vec3(q.x*cs-q.z*sn,q.y,q.x*sn+q.z*cs);
    vec3 w=vec3(texture(tN,r*.15+o).a,texture(tN,r*.15+o+.31).a,texture(tN,r*.15+o+.67).a)-.5; float a=fb(r*(.25+uCS.y*.06)+o*1.3+w*.22); float b=fb(q*.8*vec3(1.,1.+uCS.y*2.,1.)+o.zxy+w*.35); float lat=abs(d.y); a+=.05*cos(lat*9.)-.02;
    vec3 w2=vec3(fb(d*.3+o.yzx),fb(d*.3+o.yzx+2.),fb(d*.3+4.+o))-.5; float neb=fb(d*.34+w2*1.3+o); gl_FragColor=vec4(sat((a-.5)*1.9+.5),sat((b-.5)*1.9+.5),sat((neb-.36)*2.8),1.); }`;

  const ringV = `attribute vec2 aU; varying vec3 vP; varying vec2 vU; void main(){ vU=aU; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
  const ringF = `varying vec3 vP; varying vec2 vU; uniform float uYr,uDust; uniform vec3 uRing,uRingC; void main(){ float r=vU.x, a=vU.y; float px=uPix*length(uCam-vP); 
    vec3 p=vP; float b=dot(p,uSun); float sh=1.; if(b<0.){ float cl=length(p-uSun*b); sh=smoothstep(.97,1.03,cl); } sh=.12+.88*sh;
    float past=step(a,uYr); vec3 c=vec3(0.); float al=0.;
    if(uDust>.5){ float x=(r-1.34)/.4; float n=texture(tN,vec3(r*1.9,.37,.11)).a, n2=texture(tN,vec3(r*7.,.7,.2)).a, gr=texture(tN,p*30.).a; float d=smoothstep(0.,.05,x)*smoothstep(1.,.9,x)*(.25+1.1*smoothstep(.25,.75,n))*(.6+.7*n2)*(1.-.85*smoothstep(.02,.0,abs(x-.62)))*(.8+.4*gr); al=sat(d)*.8; c=uRingC*(.5+.7*n)*uSunCol*.55*sh; float g=abs(dot(normalize(uCam-p),uRing)); al*=mix(1.15,.8,g); c=mix(c,uAccent*1.1*sh+c*.4,past*.28); }
    else { float w=abs(r-1.5); float line=smoothstep(max(.0010,px*.8),0.,w); float tk=fract(a*100.+.5)-.5, big=step(abs(fract(a*10.+.5)-.5),.05); float tick=smoothstep(max(.028,px*22.),0.,abs(tk))*step(w,mix(.006,.016,big)); al=(line*.6+tick*mix(.18,.6,big))*mix(.3,.62,past); c=vec3(.50,.33,.15)*mix(.55,1.15,past)*sh; }
    float hd=exp(-pow((fract(a-uYr+.5)-.5)*90.,2.)); c+=uAccent*hd*.7; al=max(al,al*hd*1.5); gl_FragColor=fin(c,sat(al)*uAir*(1.-uNear)); }`;
  const moonV = `attribute vec4 iM; attribute vec4 iC; varying vec3 vN,vP,vC; varying float vS; void main(){ vN=normalize(position); vC=iC.rgb; vS=iC.a; vP=iM.xyz+position*iM.w; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
  const moonF = `varying vec3 vN,vP,vC; varying float vS; void main(){ vec4 n=texture(tN,vN*.5+vS),n2=texture(tN,vN*1.4+vS); vec3 N=normalize(vN-(n.rgb-.5)*.7-(n2.rgb-.5)*.6); vec3 a=vC*(.55+.7*smoothstep(.35,.6,n.a)*(.6+.8*n2.a)); float b=dot(vP,uSun), sh=b<0.?smoothstep(.95,1.05,length(vP-uSun*b)):1.; vec3 c=a*(uSunCol*max(0.,dot(N,uSun))*sh+uSunCol2*max(0.,dot(N,uSun2))+.05); gl_FragColor=fin(c*(1.-uNear),uAir*(1.-uNear)); }`;

  const auroraV = `attribute vec3 aA; varying vec3 vA,vP; void main(){ float a=aA.x*6.28318, s=aA.z; vec3 n=texture(tN,vec3(cos(a)*.22+uTime*.0022,sin(a)*.22,s*.3+uTime*.0015)).rgb-.5; float la=1.16+n.x*.42; vec3 d=normalize(vec3(cos(a+n.y*.5)*cos(la),s*sin(la),sin(a+n.y*.5)*cos(la))); vP=d*(1.015+aA.y*.15); vA=aA; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
  const auroraF = `varying vec3 vA,vP; uniform float uAur; void main(){ vec3 up=normalize(vP); float a=vA.x*6.28318; float r=texture(tN,vec3(cos(a)*2.6,sin(a)*2.6,uTime*.012)).a, w=texture(tN,vec3(cos(a)*.35,sin(a)*.35,uTime*.006+vA.z)).a; float y=vA.y; float i=smoothstep(0.,.07,y)*pow(max(1.-y,0.),1.7)*(.25+1.5*r*r)*smoothstep(.36,.62,w); float ng=.10+.9*(1.-smoothstep(-.3,.25,dot(up,uSun))); vec3 c=mix(vec3(.10,.62,.30),vec3(.30,.16,.42),smoothstep(.25,.95,y)); c*=i*ng*uAur*uAir*1.5*(1.-uNear*.6); gl_FragColor=fin(c,1.); }`;

  /* ---- the near layer: things only a close eye can see. iP: from, iQ: to, iD: size, turn, seed, motion; iE: city slot (-1 none), rank, cell, height half way
     motion: 0 stands, 1 walks from P to Q and back, 2 grazes on the way, 3 circles in the air, 4 rides at anchor, 5 works on the spot, 6 lies along the way (paths)
     aPt.x: 0 body, 1-4 legs, 5-6 wings, 7 head, 8 sways, 9 cloth, 10-11 arms */
  const NEARV = `attribute vec3 iP,iQ; attribute vec4 iD,iE; uniform vec3 uFoc; uniform float uDet;
  float inDet(vec3 u){ return smoothstep(.170,.150,length(u-uFoc))*uDet; }
  float cityOn(){ if(iE.x<-.5) return 1.; vec4 s=cs(iE.x,0.); return smoothstep(iE.y,iE.y+.05,s.x)*step(.004,s.x); }
  vec3 seg(float t,out vec3 f){ vec3 d=iQ-iP; float l=length(d); f=l>1e-6?d/l:east(normalize(iP)); vec3 u=normalize(iP+iQ), sd=normalize(cross(u,f)); float b=(fract(iD.z*37.)-.5)*.34*l; vec3 q=normalize(iP+d*t+sd*b*4.*t*(1.-t)); float a=length(iP), c=length(iQ), m=iE.w>0.?iE.w:(a+c)*.5; f=normalize(f+sd*b*4.*(1.-2.*t)/max(l,1e-5)); return q*(a*(1.-t)*(1.-2.*t)+m*4.*t*(1.-t)+c*t*(2.*t-1.)); }`;
  const propV = `attribute vec3 aCol,aN; attribute vec2 aPt; varying vec3 vCol,vPw,vUp,vN,vL; varying float vA; uniform float uShadow; uniform vec3 uSnow; ${"EAST_"} ${"CITY_"} ${"NEARV_"}
  void main(){ vec3 up=normalize(iP); vUp=up; vCol=vN=vL=vec3(0.); vPw=iP; vA=0.; float on=inDet(up)*cityOn()*uLife; if(on<.02||behind(up)){ ${HIDE}; return; }
    float mo=iD.w, sd=iD.z, s=iD.x*on, ph=uTime+sd*90.; if(s<uPix*length(uCam-iP)*mix(1.1,.45,step(.0012,iD.x))){ ${HIDE}; return; }
    vec3 q=position, c=iP, f, P=aPt.x>4.5&&aPt.x<6.5?vec3(1.):vec3(0.); float gait=0., an=iD.y, part=aPt.x; bool way=false;
    if(mo>.5&&mo<2.5){ float per=mo<1.5?1.:.30, L=length(iQ-iP), T=max(L/(mo<1.5?.0021:.0011),5.)*(mo<1.5?1.25:3.2), x=fract(ph/(2.*T)), dir=x<.5?1.:-1., y=x<.5?x*2.:2.-x*2.; float lo=mo<1.5?.10:.34; float t=smoothstep(0.,1.,clamp((y-lo)/(1.-2.*lo),0.,1.)); t=clamp((y-lo)/(1.-2.*lo),0.,1.); gait=step(.001,t)*step(t,.999); c=seg(t,f); f*=dir; way=true; }
    else if(mo>2.5&&mo<3.5){ float a=ph*(.16+.07*sd)*(sd>.5?1.:-1.); vec3 e=east(up),n=cross(up,e); float R=.010+.012*fract(sd*7.); c=iP+(e*cos(a)+n*sin(a))*R+up*(.010+.006*fract(sd*13.)+.0012*sin(a*3.)); f=(n*cos(a)-e*sin(a))*(sd>.5?1.:-1.); way=true; }
    else if(mo>3.5&&mo<4.5){ float a=ph*.05; vec3 e=east(up),n=cross(up,e); c=iP+(e*cos(a+sd*6.)+n*sin(a*.8+sd*9.))*.0035; c=normalize(c)*(1.0009+.00018*sin(ph*1.3)); f=normalize(-e*sin(a+sd*6.)+n*cos(a*.8+sd*9.)); way=true; q.x+=q.y*.07*sin(ph*1.1); }
    float w=ph*7.5; if(part>.5&&part<4.5){ float g=(mod(part,2.)<.5?1.:-1.)*(part>2.5?-1.:1.)*sin(w)*.55*gait; q.z+=(aPt.y-q.y)*g; }
    else if(part>4.5&&part<6.5){ float fl=sin(ph*9.*(.8+.4*sd))*.55; q.y+=abs(q.x)*fl; } else if(part>6.5&&part<7.5){ float g=(1.-gait)*smoothstep(-.2,.3,sin(ph*.35)); float h=q.y; q.y=mix(q.y,aPt.y,g*.8); q.z+=(h-aPt.y)*.35*g; }
    else if(part>7.5&&part<8.5) q.xz+=vec2(.8,.45)*sin(uTime*1.5+iP.x*140.+iP.z*90.)*aPt.y*q.y; else if(part>8.5&&part<9.5) q.z+=sin(uTime*2.3+q.x*4.+sd*30.)*.10*aPt.y;
    else if(part>9.5){ float g=mo>4.5&&mo<5.5?-1.1+.6*sin(ph*3.2):(part<10.5?1.:-1.)*sin(w)*.5*gait; float y=q.y-aPt.y, z=q.z; q.y=aPt.y+y*cos(g)-z*sin(g); q.z=y*sin(g)+z*cos(g); }
    if(mo>4.5&&mo<5.5&&part<.5&&q.y>.8){ float b=.35+.2*sin(ph*3.2); q.z+=(q.y-.8)*b; }
    q.y+=abs(sin(w))*.05*gait*step(mo,1.5);
    vec3 e, n; if(way){ up=normalize(c); vUp=up; f=normalize(f-up*dot(f,up)); vec3 r=cross(up,f); e=r; n=f; an=0.; } else { e=east(up); n=cross(up,e); }
    float cr=cos(an),sr=sin(an); vec3 h=e*(q.x*cr+q.z*sr)+n*(-q.x*sr+q.z*cr); vec3 p=c+(h+up*q.y)*s; vec3 b=c+h*s;
    if(uShadow>.5){ float g=max(dot(up,uSun),.16); vec3 t=uSun-up*dot(up,uSun); float tl=length(t), hh=q.y*s; if(mo>2.5&&mo<3.5){ hh+=length(c)-length(iP); b-=up*(length(c)-length(iP)); } p=b-t/max(tl,1e-3)*(hh*min(tl/g,2.6))+up*.0005; }
    float k=-aCol.r; vec3 cc=aCol; if(k>.5){ vec2 uv=cuv(iE.z); vec4 t=texture2D(tCol,uv); vec3 g=t.rgb*t.rgb; g*=.98/(1.+.8*lum(g)); g=mix(vec3(lum(g)),g,.95); float r=fract(sd*7.7), r2=fract(sd*3.1); 
      if(k<1.5) cc=civ(cs(max(iE.x,0.),1.).x)*aCol.g; 
      else if(k<2.5){ vec4 cl=texture2D(tClim,uv); cc=g*mix(vec3(.74,.86,.70),vec3(1.22,1.10,.78),r)*aCol.g; cc=mix(cc,vec3(.62,.36,.10)*aCol.g*.9,step(.93,r2)*.55); cc=mix(cc,uSnow,smoothstep(.27,.14,cl.x)*.75*smoothstep(.75,1.15,aCol.g)); vec4 mk=texture2D(tHot,uv); float kk=floor(mk.b*16.+.5); if(kk==1.) cc=mix(cc,vec3(.05,.04,.035),mk.g); else if(kk==4.||kk==6.) cc=mix(cc,vec3(lum(cc))*vec3(1.2,1.,.7),mk.g*.7); }
      else if(k<3.5) cc=(r<.18?vec3(.80,.70,.52):r<.34?vec3(.60,.27,.15):r<.48?vec3(.80,.57,.22):r<.62?vec3(.33,.42,.40):r<.78?vec3(.52,.40,.28):r<.9?vec3(.88,.81,.68):civ(cs(max(iE.x,0.),1.).x))*aCol.g;
      else if(k<4.5) cc=mix(vec3(.78,.55,.40),vec3(.40,.25,.17),r2)*aCol.g;
      else if(k<5.5) cc=(r<.45?vec3(.88,.84,.74):r<.7?vec3(.46,.30,.18):r<.85?vec3(.25,.19,.15):vec3(.72,.56,.36))*aCol.g;
      else cc=(r<.3?vec3(.93,.90,.82):r<.55?vec3(.90,.68,.20):r<.75?vec3(.80,.30,.20):r<.9?vec3(.62,.46,.76):vec3(.95,.62,.60))*aCol.g; }
    vCol=cc; vN=aN.x*aN.x+aN.y*aN.y+aN.z*aN.z>.1?normalize(e*(aN.x*cr+aN.z*sr)+n*(-aN.x*sr+aN.z*cr)+up*aN.y):vec3(0.); vL=q; vA=aPt.y; vPw=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const propF = `varying vec3 vCol,vPw,vUp,vN,vL; varying float vA; void main(){ vec3 N=normalize(cross(dFdx(vPw),dFdy(vPw))),V=normalize(uCam-vPw); if(dot(N,V)<0.) N=-N; float sm=step(.1,dot(vN,vN)); vec4 t=texture(tN,vPw*420.); vec3 a=vCol; if(sm>.5){ N=normalize(N*.38+vN*.62+(t.rgb-.5)*.9); a*=.66+.68*t.a; } else a*=.9+.2*t.a; N=normalize(N+vUp*.18);
    vec3 c=lit(a,N,vUp,cloudSh(vUp),.92); c+=a*uSunCol*sm*.10*pow(max(dot(-V,uSun),0.),2.)*dayAt(vUp); gl_FragColor=fin(c,1.); }`;
  // a worn path, or a furrow of turned earth: a soft strip along seg()
  const pathV = `attribute vec2 aQ; varying vec3 vPw,vUp; varying vec3 vK; ${"EAST_"} ${"CITY_"} ${"NEARV_"}
  void main(){ vec3 up=normalize(iP); vPw=iP; vUp=up; vK=vec3(0.); float on=inDet(up)*cityOn(); if(on<.02||behind(up)){ ${HIDE}; return; } vec3 f; vec3 c=seg(aQ.x,f); vUp=normalize(c); vec3 sd=normalize(cross(vUp,f)); vec3 p=c+sd*aQ.y*iD.x+vUp*.0009; vK=vec3(aQ.y,on,iD.z); vPw=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const pathF = `varying vec3 vPw,vUp; varying vec3 vK; uniform vec3 uSand; void main(){ vec4 n=texture(tN,vPw*170.), n2=texture(tN,vPw*620.); float a=smoothstep(1.,.45,abs(vK.x)+(n.a-.5)*1.1)*vK.y; vec3 c=mix(vec3(.40,.28,.17),uSand,.30)*(.72+.35*n2.a+.25*smoothstep(.5,.1,abs(abs(vK.x)-.35))); c=lit(c,normalize(vUp-(n2.rgb-.5)*.4),vUp,cloudSh(vUp),1.); gl_FragColor=fin(c,a*.8*uLife); }`;
  const haze2V = `attribute vec2 aQ; attribute vec4 iS; varying vec2 vQ; varying vec4 vC; ${"EAST_"} ${"CITY_"} ${"NEARV_"}
  void main(){ vQ=aQ; vC=vec4(0.); vec3 up=normalize(iP); float on=inDet(up)*cityOn(); if(on<.02||behind(up)||cs(iE.x,1.).z>.6){ ${HIDE}; return; } float q=fract(uTime*(.09+.05*iS.y)+iS.x), k=iS.x; vec3 e=east(up),n=cross(up,e); vec3 p=iP+up*(q*.0125)+(e*.8+n*.3)*q*q*.0075+e*sin(k*40.+q*5.)*.0004; float s=.0004+.0021*q; vec3 V=normalize(uCam-p),r=normalize(cross(V,up)),u=cross(r,V); p+=(r*aQ.x-u*aQ.y)*s; vC=vec4(vec3(.62,.58,.53)*(.12+dayAt(up)*lum(uSunCol)*.42),smoothstep(0.,.1,q)*(1.-q)*.42*on*uLife); vQ+=k*3.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); vQ=vec2(aQ); }`;
  const haze2F = `varying vec2 vQ; varying vec4 vC; void main(){ float r=length(vQ); if(r>1.) discard; float a=smoothstep(1.,.1,r)*vC.a; gl_FragColor=vec4((uDirect>.5?tone(vC.rgb):vC.rgb)*a,a); }`;

  const routeV = `attribute vec3 aT; attribute vec4 aR; uniform float uSlot[${SLOTS}]; uniform float uWeb; varying vec4 vR; varying vec3 vUp; varying float vK; void main(){ int s=int(aR.x+.5); float on=uSlot[s]; vec3 up=normalize(position+1e-6); vR=vec4(0.); vUp=up; vK=0.; float lift=sin(aR.y*3.14159)*aR.w*uWeb*.34; vec3 p=position+up*lift; if(on<.01){ ${HIDE}; return; } vec3 V=normalize(uCam-p), sd=normalize(cross(aT,V)); float w=uPix*length(uCam-p)*mix(1.25,1.7,uWeb); p+=sd*aR.z*w; vR=vec4(aR.y,aR.z,on,aR.w); vK=h11(aR.x+3.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const routeF = `varying vec4 vR; varying vec3 vUp; varying float vK; uniform float uWeb; void main(){ float len=max(vR.w,.03); float dash=smoothstep(.42,.3,abs(fract(vR.x*len*90.)-.5)); float night=max(1.-smoothstep(-.1,.2,dot(vUp,uSun)),uDark); float e=1.-abs(vR.y); 
    float run=pow(fract(vR.x-uTime*(.05+.05*vK)/len*.35-vK),14.)+pow(fract(1.-vR.x-uTime*.045/len*.35-vK*2.),14.); vec3 old=vec3(1.,.9,.68)*(.42*dash*(.25+.75*dayAt(vUp))); vec3 nw=mix(vec3(1.,.72,.34),uAccent,.5)*(.10+.42*night+run*2.2); vec3 c=mix(old,nw,uWeb); float a=mix(dash*.42,.35+run*.6,uWeb)*e*vR.z*uLife*(1.-uMode.z*.7); gl_FragColor=vec4(c*a,a*(1.-uWeb)*.6); }`;

  const vehV = `attribute vec3 aCol; attribute vec2 aPt; attribute vec3 iP,iF; attribute vec2 iK; varying vec3 vCol,vPw,vUp; varying float vA; uniform float uVeh; void main(){ vec3 up=normalize(iP+1e-6); vCol=aCol; vUp=up; vA=aPt.y; vPw=iP; if(iK.y<.01||abs(aPt.x-iK.x)>.1||behind(up)){ ${HIDE}; return; } vec3 f=normalize(iF-up*dot(iF,up)), r=cross(up,f); float s=uVeh*iK.y; float bob=iK.x<.5?sin(uTime*1.7+iP.x*90.)*.06:0.; vec3 q=position; q.x+=q.y*bob; vec3 p=iP+(r*q.x+up*q.y+f*q.z)*s; vPw=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const vehF = `varying vec3 vCol,vPw,vUp; varying float vA; void main(){ vec3 N=normalize(cross(dFdx(vPw),dFdy(vPw))),V=normalize(uCam-vPw); if(dot(N,V)<0.) N=-N; vec3 c=lit(vCol,normalize(N+vUp*.3),vUp,1.,1.); float night=1.-smoothstep(-.1,.16,dot(vUp,uSun)); c+=vec3(1.6,.8,.25)*night*.35*step(.99,vA); gl_FragColor=fin(c,vA*uLife); }`;

  const satV = `attribute vec4 aX; attribute vec3 aY; varying float vA; uniform float uSat; void main(){ vec3 ax=normalize(aX.xyz), u=normalize(cross(ax,vec3(.31,.2,.93))), v=cross(ax,u); float a=aX.w+uTime*aY.y-aY.z*.55*sign(aY.y); vec3 p=(u*cos(a)+v*sin(a))*aY.x; float id=fract(aX.w*7.31); vA=pow(max(1.-aY.z,0.),2.2)*step(id,uSat); gl_Position=id>uSat?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const satF = `varying float vA; void main(){ vec3 c=mix(uAccent,vec3(1.),.45)*(vA*1.1+pow(vA,12.)*2.)*(1.-uNear*.6); gl_FragColor=fin(c,1.); }`;

  // pulse slots. PC: direction, type. PT: progress, scale, seed, on.
  const PU = `uniform vec4 uPC[${NP}],uPT[${NP}]; uniform vec3 uPK[${NP}];`;
  const patchV = `attribute vec2 aQ; attribute float iS; varying vec3 vK,vPw; varying vec4 vT; varying vec2 vQ; varying float vF; ${PU} ${EAST}
  void main(){ int s=int(iS+.5); vec4 c=uPC[s]; vT=vec4(uPT[s].xyz,c.w); vQ=aQ; vK=uPK[s]; vPw=c.xyz; vF=0.; if(uPT[s].w<.01){ ${HIDE}; return; } vec3 up=c.xyz,e=east(up),n=cross(up,e); float R=.24*vT.y; vec3 p=normalize(up+(e*aQ.x*cos(aQ.y)+n*aQ.x*sin(aQ.y))*R)*1.012; vPw=p; vF=smoothstep(.05,.3,dot(normalize(p),normalize(uCam-p)))*uPT[s].w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const patchF = `varying vec3 vK,vPw; varying vec4 vT; varying vec2 vQ; varying float vF;
  float rg(float x,float w){ float d=(vQ.x-x)/w; return exp(-d*d); }
  void main(){ float r=vQ.x,a=vQ.y,t=vT.x,ty=floor(vT.w+.5); float e=1.-pow(1.-t,3.),fd=(1.-t)*(1.-t),in0=smoothstep(0.,.06,t); vec3 up=normalize(vPw); float n=texture(tN,up*9.+vT.z).a,n2=texture(tN,up*26.+vec3(uTime*.04)+vT.z).a; vec3 k=vK; float i=0.,al=0.; vec3 hot=vec3(3.,1.3,.3);
    if(ty==20.){ float w=max(.05,uPix*length(uCam-vPw)*3./(.24*vT.y)); i=rg(.74+.04*sin(uTime*2.2),w)*1.1+rg(.93,w*.6)*.5*step(.5,fract(a*3.8197+uTime*.05)); }
    else if(ty==2.||ty==3.){ i=rg(e*.7,.05)*fd*(.4+n2)+smoothstep(.55,.0,r+(n-.5)*.7)*smoothstep(.5,.66,n2)*2.*fd; if(ty==3.) i+=rg(e*.95,.02)*fd*1.5; k=mix(k,hot,.3*n2); al=smoothstep(.6,.1,r+(n-.5)*.6)*.4*fd; }
    else if(ty==17.){ i=smoothstep(.3,.0,r)*pow(1.-fract(t*6.),3.)*(1.-t)*.14; al=smoothstep(.4,.05,r+(n-.5)*.5)*.4*(1.-t)*in0; k=mix(k,hot,.35); }
    else if(ty==5.){ float s=smoothstep(e*1.05,e*.6,r+(n-.5)*.8); i=s*(.035+.05*n2)*(1.-t)*in0; al=s*(.28+.3*smoothstep(.35,.7,n2))*(1.-t)*in0; k=vec3(.62,.60,.34); }
    else if(ty==6.){ float s=smoothstep(.95,.3,r+(n-.5)*.6)*sin(t*3.14); i=s*(.035+.04*n2); al=s*.11; k=vec3(.80,.62,.36); }
    else if(ty==7.||ty==13.){ i=pow(sat(.5+.5*cos(a*12.+vT.z*9.)),14.)*smoothstep(e,e*.2,r)*smoothstep(.0,.15,r)*fd*.9+rg(e*.8,.02)*fd; }
    else if(ty==8.||ty==11.){ for(int q=0;q<3;q++){ float tt=fract(t*2.+float(q)/3.); i+=rg(tt,.022)*(1.-tt)*(1.-tt)*.55; } i*=(1.-t)*in0; i+=exp(-r*r*22.)*(1.-t)*1.4; }
    else if(ty==10.){ float sd=sign(cos(a)); i=(rg(e*.7,.03)*step(.12,abs(cos(a)))+smoothstep(.03,.0,abs(cos(a)*r))*smoothstep(e,.0,r))*fd; k=sd>0.?k:k.zyx; }
    else if(ty==12.){ float x=1.-e; i=rg(x*.95,.03)*(1.-t)*.7*in0; al=smoothstep(1.,.2,r+(n-.5)*.6)*.5*sin(t*3.14); }
    else if(ty==14.){ i=rg(e*.95,.03+.05*t)*fd*fd*.7+smoothstep(.30,.0,r+(n-.5)*.5)*smoothstep(.40,.6,n2)*5.*(1.-t)+exp(-r*r*90.)*5.*(1.-t); k=mix(k,hot,.6); al=smoothstep(.8,.1,r+(n-.5)*.7)*.75*(1.-t)*in0; }
    else if(ty==9.||ty==15.){ i=rg(e*.8,.018)*step(.35,fract(a*2.8648))*fd+rg(e*.5,.012)*fd*.6; }
    else { i=rg(e*.85,.02+.02*t)*fd+rg(e*.55,.015)*fd*.5+exp(-r*r*40.)*fd; }
    vec3 c=k*k*i*1.4*vF; gl_FragColor=fin(c,al*vF); }`;
  const puffV = `uniform float uFar; attribute vec2 aQ; attribute vec4 iH; varying vec2 vQ; varying vec4 vC; ${PU} ${EAST}
  void main(){ int s=int(iH.x+.5); vec4 c=uPC[s],T=uPT[s]; float ty=floor(c.w+.5),t=T.x; vQ=aQ; vC=vec4(0.); bool clash=ty==17., big=ty==14., war=ty==2.||ty==3., gold=ty==8.||ty==11.||ty==0., col=ty==12., pl=ty==5.; if(T.w<.01||!(big||war||gold||col||pl||clash)||iH.w>T.y*.55+.45){ ${HIDE}; return; }
    vec3 up=c.xyz,e=east(up),n=cross(up,e); float an=iH.y*6.283,k=iH.z; vec3 o=e*cos(an)+n*sin(an); float sz,y,x; vec3 cl; float a; float sc=T.y*(clash?1.+1.1*uFar:1.);
    if(big){ float ph=t*2.6-iH.w*.9; float l=sat(ph); y=.02+(1.-pow(1.-l,2.))*(.24+.05*k); x=.006+.02*k*l+smoothstep(.62,1.,l)*(.04+.2*sat(ph-.7))*(.3+k); sz=.016+.05*l+.02*k; float ht=smoothstep(.45,.0,l); cl=mix(mix(vec3(.13,.11,.10),vec3(.50,.45,.41),k*.8+.1),vec3(3.,.8,.12),ht*ht*(.5+.5*k)); a=step(0.,ph)*.85*smoothstep(1.,.72,t); if(k>.86){ float q=fract(t*5.+iH.y); y=.02+.2*q-.24*q*q; x=q*.13*iH.w; sz=.004; cl=vec3(4.,1.5,.3); a=smoothstep(.8,.5,t); } }
    else if(clash){ if(k>.72){ float q=fract(t*7.+iH.y*3.+iH.w*2.); x=.036*sqrt(fract(k*31.)); y=.006+.012*iH.w; sz=.0052*(1.-q); cl=vec3(3.0,1.9,.8); a=step(q,.35)*(1.-t); } else { float q=sat(t*1.5-iH.w*.45); x=.008+.034*sqrt(k)*(.5+q); y=.005+.034*q*(.4+k); sz=.006+.013*q; cl=mix(vec3(.62,.52,.40),vec3(.30,.26,.24),k); a=smoothstep(0.,.12,q)*(1.-q)*.55; } }
    else if(war){ float q=fract(t*1.4+iH.w); y=q*.07; x=.07*sqrt(k); sz=k>.55?.0035:.010+.022*q; cl=k>.55?vec3(3.4,1.1,.2):vec3(.07,.055,.05); a=(1.-q)*(1.-t)*(k>.55?1.:.5); }
    else if(col){ float q=1.-pow(1.-t,2.); y=.012+.02*k*sin(t*3.14); x=.02+q*.15*(.5+.5*k); sz=.02+.03*q; cl=vec3(.3,.27,.25); a=.42*(1.-t); }
    else if(pl){ float q=fract(t*1.5+iH.w); y=.008+.02*q; x=.11*sqrt(k)*sat(t*4.); sz=.0102+.008*k; cl=vec3(.40,.39,.24); a=sin(q*3.14)*(1.-t)*.32; }
    else { float q=fract(t*2.+iH.w); y=.01+q*.2*(.4+k); x=.05*k*(1.+q); sz=.0032; cl=vec3(2.6,1.7,.5); a=sin(q*3.14)*(1.-t); }
    vec3 p=up*(1.+y*sc)+o*x*sc; if(big&&k<=.86) p+=(e*.8+n*.35)*sc*(y*y*1.6+sat(t*2.6-iH.w*.9-.6)*.16); vec3 V=normalize(uCam-p),r=normalize(cross(vec3(0.,1.,0.),V)),u=cross(V,r); p+=(r*aQ.x+u*aQ.y)*sz*sc; vC=vec4(cl,a*T.w); if(sz>.0099&&lum(cl)<.8) vC.rgb*=.25+1.2*dayAt(up)*lum(uSunCol)*(.5+.5*dot(normalize(o+up*.5),uSun)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const puffF = `varying vec2 vQ; varying vec4 vC; void main(){ float r=length(vQ); if(r>1.) discard; float n=texture(tN,vec3(vQ*.13+vC.rg,vC.b+vC.a*.1)).a; float a=smoothstep(1.,.25,r+(n-.5)*.7)*vC.a; float em=step(1.2,max(vC.r,vC.g)); vec3 c=vC.rgb*(.65+.36*vQ.y*(1.-em)+.4*n); gl_FragColor=vec4((uDirect>.5?tone(c):c)*a,a*(1.-em*.85)); }`;
  const beamV = `attribute vec2 aQ; attribute float iS; varying vec2 vQ; varying vec3 vK; varying vec2 vT; ${PU}
  void main(){ int s=int(iS+.5); vec4 c=uPC[s],T=uPT[s]; float ty=floor(c.w+.5); float w=ty==8.?.034:ty==11.?.05:ty==0.?.03:(ty==7.||ty==13.)?.014:0.; vQ=aQ; vK=uPK[s]; vT=vec2(T.x,T.w); if(T.w<.01||w<.001){ ${HIDE}; return; } float H=(ty==8.?1.05:ty==13.?.6:ty==11.?.42:.34)*T.y; vec3 up=c.xyz,V=normalize(uCam-up); vec3 ax=normalize(up+vec3(0.,.62*(1.-up.y*up.y),0.)),sd=normalize(cross(ax,V)); float g=1.-pow(1.-sat(T.x*4.),3.); vec3 p=up*1.004+ax*aQ.y*H*g+sd*aQ.x*w*T.y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const beamF = `varying vec2 vQ; varying vec3 vK; varying vec2 vT; void main(){ float x=abs(vQ.x),y=vQ.y; float n=texture(tN,vec3(vQ.x*.3,y*.5-uTime*.05,vT.y)).a; float i=(exp(-x*x*70.)*1.7+exp(-x*x*7.)*.38*(.6+.8*n))*(1.-smoothstep(.0,1.,x))*pow(max(1.-y,0.),1.4)*(1.-vT.x)*smoothstep(0.,.05,vT.x)*vT.y; vec3 c=mix(vK*vK,vec3(1.),exp(-x*x*120.)*.6)*i*1.6; gl_FragColor=fin(c,1.); }`;
  const cometV = `attribute vec2 aQ; varying vec2 vQ; uniform vec3 uCo,uCd; uniform float uCa; void main(){ vQ=aQ; vec3 V=normalize(uCam-uCo),s=normalize(cross(uCd,V)); vec3 p=uCo+uCd*(aQ.y*2.3-.12)+s*aQ.x*.26; gl_Position=uCa<.005?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const cometF = `varying vec2 vQ; uniform float uCa; void main(){ float y=vQ.y-.052,x=vQ.x; float t=max(y,0.); float w=.05+t*.75; float n=texture(tN,vec3(x/w*.125,t*.7-uTime*.05,.3)).a; float edge=smoothstep(1.,.8,abs(x))*smoothstep(.95,.7,t); float tail=exp(-x*x/(w*w)*3.)*exp(-t*3.)*step(0.,y)*(.35+1.1*n); float tail2=exp(-pow((x-.3*t)/(.03+t*.16),2.))*exp(-t*2.2)*step(0.,y)*.7; vec2 q=vec2(x*.26,y*2.3); float hd=exp(-dot(q,q)*2600.)*5.+exp(-dot(q,q)*240.)*.9; vec3 c=((mix(uAccent*uAccent,vec3(.8,.92,1.),.55)*tail*1.5+uAtm*tail2*1.1)*edge+vec3(1.,.97,.9)*hd)*uCa; gl_FragColor=fin(c,1.); }`;
  const dustV = `attribute vec4 aD; varying vec4 vC; uniform float uForm,uEmber,uDpr; void main(){ float k=aD.x,s=aD.y; vec3 p; float a,sz; vC=vec4(0.); gl_PointSize=1.;
    if(uForm<1.){ float t=sat(uForm*2.3-aD.w*.55); float e=t*t*(3.-2.*t); float R=mix(1.6+k*3.4,.12,e), th=s*6.283+(5.5/(.55+R))*(uForm*5.+.4)+k*3.; float hh=(aD.z-.5)*mix(.55,.1,e)*R; vec3 disc=vec3(cos(th)*R,hh+sin(th)*R*.24,sin(th)*R); vec3 ball=normalize(vec3(aD.z-.5,s-.5,k-.5))*mix(.75,1.,uForm); p=mix(disc,ball,smoothstep(.72,1.,t)); a=(1.-smoothstep(.9,1.,t))*smoothstep(0.,.05,uForm+.02)*.55; sz=1.4+k*k*4.; vec3 hot=mix(vec3(.9,.62,.38),vec3(2.6,.8,.15),smoothstep(.3,.95,t)); vC=vec4(hot*(.9+e*1.6),a); }
    else { float q=fract(uTime*(.03+.05*k)+s); float la=(aD.z-.5)*2.6, lo=aD.w*6.283+q*.6; vec3 u=vec3(cos(la)*cos(lo),sin(la),cos(la)*sin(lo)); p=u*(1.01+q*.16*(.4+k)); a=sin(q*3.14)*uEmber*step(k,.14); if(a<.004||behind(u)){ ${HIDE}; return; } sz=2.2; vC=vec4(vec3(3.2,.8,.12)*(.6+.4*sin(uTime*7.+s*80.)),a); }
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_PointSize=sz*uDpr*clamp(3.4/max(gl_Position.w,.3),.5,2.6); }`;
  const dustF = `varying vec4 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=fin(vC.rgb*vC.a*smoothstep(1.,.1,r),1.); }`;

  const ARMY = `uniform sampler2D tArmy; uniform float uFar; vec4 at(float c,float a){ return texture2D(tArmy,vec2((c+.5)/${AW}.,(a+.5)/${NA}.)); }`;
  // aPt: 0 foot, 1 vehicle, 2 sail ship, 3 steam ship, 4 banner. iU: army, row, column offset, seed
  const unitV = `attribute vec3 aCol; attribute vec2 aPt; attribute vec4 iU; varying vec3 vCol,vPw,vUp; varying float vA; uniform float uShadow; ${ARMY}
  void main(){ vec4 m=at(24.,iU.x), m2=at(25.,iU.x); vCol=aCol; vUp=vec3(0.,1.,0.); vPw=vec3(0.); vA=1.; float ship=step(.5,at(16.+iU.y,iU.x).w), pt=aPt.x, mod=step(.78,m2.x), steam=step(.6,m2.x), row=iU.y, ban=step(3.5,pt);
    bool ok=m.w>.01&&(ban>.5?(row<.5&&abs(iU.z)<.01):(ship>.5?(pt==2.+steam&&row<=m.y*.5+.2&&(abs(iU.z)<.01||m.y>2.5)&&mod2(iU)):(pt==mod&&row<=1.+m.y*1.25&&!(row<.5&&abs(iU.z)<.01))));
    if(!ok){ ${HIDE}; return; } vec3 P=at(16.+row,iU.x).xyz, Q=at(17.+row,iU.x).xyz; vec3 up=normalize(P); if(behind(up)){ ${HIDE}; return; } vUp=up; vec3 f=P-Q; f-=up*dot(f,up); f=length(f)>1e-6?normalize(f):normalize(cross(up,vec3(0.,1.,.01))); vec3 r=cross(up,f);
    float K=(1.+1.5*uFar)*m.w, s=(ship>.5?.0100:mix(.0062,.0085,mod))*K; if(ban>.5) s=.030*(1.+1.35*uFar)*m.w; vec3 q=position; if(ban>.5){ q.z-=aPt.y*.05*sin(uTime*5.+q.z*9.+iU.x); q.x+=aPt.y*.07*sin(uTime*6.+q.z*7.+iU.x); q.y+=ship*.12; } else if(ship<.5){ q.y+=(1.-mod)*max(0.,sin(uTime*9.+iU.w*40.+row))*.16*m2.y; } else q.x+=q.y*.05*sin(uTime*1.5+iU.w*20.);
    float side=iU.z*(ship>.5?.018:mix(.0062,.0095,mod))*K+(ban>.5?0.:(iU.w-.5)*.0012); vec3 p=P+r*side+(r*q.x+up*q.y+f*q.z)*s; if(uShadow>.5){ float g=max(dot(up,uSun),.16); vec3 t=uSun-up*dot(up,uSun); float tl=length(t); p=P+r*side+(r*q.x+f*q.z)*s-t/max(tl,1e-3)*(q.y*s*min(tl/g,3.))+up*.001; }
    if(ban>.5){ vec3 sr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), su=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]), vv=normalize(uCam-P); float top=smoothstep(.45,.9,dot(up,vv)); vec3 pu=normalize(mix(up,su+up*.7,top)), pr=normalize(cross(pu,vv)); if(uShadow<.5) p=P+up*.004+(pu*q.y-pr*q.z+vv*q.x)*s; }
    vec3 cv=civ(m.x); vCol=aCol.r<0.?cv*(1.05+.25*aPt.y*sin(position.z*9.+uTime*5.)):aCol; vPw=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`.replace("&&mod2(iU)","").replace("mod=step(.78,m2.x)","mod=step(.78,m2.x)*(1.-ship)");
  const unitF = `varying vec3 vCol,vPw,vUp; varying float vA; void main(){ vec3 N=normalize(cross(dFdx(vPw),dFdy(vPw))),V=normalize(uCam-vPw); if(dot(N,V)<0.) N=-N; vec3 c=lit(vCol,normalize(N+vUp*.35),vUp,1.,1.); float night=max(1.-smoothstep(-.1,.16,dot(vUp,uSun)),uDark*.8); c+=vCol*(.10+.5*night); gl_FragColor=fin(c,1.); }`;
  const trailV = `attribute vec2 aQ; attribute float iS; varying vec3 vT,vCv,vUp; ${ARMY} void main(){ vec4 m=at(24.,iS); vT=vec3(0.); vCv=civ(m.x); float c=floor(aQ.x*15.+.5); vec3 P=at(c,iS).xyz, A=at(max(c-1.,0.),iS).xyz, B=at(min(c+1.,15.),iS).xyz; vUp=normalize(P+1e-6); vec3 t=B-A; if(m.w<.01||length(t)<1e-6){ ${HIDE}; return; } vec3 s=normalize(cross(t,normalize(uCam-P))); float w=uPix*length(uCam-P)*mix(1.6,2.3,uFar); P+=s*aQ.y*w; vT=vec3(aQ,m.w); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`;
  const trailF = `varying vec3 vT,vCv,vUp; void main(){ float d=smoothstep(.5,.36,abs(fract(vT.x*15.-uTime*.5)-.5)); float a=d*smoothstep(0.,.5,vT.x)*smoothstep(1.,.6,abs(vT.y))*vT.z*.9; vec3 c=mix(vCv,vec3(1.,.9,.7),.25)*(.7+.5*dayAt(vUp)); gl_FragColor=fin(c,a); }`;
  // standing smoke and fire. kinds: 0 front, 1 burning city, 2 chimney, 3 campfire
  const emitV = `attribute vec2 aQ; attribute vec4 iH; varying vec2 vQ; varying vec4 vC; uniform sampler2D tEmit; uniform float uFar; ${EAST}
  void main(){ vQ=aQ; vC=vec4(0.); vec4 a=texture2D(tEmit,vec2((iH.x+.5)/${NE}.,.25)), b=texture2D(tEmit,vec2((iH.x+.5)/${NE}.,.75)); float on=b.x, kd=a.w, k=iH.y; if(on<.01){ ${HIDE}; return; } vec3 up=normalize(a.xyz); if(behind(up)){ ${HIDE}; return; } vec3 e=east(up),n=cross(up,e);
    bool fl=iH.w<(kd==1.?.45:kd==2.?-1.:.34); if((kd==0.&&iH.w>.8)||(kd==2.&&iH.w>.55)||(kd==3.&&iH.w>.9)){ ${HIDE}; return; }
    float K=(1.+uFar*(kd==3.?2.4:1.1))*b.z, q=fract(uTime*(fl?1.1+k*.8:kd==2.?.16:.2+k*.1)+iH.z), an=k*39.; float sp=kd==1.?.020:kd==0.?.013:.002, y,sz,al; vec3 c; 
    if(fl){ y=(kd==1.?.022:.009)*q; sz=(kd==1.?.0062:.0030)*(1.-q*.75); c=mix(vec3(2.6,1.2,.28),vec3(1.7,.26,.03),q); al=(1.-q)*.8; }
    else { y=(kd==2.?.021:.007)+(kd==1.?.105:kd==0.?.05:kd==2.?.04:.04)*q; sz=(kd==1.?.009+.026*q:kd==0.?.006+.015*q:.0028+.0085*q); c=kd==1.?mix(vec3(.10,.08,.07),vec3(.32,.29,.27),q):kd==0.?vec3(.26,.23,.21):vec3(.66,.63,.60); al=smoothstep(0.,.12,q)*(1.-q)*(kd==1.?.72:kd==0.?.34:.36); }
    vec3 p=a.xyz+(e*cos(an)+n*sin(an))*sp*sqrt(iH.z)*K+up*y*K+(e*.9+n*.2)*(fl?0.:q*q*.045)*K; vec3 V=normalize(uCam-p),r=normalize(cross(vec3(0.,1.,0.),V)),u=cross(V,r); p+=(r*aQ.x+u*aQ.y)*sz*K; if(!fl) c*=.22+1.3*dayAt(up)*lum(uSunCol)*.6; vC=vec4(c,al*on*uLife*(1.-uMode.z*.8)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;

  // the first camp: hide tents round a fire, people, a drying rack, a boat. aPt.x: 0 still, 1 walks round the fire, 2 sways
  const campV = `attribute vec3 aCol,iC; attribute vec2 aPt; attribute float iS; varying vec3 vCol,vPw,vUp; varying float vA; uniform float uShadow,uCity; ${EAST} ${CITY}
  void main(){ float si=floor(iS); vec4 s=cs(si,0.), s1=cs(si,1.); vUp=normalize(iC+1e-6); vPw=vec3(0.); vCol=aCol; vA=0.; float on=smoothstep(.01,.05,s.x)*(1.-smoothstep(.15,.25,s.x))*smoothstep(.8,1.,uLife); if(on<.02||behind(vUp)){ ${HIDE}; return; }
    vec3 q=position; if(aPt.x>.5&&aPt.x<1.5){ float a=uTime*(.10+.05*aPt.y)*sign(aPt.y-.5)+aPt.y*40.; float c=cos(a),z=sin(a); q.xz=mat2(c,z,-z,c)*q.xz; q.y+=abs(sin(uTime*5.+aPt.y*30.))*.012; } else if(aPt.x>1.5) q.xz+=vec2(.05,.03)*q.y*sin(uTime*1.7+aPt.y*9.);
    float K=.0215*(1.+.6*uCity)*on, an=fract(iS)*7.; vec3 e=east(vUp),n=cross(vUp,e),b=iC+(e*(q.x*cos(an)-q.z*sin(an))+n*(q.x*sin(an)+q.z*cos(an)))*K, p=b+vUp*(q.y*K+.0002); if(uShadow>.5){ float g=max(dot(vUp,uSun),.16); vec3 t=uSun-vUp*dot(vUp,uSun); float tl=length(t); p=b-t/max(tl,1e-3)*(q.y*K*min(tl/g,2.6))+vUp*.0009; }
    if(aCol.r<0.) vCol=civ(s1.x)*.72+.03; vA=length(q.xz); vPw=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const campF = `varying vec3 vCol,vPw,vUp; varying float vA; void main(){ vec3 N=normalize(cross(dFdx(vPw),dFdy(vPw))),V=normalize(uCam-vPw); if(dot(N,V)<0.) N=-N; vec3 c=lit(vCol,normalize(N+vUp*.2),vUp,1.,1.); float night=max(1.-smoothstep(-.1,.3,dot(vUp,uSun)),uDark*.8); c+=vCol*vec3(2.2,.9,.28)*exp(-vA*vA*2.2)*(.22+1.3*night)*(.85+.15*sin(uTime*9.+vA*3.)); gl_FragColor=fin(c,1.); }`;
  const flagV = `attribute vec3 aCol,iC; attribute vec2 aPt; attribute float iS; varying vec3 vCol,vPw,vUp; varying float vA; uniform float uPlayer,uFar; ${EAST} ${CITY}
  void main(){ vec4 s=cs(iS,0.), s1=cs(iS,1.); vUp=normalize(iC+1e-6); vPw=vec3(0.); vCol=aCol; vA=1.; if(s.x<.01||abs(s1.x-uPlayer)>.1||behind(vUp)){ ${HIDE}; return; } vec3 q=position; q.x+=aPt.y*.07*sin(uTime*3.2+q.z*7.+iS); q.y+=aPt.y*.03*sin(uTime*2.6+q.z*6.);
    float S=(.017+.012*s.x)*(1.+1.25*uFar)*uLife; vec3 P=iC+east(vUp)*.0065+vUp*(.002+.010*smoothstep(.2,.5,s.x)); vec3 su=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]), vv=normalize(uCam-P); float top=smoothstep(.45,.9,dot(vUp,vv)); vec3 pu=normalize(mix(vUp,su+vUp*.7,top)), pr=normalize(cross(pu,vv)), p=P+(pu*q.y-pr*q.z+vv*q.x)*S;
    if(aCol.r<0.) vCol=mix(civ(s1.x)*1.15,vec3(1.,.74,.3),step(.93,aPt.y)); vPw=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  // places one could found a people: a brass medallion on a stem, and a slow ring on the ground
  const siteV = `attribute vec2 aQ; attribute vec4 iP; attribute float iS; varying vec3 vQ; varying float vD; void main(){ vec3 up=normalize(iP.xyz+1e-6); vQ=vec3(aQ,iS); vD=dayAt(up); if(iP.w<.01||behind(up)){ gl_Position=vec4(2.,2.,2.,1.); return; } float s=uPix*length(uCam-iP.xyz)*17.*iP.w*(1.+.22*iS); vec4 c=viewMatrix*vec4(iP.xyz+up*.004,1.); c.xy+=vec2(aQ.x*1.25,aQ.y*1.9+1.55+.08*sin(uTime*1.8+iP.x*9.))*s; c.z+=.03; gl_Position=projectionMatrix*c; }`;
  const siteF = `varying vec3 vQ; varying float vD; void main(){ vec2 p=vec2(vQ.x*1.25,vQ.y*1.9-.65); float r=length(p), aa=fwidth(r)*1.2; float disc=smoothstep(1.,1.-aa,r); float stem=smoothstep(.09+aa,.09,abs(p.x))*step(p.y,-.9)*smoothstep(-2.4,-2.2,p.y); float rim=disc*smoothstep(.80-aa,.80,r);
    vec3 brass=mix(vec3(.42,.24,.08),vec3(1.25,.86,.36),sat(.5+.5*p.y+.35*sin(p.x*3.+1.))); vec3 face=mix(vec3(.13,.075,.04),vec3(.95,.62,.22),vQ.z*.85); vec3 c=mix(face,brass,rim); vec2 q=p-vec2(0.,-.08); float tent=step(-.42,q.y)*smoothstep(aa,0.,abs(q.x)-(.46-q.y)*.62)*step(q.y,.46), door=smoothstep(aa,0.,abs(q.x)-(.02-q.y)*.34)*step(-.42,q.y); vec3 ink=mix(vec3(1.2,.92,.52),vec3(.16,.08,.03),vQ.z); c=mix(c,ink,tent*(1.-door)*disc); c=mix(c,brass,stem*(1.-disc)); float a=max(disc,stem); float sh=exp(-max(r-1.,0.)*5.)*(.25+.5*vQ.z)*(1.-a); gl_FragColor=vec4((uDirect>.5?tone(c):c)*a+vec3(1.,.6,.2)*sh*.35,a+sh*.15); }`;
  const siteRV = `attribute vec2 aQ; attribute vec4 iP; attribute float iS; varying vec3 vQ; ${EAST} void main(){ vec3 up=normalize(iP.xyz+1e-6); vQ=vec3(aQ,iS); if(iP.w<.01||behind(up)){ gl_Position=vec4(2.,2.,2.,1.); return; } vec3 e=east(up),n=cross(up,e); float R=max(.034,uPix*length(uCam-iP.xyz)*17.)*iP.w; gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+(e*aQ.x+n*aQ.y)*R+up*.006,1.); }`;
  const siteRF = `varying vec3 vQ; void main(){ float r=length(vQ.xy), t=fract(uTime*.28); float i=exp(-pow((r-.62)/.035,2.))*(.55+.8*vQ.z)+exp(-pow((r-.3-.65*t)/.05,2.))*(1.-t)*.6+exp(-r*r*7.)*(.16+.3*vQ.z); i*=smoothstep(1.,.9,r); gl_FragColor=fin(vec3(1.5,.95,.4)*i,1.); }`;
  // a planned move, drawn as a brushed arrow over the land. uArF from + appear, uArT to + body length, uArC colour
  const arrowV = `attribute vec2 aQ; attribute float iS; uniform vec4 uArF[8],uArT[8],uArC[8]; varying vec4 vQ; varying vec3 vK,vP2; void main(){ int k=int(iS+.5); vec4 F=uArF[k],T=uArT[k]; vQ=vec4(0.); vK=uArC[k].rgb; vP2=vec3(0.); if(F.w<.01){ gl_Position=vec4(2.,2.,2.,1.); return; } float w=max(acos(clamp(dot(F.xyz,T.xyz),-1.,1.)),.004), sw=sin(w), t=aQ.x, hd=min(.45,.052/w);
    float tt=mix(.07,.93,t)*1., h=1.022+.30*w*sin(3.14159*tt); vec3 p=(F.xyz*sin((1.-tt)*w)+T.xyz*sin(tt*w))/sw; float t2=tt+.01; vec3 p2=(F.xyz*sin((1.-t2)*w)+T.xyz*sin(t2*w))/sw; vec3 d=normalize(p2*(1.022+.30*w*sin(3.14159*t2))-p*h); p*=h; vec3 V=normalize(uCam-p), s=normalize(cross(d,V)); float body=mix(.35,1.,smoothstep(0.,.5,t)), head=t>1.-hd?2.5*(1.-t)/hd:0.; float W=max(.0085,uPix*length(uCam-p)*4.2)*max(body*step(t,1.-hd),head); p+=s*aQ.y*W; vP2=normalize(p); vQ=vec4(t,aQ.y,F.w,w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const arrowF = `varying vec4 vQ; varying vec3 vK,vP2; void main(){ if(vQ.x>vQ.z*1.02) discard; float e=abs(vQ.y), aa=fwidth(vQ.y)*1.3; float a=smoothstep(1.,1.-aa,e)*smoothstep(0.,.18,vQ.x)*min(1.,vQ.z*2.); float fl=.5+.5*sin((vQ.x*vQ.w*26.-uTime*2.2)*6.283*.35+abs(vQ.y)*1.1); vec3 c=vK*(.75+.5*smoothstep(.35,.9,fl)); c=mix(c,vK*.22,smoothstep(.66,.8,e)*.85); gl_FragColor=vec4((uDirect>.5?tone(c):c)*a*.94,a*.94); }`;

  const postV = `varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
  const downF = PREC + `varying vec2 vU; uniform sampler2D tA; uniform vec4 uP; void main(){ vec3 s=vec3(0.); for(int x=0;x<4;x++) for(int y=0;y<4;y++){ vec3 c=texture2D(tA,vU+(vec2(float(x),float(y))-1.5)*uP.xy).rgb; c=(c.r>=0.&&c.g>=0.&&c.b>=0.)?min(c,vec3(12.)):vec3(0.); if(uP.z>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uP.z,uP.z*2.6,l); } s+=c; } gl_FragColor=vec4(s/16.,1.); }`;
  const blurF = PREC + `varying vec2 vU; uniform sampler2D tA; uniform vec4 uP; void main(){ vec3 s=texture2D(tA,vU).rgb*.227; s+=(texture2D(tA,vU+uP.xy*1.385).rgb+texture2D(tA,vU-uP.xy*1.385).rgb)*.316; s+=(texture2D(tA,vU+uP.xy*3.231).rgb+texture2D(tA,vU-uP.xy*3.231).rgb)*.0703; gl_FragColor=vec4(s,1.); }`;
  const compF = PREC + `varying vec2 vU; uniform sampler2D tA,tB1,tB2; uniform vec4 uP; uniform float uExp,uSatu,uTilt,uTime; 
  vec3 tone(vec3 c){ c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); return pow(c,vec3(1./2.2)); }
  void main(){ vec2 u=vU; vec3 c=texture2D(tA,u).rgb; float d=u.y-.44, k=uTilt*smoothstep(.10,.55,abs(d)); if(k>.01){ vec2 r=uP.xy*k*9.; vec3 s=c; float w=1.; for(int i=0;i<14;i++){ float f=float(i)+.5, a=f*2.39996, q=sqrt(f/14.); vec3 t=min(texture2D(tA,u+vec2(cos(a),sin(a))*q*r).rgb,vec3(6.)); float g=1.+dot(t,vec3(.4)); s+=t*g; w+=g; } c=s/w; }
    c+=texture2D(tB1,u).rgb*.55+texture2D(tB2,u).rgb*.6; c*=uExp; float l=dot(c,vec3(.25,.65,.1)); c=max(mix(vec3(l),c,uSatu),0.); vec2 v=(u-.5)*vec2(1.,.9); c*=1.-dot(v,v)*.55; c=tone(c); c+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.016; gl_FragColor=vec4(c,1.); }`;

  /* ------------------------------------------------------------------ seed independent noise volume: rgb gradient, a value */
  let noiseData = null;
  function noiseVolume() {
    if (noiseData) return noiseData;
    const N = 64, v = new Float32Array(N * N * N), r = A.rng("aeon:volume");
    for (const [per, amp] of [[8, 1], [16, 0.5], [32, 0.22]]) {
      const g = new Float32Array(per * per * per), cell = N / per, i0 = new Int32Array(N), i1 = new Int32Array(N), f = new Float32Array(N);
      for (let i = 0; i < g.length; i++) g[i] = r() * 2 - 1;
      for (let i = 0; i < N; i++) { const q = i / cell, a = Math.floor(q), t = q - a; i0[i] = a; i1[i] = (a + 1) % per; f[i] = t * t * (3 - 2 * t); }
      let o = 0;
      for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) {
        const a = (i0[z] * per + i0[y]) * per, b = (i0[z] * per + i1[y]) * per, c = (i1[z] * per + i0[y]) * per, d = (i1[z] * per + i1[y]) * per, fy = f[y], fz = f[z];
        for (let x = 0; x < N; x++) { const p = i0[x], q = i1[x], t = f[x]; const A0 = mix(g[a + p], g[a + q], t), B = mix(g[b + p], g[b + q], t), C = mix(g[c + p], g[c + q], t), D = mix(g[d + p], g[d + q], t); v[o++] += amp * mix(mix(A0, B, fy), mix(C, D, fy), fz); }
      }
    }
    const out = new Uint8Array(N * N * N * 4), m = N - 1, at = (x, y, z) => v[((z & m) * N + (y & m)) * N + (x & m)];
    let o = 0; const b = (x) => clamp(Math.round(127.5 + 127.5 * x), 0, 255);
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      out[o++] = b((at(x + 1, y, z) - at(x - 1, y, z)) * 1.6); out[o++] = b((at(x, y + 1, z) - at(x, y - 1, z)) * 1.6); out[o++] = b((at(x, y, z + 1) - at(x, y, z - 1)) * 1.6); out[o++] = b(v[(z * N + y) * N + x] * 0.86);
    }
    return (noiseData = out);
  }

  /* ------------------------------------------------------------------ create */
  function create(canvas, world, history) {
    const THREE = root.THREE, n = world.n, pos = world.pos, nbr = world.nbr, R = A.rng(world.seed + ":render");
    const mq = (q) => { try { return !!(root.matchMedia && root.matchMedia(q).matches); } catch (e) { return false; } };
    let reduced = mq("(prefers-reduced-motion: reduce)");
    const small = Math.min(canvas.clientWidth || 999, root.innerWidth || 999) < 700, low = (small && mq("(pointer: coarse)")) || (root.navigator && root.navigator.hardwareConcurrency <= 4);
    const S = low ? 3 : 5, junk = [], own = (x) => (junk.push(x), x);

    /* art direction */
    const ar = A.rng(world.seed + ":art"), art = ART[Math.floor(ar() * ART.length)], hueJ = (ar() - 0.5) * 0.026, satJ = ar.range(-0.03, 0.03);
    const col = (hex) => new THREE.Color(hex).offsetHSL(hueJ, satJ, 0), lin = (hex) => col(hex).convertGammaToLinear(2.2), linN = (hex) => new THREE.Color(hex).convertGammaToLinear(2.2);
    const feat = { ring: ar.chance(0.12) ? 1 : 0, aurora: art.aurora || (ar.chance(0.12) ? 0.35 : 0), glow: ar.chance(0.12) ? 0.3 : 0, sun2: null, moons: ar.chance(0.25) ? 2 : 1 };
    const hx = (c) => "#" + c.getHexString();
    const palette = { name: art.name, ocean: hx(col(art.ocean[1])), land: hx(col(art.land[4])), atmosphere: hx(col(art.atm)), accent: hx(col(art.accent)), sky: hx(col(art.sky[0])), features: feat };

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.autoClear = false; renderer.debug.checkShaderErrors = !!A.Render.debug;
    const gl = renderer.getContext(); let post = renderer.capabilities.isWebGL2 && !!gl.getExtension("EXT_color_buffer_float");
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, 0.012, 200); scene.autoUpdate = false;
    const V3 = THREE.Vector3;

    /* textures */
    const vol = own(new THREE.DataTexture3D(noiseVolume(), 64, 64, 64)); vol.format = THREE.RGBAFormat; vol.type = THREE.UnsignedByteType; vol.minFilter = THREE.LinearMipmapLinearFilter; vol.magFilter = THREE.LinearFilter; vol.wrapS = vol.wrapT = vol.wrapR = THREE.RepeatWrapping; vol.generateMipmaps = true; vol.needsUpdate = true;
    const tex = (d, w, h, type) => { const t = own(new THREE.DataTexture(d, w, h, THREE.RGBAFormat, type || THREE.UnsignedByteType)); t.needsUpdate = true; return t; };
    const colD = new Uint8Array(TW * TH * 4), climD = new Uint8Array(TW * TH * 4), ownD = new Uint8Array(TW * TH * 4), civD = new Float32Array(64 * 4), warD = new Uint8Array(64 * 64 * 4), cityD = new Float32Array(MAXCITY * 5 * 4), hotD = new Uint8Array(TW * TH * 4), armyD = new Float32Array(AW * NA * 4), emitD = new Float32Array(NE * 2 * 4);
    const biomeC = art.land.map(col), sea = (i) => world.elev[i] < 0;
    { // cell colours, softened once; sea cells take the nearest land colour, for the shore and for islets inside them
      const raw = new Float32Array(n * 3), has = new Uint8Array(n);
      for (let i = 0; i < n; i++) if (!sea(i)) { const c = biomeC[clamp(world.biome[i] - 2, 0, 9)]; const j = 0.93 + 0.14 * R(); raw[3 * i] = c.r * j; raw[3 * i + 1] = c.g * j; raw[3 * i + 2] = c.b * j; has[i] = 1; }
      for (;;) { const add = []; for (let i = 0; i < n; i++) if (!has[i]) for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0 && has[j]) { add.push(i, j); break; } } if (!add.length) break; for (let q = 0; q < add.length; q += 2) { for (let k = 0; k < 3; k++) raw[3 * add[q] + k] = raw[3 * add[q + 1] + k]; has[add[q]] = 1; } }
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { let s = raw[3 * i + k] * 5, w = 5; for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j >= 0) { s += raw[3 * j + k]; w++; } } colD[4 * i + k] = clamp(Math.round((s / w) * 255), 0, 255); }
      for (let i = 0; i < n; i++) { colD[4 * i + 3] = 255; climD[4 * i] = world.temp[i] * 255; climD[4 * i + 1] = world.moist[i] * 255; climD[4 * i + 2] = world.river[i] * 255; climD[4 * i + 3] = 255; }
    }
    const paintCivs = () => history.civs.forEach((c) => { const k = new THREE.Color(c.color), h = {}; k.getHSL(h); k.setHSL(h.h, clamp(h.s * 0.92, 0.3, 0.8), clamp(h.l, 0.42, 0.66)).convertGammaToLinear(2.2); if (c.id < 64) civD.set([k.r, k.g, k.b, 1], c.id * 4); }); paintCivs();
    const tOwn = tex(ownD, TW, TH), tWar = tex(warD, 64, 64), tCity = tex(cityD, MAXCITY, 5, THREE.FloatType), tHot = tex(hotD, TW, TH), tArmy = tex(armyD, AW, NA, THREE.FloatType), tEmit = tex(emitD, NE, 2, THREE.FloatType);
    const skyRT = own(new THREE.WebGLCubeRenderTarget(low ? 256 : 640, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }));

    const u = (value) => ({ value }), atm = lin(art.atm), sunBase = linN(art.sun), U = {
      uSun: u(new V3(1, 0, 0)), uSunCol: u(new THREE.Color()), uSunLow: u(new THREE.Color()), uSun2: u(new V3(0, 1, 0)), uSunCol2: u(feat.sun2 ? linN(feat.sun2).multiplyScalar(0.8) : new THREE.Color(0, 0, 0)),
      uAmb: u(new THREE.Color()), uNight: u(new THREE.Color()), uAtm: u(new THREE.Color()), uAccent: u(lin(art.accent)), uCam: u(new V3()), uTime: u(0), uLife: u(1), uDark: u(0), uHaze: u(1), uAir: u(1), uDirect: u(post ? 0 : 1), uExp: u(1), uNear: u(0), uPix: u(0.001),
      uMode: u(new V3(1, 0, 0)), tN: u(vol), tSky: u(skyRT.texture), uRot: u(new THREE.Vector4(1, 0, 1, 0)), uCov: u((art.cov || 0.52) + 0.055), uSmoke: u(0),
      tCol: u(tex(colD, TW, TH)), tClim: u(tex(climD, TW, TH)), tOwn: u(tOwn), tCiv: u(tex(civD, 64, 1, THREE.FloatType)), tWar: u(tWar), tCity: u(tCity), uFoc: u(new V3(0, 1, 0)), uDet: u(0), tHot: u(tHot), tArmy: u(tArmy), tEmit: u(tEmit), uCity: u(0), uFar: u(0), uSel2: u(-1), uPlayer: u(-1), uArF: u(Array.from({ length: 8 }, () => new THREE.Vector4())), uArT: u(Array.from({ length: 8 }, () => new THREE.Vector4())), uArC: u(Array.from({ length: 8 }, () => new THREE.Vector4())),
      uOc0: u(lin(art.ocean[0])), uOc1: u(lin(art.ocean[1])), uOc2: u(lin(art.ocean[2])), uSand: u(lin(art.land[5]).lerp(new THREE.Color(1, 0.9, 0.7), 0.15)), uRock: u(lin(art.land[8])), uSnow: u(lin(art.land[0])), uCloud: u(linN("#fffaf2")), uSk0: u(lin(art.sky[0]).multiplyScalar(0.7)), uSk1: u(lin(art.sky[1])),
      uSea: u(0), uMolten: u(0), uGlow: u(feat.glow), uSel: u(-1), uHov: u(-1), uGrow: u(1), uRelief: u(1), uRing: u(new V3(0, 1, 0)), uRingAmt: u(feat.ring), uRingC: u(lin(art.land[8]).lerp(new THREE.Color(0.5, 0.45, 0.38), 0.6)), uDust: u(feat.ring), uYr: u(0),
      uTree: u(1), uYear: u(0), uVeh: u(0.01), uWeb: u(0), uSat: u(0), uAur: u(feat.aurora * 0.3), uDpr: u(1), uForm: u(1), uEmber: u(0), uSlot: u(new Array(SLOTS).fill(0)),
      uPC: u([]), uPT: u([]), uPK: u([]), uCo: u(new V3()), uCd: u(new V3(1, 0, 0)), uCa: u(0),
    };
    for (let i = 0; i < NP; i++) { U.uPC.value.push(new THREE.Vector4()); U.uPT.value.push(new THREE.Vector4()); U.uPK.value.push(new V3(1, 1, 1)); }
    const mat = (vs, fs, o) => { o = o || {}; const c = o.cells ? CELLS : "", m = own(new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, o.u), vertexShader: HEAD + c + vs, fragmentShader: HEAD + c + (o.cloud ? CLOUD : "") + fs })); Object.assign(m, o.p); if (fs === shadowF) Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp }); return m; }; /* one shade, however many shadows fall on a spot */
    const attr = (g, k, a, s, norm) => (g.setAttribute(k, new THREE.BufferAttribute(a, s, !!norm)), g), inst = (g, k, a, s) => { const b = new THREE.InstancedBufferAttribute(a, s); g.setAttribute(k, b); return b; };
    const put = (o, order) => { o.frustumCulled = false; o.renderOrder = order; o.matrixAutoUpdate = false; scene.add(o); return o; }, add = (g, m, order) => put(new THREE.Mesh(own(g), m), order || 0);
    const TR = { transparent: true, depthWrite: false }, ADD = Object.assign({ blending: THREE.AdditiveBlending }, TR), PRE = Object.assign({ blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation }, TR);
    const lifted = (k, base) => Object.assign({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -2 * k }, base || TR);

    /* terrain: each world triangle is split S x S; fragments carry their three cell ids and weights */
    const tris = [], cellTri = new Int32Array(n * 6).fill(-1), cellTriN = new Uint8Array(n);
    const isN = (a, b) => { for (let k = 0; k < 6; k++) if (nbr[6 * a + k] === b) return true; return false; };
    for (let i = 0; i < n; i++) for (let p = 0; p < 6; p++) { const j = nbr[6 * i + p]; if (j <= i) continue; for (let q = 0; q < 6; q++) { const k = nbr[6 * i + q]; if (k <= j || !isN(j, k)) continue;
      const a = 3 * i, b = 3 * j, c = 3 * k, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const d = (uy * vz - uz * vy) * pos[a] + (uz * vx - ux * vz) * pos[a + 1] + (ux * vy - uy * vx) * pos[a + 2]; d > 0 ? tris.push(i, j, k) : tris.push(i, k, j); } }
    const NT = tris.length / 3, PV = ((S + 1) * (S + 2)) / 2, vid = new Uint32Array(NT * PV), upos = [], uh = [];
    for (let t = 0; t < NT; t++) for (let k = 0; k < 3; k++) { const c = tris[3 * t + k]; cellTri[6 * c + cellTriN[c]++] = t; }
    const li = (i, j) => i * (S + 1) - (i * (i - 1)) / 2 + j; // i steps to B, j steps to C
    { const em = new Map(); let nu = n; for (let i = 0; i < n; i++) { upos.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); uh.push(world.elev[i]); }
      const mk = (a, b, c, wa, wb, wc) => { let x = pos[3 * a] * wa + pos[3 * b] * wb + pos[3 * c] * wc, y = pos[3 * a + 1] * wa + pos[3 * b + 1] * wb + pos[3 * c + 1] * wc, z = pos[3 * a + 2] * wa + pos[3 * b + 2] * wb + pos[3 * c + 2] * wc; const l = 1 / Math.hypot(x, y, z); x *= l; y *= l; z *= l; upos.push(x, y, z); uh.push(world.elevationAt(x, y, z)); return nu++; };
      const edge = (a, b, s) => { const lo = Math.min(a, b), hi = Math.max(a, b), k = lo * n + hi; let e = em.get(k); if (e === undefined) { e = nu; for (let q = 1; q < S; q++) mk(lo, hi, 0, 1 - q / S, q / S, 0); em.set(k, e); } return e + (a === lo ? s : S - s) - 1; };
      for (let t = 0; t < NT; t++) { const a = tris[3 * t], b = tris[3 * t + 1], c = tris[3 * t + 2]; for (let i = 0; i <= S; i++) for (let j = 0; j <= S - i; j++) { const k = S - i - j; let v; if (i === S) v = b; else if (j === S) v = c; else if (k === S) v = a; else if (j === 0) v = edge(a, b, i); else if (i === 0) v = edge(a, c, j); else if (k === 0) v = edge(b, c, j); else v = mk(a, b, c, k / S, i / S, j / S); vid[t * PV + li(i, j)] = v; } } }
    const NU = uh.length, urad = new Float32Array(NU), unor = new Float32Array(NU * 3), lap = new Float32Array(NU), lapN = new Uint8Array(NU);
    { const nz = A.noise3(world.seed + ":ridge"); // ridged relief on high ground only, so peaks read as rock and lowlands stay smooth
      for (let i = 0; i < NU; i++) { const h = uh[i]; let r = relief(h); if (h > 0.2) { const x = upos[3 * i], y = upos[3 * i + 1], z = upos[3 * i + 2], wx = nz(x * 9, y * 9, z * 9) * 0.05, a = 1 - Math.abs(nz(x * 13 + wx * 13, y * 13, z * 13 + 5)) * 2.1, b = 1 - Math.abs(nz(x * 29 + 7, y * 29 + wx * 29, z * 29)) * 2.1, c = 1 - Math.abs(nz(x * 56, y * 56 + 3, z * 56)) * 2; const k = sstep(0.2, 0.55, h); r += k * (0.013 * (a - 0.45) + 0.0095 * (b - 0.4) * (0.4 + Math.max(0, a)) + 0.004 * (c - 0.4)); if (r < 1.001) r = 1.001; } urad[i] = r; } }
    const local = []; for (let i = 0; i < S; i++) for (let j = 0; j < S - i; j++) { local.push(li(i, j), li(i + 1, j), li(i, j + 1)); if (i + j < S - 1) local.push(li(i + 1, j), li(i + 1, j + 1), li(i, j + 1)); }
    for (let t = 0; t < NT; t++) for (let q = 0; q < local.length; q += 3) { const a = vid[t * PV + local[q]], b = vid[t * PV + local[q + 1]], c = vid[t * PV + local[q + 2]], ra = urad[a], rb = urad[b], rc = urad[c];
      const ax = upos[3 * a] * ra, ay = upos[3 * a + 1] * ra, az = upos[3 * a + 2] * ra, ux = upos[3 * b] * rb - ax, uy = upos[3 * b + 1] * rb - ay, uz = upos[3 * b + 2] * rb - az, vx = upos[3 * c] * rc - ax, vy = upos[3 * c + 1] * rc - ay, vz = upos[3 * c + 2] * rc - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (let e = 0; e < 3; e++) { const v = e === 0 ? a : e === 1 ? b : c; unor[3 * v] += nx; unor[3 * v + 1] += ny; unor[3 * v + 2] += nz; lap[v] += (ra + rb + rc - 3 * urad[v]) / 2; lapN[v]++; } }
    { const NV = NT * PV, P = new Float32Array(NV * 3), N = new Int8Array(NV * 4), C = new Uint16Array(NV * 4), B = new Uint8Array(NV * 4), Sx = new Int16Array(NV * 4), I = new Uint32Array(NT * local.length);
      const avg = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0) { s += Math.max(0, world.elev[j]); w++; } } avg[i] = s / w; }
      for (let t = 0; t < NT; t++) { const a = tris[3 * t], b = tris[3 * t + 1], c = tris[3 * t + 2]; for (let i = 0; i <= S; i++) for (let j = 0; j <= S - i; j++) { const o = t * PV + li(i, j), v = vid[o], r = urad[v], l = 127 / (Math.hypot(unor[3 * v], unor[3 * v + 1], unor[3 * v + 2]) || 1);
        for (let k = 0; k < 3; k++) { P[3 * o + k] = upos[3 * v + k] * r; N[4 * o + k] = unor[3 * v + k] * l; } C[4 * o] = a; C[4 * o + 1] = b; C[4 * o + 2] = c; B[4 * o] = Math.round((i / S) * 255); B[4 * o + 1] = Math.round((j / S) * 255);
        const coarse = Math.max(0, uh[v]) - (avg[a] * (S - i - j) + avg[b] * i + avg[c] * j) / S, cur = clamp(-(lap[v] / lapN[v]) * 260 + coarse * 3.2, -1, 1);
        Sx[4 * o] = clamp(uh[v], -1, 1) * 32767; Sx[4 * o + 1] = cur * 32767; } for (let q = 0; q < local.length; q++) I[t * local.length + q] = t * PV + local[q]; }
      const g = new THREE.BufferGeometry(); attr(g, "position", P, 3); attr(g, "normal", N, 4, true); attr(g, "aC", C, 4); attr(g, "aB", B, 4, true); attr(g, "aS", Sx, 4, true); g.setIndex(new THREE.BufferAttribute(I, 1));
      add(g, mat(terrainV, terrainF, { cells: 1, cloud: 1 }), 0); }

    function surfR(x, y, z) { // drawn surface radius under a unit direction
      const c = world.nearestCell(x, y, z); let best = -9, bt = 0, w0 = 1, w1 = 0, w2 = 0;
      for (let k = 0; k < cellTriN[c]; k++) { const t = cellTri[6 * c + k], a = 3 * tris[3 * t], b = 3 * tris[3 * t + 1], d = 3 * tris[3 * t + 2];
        const e0 = x * (pos[b + 1] * pos[d + 2] - pos[b + 2] * pos[d + 1]) + y * (pos[b + 2] * pos[d] - pos[b] * pos[d + 2]) + z * (pos[b] * pos[d + 1] - pos[b + 1] * pos[d]), e1 = x * (pos[d + 1] * pos[a + 2] - pos[d + 2] * pos[a + 1]) + y * (pos[d + 2] * pos[a] - pos[d] * pos[a + 2]) + z * (pos[d] * pos[a + 1] - pos[d + 1] * pos[a]), e2 = x * (pos[a + 1] * pos[b + 2] - pos[a + 2] * pos[b + 1]) + y * (pos[a + 2] * pos[b] - pos[a] * pos[b + 2]) + z * (pos[a] * pos[b + 1] - pos[a + 1] * pos[b]);
        const m = Math.min(e0, e1, e2); if (m > best) { best = m; bt = t; w0 = Math.max(0, e0); w1 = Math.max(0, e1); w2 = Math.max(0, e2); } }
      const s = w0 + w1 + w2, fu = (w1 / s) * S, fv = (w2 / s) * S; let i = Math.min(S - 1, Math.floor(fu)), j = Math.min(S - 1, Math.floor(fv)); if (i + j > S - 1) { if (fu - i < fv - j) i = S - 1 - j; else j = S - 1 - i; }
      const p = fu - i, q = fv - j, o = bt * PV, B = urad[vid[o + li(i + 1, j)]], C = urad[vid[o + li(i, j + 1)]]; if (p + q <= 1 || i + j >= S - 1) return urad[vid[o + li(i, j)]] * (1 - p - q) + B * p + C * q;
      return urad[vid[o + li(i + 1, j + 1)]] * (p + q - 1) + B * (1 - q) + C * (1 - p);
    }
    const offset = (x, y, z, a, d) => { let ex = z, ez = -x; const h = Math.hypot(ex, ez) || 1; ex /= h; ez /= h; const c = Math.cos(a) * d, s = Math.sin(a) * d, X = x + ex * c + y * ez * s, Y = y + (z * ex - x * ez) * s, Z = z + ez * c - y * ex * s, l = Math.hypot(X, Y, Z); return [X / l, Y / l, Z / l]; };

    /* small geometry kits */
    const kit = () => { const p = [], c = [], e = []; return { p, c, e, tri(a, b, d, col, x) { p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) { c.push(...col); e.push(...x); } }, quad(a, b, d, f, col, x) { this.tri(a, b, d, col, x); this.tri(a, d, f, col, x); }, box(cx, cy, cz, sx, sy, sz, col, x, taper) { const t = taper || 1, v = (i, j, k) => [cx + i * sx * (j ? 1 : t), cy + j * sy, cz + k * sz * (j ? 1 : t)]; const q = (a, b, d, f) => this.quad(a, b, d, f, col, x); q(v(-1, 0, 1), v(1, 0, 1), v(1, 1, 1), v(-1, 1, 1)); q(v(1, 0, -1), v(-1, 0, -1), v(-1, 1, -1), v(1, 1, -1)); q(v(1, 0, 1), v(1, 0, -1), v(1, 1, -1), v(1, 1, 1)); q(v(-1, 0, -1), v(-1, 0, 1), v(-1, 1, 1), v(-1, 1, -1)); q(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1)); } }; };
    const ig = (k) => { const g = new THREE.InstancedBufferGeometry(); attr(g, "position", new Float32Array(k.p), 3); return g; };

    /* the course of every river, [x, y, z, half width, 0..1 along], and how far a place is from the nearest water's edge */
    const riverLines = [], riverPts = new Map(); { const wob = A.noise3(world.seed + ":meander"), SUB = low ? 5 : 9;
      for (const path of world.riverPaths) { if (path.length < 3) continue; const m = path.length, pts = [], at = (i) => { const c = 3 * path[clamp(i, 0, m - 1)]; return [pos[c], pos[c + 1], pos[c + 2]]; };
        for (let i = 0; i < m - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let s = 0; s < SUB; s++) { const t = s / SUB, q = [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); for (let k = 0; k < 3; k++) q[k] += wob(q[0] * 38 + k * 9, q[1] * 38, q[2] * 38) * 0.011; const l = Math.hypot(...q); pts.push(q.map((x) => x / l)); } }
        { const e = pts[pts.length - 1], sl = (d) => world.elevationAt(d[0], d[1], d[2]); if (sl(e) > -0.014 && sl(e) < 0.12) { let best = null; for (let d = 0.004; d < 0.05 && !best; d += 0.003) for (let k = 0; k < 24; k++) { const a = k * 0.2618, q = [e[0], e[1], e[2]], h = Math.hypot(q[2], q[0]) || 1, ex = q[2] / h, ez = -q[0] / h, c = Math.cos(a) * d, s = Math.sin(a) * d, p = [q[0] + ex * c + q[1] * ez * s, q[1] + (q[2] * ex - q[0] * ez) * s, q[2] + ez * c - q[1] * ex * s], l = Math.hypot(...p); for (let v = 0; v < 3; v++) p[v] /= l; if (sl(p) < -0.016 && (!best || sl(p) < sl(best))) best = p; } if (best) for (let i = 1; i <= 8; i++) { const t = i / 6, q = [0, 1, 2].map((v) => e[v] + (best[v] - e[v]) * t), l = Math.hypot(...q); pts.push(q.map((v) => v / l)); } } }
        while (pts.length > 3 && world.elevationAt(...pts[pts.length - 2]) < -0.018) pts.pop(); const L = pts.length, meets = world.elevationAt(...pts[L - 1]) < 0.01; let run = 0, tot = 0; for (let i = 1; i < L; i++) tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
        for (let i = 0; i < L; i++) { const p = pts[i], t = i / (L - 1); if (i) run += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]); p.push((0.0010 + 0.0028 * Math.pow(t, 0.8) * (0.5 + 0.5 * Math.min(1, m / 18))) * (1 + (meets ? 1.7 : 0) * Math.pow(sstep(0.028, 0, tot - run), 1.5)), t); const c = world.nearestCell(p[0], p[1], p[2]); if (!riverPts.has(c)) riverPts.set(c, []); riverPts.get(c).push(p); } riverLines.push(pts); } }
    const bankAt = (d) => { let b = 9; const c = world.nearestCell(d[0], d[1], d[2]); for (let k = -1; k < 6; k++) { const j = k < 0 ? c : nbr[6 * c + k], L = j >= 0 ? riverPts.get(j) : null; if (L) for (const p of L) { const q = Math.hypot(p[0] - d[0], p[1] - d[1], p[2] - d[2]) - p[3]; if (q < b) b = q; } } return b; };

    /* trees, leaning on the cell colour texture for their paint */
    const treeList = new Map(), nearOnly = [], warMeshes = [], campMeshes = [], campSets = []; let iCity = null, flagM = null; let treeCount = 0;
    { const near = new Uint8Array(n); for (const c of history.cities) near[c.cell] = 1;
      const sets = [[], []], per = { 4: 9, 5: 8, 9: 11, 11: 3, 8: 2, 6: 1, 3: 0.6 }, cap = low ? 5000 : 26000; let want = 0; for (let i = 0; i < n; i++) if (!sea(i)) want += per[world.biome[i]] || 0; const k = Math.min(1.35, cap / Math.max(1, want));
      for (let i = 0; i < n; i++) { if (sea(i)) continue; const b = world.biome[i]; let q = (per[b] || 0) * k * (near[i] ? 0.35 : 1); q = Math.floor(q) + (R() < q % 1 ? 1 : 0);
        for (let t = 0; t < q; t++) { const d = offset(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2], R() * 6.283, Math.sqrt(R()) * 0.021); const r = surfR(d[0], d[1], d[2]); if (r < 1.0008 || r > 1.029 || bankAt(d) < 0.0022) continue; const s = (b === 9 ? 0.0085 : b === 8 ? 0.0058 : 0.0068) * R.range(0.65, 1.25); { const q2 = b === 4 || b === 3 || (b === 5 && R() < 0.3) ? 0 : 1, t = [d[0] * r, d[1] * r, d[2] * r, s, R() * 6.283, R()]; sets[q2].push(...t, i); if (!treeList.has(i)) treeList.set(i, []); treeList.get(i).push([...t, q2]); } } }
      const pine = kit(), leaf = kit(), ring = (k, r, y0, y1, m, t0, t1, tw) => { for (let i = 0; i < m; i++) { const a = ((i + tw) / m) * 6.283, b = ((i + 1 + tw) / m) * 6.283; k.p.push(Math.cos(a) * r, y0, Math.sin(a) * r, 0, y1, 0, Math.cos(b) * r, y0, Math.sin(b) * r); k.e.push(t0, t1, t0); } };
      ring(pine, 0.36, 0.12, 0.85, 6, 0, 0.7, 0); ring(pine, 0.25, 0.55, 1.35, 6, 0.4, 1, 0.5);
      const ico = new THREE.IcosahedronGeometry(0.42, 0), ip = (ico.index ? ico.toNonIndexed() : ico).attributes.position; for (let i = 0; i < ip.count; i++) { const y = ip.getY(i); leaf.p.push(ip.getX(i), y * 0.95 + 0.42, ip.getZ(i)); leaf.e.push(clamp(y / 0.8 + 0.5, 0, 1)); }
      const mt = mat(treeV, flatF, { cells: 1, cloud: 1, u: { uShadow: u(0) } }), ms = mat(treeV, shadowF, { cells: 1, u: { uShadow: u(1) }, p: lifted(2) }); mt.side = ms.side = THREE.DoubleSide;
      sets.forEach((s, q) => { const m = s.length / 7, g = ig(q ? leaf : pine), P = new Float32Array(m * 3), D = new Float32Array(m * 4); for (let i = 0; i < m; i++) { for (let k = 0; k < 3; k++) P[3 * i + k] = s[7 * i + k]; for (let k = 0; k < 4; k++) D[4 * i + k] = s[7 * i + 3 + k]; } attr(g, "aTop", new Float32Array(q ? leaf.e : pine.e), 1); inst(g, "iP", P, 3); inst(g, "iD", D, 4); g.instanceCount = m; treeCount += m; if (!m) return; add(g, mt, 0); if (!low) nearOnly.push(add(g, ms, 3)); }); }

    /* cities: every building exists from the start; the shader raises it when the city is big enough */
    /* A city keeps its slot, and its buildings, for as long as its cell exists in the history; layouts depend on the cell alone and are cached,
       so setHistory() leaves standing cities brick for brick and only plants the new ones. */
    let NC = 0, cities = [], cid = [], slotOf = new Map(); const cityPos = new Float32Array(MAXCITY * 3), cityScale = new Float32Array(MAXCITY).fill(1), hasPort = new Uint8Array(MAXCITY), layouts = new Map(), cityMeshes = [];
    const NOCITY = (cell) => ({ id: -1, cell, civ: 0, founded: 1e9, died: 1e9 });
    function seatCities() { // returns the slots that now hold a different place
      const used = new Uint8Array(MAXCITY), next = cities.map((c) => NOCITY(c.cell)), rest = [], moved = [], list = history.cities.slice(0, MAXCITY);
      for (const c of list) { let q = -1; for (let i = 0; i < cities.length; i++) if (!used[i] && cities[i].cell === c.cell) { q = i; break; } if (q < 0) rest.push(c); else { used[q] = 1; next[q] = c; } }
      for (const c of rest) { let q = next.length; if (q >= MAXCITY) { q = -1; for (let i = 0; i < next.length; i++) if (!used[i]) { q = i; break; } if (q < 0) break; } used[q] = 1; next[q] = c; moved.push(q); }
      cities = next; NC = cities.length; cid = cities.map((c) => c.id); slotOf = new Map(); cities.forEach((c, i) => { if (c.id !== -1) slotOf.set(c.id, i); });
      for (const c of moved) { const i = 3 * cities[c].cell, r = surfR(pos[i], pos[i + 1], pos[i + 2]); cityPos.set([pos[i] * r, pos[i + 1] * r, pos[i + 2] * r], 3 * c); }
      return moved; }
    const dry = (q) => world.elevationAt(q[0], q[1], q[2]) >= 0.008 && bankAt(q) > 0.0036, GA = low ? 6 : 11;
    function layout(c) { const cell = cities[c].cell; let L = layouts.get(cell); if (L) return L; const R = A.rng(world.seed + ":city:" + cell), per = low ? 24 : 58, x = pos[3 * cell], y = pos[3 * cell + 1], z = pos[3 * cell + 2], rot = R() * 1.57; L = { P: [], D: [], E: [], AP: [], AH: [], sc: 1, port: 0 };
      const plant = (q, d, e, lift) => { const r = surfR(q[0], q[1], q[2]) + (lift || 0); L.P.push(q[0] * r, q[1] * r, q[2] * r); L.D.push(...d); L.E.push(...e); };
      let nn = 9; for (let k = 0; k < NC; k++) if (k !== c && cities[k].id !== -1) nn = Math.min(nn, Math.hypot(cityPos[3 * k] - cityPos[3 * c], cityPos[3 * k + 1] - cityPos[3 * c + 1], cityPos[3 * k + 2] - cityPos[3 * c + 2])); const sc = (L.sc = clamp(nn / 0.10, 0.6, 1.1)), AR = 0.088 * sc;
      plant([x, y, z], [0, R(), rot], [5, 0]);
      for (let k = 2, made = 0; k < per * 2.4 && made < per; k++) { const d = 0.0083 * Math.pow(k, 0.5) * R.range(0.93, 1.08) * sc, q = offset(x, y, z, k * 2.39996 + R() * 0.4, d); if (!dry(q)) continue; const mark = made === 2 || made === 9 || made === 17 || made === 30; plant(q, [0.03 + 0.93 * Math.pow(made / per, 0.8), R(), rot + (R() < 0.8 ? 0 : 0.6)], [mark ? 6 : 0, 1]); made++; }
      const Rw = 0.034 * sc, m = 18, seg = (2 * Math.PI * Rw) / m; for (let k = 0; k < m; k++) { const a = (k / m) * 6.28318, q = offset(x, y, z, a, Rw); if (!dry(q)) continue; plant(q, [k / m, R(), a + Math.PI / 2], k % 6 === 0 ? [3, 0] : [2, seg * 1.06]); }
      for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.28318 + 0.2, q = offset(x, y, z, a, (0.052 + 0.006 * (k % 2)) * sc); if (dry(q)) plant(q, [k / 14, R(), a], [7, 0]); }
      /* harbour: find open water close by and run three piers into it */
      { let best = null; for (let k = 0; k < 24 && !best; k++) { const a = rot + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.262; for (let d = 0.016; d < 0.05; d += 0.004) if (world.elevationAt(...offset(x, y, z, a, d)) < -0.004) { if (world.elevationAt(...offset(x, y, z, a, d + 0.02)) < -0.004) best = [a, d]; break; } } L.port = best ? 1 : 0; if (best) for (const o of [-0.28, 0, 0.28]) { const q = offset(x, y, z, best[0] + o, best[1] + 0.007); if (world.elevationAt(...q) < 0.002) plant(q, [0, R(), best[0] + Math.PI / 2], [4, 0], 0.0015); } }
      for (let i = 0; i <= GA; i++) for (let j = 0; j <= GA; j++) { const uu = (i / GA) * 2 - 1, vv = (j / GA) * 2 - 1, q = offset(x, y, z, Math.atan2(vv, uu), Math.hypot(uu, vv) * AR), r = surfR(q[0], q[1], q[2]) + 0.0016; L.AP.push(q[0] * r, q[1] * r, q[2] * r); L.AH.push(world.elevationAt(q[0], q[1], q[2])); }
      layouts.set(cell, L); return L; }
    function buildCities() { const P = [], Cc = [], D = [], E = [], AP = [], AU = [], AI = [], AH = [], IX = [];
      const push = (c, p, d, e) => { P.push(p[0], p[1], p[2]); Cc.push(cityPos[3 * c], cityPos[3 * c + 1], cityPos[3 * c + 2]); D.push(c, d[0], d[1], d[2]); E.push(e[0], e[1]); };
      for (let c = 0; c < NC; c++) { if (cities[c].id === -1) continue; const L = layout(c); cityScale[c] = L.sc; hasPort[c] = L.port; for (let i = 0; i < L.P.length / 3; i++) push(c, [L.P[3 * i], L.P[3 * i + 1], L.P[3 * i + 2]], [L.D[3 * i], L.D[3 * i + 1], L.D[3 * i + 2]], [L.E[2 * i], L.E[2 * i + 1]]);
        const b0 = AP.length / 3; for (const q of L.AP) AP.push(q); for (const q of L.AH) AH.push(q); for (let i = 0; i <= GA; i++) for (let j = 0; j <= GA; j++) { AU.push((i / GA) * 2 - 1, (j / GA) * 2 - 1); AI.push(c); if (i < GA && j < GA) { const o = b0 + i * (GA + 1) + j; IX.push(o, o + GA + 1, o + 1, o + 1, o + GA + 1, o + GA + 2); } } }
      for (const e of history.events) if (e.type === "wonder") { let c = e.city != null && slotOf.has(e.city) ? slotOf.get(e.city) : e.cell != null ? cities.findIndex((q) => q.id !== -1 && q.cell === e.cell) : -1; if (c < 0) continue; const cell = cities[c].cell, R = A.rng(world.seed + ":wonder:" + cell + ":" + e.year); let q = null; for (let k = 0; k < 40; k++) { q = offset(pos[3 * cell], pos[3 * cell + 1], pos[3 * cell + 2], R() * 6.283, (0.012 + (1 - k / 40) * 0.02 + R() * 0.004) * cityScale[c]); if (dry(q)) break; } const r = surfR(q[0], q[1], q[2]); push(c, [q[0] * r, q[1] * r, q[2] * r], [0, R(), R() * 1.57], [1, e.year]); }
      const k = kit(), aK = [], v = (a, b, d) => k.p.push(...a, ...b, ...d), q = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]];
      for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], A0 = [a[0], 0, a[1]], B0 = [b[0], 0, b[1]], A1 = [a[0], 1, a[1]], B1 = [b[0], 1, b[1]]; v(A0, B0, B1); v(A0, B1, A1); aK.push(0, 0, 0, 0, 0, 0); v(A1, B1, B1); v(A1, B1, A1); aK.push(1, 1, 2, 1, 2, 2); }
      v([-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5]); v([-0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5]); aK.push(2, 2, 2, 2, 2, 2);
      const g = ig(k); attr(g, "aK", new Float32Array(aK), 1); inst(g, "iP", new Float32Array(P), 3); inst(g, "iC", new Float32Array(Cc), 3); inst(g, "iD", new Float32Array(D), 4); inst(g, "iE", new Float32Array(E), 2); g.instanceCount = P.length / 3;
      const ga = new THREE.BufferGeometry(); attr(ga, "position", new Float32Array(AP), 3); attr(ga, "aU", new Float32Array(AU), 2); attr(ga, "aI", new Float32Array(AI), 1); attr(ga, "aH", new Float32Array(AH), 1); ga.setIndex(IX);
      if (cityMeshes.length) { const old = [cityMeshes[0].geometry, cityMeshes[2].geometry]; cityMeshes[0].geometry = cityMeshes[1].geometry = own(g); cityMeshes[2].geometry = own(ga); for (const o of old) { const i = junk.indexOf(o); if (i >= 0) junk.splice(i, 1); o.dispose(); } }
      else { const mb = mat(bldV, bldF, { cells: 1, cloud: 1, u: { uShadow: u(0) } }), ms = mat(bldV, shadowF, { cells: 1, u: { uShadow: u(1) }, p: lifted(4) }); mb.side = ms.side = THREE.DoubleSide; const a = add(g, mb, 0), b = add(g, ms, 3); nearOnly.push(b); cityMeshes.push(a, b, add(ga, mat(apronV, apronF, { cloud: 1, p: lifted(3, PRE) }), 2)); }
      for (const m of cityMeshes) m.visible = NC > 0; if (iCity) iCity.needsUpdate = true; }
    seatCities(); buildCities();


    /* rivers as draped, meandering ribbons; the outer half of the ribbon is bank */
    { const P = [], D = [], I = []; for (const pts of riverLines) { const L = pts.length, b0 = P.length / 3; for (let i = 0; i < L; i++) { const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(L - 1, i + 1)], w = p[3] * 2.3; const tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], sx = p[1] * tz - p[2] * ty, sy = p[2] * tx - p[0] * tz, sz = p[0] * ty - p[1] * tx, l = Math.hypot(sx, sy, sz) || 1; const h = world.elevationAt(p[0], p[1], p[2]); for (const e of [-1, 0, 1]) { const x = p[0] + (sx / l) * w * e, y = p[1] + (sy / l) * w * e, z = p[2] + (sz / l) * w * e, k = 1 / Math.hypot(x, y, z), r = surfR(x * k, y * k, z * k) + 0.0009; P.push(x * k * r, y * k * r, z * k * r); D.push(p[4], e, p[3], Math.min(h, e ? world.elevationAt(x * k, y * k, z * k) + 0.002 : h)); } if (i) { const o = b0 + 3 * i; I.push(o - 3, o - 2, o, o, o - 2, o + 1, o - 2, o - 1, o + 1, o + 1, o - 1, o + 2); } } }
      if (I.length) { const g = new THREE.BufferGeometry(); attr(g, "position", new Float32Array(P), 3); attr(g, "aD", new Float32Array(D), 4); g.setIndex(I); add(g, mat(riverV, riverF, { cloud: 1, p: Object.assign({ side: THREE.DoubleSide }, lifted(2)) }), 1); } }

    /* shells and sky */
    const cloudM = add(new THREE.SphereGeometry(1.052, 96, 64), mat(plainV, cloudF, { cloud: 1, p: TR }), 7);
    add(new THREE.SphereGeometry(1.4, 64, 40), mat(plainV, atmF, { p: Object.assign({ side: THREE.BackSide }, ADD) }), 10);
    add(new THREE.SphereGeometry(90, 32, 20), mat(plainV, skyF, { cloud: 1, p: { side: THREE.BackSide, depthWrite: false } }), -9);
    { const m = low ? 1800 : 5200, P = new Float32Array(m * 3), Q = new Float32Array(m * 4), pole = new V3(0.35, 0.8, 0.45).normalize(), v = new V3(); for (let i = 0; i < m; i++) { do v.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 0.01); v.normalize(); if (i % 2) v.addScaledVector(pole, -v.dot(pole) * 0.82).normalize(); P.set([v.x, v.y, v.z], 3 * i); Q.set([Math.pow(R(), 2.6), R(), R(), 0], 4 * i); } const g = own(new THREE.BufferGeometry()); attr(g, "position", P, 3); attr(g, "aS", Q, 4); put(new THREE.Points(g, mat(starV, starF, { p: ADD })), -8); }
    const ringM = (() => { const m = 256, r0 = feat.ring ? 1.34 : 1.48, r1 = feat.ring ? 1.74 : 1.52, P = [], Uv = [], I = []; for (let i = 0; i <= m; i++) { const a = (i / m) * Math.PI * 2; for (const r of [r0, r1]) { P.push(Math.sin(a) * r, 0, Math.cos(a) * r); Uv.push(r, i / m); } if (i) { const o = 2 * i; I.push(o - 2, o - 1, o, o, o - 1, o + 1); } } const g = new THREE.BufferGeometry(); attr(g, "position", new Float32Array(P), 3); attr(g, "aU", new Float32Array(Uv), 2); g.setIndex(I); return add(g, mat(ringV, ringF, { p: Object.assign({ side: THREE.DoubleSide }, TR) }), 11); })();
    const moons = [], moonP = new Float32Array(12), moonC = new Float32Array(12); let moonAttr;
    { const g = new THREE.InstancedBufferGeometry(), s = new THREE.SphereGeometry(1, 28, 20); g.setAttribute("position", s.attributes.position); g.setIndex(s.index); const tint = [lin(art.land[1]), lin(art.accent), lin(art.atm)]; for (let i = 0; i < feat.moons; i++) { moons.push({ r: 1.72 + i * 0.36 + R() * 0.1, s: [0.075, 0.042, 0.028][i] * R.range(0.85, 1.25), w: (0.05 - i * 0.013) * (R() < 0.8 ? 1 : -1), p: 0.9 + i * 2.2 + R() * 0.8, inc: R.range(-0.35, 0.35) }); const c = tint[i].lerp(new THREE.Color(0.6, 0.58, 0.55), 0.55); moonC.set([c.r, c.g, c.b, R() * 9], 4 * i); } moonAttr = inst(g, "iM", moonP, 4); inst(g, "iC", moonC, 4); g.instanceCount = moons.length; add(g, mat(moonV, moonF, { p: { transparent: true } }), 6); }
    if (feat.aurora) { const m = 220, P = [], I = []; for (const s of [-1, 1]) for (let i = 0; i <= m; i++) for (let j = 0; j < 4; j++) { const o = P.length / 3; P.push(i / m, j / 3, s); if (i < m && j < 3) I.push(o, o + 4, o + 1, o + 1, o + 4, o + 5); } const g = new THREE.BufferGeometry(); attr(g, "position", new Float32Array(P.length), 3); attr(g, "aA", new Float32Array(P), 3); g.setIndex(I); add(g, mat(auroraV, auroraF, { p: Object.assign({ side: THREE.DoubleSide }, ADD) }), 8); }

    /* routes, ships, caravans, satellites */
    const rP = new Float32Array(SLOTS * RP * 6), rT = new Float32Array(SLOTS * RP * 6), rR = new Float32Array(SLOTS * RP * 8), rI = [];
    for (let s = 0; s < SLOTS; s++) for (let i = 0; i < RP - 1; i++) { const o = (s * RP + i) * 2; rI.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    const rg = new THREE.BufferGeometry(); attr(rg, "position", rP, 3); attr(rg, "aT", rT, 3); attr(rg, "aR", rR, 4); rg.setIndex(rI);
    add(rg, mat(routeV, routeF, { p: Object.assign({ side: THREE.DoubleSide }, PRE) }), 4);
    const slots = []; for (let i = 0; i < SLOTS; i++) slots.push({ id: i, key: -1, path: null, len: 0, sea: false, want: 0, on: 0, off: R() });
    const NVh = SLOTS * 2, vP = new Float32Array(NVh * 3), vF = new Float32Array(NVh * 3), vK = new Float32Array(NVh * 2); let aVP, aVF, aVK;
    { const k = kit(), hull = [0.28, 0.13, 0.06], sail = [0.95, 0.9, 0.78], sl = [0, 1]; k.box(0, -0.05, 0, 0.2, 0.26, 0.5, hull, sl, 0.62); k.tri([-0.2, 0.2, 0.5], [0.2, 0.2, 0.5], [0, 0.26, 0.86], hull, sl); k.box(0, 0.2, 0.02, 0.022, 1.12, 0.022, hull, sl); k.quad([-0.4, 0.38, 0.0], [0.4, 0.38, 0.0], [0.3, 1.2, 0.1], [-0.3, 1.2, 0.1], sail, sl); k.tri([0, 0.32, 0.1], [0, 0.32, 0.8], [0, 1.1, 0.1], [0.86, 0.5, 0.32], sl);
      const e0 = k.e.length; k.quad([-0.16, 0.02, -0.45], [0.16, 0.02, -0.45], [0.62, 0.02, -2.6], [-0.62, 0.02, -2.6], [0.95, 0.97, 1], [0, 0.4]); for (let i = e0; i < k.e.length; i += 2) if (k.p[(i / 2) * 3 + 2] < -2) k.e[i + 1] = 0;
      for (let i = 0; i < 4; i++) { k.box(0, 0, 0.75 - i * 0.55, 0.13, 0.27, 0.19, [0.5, 0.34, 0.2], [1, 1]); k.box(0, 0.27, 0.75 - i * 0.55, 0.17, 0.15, 0.13, [[0.85, 0.3, 0.2], [0.9, 0.75, 0.4], [0.25, 0.5, 0.6], [0.9, 0.86, 0.75]][i], [1, 1]); }
      const g = ig(k); attr(g, "aCol", new Float32Array(k.c), 3); attr(g, "aPt", new Float32Array(k.e), 2); aVP = inst(g, "iP", vP, 3); aVF = inst(g, "iF", vF, 3); aVK = inst(g, "iK", vK, 2); for (const a of [aVP, aVF, aVK]) a.setUsage(THREE.DynamicDrawUsage); g.instanceCount = NVh; add(g, mat(vehV, vehF, { p: { transparent: true, side: THREE.DoubleSide } }), 5); }
    const satO = (() => { const m = low ? 24 : 64, seg = 22, X = [], Y = []; for (let i = 0; i < m; i++) { const ax = [R() * 2 - 1, R() * 1.6 - 0.8, R() * 2 - 1], ph = R() * 6.283, r = 1.12 + R() * R() * 0.3, w = (0.1 + 0.12 * R()) * (R() < 0.5 ? 1 : -1); for (let s = 0; s < seg; s++) for (const d of [s, s + 1]) { X.push(...ax, ph); Y.push(r, w, d / seg); } } const g = own(new THREE.BufferGeometry()); attr(g, "position", new Float32Array(Y.length), 3); attr(g, "aX", new Float32Array(X), 4); attr(g, "aY", new Float32Array(Y), 3); return put(new THREE.LineSegments(g, mat(satV, satF, { p: ADD })), 9); })();

    /* armies, fleets, their banners and trails: all read their places from one small texture */
    { const k = kit(), skin = [0.86, 0.66, 0.48], steel = [0.72, 0.72, 0.7], civC = [-1, 0, 0], wood = [0.36, 0.2, 0.1], iron = [0.3, 0.31, 0.32];
      k.box(0, 0, 0, 0.17, 0.62, 0.12, civC, [0, 0], 0.8); k.box(0, 0.62, 0, 0.1, 0.22, 0.1, skin, [0, 0]); k.box(0, 0.8, 0, 0.13, 0.09, 0.13, steel, [0, 0]); k.box(0.2, 0.1, 0.05, 0.018, 1.25, 0.018, wood, [0, 0]);
      k.box(0, 0.02, 0, 0.3, 0.26, 0.48, iron, [1, 0], 0.9); k.box(0, 0.28, -0.05, 0.19, 0.2, 0.24, civC, [1, 0]); k.box(0, 0.36, 0.42, 0.035, 0.06, 0.28, iron, [1, 0]);
      k.box(0, -0.05, 0, 0.2, 0.26, 0.5, wood, [2, 0], 0.62); k.tri([-0.2, 0.2, 0.5], [0.2, 0.2, 0.5], [0, 0.26, 0.86], wood, [2, 0]); k.box(0, 0.2, 0.02, 0.022, 1.15, 0.022, wood, [2, 0]); k.quad([-0.48, 0.34, 0], [0.48, 0.34, 0], [0.38, 1.22, 0.12], [-0.38, 1.22, 0.12], civC, [2, 0]); k.quad([-0.25, 0.03, -0.45], [0.25, 0.03, -0.45], [0.05, 0.03, -1.6], [-0.05, 0.03, -1.6], [0.9, 0.95, 1], [2, 0]);
      k.box(0, -0.05, 0, 0.21, 0.24, 0.72, iron, [3, 0], 0.7); k.box(0, 0.19, -0.1, 0.13, 0.2, 0.3, civC, [3, 0]); k.box(0, 0.38, -0.12, 0.06, 0.32, 0.07, wood, [3, 0]); k.quad([-0.25, 0.03, -0.7], [0.25, 0.03, -0.7], [0.05, 0.03, -1.9], [-0.05, 0.03, -1.9], [0.9, 0.95, 1], [3, 0]);
      k.box(0, 0, 0, 0.022, 1.15, 0.022, wood, [4, 0]); k.box(0, 1.15, 0, 0.04, 0.06, 0.04, [0.95, 0.75, 0.3], [4, 0]); for (let i = 0; i < 4; i++) { const a = i / 4, b = (i + 1) / 4, z0 = -a * 0.78, z1 = -b * 0.78, d0 = a * 0.08, d1 = b * 0.08; k.p.push(0, 0.6 + d0, z0, 0, 0.6 + d1, z1, 0, 1.12 - d1, z1, 0, 0.6 + d0, z0, 0, 1.12 - d1, z1, 0, 1.12 - d0, z0); for (const f of [a, b, b, a, b, a]) { k.c.push(...civC); k.e.push(4, f); } }
      const g = ig(k), I = []; attr(g, "aCol", new Float32Array(k.c), 3); attr(g, "aPt", new Float32Array(k.e), 2); for (let a = 0; a < NA; a++) for (let r = 0; r < 7; r++) for (const c of [-1, 0, 1]) I.push(a, r, c, R()); inst(g, "iU", new Float32Array(I), 4); g.instanceCount = I.length / 4;
      const um = mat(unitV, unitF, { cells: 1, u: { uShadow: u(0) } }); um.side = THREE.DoubleSide; warMeshes.push(add(g, um, 0)); const us = mat(unitV, shadowF, { cells: 1, u: { uShadow: u(1) }, p: Object.assign({ side: THREE.DoubleSide }, lifted(4)) }); warMeshes.push(add(g, us, 3));
      const t = new THREE.InstancedBufferGeometry(), q = [], ix = []; for (let i = 0; i < 16; i++) { q.push(i / 15, -1, i / 15, 1); if (i) { const o = 2 * i; ix.push(o - 2, o - 1, o, o, o - 1, o + 1); } } attr(t, "position", new Float32Array(96), 3); attr(t, "aQ", new Float32Array(q), 2); t.setIndex(ix); const sq = new Float32Array(NA); for (let i = 0; i < NA; i++) sq[i] = i; inst(t, "iS", sq, 1); t.instanceCount = NA; warMeshes.push(add(t, mat(trailV, trailF, { cells: 1, p: Object.assign({ side: THREE.DoubleSide }, TR) }), 4)); }

    /* the first camp, and the player's own banners */
    { const seqc = new Float32Array(MAXCITY); for (let i = 0; i < MAXCITY; i++) seqc[i] = i; const seat = (k) => { const g = ig(k); attr(g, "aCol", new Float32Array(k.c), 3); attr(g, "aPt", new Float32Array(k.e), 2); if (iCity) g.setAttribute("iC", iCity); else iCity = inst(g, "iC", cityPos, 3); inst(g, "iS", seqc, 1); g.instanceCount = MAXCITY; return g; };
      const k = kit(), hide = [[0.74, 0.58, 0.38], [0.66, 0.47, 0.29], [0.82, 0.68, 0.48], [0.58, 0.42, 0.28]], wood = [0.33, 0.2, 0.11], skin = [0.72, 0.48, 0.32], N0 = [0, 0];
      /* huts of bent poles, low and round, in the stuff of the land: 0 reeds by the water, 1 timber and bark in the forest, 2 stone and hide in the cold, 3 hides on open ground */
      const hut = (k, V, a, d, R0, H, tone, mark) => { const cx = Math.cos(a) * d, cz = Math.sin(a) * d, m = 12, face = a + Math.PI, long = V === 1 ? 1.35 : 1, prof = V === 0 ? [[1, 0], [0.99, 0.3], [0.86, 0.62], [0.55, 0.88], [0.12, 1.04]] : V === 1 ? [[1, 0], [0.98, 0.36], [0.82, 0.7], [0.46, 0.93], [0.06, 1]] : V === 2 ? [[0.96, 0.26], [0.93, 0.5], [0.76, 0.76], [0.42, 0.94], [0.1, 1]] : [[1, 0], [0.97, 0.36], [0.8, 0.7], [0.45, 0.92], [0.12, 1]];
        const P = (i, j, o) => { const b = ((i + 0.5) / m) * 6.28318, r = R0 * prof[j][0] * (o || 1), x = Math.cos(b) * r, z = Math.sin(b) * r * long, c = Math.cos(face), s = Math.sin(face); return [cx + x * c - z * s, H * prof[j][1] * (o ? 1.015 : 1), cz + x * s + z * c]; }, sh = (c, f) => c.map((v) => v * f), J = (i) => 0.86 + 0.28 * ((i * 0.618 + a) % 1);
        for (let i = 0; i < m; i++) for (let j = 0; j < 4; j++) { const door = i === m - 1 && j === 0; let c = door ? [0.1, 0.06, 0.035] : sh(tone, J(i * 3 + j * 7) * (0.9 + 0.06 * j)); if (V === 0 && j % 2 === 1) c = sh(tone, 0.74 * J(i)); if (mark && j === 1 && !door) c = [-1, 0, 0]; if (j === 3 && V === 3 && i % 3 === 0) c = sh(tone, 0.6); k.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), c, N0); if (door) for (const q of [i, i + 1]) { const g = P(q, 0, 1.03); k.box(g[0], 0, g[2], 0.012, H * prof[1][1] * 1.1, 0.012, wood, N0); } }
        if (V === 2) for (let i = 0; i < 13; i++) { if (i === 12) continue; const b = ((i + 0.5) / m) * 6.28318 - 0.26, r = R0 * 1.02, x = Math.cos(b) * r, z = Math.sin(b) * r, c = Math.cos(face), s = Math.sin(face), g = 0.8 + 0.4 * ((i * 0.37) % 1); if (Math.abs(Math.atan2(Math.sin(b), Math.cos(b))) < 0.25) continue; for (let y = 0; y < 2; y++) k.box(cx + x * c - z * s, y * H * 0.17, cz + x * s + z * c, R0 * 0.21 * g, H * 0.18, R0 * 0.2, sh([0.5, 0.47, 0.42], 0.75 + 0.4 * ((i * 0.618 + y * 0.4) % 1)), N0, 0.92); }
        if (V !== 0) for (let i = 1; i < m; i += V === 1 ? 2 : 3) for (let j = V === 2 ? 1 : 0; j < 4; j++) { const p = P(i, j, 1.025), q = P(i, j + 1, 1.03), p2 = P(i + 0.13, j, 1.025), q2 = P(i + 0.13, j + 1, 1.03); k.quad(p, p2, q2, q, wood, N0); }
        else for (const j of [1, 3]) for (let i = 0; i < m; i++) { const p = P(i, j, 1.03), q = P(i + 1, j, 1.03); k.quad(p, q, [q[0], q[1] + H * 0.05, q[2]], [p[0], p[1] + H * 0.05, p[2]], [0.36, 0.24, 0.12], N0); }
        if (V === 0) for (let i = 0; i < 5; i++) { const b = i * 1.257; k.tri([cx + Math.cos(b) * 0.03, H * 0.98, cz + Math.sin(b) * 0.03], [cx - Math.sin(b) * 0.02, H * 0.98, cz + Math.cos(b) * 0.02], [cx + Math.cos(b) * 0.05, H * 1.25, cz + Math.sin(b) * 0.05], sh(tone, 1.15), N0); } else for (let i = 0; i < 3; i++) { const b = i * 2.1 + a; k.box(cx + Math.cos(b) * 0.018, H * 0.95, cz + Math.sin(b) * 0.018, 0.007, 0.05, 0.007, wood, N0); } };
      const TONE = [[[0.78, 0.65, 0.35], [0.70, 0.60, 0.36], [0.84, 0.70, 0.40]], [[0.46, 0.34, 0.23], [0.52, 0.38, 0.24], [0.40, 0.31, 0.22]], [[0.60, 0.50, 0.40], [0.52, 0.43, 0.35], [0.68, 0.59, 0.49]], [[0.72, 0.54, 0.35], [0.62, 0.44, 0.28], [0.80, 0.66, 0.47]]];
      const PLACE = [[0.2, 0.8, 0.2, 0.27, 0], [1.15, 0.72, 0.17, 0.23, 0], [2.15, 0.82, 0.27, 0.36, 1], [3.3, 0.78, 0.18, 0.24, 0], [4.15, 0.82, 0.21, 0.27, 0], [5.4, 0.86, 0.16, 0.22, 0], [2.75, 1.22, 0.15, 0.21, 0], [0.7, 1.2, 0.16, 0.22, 0]];
      const common = kit(), kits = [0, 1, 2, 3].map((V) => { const q = kit(); PLACE.forEach((t, i) => hut(q, V, t[0], t[1], t[2], t[3] * (V === 1 ? 0.92 : V === 0 ? 1.08 : 1), TONE[V][i % 3], t[4])); return q; });
      for (let i = 0; i < 9; i++) { const a = i * 0.698; k.box(Math.cos(a) * 0.11, 0, Math.sin(a) * 0.11, 0.022, 0.03, 0.022, [0.45, 0.42, 0.38], N0); } for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; k.box(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25, 0.09, 0.035, 0.022, wood, N0); }
      const man = (x, z, c, e, h) => { const q = h || 1; k.box(x, 0, z, 0.021 * q, 0.082 * q, 0.017 * q, c, e, 0.75); k.box(x, 0.082 * q, z, 0.013 * q, 0.026 * q, 0.013 * q, skin, e); k.box(x, 0.101 * q, z, 0.015 * q, 0.012 * q, 0.015 * q, [0.16, 0.09, 0.05], e); };
      const coats = [[-1, 0, 0], [0.62, 0.42, 0.24], [0.8, 0.66, 0.44], [0.5, 0.22, 0.14], [0.36, 0.38, 0.26]]; for (let i = 0; i < 5; i++) { const a = i * 1.15 + 0.35; man(Math.cos(a) * 0.19, Math.sin(a) * 0.19, coats[i], N0, i === 3 ? 0.65 : 0.95); } for (let i = 0; i < 8; i++) man(0.34 + (i % 4) * 0.055 + (i > 5 ? 0.42 : 0), 0, coats[(i * 2) % 5], [1, (i * 0.37 + 0.11) % 1], i % 4 === 2 ? 0.62 : 1);
      for (const x of [-0.14, 0.14]) k.box(1.02 + x, 0, -0.5, 0.01, 0.2, 0.01, wood, N0); k.box(1.02, 0.19, -0.5, 0.16, 0.012, 0.008, wood, N0); for (let i = 0; i < 3; i++) k.box(0.93 + i * 0.09, 0.06, -0.5, 0.034, 0.13, 0.006, hide[(i + 1) % 4], [0, 0]);
      k.box(-0.35, 0, -1.02, 0.17, 0.05, 0.04, [0.44, 0.27, 0.15], N0, 0.6); k.box(-0.35, 0.05, -1.02, 0.13, 0.004, 0.022, [0.14, 0.08, 0.05], N0); for (let i = 0; i < 6; i++) { const x = 0.9 + ((i * 0.37) % 0.4), z = 0.55 + ((i * 0.53) % 0.4); k.box(x, 0.025, z, 0.034, 0.045, 0.022, i % 3 ? [0.86, 0.82, 0.72] : [0.38, 0.28, 0.2], N0); k.box(x + 0.04, 0.05, z, 0.014, 0.025, 0.012, [0.3, 0.22, 0.16], N0); } for (let i = 0; i < 4; i++) k.box(-0.95 + i * 0.045, 0, 0.62, 0.02, 0.05 + 0.02 * (i % 2), 0.09, wood, N0);
      void common; const cm = mat(campV, campF, { cells: 1, u: { uShadow: u(0) } }); cm.side = THREE.DoubleSide; const cs2 = mat(campV, shadowF, { cells: 1, u: { uShadow: u(1) }, p: Object.assign({ side: THREE.DoubleSide }, lifted(4)) });
      kits.forEach((q) => { const a = kit(); for (const w of ["p", "c", "e"]) a[w] = k[w].concat(q[w]); const g = ig(a); attr(g, "aCol", new Float32Array(a.c), 3); attr(g, "aPt", new Float32Array(a.e), 2); const S = { g, iC: inst(g, "iC", new Float32Array(192), 3), iS: inst(g, "iS", new Float32Array(64), 1), m: [] }; g.instanceCount = 0; S.m.push(add(g, cm, 0), add(g, cs2, 3)); campSets.push(S); campMeshes.push(S.m[0], S.m[1]); });
      const f = kit(); f.box(0, 0, 0, 0.022, 1.15, 0.022, wood, N0); f.box(0, 1.15, 0, 0.05, 0.08, 0.05, [1.1, 0.8, 0.3], N0); for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, z0 = -a * 0.8, z1 = -b * 0.8, cut = (x) => 0.06 * x + (x > 0.9 ? 0.05 : 0); f.p.push(0, 0.62 + cut(a), z0, 0, 0.62 + cut(b), z1, 0, 1.12 - cut(b), z1, 0, 0.62 + cut(a), z0, 0, 1.12 - cut(b), z1, 0, 1.12 - cut(a), z0); for (const q of [a, b, b, a, b, a]) { f.c.push(-1, 0, 0); f.e.push(0, q); } }
      const fm = mat(flagV, unitF, { cells: 1 }); fm.side = THREE.DoubleSide; flagM = add(seat(f), fm, 1); flagM.visible = false; }

    /* ---------------------------------------------------------------- the near layer
       Props are made cell by cell, from the seed alone, when the eye comes close; the cells around the view are then packed into one instanced mesh per kind.
       Nothing of it is drawn from orbit. */
    const near = (() => {
      const M = 0.00112, dens = low ? 0.35 : 1, BI = world.biome, kinds = {}, order = [], F16 = 14, NC0 = new Map(), CC = new Map(), wood = [0.36, 0.23, 0.13], dark = [0.22, 0.14, 0.085], stoneC = [0.52, 0.48, 0.42];
      const pk = () => { const K = { p: [], c: [], e: [], n: [], tri(a, b, d, col, pt, na, nb, nd) { K.p.push(...a, ...b, ...d); const z = [0, 0, 0]; K.n.push(...(na || z), ...(nb || na || z), ...(nd || na || z)); for (let i = 0; i < 3; i++) { K.c.push(...col); K.e.push(...(pt || [0, 0])); } return K; }, quad(a, b, d, f, col, pt) { K.tri(a, b, d, col, pt); return K.tri(a, d, f, col, pt); },
        box(cx, cy, cz, sx, sy, sz, col, pt, tp) { const t = tp == null ? 1 : tp, v = (i, j, k) => [cx + i * sx * (j ? t : 1), cy + j * sy, cz + k * sz * (j ? t : 1)], q = (a, b, d, f) => K.quad(a, b, d, f, col, pt); q(v(-1, 0, 1), v(1, 0, 1), v(1, 1, 1), v(-1, 1, 1)); q(v(1, 0, -1), v(-1, 0, -1), v(-1, 1, -1), v(1, 1, -1)); q(v(1, 0, 1), v(1, 0, -1), v(1, 1, -1), v(1, 1, 1)); q(v(-1, 0, -1), v(-1, 0, 1), v(-1, 1, 1), v(-1, 1, -1)); q(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1)); return K; },
        blob(x, y, z, r, sy, col, pt, seed, det) { const g = new THREE.IcosahedronGeometry(1, det == null ? 1 : det), a = g.attributes.position, S = A.rng("blob" + seed), J = new Map(), P = (i) => { const k = [a.getX(i), a.getY(i), a.getZ(i)], id = k.map((v) => v.toFixed(2)).join(); if (!J.has(id)) J.set(id, 0.8 + S() * 0.38); const j = J.get(id) * r; return [[x + k[0] * j, y + k[1] * j * sy, z + k[2] * j], k]; }; for (let i = 0; i < a.count; i += 3) { const A0 = P(i), B0 = P(i + 1), C0 = P(i + 2), h = (A0[1][1] + B0[1][1] + C0[1][1]) / 3, c = col[0] < 0 ? [col[0], col[1] * (0.86 + 0.24 * h), 0] : col.map((v) => v * (0.9 + 0.18 * h)); K.tri(A0[0], B0[0], C0[0], c, pt, A0[1], B0[1], C0[1]); } g.dispose(); return K; },
        cone(x, y, z, r0, r1, h, m, col, pt, lean) { const l = lean || [0, 0]; for (let i = 0; i < m; i++) { const a = (i / m) * 6.28318, b = ((i + 1) / m) * 6.28318, V = (q, r, yy, k) => [x + Math.cos(q) * r + l[0] * k, yy, z + Math.sin(q) * r + l[1] * k], N = (q) => [Math.cos(q) * 0.9, 0.45, Math.sin(q) * 0.9]; K.tri(V(b, r0, y, 0), V(a, r0, y, 0), V(a, r1, y + h, 1), col, pt, N(b), N(a), N(a)); if (r1 > 0.02) K.tri(V(b, r0, y, 0), V(a, r1, y + h, 1), V(b, r1, y + h, 1), col, pt, N(b), N(a), N(b)); } return K; } }; return K; };
      const kind = (name, cap, build, o) => { kinds[name] = Object.assign({ name, cap: Math.max(8, Math.round(cap * dens)), build, n: 0 }, o); order.push(name); };
      const LF = (g) => [-2, g, 0], leg4 = (K, x, z, h, r, col) => { let i = 1; for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * x, 0, b * z, r, h, r, col, [i++, h]); };
      /* plants */
      kind("tuft", 6200, (K) => { for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.1 + 0.09 * i, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.65 + 0.4 * ((i * 0.618) % 1), c = Math.cos(a + 1.3) * 0.09, s = Math.sin(a + 1.3) * 0.09; K.tri([x - c, 0, z - s], [x + c, 0, z + s], [x + Math.cos(a) * 0.3, h, z + Math.sin(a) * 0.3], LF(0.85 + 0.09 * i), [8, 0.16], [0, 1, 0]); } }, { flat: 1 });
      kind("flower", 1500, (K) => { for (let i = 0; i < 5; i++) { const a = i * 2.4, r = 0.2 + 0.16 * i, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.42 + 0.1 * (i % 3); K.tri([x - 0.05, 0, z], [x + 0.05, 0, z], [x, h, z], LF(0.8), [8, 0.12], [0, 1, 0]); K.tri([x - 0.17, h, z - 0.1], [x + 0.17, h, z - 0.1], [x, h + 0.05, z + 0.19], [-6, 1, 0], [8, 0.12], [0, 1, 0]).tri([x - 0.14, h + 0.02, z + 0.1], [x + 0.14, h + 0.02, z + 0.1], [x, h + 0.08, z - 0.17], [-6, 0.9, 0], [8, 0.12], [0, 1, 0]); } }, { flat: 1 });
      kind("reed", 1500, (K) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt(i) * 1.4, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 1.5 + 0.7 * ((i * 0.618) % 1); K.tri([x - 0.06, 0, z], [x + 0.06, 0, z], [x + 0.12, h, z + 0.05], i % 3 ? [0.42, 0.47, 0.18] : [0.6, 0.52, 0.24], [8, 0.07], [0.2, 0.9, 0.2]); if (i % 3 === 0) K.box(x + 0.08, h * 0.72, z + 0.03, 0.05, 0.36, 0.05, [0.33, 0.19, 0.1], [8, 0.07]); } }, { flat: 1 });
      kind("stone", 900, (K) => { K.blob(0, 0.12, 0, 0.6, 0.62, stoneC, 0, "s1", 0).blob(0.62, 0.02, 0.3, 0.3, 0.6, [0.6, 0.55, 0.47], 0, "s2", 0); });
      kind("bush", 900, (K) => { K.blob(0, 0.5, 0, 0.8, 0.75, LF(0.86), [8, 0.02], "b1", 0).blob(0.6, 0.35, 0.3, 0.55, 0.75, LF(1.0), [8, 0.02], "b2", 0).blob(-0.5, 0.3, 0.45, 0.45, 0.7, LF(0.75), [8, 0.02], "b3", 0); });
      kind("log", 130, (K) => { K.box(0, 0.05, 0, 2.1, 0.42, 0.22, wood).box(0.7, 0.3, 0.3, 0.08, 0.5, 0.3, dark).box(-2.12, 0.05, 0, 0.03, 0.42, 0.22, [0.7, 0.54, 0.34]); K.blob(1.2, 0.42, 0, 0.3, 0.4, LF(1), 0, "moss", 0); });
      kind("stump", 260, (K) => { K.cone(0, 0, 0, 0.38, 0.28, 0.5, 7, wood).cone(0, 0.5, 0, 0.28, 0.01, 0.02, 7, [0.75, 0.58, 0.36]); });
      /* trees: x = 1 unit is about 0.42 of a tree's height, matched to the simple shapes they stand in for */
      const T = 1 / 0.0068, cap = 1500; const tr = { tree: 1 };
      kind("spruce", cap, (K) => { K.box(0, 0, 0, 0.045, 0.3, 0.045, dark); for (let i = 0; i < 4; i++) K.cone(0, 0.16 + i * 0.27, 0, 0.37 - i * 0.075, 0.03, 0.46 - i * 0.03, 8, LF(0.66 + i * 0.13), [8, 0.02], [0.02, 0.01]); }, tr);
      kind("pine", cap, (K) => { K.box(0, 0, 0, 0.04, 0.85, 0.04, [0.45, 0.26, 0.15], 0, 0.7); K.blob(0, 1.0, 0, 0.27, 0.62, LF(0.82), [8, 0.02], "p1").blob(0.17, 0.78, 0.08, 0.2, 0.55, LF(0.72), [8, 0.02], "p2", 0).blob(-0.15, 0.86, -0.1, 0.18, 0.55, LF(0.9), [8, 0.02], "p3", 0); }, tr);
      kind("oak", cap, (K) => { K.box(0, 0, 0, 0.055, 0.36, 0.055, dark, 0, 0.75); K.blob(0, 0.62, 0, 0.32, 0.85, LF(0.95), [8, 0.018], "o1").blob(0.23, 0.5, 0.1, 0.22, 0.85, LF(0.82), [8, 0.018], "o2").blob(-0.2, 0.52, -0.12, 0.23, 0.85, LF(1.06), [8, 0.018], "o3").blob(0.02, 0.5, 0.24, 0.18, 0.8, LF(0.9), [8, 0.018], "o4", 0); }, tr);
      kind("birch", cap, (K) => { K.box(0, 0, 0, 0.028, 0.62, 0.028, [0.86, 0.83, 0.76], 0, 0.8); for (let i = 0; i < 3; i++) K.box(0.004, 0.12 + i * 0.16, 0.004, 0.029, 0.025, 0.029, [0.2, 0.17, 0.15]); K.blob(0.02, 0.78, 0, 0.21, 1.35, LF(1.16), [8, 0.03], "bi1").blob(-0.09, 0.6, 0.07, 0.14, 1.1, LF(1.05), [8, 0.03], "bi2", 0); }, tr);
      kind("umbrella", 700, (K) => { K.box(0, 0, 0, 0.04, 0.5, 0.04, [0.38, 0.27, 0.18], 0, 0.8).box(0.11, 0.4, 0, 0.09, 0.05, 0.022, [0.38, 0.27, 0.18]).box(-0.09, 0.43, 0.05, 0.09, 0.05, 0.022, [0.38, 0.27, 0.18]); K.blob(0.05, 0.62, 0, 0.42, 0.3, LF(1), [8, 0.012], "u1").blob(-0.2, 0.55, 0.13, 0.25, 0.3, LF(0.86), [8, 0.012], "u2", 0); }, tr);
      kind("palm", 900, (K) => { for (let i = 0; i < 4; i++) K.box(0.03 * i * i * 0.45, i * 0.2, 0, 0.035 - i * 0.004, 0.22, 0.035 - i * 0.004, i % 2 ? [0.44, 0.31, 0.19] : [0.5, 0.36, 0.22]); const x = 0.13; for (let i = 0; i < 8; i++) { const a = i * 0.785, c = Math.cos(a), s = Math.sin(a), w = 0.075, m = [x + c * 0.24, 0.93, s * 0.24], e = [x + c * 0.46, 0.7 + 0.06 * (i % 2), s * 0.46], N0 = [c * 0.3, 0.9, s * 0.3]; K.tri([x, 0.82, 0], [m[0] - s * w, m[1], m[2] + c * w], [m[0] + s * w, m[1], m[2] - c * w], LF(0.95), [8, 0.03], N0).tri([m[0] - s * w, m[1], m[2] + c * w], e, [m[0] + s * w, m[1], m[2] - c * w], LF(1.12), [8, 0.03], N0); } K.blob(x, 0.79, 0, 0.055, 1, [0.4, 0.26, 0.12], 0, "co", 0); }, tr);
      kind("jungle", cap, (K) => { K.box(0, 0, 0, 0.05, 0.72, 0.05, [0.5, 0.42, 0.33], 0, 0.7); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; K.box(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07, 0.03, 0.13, 0.03, [0.45, 0.37, 0.28], 0, 0.2); } K.blob(0, 0.9, 0, 0.34, 0.55, LF(0.92), [8, 0.012], "j1").blob(0.24, 0.74, 0.12, 0.22, 0.5, LF(0.78), [8, 0.012], "j2", 0).blob(-0.22, 0.78, -0.1, 0.23, 0.5, LF(1.1), [8, 0.012], "j3", 0); }, tr);
      kind("cactus", 200, (K) => { const c = [0.27, 0.42, 0.2]; K.cone(0, 0, 0, 0.075, 0.06, 0.62, 7, c).blob(0, 0.62, 0, 0.065, 1, c, 0, "c", 0).box(0.13, 0.26, 0, 0.08, 0.05, 0.035, c).box(0.19, 0.28, 0, 0.035, 0.24, 0.035, c).box(-0.12, 0.36, 0, 0.07, 0.045, 0.03, c).box(-0.17, 0.38, 0, 0.03, 0.16, 0.03, c); }, tr);
      /* animals */
      kind("sheep", 200, (K) => { K.blob(0, 0.62, 0, 0.42, 0.8, [-5, 1, 0], 0, "sh", 1); K.box(0, 0.62, 0.5, 0.12, 0.26, 0.15, [0.2, 0.15, 0.12], [7, 0.2]); leg4(K, 0.17, 0.24, 0.4, 0.05, [0.2, 0.15, 0.12]); });
      kind("deer", 170, (K) => { const c = [0.55, 0.34, 0.19], d = [0.66, 0.46, 0.29]; K.box(0, 0.72, -0.05, 0.19, 0.42, 0.5, c, 0, 0.8).box(0, 0.95, 0.5, 0.09, 0.5, 0.1, c, [7, 0.55], 0.8).box(0, 1.38, 0.62, 0.09, 0.17, 0.19, d, [7, 0.55], 0.8).box(0, 0.98, -0.6, 0.06, 0.16, 0.05, [0.9, 0.85, 0.75]); for (const s of [-1, 1]) K.box(s * 0.12, 1.55, 0.56, 0.022, 0.42, 0.022, dark, [7, 0.55]).box(s * 0.2, 1.75, 0.62, 0.09, 0.03, 0.02, dark, [7, 0.55]); leg4(K, 0.12, 0.36, 0.74, 0.04, d); });
      kind("cattle", 150, (K) => { const c = [-5, 0.85, 0]; K.box(0, 0.62, -0.05, 0.3, 0.58, 0.68, c, 0, 0.86).box(0, 0.85, 0.75, 0.17, 0.36, 0.24, [-5, 0.7, 0], [7, 0.3], 0.85).box(0, 1.17, 0.72, 0.34, 0.05, 0.05, [0.9, 0.86, 0.75], [7, 0.3]); leg4(K, 0.2, 0.5, 0.65, 0.075, [-5, 0.6, 0]); });
      kind("bird", 90, (K) => { const c = [0.93, 0.9, 0.84]; K.tri([-0.12, 0, -0.5], [0.12, 0, -0.5], [0, 0.04, 0.6], c); for (const s of [-1, 1]) K.tri([0, 0.02, 0.3], [0, 0.02, -0.2], [s * 1.15, 0.05, -0.1], c, [s < 0 ? 5 : 6, 0]); }, { air: 1 });
      /* people and what they use */
      kind("person", 1100, (K) => { const sk = [-4, 1, 0], cl = [-3, 1, 0], cd = [-3, 0.78, 0]; K.box(0, 0.5, 0, 0.25, 0.42, 0.17, cd, 0, 0.8).box(0, 0.9, 0, 0.2, 0.42, 0.14, cl, 0, 1.1).box(0, 1.33, 0, 0.12, 0.27, 0.12, sk).box(0, 1.5, -0.02, 0.145, 0.14, 0.15, [0.17, 0.1, 0.06], 0, 0.8); K.box(-0.1, 0, 0, 0.065, 0.55, 0.075, sk, [1, 0.8]).box(0.1, 0, 0, 0.065, 0.55, 0.075, sk, [2, 0.8]); K.box(-0.28, 0.75, 0, 0.055, 0.55, 0.06, cl, [10, 1.28]).box(0.28, 0.75, 0, 0.055, 0.55, 0.06, cl, [11, 1.28]); });
      kind("porter", 320, (K) => { const sk = [-4, 1, 0], cl = [-3, 1, 0]; K.box(0, 0.5, 0, 0.25, 0.42, 0.17, [-3, 0.78, 0], 0, 0.8).box(0, 0.9, 0, 0.2, 0.42, 0.14, cl, 0, 1.1).box(0, 1.33, 0, 0.12, 0.27, 0.12, sk).box(0, 1.62, 0, 0.26, 0.2, 0.26, [0.66, 0.47, 0.25], 0, 1.15).blob(0, 1.86, 0, 0.23, 0.5, [0.86, 0.55, 0.2], 0, "f", 0); K.box(-0.1, 0, 0, 0.065, 0.55, 0.075, sk, [1, 0.8]).box(0.1, 0, 0, 0.065, 0.55, 0.075, sk, [2, 0.8]); for (const s of [-1, 1]) K.box(s * 0.26, 1.2, 0, 0.05, 0.48, 0.055, cl); });
      kind("cart", 40, (K) => { K.box(0, 0.5, -0.9, 0.55, 0.1, 0.95, wood).box(-0.55, 0.6, -0.9, 0.04, 0.35, 0.95, wood).box(0.55, 0.6, -0.9, 0.04, 0.35, 0.95, wood).blob(0, 0.72, -0.9, 0.6, 0.6, [0.84, 0.66, 0.28], 0, "ha", 0); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i * 1.047, b = a + 1.047, z = -0.9, y = 0.42, r = 0.42, P = (q) => [s * 0.66, y + Math.sin(q) * r, z + Math.cos(q) * r]; K.tri([s * 0.66, y, z], P(a), P(b), dark); } K.box(0, 0.55, 0.45, 0.04, 0.06, 0.6, wood).box(0, 0.5, 1.15, 0.24, 0.5, 0.55, [-5, 0.8, 0], 0, 0.85).box(0, 0.72, 1.85, 0.13, 0.3, 0.2, [-5, 0.7, 0]); leg4({ box: (x, y, z, ...a) => K.box(x, y, z + 1.15, ...a) }, 0.15, 0.4, 0.55, 0.06, [-5, 0.6, 0]); });
      kind("stall", 70, (K) => { K.box(0, 0.7, 0, 1.15, 0.1, 0.5, wood); for (const x of [-1.1, 1.1]) for (const z of [-0.6, 0.6]) K.box(x, 0, z, 0.05, z > 0 ? 1.7 : 2.1, 0.05, wood); for (let i = 0; i < 6; i++) { const x0 = -1.3 + i * 0.433, c = i % 2 ? [0.93, 0.86, 0.7] : [-1, 1, 0]; K.quad([x0, 1.66, 0.95], [x0 + 0.433, 1.66, 0.95], [x0 + 0.433, 2.2, -0.75], [x0, 2.2, -0.75], c).quad([x0, 1.42, 0.96], [x0 + 0.433, 1.42, 0.96], [x0 + 0.433, 1.66, 0.95], [x0, 1.66, 0.95], c); } const g = [[0.85, 0.3, 0.14], [0.9, 0.66, 0.2], [0.42, 0.5, 0.18], [0.76, 0.5, 0.3]]; for (let i = 0; i < 6; i++) K.blob(-0.92 + i * 0.37, 0.86, 0, 0.17, 0.6, g[i % 4], 0, "g" + i, 0); });
      kind("well", 14, (K) => { K.cone(0, 0, 0, 0.75, 0.7, 0.6, 9, stoneC).cone(0, 0.5, 0, 0.6, 0.01, 0.01, 9, [0.1, 0.2, 0.22]); for (const s of [-1, 1]) K.box(s * 0.66, 0.5, 0, 0.06, 1.3, 0.06, wood); K.quad([-0.95, 1.7, 0.6], [0.95, 1.7, 0.6], [0.95, 2.2, 0], [-0.95, 2.2, 0], [0.5, 0.32, 0.18]).quad([0.95, 1.7, -0.6], [-0.95, 1.7, -0.6], [-0.95, 2.2, 0], [0.95, 2.2, 0], [0.5, 0.32, 0.18]); });
      kind("laundry", 60, (K) => { for (const s of [-1, 1]) K.box(s * 1.7, 0, 0, 0.05, 1.65, 0.05, wood); K.box(0, 1.56, 0, 1.7, 0.02, 0.02, [0.8, 0.75, 0.65]); const c = [[0.93, 0.9, 0.82], [-1, 1, 0], [0.86, 0.64, 0.3], [0.93, 0.9, 0.82], [0.45, 0.55, 0.6]]; for (let i = 0; i < 5; i++) { const x = -1.35 + i * 0.56, h = 0.62 + 0.25 * (i % 2); K.quad([x, 1.56 - h, 0], [x + 0.46, 1.56 - h, 0], [x + 0.46, 1.57, 0], [x, 1.57, 0], c[i], [9, 1]); } });
      kind("fence", 420, (K) => { for (let i = 0; i < 4; i++) K.box(-1.2 + i * 0.8, 0, 0, 0.055, 0.72, 0.055, wood); for (const y of [0.28, 0.56]) K.box(0, y, 0.05, 1.28, 0.07, 0.03, [0.44, 0.29, 0.17]); });
      kind("wood", 70, (K) => { for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) K.box(-0.62 + r * 0.16 + i * 0.32, r * 0.27, 0, 0.14, 0.25, 0.6, i % 2 ? wood : [0.46, 0.31, 0.18]); });
      kind("barrel", 160, (K) => { K.cone(0, 0, 0, 0.27, 0.34, 0.38, 8, [0.46, 0.29, 0.16]).cone(0, 0.38, 0, 0.34, 0.27, 0.36, 8, [0.5, 0.33, 0.19]).cone(0, 0.74, 0, 0.27, 0.01, 0.01, 8, [0.34, 0.21, 0.12]).box(0.75, 0, 0.1, 0.33, 0.55, 0.33, [0.6, 0.44, 0.26]); });
      kind("hay", 110, (K) => { K.cone(0, 0, 0, 0.8, 0.6, 0.7, 9, [0.83, 0.65, 0.28]).cone(0, 0.7, 0, 0.6, 0.04, 0.75, 9, [0.9, 0.72, 0.33]); });
      kind("rack", 40, (K) => { for (const s of [-1, 1]) K.box(s * 1, 0, 0, 0.05, 1.2, 0.05, wood); K.box(0, 1.12, 0, 1.05, 0.05, 0.05, wood); for (let i = 0; i < 6; i++) K.box(-0.8 + i * 0.32, 0.72, 0, 0.09, 0.4, 0.025, i % 2 ? [0.62, 0.6, 0.55] : [0.66, 0.42, 0.26], [9, 0.4]); });
      kind("boat", 60, (K) => { const h = [0.44, 0.26, 0.15], b = [[-0.6, 0.5, -1.7], [0.6, 0.5, -1.7], [0.72, 0.42, 0.8], [0, 0.75, 2.3], [-0.72, 0.42, 0.8]], k = [[-0.3, -0.15, -1.4], [0.3, -0.15, -1.4], [0.36, -0.15, 0.7], [0, -0.05, 1.8], [-0.36, -0.15, 0.7]]; for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; K.quad(k[i], k[j], b[j], b[i], h); } K.quad([-0.55, 0.22, -1.6], [0.55, 0.22, -1.6], [0.6, 0.22, 0.8], [-0.6, 0.22, 0.8], [0.6, 0.42, 0.25]); K.box(0, 0.1, 0.3, 0.05, 3.1, 0.05, wood); K.tri([0, 0.75, 0.25], [0, 0.75, -1.55], [0, 3.1, 0.25], [-1, 1, 0], [9, 0.5]).tri([0, 0.75, 0.4], [0, 0.85, 1.9], [0, 2.7, 0.35], [0.93, 0.87, 0.74], [9, 0.5]); K.box(0, 0.22, -0.8, 0.17, 0.72, 0.13, [-3, 1, 0], 0, 0.9).box(0, 0.94, -0.8, 0.1, 0.22, 0.1, [-4, 1, 0]); });

      /* meshes: one per kind, plus its flat shadow */
      const fill = (src) => src.replace("EAST_", EAST).replace("CITY_", CITY).replace("NEARV_", NEARV);
      const m1 = mat(fill(propV), propF, { cells: 1, cloud: 1, u: { uShadow: u(0) } }), m2 = low ? null : mat(fill(propV), shadowF, { cells: 1, u: { uShadow: u(1) }, p: Object.assign({ side: THREE.DoubleSide }, lifted(4)) }); m1.side = THREE.DoubleSide;
      const buf = (g, cap) => { const o = {}; for (const [k, s] of [["iP", 3], ["iQ", 3], ["iD", 4], ["iE", 4]]) { o[k] = inst(g, k, new Float32Array(cap * s), s); o[k].setUsage(THREE.DynamicDrawUsage); } return o; };
      for (const name of order) { const k = kinds[name], K = pk(); k.build(K); const g = ig(K); attr(g, "aCol", new Float32Array(K.c), 3); attr(g, "aPt", new Float32Array(K.e), 2); attr(g, "aN", new Float32Array(K.n), 3); k.cap = Math.min(k.cap, 7000); k.b = buf(g, k.cap); g.instanceCount = 0; k.g = g; k.mesh = add(g, m1, 0); k.mesh.visible = false; k.tris = K.p.length / 9; k.shade = !low && !k.flat ? add(g, m2, 3) : null; if (k.shade) k.shade.visible = false; }
      const pathG = new THREE.InstancedBufferGeometry(), NPATH = low ? 160 : 480; let pathB, pathM; { const q = [], ix = [], m = 8; for (let i = 0; i <= m; i++) { q.push(i / m, -1, i / m, 1); if (i) { const o = 2 * i; ix.push(o - 2, o - 1, o, o, o - 1, o + 1); } } attr(pathG, "position", new Float32Array((m + 1) * 6), 3); attr(pathG, "aQ", new Float32Array(q), 2); pathG.setIndex(ix); pathB = buf(pathG, NPATH); pathG.instanceCount = 0; pathM = add(pathG, mat(fill(pathV), pathF, { cells: 1, cloud: 1, p: Object.assign({ side: THREE.DoubleSide }, lifted(4)) }), 2); pathM.visible = false; }
      const NSM = low ? 60 : 260, smG = new THREE.InstancedBufferGeometry(); let smB, smS, smM; attr(smG, "position", new Float32Array(12), 3); attr(smG, "aQ", new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2); smG.setIndex([0, 1, 2, 0, 2, 3]); smB = buf(smG, NSM); smS = inst(smG, "iS", new Float32Array(NSM * 4), 4); smG.instanceCount = 0; smM = add(smG, mat(fill(haze2V), haze2F, { cells: 1, p: PRE }), 7); smM.visible = false;

      /* one cell of land or sea */
      const riverAt = new Map(); for (const path of world.riverPaths) for (let i = 1; i + 1 < path.length; i++) if (!riverAt.has(path[i])) riverAt.set(path[i], [path[i - 1], path[i], path[i + 1]]);
      const putIn = (o, name, d, r, size, turn, seed, mo, q, rq, slot, rank, cell, rm) => { (o[name] || (o[name] = [])).push(d[0] * r, d[1] * r, d[2] * r, q ? q[0] * rq : 0, q ? q[1] * rq : 0, q ? q[2] * rq : 0, size, turn, seed, mo, slot, rank, cell, rm || 0); };
      const treesOf = treeList;
      function cellProps(i) { let o = NC0.get(i); if (o) return o; o = {}; NC0.set(i, o); const Q = A.rng(world.seed + ":near:" + i), x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2], b = BI[i], at = (rad) => offset(x, y, z, Q() * 6.283, Math.sqrt(Q()) * (rad || 0.0205)), hgt = (d) => (rv0 && bankAt(d) < 0.0012 ? -1 : world.elevationAt(d[0], d[1], d[2])), rv0 = riverPts.has(i) || [0, 1, 2, 3, 4, 5].some((k) => nbr[6 * i + k] >= 0 && riverPts.has(nbr[6 * i + k]));
        const town = history.cities.some((c) => c.cell === i);
        const put = (name, m, size, f) => { m = Math.floor(m * dens) + (Q() < (m * dens) % 1 ? 1 : 0); for (let k = 0; k < m; k++) { const d = at(), h = hgt(d); if (h < 0.006 || h > 0.45) continue; putIn(o, name, d, surfR(d[0], d[1], d[2]) - 0.0001, size * Q.range(0.7, 1.35), Q() * 6.283, Q(), 0, null, 0, -1, 0, i); if (f) f(d); } };
        if (sea(i)) { let shoreN = 0; for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0 && !sea(j)) shoreN++; } if (shoreN) { if (Q() < 0.5) { const d = at(0.008); for (let k = 0; k < 3; k++) putIn(o, "bird", d, 1.002, M * 0.9, 0, Q(), 3, null, 0, -1, 0, i); } for (let k = 0; k < 5; k++) { const d = at(), h = hgt(d); if (h > 0.004 && h < 0.03) putIn(o, "stone", d, surfR(...d), M * Q.range(0.6, 1.3), Q() * 6, Q(), 0, null, 0, -1, 0, i); } } return o; }
        /* 2 ice, 3 tundra, 4 taiga, 5 forest, 6 grass, 7 desert, 8 savanna, 9 rainforest, 10 mountain, 11 marsh */
        const G = { 3: 26, 4: 30, 5: 56, 6: 105, 7: 7, 8: 78, 9: 50, 10: 9, 11: 85 }[b] || 0, Fl = { 3: 5, 4: 3, 5: 9, 6: 22, 8: 6, 9: 7, 11: 10 }[b] || 0, St = { 2: 2, 3: 10, 4: 4, 5: 4, 6: 4, 7: 9, 8: 5, 9: 2, 10: 20, 11: 2 }[b] || 0, Bu = { 3: 4, 4: 5, 5: 12, 6: 7, 7: 3, 8: 8, 9: 16, 10: 2, 11: 8 }[b] || 0;
        const cl = at(), cl2 = at(); for (let k = 0, m = G * dens; k < m; k++) { let d = at(); if (k % 3) { const c = k % 2 ? cl : cl2; d = offset(c[0], c[1], c[2], Q() * 6.283, Math.abs(Q() + Q() - 1) * 0.013); } const h = hgt(d); if (h < 0.012 || h > 0.4) continue; putIn(o, "tuft", d, surfR(...d) - 0.0001, M * (b === 8 ? 2.1 : 1.6) * Q.range(0.55, 1.35), Q() * 6.283, Q(), 0, null, 0, -1, 0, i); }
        for (let g = 0; g < 2 && Fl; g++) { const c = at(), hue = Q(); for (let k = 0, m = (Fl / 2) * dens; k < m; k++) { const d = offset(c[0], c[1], c[2], Q() * 6.283, Q() * 0.0055); if (hgt(d) < 0.012) continue; putIn(o, "flower", d, surfR(...d), M * Q.range(1.1, 1.8), Q() * 6, ((Math.floor(hue * 10) + Q() * 0.999) / 7.7) % 1, 0, null, 0, -1, 0, i); } }
        put("stone", St, M * (b === 10 ? 1.7 : 1)); put("bush", Bu, M * 1.0);
        if (b === 4 || b === 5 || b === 9) { put("log", 0.8, M * 0.95); put("stump", 0.5, M); }
        /* reeds and pebbles along the river, in clumps on both banks */
        const rv = riverPts.get(i); if (rv) for (let k = 0; k < rv.length * 7 * dens; k++) { const q = rv[Math.floor((Math.floor(Q() * rv.length) + Math.floor(k / 9) * 5) % rv.length)], p = offset(q[0], q[1], q[2], Q() * 6.283, q[3] * 1.02 + Q() * Q() * 0.0042); if (hgt(p) < 0.004 || bankAt(p) < 0.0001) continue; putIn(o, k % 4 ? "reed" : k % 8 ? "stone" : "bush", p, surfR(...p), M * Q.range(0.55, 1), Q() * 6, Q(), 0, null, 0, -1, 0, i); }
        else if (world.elev[i] < 0.06) for (let k = 0; k < 22 * dens; k++) { const d = at(), h = hgt(d); if (h > 0.003 && h < 0.012) putIn(o, Q() < 0.75 ? "reed" : "stone", d, surfR(...d), M * Q.range(0.55, 0.95), Q() * 6, Q(), 0, null, 0, -1, 0, i); }
        /* herds keep to open land and to the edge of the forest */
        const wild = { 3: ["deer", 0.3], 4: ["deer", 0.35], 5: ["deer", 0.45], 6: ["deer", 0.4], 8: ["cattle", 0.55], 10: ["sheep", 0.3], 11: ["cattle", 0.25] }[b]; if (wild && !town && Q() < wild[1]) { const c = at(0.012), e = offset(c[0], c[1], c[2], Q() * 6.283, 0.009), m = 3 + Math.floor(Q() * 5); for (let k = 0; k < m; k++) { const p = offset(c[0], c[1], c[2], Q() * 6.283, Q() * 0.0045), q = offset(e[0], e[1], e[2], Q() * 6.283, Q() * 0.0045); if (hgt(p) < 0.012 || hgt(q) < 0.012) continue; const md = offset((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0, 0); putIn(o, wild[0], p, surfR(...p), M * (k === m - 1 ? 0.65 : 1) * (wild[0] === "sheep" ? 0.9 : 1.05), 0, Q(), 2, q, surfR(...q), -1, 0, i, surfR(...md)); } }
        if (Q() < 0.12) { const d = at(); for (let k = 0; k < 4; k++) putIn(o, "bird", d, surfR(...d) + 0.004, M * 0.8, 0, Q(), 3, null, 0, -1, 0, i); }
        /* the same trees as from orbit, in the shapes of their land */
        for (const t of treesOf.get(i) || []) { const r = Math.hypot(t[0], t[1], t[2]), d = [t[0] / r, t[1] / r, t[2] / r], sd = t[5]; let k = t[6] ? "oak" : "spruce"; if (t[6]) { if (b === 9) k = sd < 0.3 ? "palm" : "jungle"; else if (b === 8) k = "umbrella"; else if (b === 5) k = sd < 0.3 ? "birch" : "oak"; else if (b === 6) k = sd < 0.4 ? "birch" : "oak"; else if (b === 11) k = sd < 0.5 ? "birch" : "oak"; } else if (b === 5 || sd < 0.3) k = "pine"; putIn(o, k, d, r - 0.0002, t[3] * (k === "palm" || k === "jungle" ? 1.15 : 1.05), t[4], sd, 0, null, 0, -1, 0, i); }
        if (b === 7) put("cactus", 1.6, 0.0062); return o; }

      /* one town: paths, yards, market, animals, people, boats. Everything carries the rank from which the town has it. */
      function townProps(c) { const cell = cities[c].cell, L = layout(c); let o = CC.get(cell); if (o && o.L === L && o.c === c) return o.o; o = {}; CC.set(cell, { L, c, o }); const Q = A.rng(world.seed + ":town:" + cell), H = [], x = pos[3 * cell], y = pos[3 * cell + 1], z = pos[3 * cell + 2], sc = L.sc;
        for (let i = 0; i < L.P.length / 3; i++) if (L.E[2 * i] === 0 || L.E[2 * i] === 6 || L.E[2 * i] === 5) { const P = [L.P[3 * i], L.P[3 * i + 1], L.P[3 * i + 2]], l = Math.hypot(...P); H.push({ d: P.map((v) => v / l), rank: L.D[3 * i], rot: L.D[3 * i + 2], k: L.E[2 * i] }); }
        const R0 = (d) => surfR(d[0], d[1], d[2]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), clear = (d, m) => H.every((h) => dist(h.d, d) > m), mid = (a, b) => offset((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0, 0);
        const put = (name, d, size, turn, rank, mo, q) => { if (!d || !dry(d)) return; putIn(o, name, d, R0(d) - 0.0001, size, turn, Q(), mo || 0, q, q ? R0(q) : 0, c, rank, cell, q ? R0(mid(d, q)) : 0); };
        const side = (h, along, out) => { const s = Math.sin(h.rot), k = Math.cos(h.rot); return offset(h.d[0], h.d[1], h.d[2], Math.atan2(along * s + out * k, along * k - out * s), Math.hypot(along, out)); };
        /* each house is tied to the nearest one before it: a net that grows with the town */
        const net = []; for (let i = 1; i < H.length; i++) { let b = 0, bd = 9; for (let j = 0; j < i; j++) { const d = dist(H[i].d, H[j].d) + 0.004 * H[j].rank; if (d < bd) { bd = d; b = j; } } const wet = !dry(mid(H[i].d, H[b].d)); if (!wet) { net.push([H[i].d, H[b].d, H[i].rank]); put("path", H[i].d, 0.0011, 0, H[i].rank, 6, H[b].d); if (i % 6 === 0 && i > 6) { const j = Math.floor(i / 2); if (dry(mid(H[i].d, H[j].d))) { net.push([H[i].d, H[j].d, H[i].rank]); put("path", H[i].d, 0.0009, 0, H[i].rank, 6, H[j].d); } } } }
        const out = []; for (let k = 0; k < 7; k++) { const a = k * 0.9 + Q() * 0.5, p = offset(x, y, z, a, 0.02 * sc), q = offset(x, y, z, a + 0.15, 0.056 * sc); if (dry(p) && dry(q) && dry(mid(p, q))) { out.push([p, q, 0.12 + k * 0.05]); put("path", p, 0.0013, 0, 0.1 + k * 0.05, 6, q); } }
        /* from the very first fire: a few beasts, gatherers, boats drawn up, drying racks */
        { const w = campSpot(cell), l = Math.hypot(...w.p), cc = w.p.map((v) => v / l); const out2 = (a, b) => offset(cc[0], cc[1], cc[2], Q() * 6.283, Q.range(a, b)); for (let k = 0; k < 9; k++) { const d = out2(0.021, 0.036), e = offset(cc[0], cc[1], cc[2], Q() * 6.283, 0.012); if (k < 5) put(k % 2 ? "porter" : "person", d, M * 1.45, 0, 0.012, 1, e); else put("person", d, M * 1.45, Q() * 6, 0.012, 5); } const g = out2(0.026, 0.034); for (let k = 0; k < 6; k++) { const p = offset(g[0], g[1], g[2], Q() * 6.283, Q() * 0.005), q = offset(g[0], g[1], g[2], Q() * 6.283, Q() * 0.005); if (dry(p) && dry(q)) put("sheep", p, M * 1.05, 0, 0.012, 2, q); } for (let k = 0; k < 5; k++) put(["wood", "rack", "log", "stump", "stump"][k], out2(0.021, 0.028), M, Q() * 6, 0.012); for (let k = 0; k < 4; k++) { const d = out2(0.022, 0.034); if (dry(d)) put("path", d, 0.0009, 0, 0.012, 6, offset(cc[0], cc[1], cc[2], Q() * 6.283, 0.006)); } }
        /* yards */
        for (let i = 1; i < H.length; i++) { const h = H[i], r = Q(), rk = h.rank + 0.02; if (h.k) continue; const w = 0.0052; if (r < 0.34) { for (const [a, b, t] of [[0, w + 0.0012, 0], [-w, 0.001 + w * 0.6, 1.5708], [w, 0.001 + w * 0.6, 1.5708]]) { const d = side(h, a, b); put("fence", d, M * 1.05, h.rot + t, rk); } if (Q() < 0.6) put("bush", side(h, 0.002, w), M * 0.7, Q() * 6, rk); } else if (r < 0.5) put("laundry", side(h, 0.0004, w), M * 1.05, h.rot + Q.range(-0.4, 0.4), rk); else if (r < 0.62) put("wood", side(h, w, 0.001), M, h.rot + 1.57, rk); else if (r < 0.84) put("barrel", side(h, Q.range(-0.002, 0.003), w - 0.0004), M, Q() * 6, rk);
          if (Q() < 0.3) { const d = side(h, Q.range(-w, w), -w - 0.0008); if (clear(d, 0.0048)) put("oak", d, 0.0046 * Q.range(0.8, 1.2), Q() * 6, rk); } }
        for (const h of H) for (let k = 0; k < 2; k++) if (Q() < 0.7) { const d = side(h, Q.range(-0.004, 0.004), 0.0046 + Q() * 0.0012); if (clear(d, 0.0036)) put("person", d, M * 1.45, Q() * 6.283, h.rank + 0.01, Q() < 0.4 ? 5 : 0); } /* neighbours at the door */
        /* market square: a clearing near the middle */
        let sq = null; for (let k = 0; k < 60 && !sq; k++) { const d = offset(x, y, z, Q() * 6.283, 0.006 + k * 0.0003); if (dry(d) && clear(d, k < 40 ? 0.0066 : 0.0052)) sq = d; } if (sq) { put("well", sq, M * 1.05, Q() * 3, 0.1); for (let k = 0; k < 9; k++) { const a = k * 0.72 + 0.3, d = offset(sq[0], sq[1], sq[2], a, 0.0036 + 0.0024 * (k % 2)); if (clear(d, 0.0038)) put("stall", d, M * 0.95, -a - 1.57, 0.13 + k * 0.05); } for (let k = 0; k < (low ? 8 : 26); k++) { const a = Q() * 6.283, d = offset(sq[0], sq[1], sq[2], a, 0.002 + Q() * 0.0045), e = offset(sq[0], sq[1], sq[2], a + Q.range(0.6, 2.4), 0.002 + Q() * 0.0045); put(k % 5 ? "person" : "porter", d, M * 1.45, 0, 0.1 + k * 0.02, 1, e); } }
        /* people on every path; hands in the fields; herds and hay outside */
        for (const [a, b, rk] of net) { const m = low ? 1 : 2 + Math.floor(Q() * 3); for (let k = 0; k < m; k++) put(Q() < 0.22 ? "porter" : "person", a, M * 1.45, 0, rk, 1, b); }
        for (const [a, b, rk] of out) { for (let j = 0; j < 3; j++) put("person", a, M * 1.45, 0, rk, 1, b); put("porter", b, M * 1.45, 0, rk + 0.05, 1, a); if (Q() < 0.8) put("cart", a, M * 1.1, 0, rk + 0.12, 1, b); }
        for (let k = 0; k < (low ? 14 : 44); k++) { const d = offset(x, y, z, Q() * 6.283, (0.030 + Q() * 0.026) * sc); if (!dry(d) || !clear(d, 0.007)) continue; if (k % 4 === 3) put("hay", d, M * Q.range(0.8, 1.2), Q() * 6, 0.1 + Q() * 0.5); else put("person", d, M * 1.45, Q() * 6.283, 0.08 + (k / 44) * 0.6, 5); }
        for (let g = 0; g < 3; g++) { const c0 = offset(x, y, z, Q() * 6.283, (0.044 + Q() * 0.018) * sc); if (!dry(c0) || !clear(c0, 0.009)) continue; const nm = g === 1 ? "cattle" : "sheep", rk = 0.05 + g * 0.14; for (let k = 0; k < 7; k++) { const p = offset(c0[0], c0[1], c0[2], Q() * 6.283, Q() * 0.0052), q = offset(c0[0], c0[1], c0[2], Q() * 6.283, Q() * 0.0052); if (dry(p) && dry(q)) put(nm, p, M * (k === 6 ? 0.7 : 1), 0, rk, 2, q); } for (let k = 0; k < 8; k++) { const a = k * 0.785, d = offset(c0[0], c0[1], c0[2], a, 0.0066); if (k !== 2) put("fence", d, M * 1.7, -a + 1.57, rk); } put("person", offset(c0[0], c0[1], c0[2], 1, 0.0045), M * 1.45, 2, rk, 0); }
        for (let k = 0; k < 14; k++) { const d = offset(x, y, z, Q() * 6.283, (0.052 + Q() * 0.022) * sc); if (dry(d) && [4, 5, 9].includes(BI[world.nearestCell(...d)])) put(k % 5 === 4 ? "log" : "stump", d, M, Q() * 6, 0.08 + k * 0.03); }
        /* the water front */
        for (let k = 0, m = 0; k < 90 && m < 9; k++) { const d = offset(x, y, z, Q() * 6.283, 0.018 + Q() * 0.055), h = world.elevationAt(d[0], d[1], d[2]); if (h < -0.012) { putIn(o, "boat", d, 1.0009, M * Q.range(0.95, 1.25), 0, Q(), 4, null, 0, c, 0.03 + m * 0.055, cell); m++; if (m % 3 === 1) for (let j = 0; j < 3; j++) putIn(o, "bird", d, 1.001, M * 0.8, 0, Q(), 3, null, 0, c, 0.05, cell); } else if (h > 0.008 && h < 0.014 && k % 2) put("rack", d, M, Q() * 6, 0.05 + 0.3 * Q()); }
        for (let i = 1; i < H.length; i += 3) if (!H[i].k) put("smoke", H[i].d, 1, 0, H[i].rank + 0.03); return o; }

      /* pack: which cells, and into which buffers */
      let cur = -1, wantN = [], done = 0, on = false, dirty = true; const mark = new Int32Array(n), cityOf = new Int16Array(n).fill(-1); let stamp = 0;
      const byCell = () => { cityOf.fill(-1); for (let c = 0; c < NC; c++) if (cities[c].id !== -1) cityOf[cities[c].cell] = c; };
      function gather(c0) { stamp++; const q = [c0]; mark[c0] = stamp; for (let h = 0; h < q.length; h++) for (let k = 0; k < 6; k++) { const j = nbr[6 * q[h] + k]; if (j < 0 || mark[j] === stamp) continue; mark[j] = stamp; if (Math.hypot(pos[3 * j] - pos[3 * c0], pos[3 * j + 1] - pos[3 * c0 + 1], pos[3 * j + 2] - pos[3 * c0 + 2]) < 0.205) q.push(j); } return q; }
      function pack() { const lists = [], used = {}; byCell(); for (const c of wantN) { const a = NC0.get(c); if (a) lists.push(a); } for (const c of wantN) if (cityOf[c] >= 0 && NC0.has(c)) lists.push(townProps(cityOf[c]));
        const write = (name, B, cap) => { let m = 0; for (const o of lists) { const v = o[name]; if (!v) continue; for (let i = 0; i < v.length && m < cap; i += F16, m++) { const p = B.iP.array, q = B.iQ.array, d = B.iD.array, e = B.iE.array; p[3 * m] = v[i]; p[3 * m + 1] = v[i + 1]; p[3 * m + 2] = v[i + 2]; q[3 * m] = v[i + 3]; q[3 * m + 1] = v[i + 4]; q[3 * m + 2] = v[i + 5]; for (let k = 0; k < 4; k++) { d[4 * m + k] = v[i + 6 + k]; e[4 * m + k] = v[i + 10 + k]; } } } for (const k of ["iP", "iQ", "iD", "iE"]) { B[k].updateRange.offset = 0; B[k].updateRange.count = Math.max(1, m * B[k].itemSize); B[k].needsUpdate = true; } return m; };
        for (const name of order) { const k = kinds[name]; k.n = k.g.instanceCount = write(name, k.b, k.cap); } pathG.instanceCount = write("path", pathB, NPATH);
        const one = []; for (const o of lists) if (o.smoke) for (let i = 0; i < o.smoke.length; i += F16) for (let k = 0; k < 6 && one.length < NSM; k++) one.push([o.smoke, i, k]); one.forEach(([v, i, k], m) => { const r = Math.hypot(v[i], v[i + 1], v[i + 2]), up = (r + 0.0092) / r; for (let j = 0; j < 3; j++) smB.iP.array[3 * m + j] = v[i + j] * up; for (let j = 0; j < 4; j++) { smB.iD.array[4 * m + j] = v[i + 6 + j]; smB.iE.array[4 * m + j] = v[i + 10 + j]; } smS.array.set([(k / 6 + v[i + 8]) % 1, v[i + 8], 0, 0], 4 * m); }); for (const b of [smB.iP, smB.iD, smB.iE, smS]) b.needsUpdate = true; smG.instanceCount = one.length; }
      const show = (b) => { for (const name of order) { const k = kinds[name], v = b && k.n > 0; k.mesh.visible = v; if (k.shade) k.shade.visible = v && U.uDet.value > 0.3; } pathM.visible = smM.visible = b; };
      return { trees: treesOf, kinds, reset() { dirty = true; CC.clear(); }, counts: () => { let i = 0, t = 0; for (const name of order) { i += kinds[name].n; t += kinds[name].n * kinds[name].tris; } return { props: i, propTris: t, cells: wantN.length }; },
        tick(snap) { const active = C.d < 2.15 && U.uAir.value > 0.5; U.uFoc.value.copy(focus); const amt = active ? 1 - sstep(1.62, 2.05, C.d) : 0; if (!active) { if (on) { on = false; U.uDet.value = 0; show(false); } return; }
          const c = world.nearestCell(focus.x, focus.y, focus.z); if (c !== cur || dirty) { cur = c; dirty = false; wantN = gather(c); done = 0; } const t0 = root.performance.now(); let fresh = false; while (done < wantN.length && (snap || root.performance.now() - t0 < 3)) { if (!NC0.has(wantN[done])) cellProps(wantN[done]); done++; fresh = true; } if (fresh && (done >= wantN.length)) { pack(); if (NC0.size > 900) { const keep = new Set(wantN); for (const k of NC0.keys()) if (!keep.has(k)) NC0.delete(k); } }
          on = true; U.uDet.value = amt; show(amt > 0.01); } };
    })();

    /* event effects */
    const seq = (m) => { const a = new Float32Array(m); for (let i = 0; i < m; i++) a[i] = i; return a; };
    const quad = (y0) => { const g = new THREE.InstancedBufferGeometry(); attr(g, "position", new Float32Array(12), 3); attr(g, "aQ", new Float32Array([-1, y0, 1, y0, 1, 1, -1, 1]), 2); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    const two = (b, o) => Object.assign({ side: THREE.DoubleSide }, b, o);
    /* founding places and planned moves */
    const NSITE = 16, siteP = new Float32Array(NSITE * 4), siteS = new Float32Array(NSITE); let sites = null, siteHover = -1, sitePicked = -1, siteA = 0; const siteMs = [], arrows = []; let arrowM = null, siteAP, siteAS;
    { const g = quad(-1), g2 = quad(-1); siteAP = inst(g, "iP", siteP, 4); siteAS = inst(g, "iS", siteS, 1); g2.setAttribute("iP", siteAP); g2.setAttribute("iS", siteAS); g.instanceCount = g2.instanceCount = NSITE; siteMs.push(add(g2, mat(siteRV, siteRF, { p: two(ADD, { depthTest: false }) }), 9), add(g, mat(siteV, siteF, { p: two(PRE, { depthTest: false }) }), 11)); for (const m of siteMs) m.visible = false;
      const t = new THREE.InstancedBufferGeometry(), q = [], ix = [], M = 48; for (let i = 0; i <= M; i++) { q.push(i / M, -1, i / M, 1); if (i) { const o = 2 * i; ix.push(o - 2, o - 1, o, o, o - 1, o + 1); } } attr(t, "position", new Float32Array((M + 1) * 6), 3); attr(t, "aQ", new Float32Array(q), 2); t.setIndex(ix); inst(t, "iS", new Float32Array([0, 1, 2, 3, 4, 5, 6, 7]), 1); t.instanceCount = 8; arrowM = add(t, mat(arrowV, arrowF, { p: Object.assign({ side: THREE.DoubleSide }, PRE) }), 10); arrowM.visible = false; }
    const ARROW = { war: [0.95, 0.2, 0.07], raid: [1.0, 0.36, 0.08], siege: [0.75, 0.12, 0.05], hold: [0.5, 0.42, 0.3], found: [1.05, 0.74, 0.3], settle: [1.05, 0.74, 0.3], trade: [0.35, 0.62, 0.42], gift: [1.1, 0.8, 0.4] };
    function showSites(list) { sitePicked = siteHover = -1; if (!list || !list.length) { sites = null; return; } sites = list.slice(0, NSITE); siteP.fill(0); sites.forEach((s, i) => { const c = s.cell, r = urad[c]; siteP.set([pos[3 * c] * r, pos[3 * c + 1] * r, pos[3 * c + 2] * r, 0], 4 * i); }); for (const m of siteMs) m.visible = true; }
    function siteAt(x, y, touch) { if (!sites) return -1; let b = -1, bd = touch ? 34 : 24; for (let i = 0; i < sites.length; i++) { proj(siteP[4 * i], siteP[4 * i + 1], siteP[4 * i + 2], po); if (!po.visible) continue; const dx = po.x - x, dy = y - po.y, q = Math.hypot(dx, dy < -33 ? dy + 33 : dy > 0 ? dy : 0); if (q < bd) { bd = q; b = i; } } return b; }
    function arrow(from, to, kind) { if (from == null || !(from >= 0)) { for (const a of arrows) a.want = 0; return; } const old = arrows.find((a) => a.from === from && a.to === to); if (kind == null) { if (old) old.want = 0; return; } if (!(to >= 0) || from === to) return; const a = old || { from, to, on: 0, slot: -1 }; a.want = 1; a.col = ARROW[kind] || ARROW.war; if (!old) { for (let i = 0; i < 8 && a.slot < 0; i++) if (!arrows.some((q) => q.slot === i)) a.slot = i; if (a.slot < 0) return; arrows.push(a); } const i = a.slot; U.uArF.value[i].set(pos[3 * from], pos[3 * from + 1], pos[3 * from + 2], a.on); U.uArT.value[i].set(pos[3 * to], pos[3 * to + 1], pos[3 * to + 2], 0); U.uArC.value[i].set(a.col[0], a.col[1], a.col[2], 1); }
    function setPlayer(id) { U.uPlayer.value = id == null ? -1 : id; flagM.visible = id != null; }
    function tickGame(dt) { const q = 1 - Math.exp(-dt * 5); if (sites || siteA > 0.01) { siteA += ((sites ? 1 : 0) - siteA) * q; for (let i = 0; i < NSITE; i++) { siteP[4 * i + 3] = sites ? (i < sites.length ? siteA : 0) : siteP[4 * i + 3] * (1 - q); siteS[i] += ((i === sitePicked ? 1 : i === siteHover ? 0.45 : 0) - siteS[i]) * q; } siteAP.needsUpdate = siteAS.needsUpdate = true; if (!sites && siteA <= 0.01) { siteA = 0; for (const m of siteMs) m.visible = false; } }
      if (arrows.length) { for (let i = arrows.length - 1; i >= 0; i--) { const a = arrows[i]; a.on = a.want ? Math.min(1, a.on + (reduced ? 1 : dt * 1.3)) : a.on * (1 - q); U.uArF.value[a.slot].w = a.want ? a.on : a.on < 0.02 ? 0 : a.on; if (!a.want && a.on < 0.02) { U.uArF.value[a.slot].w = 0; arrows.splice(i, 1); } } } arrowM.visible = arrows.length > 0; }

    let patchM, puffM, beamM, cometM, dustO; const dustN = low ? 4000 : 14000;
    { const g = new THREE.InstancedBufferGeometry(), q = [], I = [], NR = 16, NA = 48; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { q.push(i / NR, (j / NA) * 6.28318); if (i < NR && j < NA) { const o = i * (NA + 1) + j; I.push(o, o + NA + 1, o + 1, o + 1, o + NA + 1, o + NA + 2); } } attr(g, "position", new Float32Array((q.length / 2) * 3), 3); attr(g, "aQ", new Float32Array(q), 2); g.setIndex(I); inst(g, "iS", seq(NP), 1); g.instanceCount = NP; patchM = add(g, mat(patchV, patchF, { p: two(PRE, { depthTest: false }) }), 6); }
    { const g = quad(-1), per = low ? 26 : 56, Hh = new Float32Array(NP * per * 4); for (let i = 0; i < NP * per; i++) Hh.set([Math.floor(i / per), R(), R(), (i % per) / per], 4 * i); inst(g, "iH", Hh, 4); g.instanceCount = NP * per; puffM = add(g, mat(puffV, puffF, { p: two(PRE) }), 9); }
    { const g = quad(-1), per = low ? 9 : 16, Hh = new Float32Array(NE * per * 4); for (let i = 0; i < NE * per; i++) Hh.set([Math.floor(i / per), R(), R(), (i % per) / per], 4 * i); inst(g, "iH", Hh, 4); g.instanceCount = NE * per; add(g, mat(emitV, puffF, { p: two(PRE) }), 8); }
    { const g = quad(0); inst(g, "iS", seq(NP), 1); g.instanceCount = NP; beamM = add(g, mat(beamV, beamF, { p: two(ADD) }), 9); }
    { const q = quad(0), g = new THREE.BufferGeometry(); g.setAttribute("position", q.attributes.position); g.setAttribute("aQ", q.attributes.aQ); g.setIndex(q.index); cometM = add(g, mat(cometV, cometF, { p: two(ADD) }), -7); }
    { const D = new Float32Array(dustN * 4); for (let i = 0; i < D.length; i++) D[i] = R(); const g = own(new THREE.BufferGeometry()); attr(g, "position", new Float32Array(dustN * 3), 3); attr(g, "aD", D, 4); dustO = put(new THREE.Points(g, mat(dustV, dustF, { p: ADD })), 12); dustO.visible = false; }

    /* bake clouds and nebula once per world */
    { const bs = new THREE.Scene(), bg = new THREE.BoxGeometry(2, 2, 2), bm = mat(plainV, bakeF, { u: { uCS: u(new THREE.Vector4(art.band || 0, art.wisp || 0, ar() * 7, ar() * 7)), tSky: u(null) }, p: { side: THREE.BackSide, depthWrite: false } }), me = new THREE.Mesh(bg, bm); me.frustumCulled = false; bs.add(me); renderer.autoClear = true; new THREE.CubeCamera(0.1, 10, skyRT).update(renderer, bs); renderer.autoClear = false; bg.dispose(); }

    /* post chain: bloom, diorama focus, grading */
    const pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), ps = new THREE.Scene(), pg = own(new THREE.BufferGeometry()); attr(pg, "position", new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3);
    const pm = (fs, uu) => own(new THREE.ShaderMaterial({ uniforms: uu, vertexShader: postV, fragmentShader: fs, depthTest: false, depthWrite: false }));
    const downM = pm(downF, { tA: u(null), uP: u(new THREE.Vector4()) }), blurM = pm(blurF, { tA: u(null), uP: u(new THREE.Vector4()) }), compM = pm(compF, { tA: u(null), tB1: u(null), tB2: u(null), uP: u(new THREE.Vector4()), uExp: U.uExp, uSatu: u(1), uTilt: u(0), uTime: U.uTime });
    const pmesh = new THREE.Mesh(pg, compM); pmesh.frustumCulled = false; ps.add(pmesh); let rt = null, b1a, b1b, b2a, b2b;
    const freeRT = () => { if (rt) for (const t of [rt, b1a, b1b, b2a, b2b]) t.dispose(); rt = null; };
    const pass = (m, src, dst, x, y, z) => { m.uniforms.tA.value = src; if (m !== compM) m.uniforms.uP.value.set(x, y, z || 0, 0); pmesh.material = m; renderer.setRenderTarget(dst); renderer.render(ps, pcam); };

    /* ---------------------------------------------------------------- year state */
    const target = new Int16Array(n), curO = new Uint8Array(n), prevO = new Uint8Array(n), prog = new Float32Array(n).fill(1), depA = new Float32Array(n), depT = new Float32Array(n), dist = new Uint8Array(n), queue = new Int32Array(n), shore = [];
    for (let i = 0; i < n; i++) if (sea(i)) for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0 && !sea(j)) { shore.push(i); break; } }
    const CW = MAXCITY * 4, cS = new Float32Array(CW * 5), hotT = new Float32Array(n), hotA = new Float32Array(n);
    let popScale = 4e6; for (let c = 0; c < NC; c++) for (let y = 250; y <= 10000; y += 650) popScale = Math.max(popScale, cid[c] === -1 ? 0 : history.cityPop(cid[c], y) || 0);
    const pops = new Float32Array(MAXCITY), alive = new Uint8Array(MAXCITY), techs = new Float32Array(64), plague = new Float32Array(MAXCITY);
    let warEv = [], plagEv = []; const readEvents = () => { warEv = history.events.filter((e) => (e.type === "war" || e.type === "conquest") && e.other != null && e.civ != null); plagEv = history.events.filter((e) => e.type === "plague"); }; readEvents();
    let rate = 8, rateSet = false, lastY = 0, warsNow = [], easingHot = false; const seen = new Map(), TIERS = [0.1, 0.24, 0.42, 0.62, 0.82, 1], has = (k) => typeof history[k] === "function";
    const emits = []; for (let i = 0; i < NE; i++) emits.push({ key: -1, on: 0, want: 0, k: 1 });
    let year = 0, step = -1, lastRef = 0, easingOwn = false, easingCity = false, first = true, era = "growth", techW = 0; const E = { sun: 1, sunT: new THREE.Color(1, 1, 1), haze: 1, hazeT: new THREE.Color(1, 1, 1), hazeA: 0, sat: 1, exp: 1, ember: 0, dark: 0, smoke: 0, web: 0 }, eraC = {}; for (const k in ERA) eraC[k] = [linN(ERA[k][1]), linN(ERA[k][3])];
    const pathCache = new Map(), todo = [];

    /* the few towns that are still camps, by the stuff they build with */
    const campKind = (cell) => { const b = world.biome[cell]; return b === 11 || b === 8 || b === 9 || (world.river[cell] > 0.15 && b > 5) ? 0 : b === 4 || b === 5 ? 1 : b === 2 || b === 3 || b === 10 ? 2 : 3; };
    /* a camp turns, and if it must moves a little, until its huts stand dry */
    const campAt = new Map(); function campSpot(cell) { let b = campAt.get(cell); if (b) return b; const x = pos[3 * cell], y = pos[3 * cell + 1], z = pos[3 * cell + 2]; let bs = -1; for (let o = 0; o < 19; o++) { const d = o ? offset(x, y, z, o * 1.0472 + (o > 6 ? 0.5 : 0), o < 7 ? 0.009 : o < 13 ? 0.016 : 0.022) : [x, y, z], fire = dry(d) ? 3 : 0; for (let a = 0; a < 12; a++) { const an = a * 0.5236; let s = fire - o * 0.06; for (const h of [[0.2, 0.8], [1.15, 0.72], [2.15, 0.82], [2.15, 1.05], [3.3, 0.78], [4.15, 0.82], [5.4, 0.86], [2.75, 1.22], [0.7, 1.2]]) if (dry(offset(d[0], d[1], d[2], h[0] + an, h[1] * 0.0215))) s++; if (s > bs) { bs = s; const r = surfR(d[0], d[1], d[2]); b = { p: d.map((v) => v * r), an }; } } if (bs >= 12 - o * 0.06 - 0.01) break; } campAt.set(cell, b); return b; }
    function seatCamps() { const m = [0, 0, 0, 0]; for (let c = 0; c < NC; c++) { if (!(cS[4 * c] > 0.004 && Math.min(cS[4 * c], cityD[4 * c] || 1) < 0.26)) continue; const v = campKind(cities[c].cell), S = campSets[v]; if (m[v] >= 64) continue; const w = campSpot(cities[c].cell); for (let k = 0; k < 3; k++) S.iC.array[3 * m[v] + k] = w.p[k]; S.iS.array[m[v]] = c + w.an / 7; m[v]++; } campSets.forEach((S, v) => { S.g.instanceCount = m[v]; S.iC.needsUpdate = S.iS.needsUpdate = true; for (const q of S.m) q.visible = m[v] > 0; }); }
    const R0 = (c) => ((c * 0.618) % 1) * 0.5, growth = () => history.cities.length * 1e6 + history.civs.length * 1e4 + history.events.length; let grown = growth();
    function refresh(snap) { if (growth() !== grown) { setHistory(history, true); if (!snap) return; }
      const y = step * 10; history.ownerAt(y, target); let changed = false;
      for (const i of shore) { let o = -1; for (let k = 0; k < 6 && o < 0; k++) { const j = nbr[6 * i + k]; if (j >= 0 && !sea(j)) o = target[j]; } target[i] = o; }
      for (let i = 0; i < n; i++) { const t = target[i] + 1; if (t !== curO[i]) { changed = true; if (snap) { curO[i] = prevO[i] = t; prog[i] = 1; } else if (prog[i] < 0.5) { if (prevO[i] === t) { prevO[i] = curO[i]; prog[i] = 1 - prog[i]; } curO[i] = t; } else { prevO[i] = curO[i]; curO[i] = t; prog[i] = 1 - prog[i]; } } }
      if (changed) { let h = 0, q = 0; for (let i = 0; i < n; i++) { dist[i] = 9; if (!curO[i]) continue; for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0 && curO[j] !== curO[i] && !sea(j)) { dist[i] = 0; queue[q++] = i; break; } } } while (h < q) { const i = queue[h++]; if (dist[i] >= 5) continue; for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0 && curO[j] === curO[i] && dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; queue[q++] = j; } } } for (let i = 0; i < n; i++) { depT[i] = Math.min(1, dist[i] / 5); if (snap) depA[i] = depT[i]; } easingOwn = true; }
      const er = history.era(y) || {}; era = ERA[er.mood] ? er.mood : "growth"; techW = er.tech || 0;
      for (const c of history.civs) if (c.id < 64) techs[c.id] = c.born <= y && (c.died == null || c.died >= y) ? (history.civStats(c.id, y) || {}).tech || 0 : 0;
      let mx = 0; for (let c = 0; c < NC; c++) { pops[c] = cid[c] === -1 ? 0 : history.cityPop(cid[c], y) || 0; if (pops[c] > mx) mx = pops[c]; }
      const rts = []; for (const r of history.routes(y) || []) { const a = slotOf.get(r.a), b = slotOf.get(r.b); if (a < NC && b < NC && a !== b) rts.push({ a, b, sea: r.kind === "sea" }); }
      /* plague creeps along the trade routes, a hop every ten years, and takes the lights with it */
      plague.fill(0);
      for (const e of plagEv) { const ag = y - e.year; if (ag < 0) break; if (ag > 90 * Math.max(1, rate / 25)) continue; let s = e.city != null ? slotOf.get(e.city) : -1; if (!(s >= 0)) { s = -1; let bd = -2; const q = e.cell != null ? e.cell : 0; for (let c = 0; c < NC; c++) if (pops[c] > 0) { const d = pos[3 * q] * cityPos[3 * c] + pos[3 * q + 1] * cityPos[3 * c + 1] + pos[3 * q + 2] * cityPos[3 * c + 2]; if (d > bd) { bd = d; s = c; } } } if (s < 0 || s >= NC) continue; plague[s] = Math.max(plague[s], Math.min(1, (e.weight || 3) / 4) * (1 - ag / (95 * Math.max(1, rate / 25)))); for (let hop = 0; hop < Math.min(4, 1 + ag / 10); hop++) for (const r of rts) { if (plague[r.a] > 0 && plague[r.b] === 0) plague[r.b] = plague[r.a] * 0.8; else if (plague[r.b] > 0 && plague[r.a] === 0) plague[r.a] = plague[r.b] * 0.8; } }
      const dk = era === "dark", hold = Math.max(1, rate / 25); // memories of war and plague are kept long enough to be seen at any speed
      warsNow = has("warsAt") ? history.warsAt(y) || [] : [];
      const foe = (o) => { for (const w of warsNow) { if (w.a === o) return w.b; if (w.b === o) return w.a; } return -1; }, want = [];
      for (let c = 0; c < NC; c++) { const C = cities[c], st = has("cityState") && C.id !== -1 ? history.cityState(cid[c], y) : null, p = pops[c], o = st && st.owner != null ? st.owner : target[C.cell] >= 0 ? target[C.cell] : C.civ, te = clamp((techs[o] || techW) / 11, 0, 1), q = p > 0 ? Math.pow(p / popScale, 0.34) : 0, k = 4 * c, r = CW + k, v = 2 * CW + k; alive[c] = p > 0 ? 1 : 0;
        const tier = st ? st.tier : p > 0 ? Math.min(5, Math.floor(q * 6)) : 0, s = p > 0 ? clamp(0.62 * TIERS[clamp(tier, 0, 5)] + 0.38 * q, 0.07, 1) : 0, state = st ? st.state : p > 0 ? "stable" : C.founded < y ? "ruined" : "unfounded";
        cS[k] = s; cS[k + 1] = p > 0 ? (dk ? (p > mx * 0.25 ? 0.75 : 0.1) : (0.4 + 0.85 * sstep(0.62, 0.92, te)) * (0.55 + 0.45 * s)) : 0; cS[k + 2] = te; cS[k + 3] = state === "ruined" || (p <= 0 && C.founded < y) ? 0.35 + 0.13 * tier : 0; cS[r] = o; cS[r + 1] = plague[c]; cS[r + 2] = state === "burning" ? 1 : state === "besieged" ? 0.5 : 0; cS[r + 3] = tier;
        cS[v] = p > 0 && (st ? st.walls : tier >= 3 && te > 0.2 && te < 0.7) ? 1 : 0; cS[v + 1] = p > 0 && (st ? st.capital : tier >= 4) ? 1 : 0; cS[v + 2] = p > 0 && hasPort[c] && (st ? st.port !== false : true) ? 1 : 0; const f = foe(o); if (f >= 0) cS[v + 3] = f;
        if (p > 0 || state === "burning") { if (state === "burning") want.push([1, C.cell, 0.9 + s * 0.7, 9]); else if (state === "besieged") want.push([0, C.cell, 1.1, 8]); else if (te < 0.2 && tier < 2) want.push([3, C.cell, 0.6, 3 + R0(c)]); else if (te > 0.52 && te < 0.86 && s > 0.45) want.push([2, C.cell, 0.7 + s * 0.6, 2 + s]); } }
      if (snap) cityD.set(cS); easingCity = true; seatCamps();
      /* fronts: heat per pair of peoples for the border itself, and per cell for the scorched ground */
      let any = false; for (let i = 0; i < warD.length; i += 4) if (warD[i]) { warD[i] = 0; any = true; } const heat = (a, b, h) => { if (!(a >= 0 && b >= 0 && a < 64 && b < 64)) return; for (const k of [4 * (a * 64 + b), 4 * (b * 64 + a)]) warD[k] = Math.max(warD[k], h); any = true; };
      hotT.fill(0);
      if (has("warsAt")) for (const w of history.wars || []) { if (w.start > y) break; const after = y - w.end; if (after > 25 * hold) continue; const h = after <= 0 ? 1 : 1 - after / (25 * hold); heat(w.a, w.b, Math.round(235 * h)); if (after > 0) { for (const b of w.battles || []) if (b.cell >= 0) hotT[b.cell] = Math.max(hotT[b.cell], 0.7 * h); continue; }
        const f = has("front") ? history.front(w.id, y) || [] : [], every = Math.max(1, Math.floor(f.length / 13)); for (let i = 0; i < f.length; i++) { hotT[f[i]] = Math.max(hotT[f[i]], sea(f[i]) ? 0 : 0.5); if (i % every === 0 && !sea(f[i])) want.push([0, f[i], 0.75, 5]); }
        for (const b of w.battles || []) { const ag = y - b.year; if (ag >= 0 && ag < 20 * hold && b.cell >= 0) { hotT[b.cell] = 1; for (let q = 0; q < 6; q++) { const j = nbr[6 * b.cell + q]; if (j >= 0) hotT[j] = Math.max(hotT[j], 0.55); } if (ag < 12 * hold && !sea(b.cell)) want.push([0, b.cell, 1.15, 7]); } } }
      else for (const e of warEv) { const ag = y - e.year; if (ag < 0) break; if (ag < 70 * hold) heat(e.civ, e.other, Math.round(255 * (1 - ag / (75 * hold)) * Math.min(1, 0.45 + (e.weight || 3) * 0.14))); }
      if (any) tWar.needsUpdate = true; easingHot = true; if (snap) hotA.set(hotT);
      /* smoke and fire keep their slot while their cause lasts */
      want.sort((a, b) => b[3] - a[3]); if (want.length > NE) want.length = NE; for (const e of emits) e.want = 0; const fresh = []; for (const w of want) { const key = w[0] * 65536 + w[1], e = emits.find((q) => q.key === key); if (e) { e.want = 1; e.k = w[2]; } else fresh.push([key, w]); } for (const [key, w] of fresh) { const e = emits.find((q) => !q.want && q.on < 0.03); if (!e) break; e.key = key; e.want = 1; e.on = 0; e.k = w[2]; const i = emits.indexOf(e), c = w[1], r = urad[c] + 0.001, o = 4 * i; emitD[o] = pos[3 * c] * r; emitD[o + 1] = pos[3 * c + 1] * r; emitD[o + 2] = pos[3 * c + 2] * r; if (w[0] === 3) emitD.set(campSpot(c).p, o); emitD[o + 3] = w[0]; emitD[4 * (NE + i) + 2] = w[2]; }
      /* routes keep their slot while they last */
      for (const s of slots) s.want = 0; const miss = []; for (const r of rts) { const key = r.a * 1024 + r.b + (r.sea ? 2097152 : 0), s = slots.find((q) => q.key === key); if (s) s.want = 1; else miss.push(key); } for (const key of miss) { const s = slots.find((q) => !q.want && (q.key < 0 || q.on < 0.02)); if (!s) break; s.key = key; s.want = 1; s.on = 0; s.path = pathCache.get(key) || null; if (s.path) loadSlot(s); else todo.push(s); }
    }

    /* js/armies.js, when present, draws the forces; the simple figures below remain as the fallback */
    let troops = null;
    if (A.Armies) try {
      troops = A.Armies.create({ THREE, uniforms: U, glsl: HEAD, palette, low,
        surface: { radius: surfR, elevation: world.elevationAt, pos, town(cell) { const c = cities.findIndex((q) => q.id !== -1 && q.cell === cell); return c < 0 ? 0 : 0.052 * (cityScale[c] || 1); } },
        people(civ) { const c = history.civs[civ]; return c && { color: c.color, sigilSeed: c.sigilSeed, traits: c.traits, name: c.name, tech: techs[civ] || techW }; } });
      scene.add(troops.group);
    } catch (e) { troops = null; if (A.Render.debug && root.console) console.error(e); }

    /* armies walk their paths every frame, so fractional years count */
    const armies = []; for (let i = 0; i < NA; i++) armies.push({ id: null, on: 0, live: false }); const bp = [0, 0, 0]; let warYear = -1, anyArmy = false;
    function along(path, f, seaway, exact, side) { const m = path.length - 1, x = clamp(f, 0, m), i = Math.min(m, Math.round(x)), t = x - i, a = path[Math.max(0, i - 1)], b = path[i], c = path[Math.min(m, i + 1)], wa = 0.5 * (0.5 - t) * (0.5 - t), wc = 0.5 * (0.5 + t) * (0.5 + t), wb = 1 - wa - wc; let X = 0, l = 0; for (let k = 0; k < 3; k++) { X = pos[3 * a + k] * wa + pos[3 * b + k] * wb + pos[3 * c + k] * wc; bp[k] = X; l += X * X; } l = 1 / Math.sqrt(l); if (side) { const tx = pos[3 * c] - pos[3 * a], ty = pos[3 * c + 1] - pos[3 * a + 1], tz = pos[3 * c + 2] - pos[3 * a + 2], X0 = bp[0] * l, Y0 = bp[1] * l, Z0 = bp[2] * l, sx = Y0 * tz - Z0 * ty, sy = Z0 * tx - X0 * tz, sz = X0 * ty - Y0 * tx, q = side / (l * (Math.hypot(sx, sy, sz) || 1)); bp[0] += sx * q; bp[1] += sy * q; bp[2] += sz * q; l = 1 / Math.hypot(bp[0], bp[1], bp[2]); } const r = seaway ? 1.0012 : exact ? surfR(bp[0] * l, bp[1] * l, bp[2] * l) + 0.0006 : Math.max(urad[a] * wa + urad[b] * wb + urad[c] * wc, 1) + 0.0045; for (let k = 0; k < 3; k++) bp[k] *= l * r; }
    function tickWar(dt) {
      if (troops) { troops.set(has("armies") ? history.armies(year) || [] : [], year); troops.update(paused ? 0 : dt, cam); }
      else if (has("armies")) { const list = history.armies(year) || []; for (const a of armies) a.live = false;
        for (const a of list) { if (!a.path || a.path.length < 2) continue; let s = null; const p0 = a.path[0], p1 = a.path[a.path.length - 1]; for (const q of armies) if (q.id === a.id && q.p0 === p0 && q.p1 === p1) { s = q; break; } if (!s) for (const q of armies) if (q.id == null) { s = q; s.id = a.id; s.p0 = p0; s.p1 = p1; s.on = 0; s.lat = ((armies.indexOf(q) % 3) - 1) * 0.017; const e = a.path[a.path.length - 1], town = cities.findIndex((c) => c.id !== -1 && c.cell === e); s.stop = town >= 0 ? 0.052 * (cityScale[town] || 1) / 0.036 : 0.45; break; } if (!s) continue; s.live = true; const i = armies.indexOf(s), o = 4 * AW * i, m = a.path.length - 1, f = clamp(a.t, 0, 1) * Math.max(0.25, m - s.stop), side = s.lat * clamp(a.t * 4, 0, 1), sw = a.kind === "sea", gap = ((sw ? 0.026 : 0.0082) * (1 + 1.5 * U.uFar.value)) / 0.036;
          for (let k = 0; k < 16; k++) { along(a.path, (f * k) / 15, sw, false, side * k / 15); armyD.set(bp, o + 4 * k); } for (let r = 0; r < 8; r++) { let g = f - r * gap; along(a.path, g, sw, true, side); if (g < 0) { const h = o + 4 * (16 + r - 1); if (r) for (let k = 0; k < 3; k++) bp[k] = armyD[h + k] * 1 + (bp[k] - armyD[h + k]) * 0.5; } armyD.set(bp, o + 4 * (16 + r)); armyD[o + 4 * (16 + r) + 3] = sw && sea(a.path[clamp(Math.round(g), 0, m)]) ? 1 : 0; }
          armyD[o + 96] = a.civ; armyD[o + 97] = a.size || 2; armyD[o + 98] = sw ? 1 : 0; armyD[o + 100] = (techs[a.civ] || techW) / 11; armyD[o + 101] = a.t < 0.995 ? 1 : 0; }
        anyArmy = false; for (let i = 0; i < NA; i++) { const s = armies[i]; if (s.id == null) continue; s.on = clamp(s.on + (s.live ? dt * 2.4 : -dt * 1.8), 0, 1); armyD[4 * (AW * i + 24) + 3] = s.on * U.uLife.value; if (!s.live && s.on <= 0) s.id = null; else anyArmy = true; } tArmy.needsUpdate = true; }
      for (const m of warMeshes) m.visible = anyArmy && !troops;
      /* a battle strikes when the year passes it, and lasts in seconds, not years */
      if (year > warYear && year - warYear < Math.max(12, rate * 0.6) && warYear >= 0) for (const w of warsNow) for (const b of w.battles || []) if (b.year > warYear && b.year <= year && b.cell >= 0) troops ? troops.clash(Object.assign({ a: w.a, b: w.b, war: w.id }, b)) : pulse(b.cell, "clash", b.size || 3);
      warYear = year; }

    /* A new telling of the same world: what stands keeps standing, and only what follows differs. */
    function setHistory(h) { if (dead || !h) return; history = h; grown = growth(); paintCivs(); U.tCiv.value.needsUpdate = true; near.reset(); const moved = seatCities(), hit = (key) => { const k = key % 2097152; return moved.includes(Math.floor(k / 1024)) || moved.includes(k % 1024); };
      for (const c of moved) for (let r = 0; r < 5; r++) for (let j = 0; j < 4; j++) cityD[r * CW + 4 * c + j] = cS[r * CW + 4 * c + j] = 0;
      if (moved.length) { for (const key of Array.from(pathCache.keys())) if (hit(key)) pathCache.delete(key); for (const s of slots) if (s.key >= 0 && hit(s.key)) { s.key = -1; s.path = null; s.want = s.on = 0; } }
      buildCities(); tCity.needsUpdate = true; readEvents(); if (step >= 0) { step = clamp(Math.floor(year / 10), 0, 1000); refresh(false); }
      if (sel && ((sel.type === "city" && !slotOf.has(sel.id)) || (sel.type === "civ" && !history.civs.some((c) => c.id === sel.id)))) select(null); }

    /* A* over cells; sea lanes keep to water */
    const gs = new Float32Array(n), from = new Int32Array(n), stamp = new Int32Array(n), heapI = new Int32Array(n * 6), heapF = new Float32Array(n * 6); let mark = 0, hn = 0;
    const hpush = (i, f) => { let k = hn++; while (k) { const p = (k - 1) >> 1; if (heapF[p] <= f) break; heapF[k] = heapF[p]; heapI[k] = heapI[p]; k = p; } heapF[k] = f; heapI[k] = i; };
    const hpop = () => { const r = heapI[0], f = heapF[--hn], i = heapI[hn]; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= hn) break; if (c + 1 < hn && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapF[k] = heapF[c]; heapI[k] = heapI[c]; k = c; } heapF[k] = f; heapI[k] = i; return r; };
    function route(a, b, isSea) { mark++; hn = 0; const H = (i) => Math.acos(clamp(pos[3 * i] * pos[3 * b] + pos[3 * i + 1] * pos[3 * b + 1] + pos[3 * i + 2] * pos[3 * b + 2], -1, 1)) * 26; gs[a] = 0; from[a] = -1; stamp[a] = mark; hpush(a, 0);
      while (hn) { const c = hpop(); if (c === b) break; for (let k = 0; k < 6; k++) { const j = nbr[6 * c + k]; if (j < 0) continue; const s = sea(j), w = isSea ? (s || j === b ? 1 : 9) : s ? 9 : 1 + Math.max(0, world.elev[j]) * 3, g = gs[c] + w; if (stamp[j] !== mark || g < gs[j] - 1e-4) { stamp[j] = mark; gs[j] = g; from[j] = c; if (hn < heapI.length - 1) hpush(j, g + H(j)); } } }
      if (stamp[b] !== mark) return null; const P = []; for (let c = b; c >= 0; c = from[c]) P.push([pos[3 * c], pos[3 * c + 1], pos[3 * c + 2]]); P.reverse(); if (P.length < 2) return null; for (let q = 0; q < 3; q++) for (let i = 1; i < P.length - 1; i++) for (let k = 0; k < 3; k++) P[i][k] = P[i][k] * 0.4 + (P[i - 1][k] + P[i + 1][k]) * 0.3;
      const out = new Float32Array(RP * 3 + 1); let len = 0; for (let i = 0; i < RP; i++) { const f = (i / (RP - 1)) * (P.length - 1), a = Math.min(P.length - 2, Math.floor(f)), t = f - a; let x = mix(P[a][0], P[a + 1][0], t), y = mix(P[a][1], P[a + 1][1], t), z = mix(P[a][2], P[a + 1][2], t); const l = 1 / Math.hypot(x, y, z); x *= l; y *= l; z *= l; const r = surfR(x, y, z) + 0.0025; out[3 * i] = x * r; out[3 * i + 1] = y * r; out[3 * i + 2] = z * r; if (i) len += Math.hypot(out[3 * i] - out[3 * i - 3], out[3 * i + 1] - out[3 * i - 2], out[3 * i + 2] - out[3 * i - 1]); } out[RP * 3] = len; return out; }
    function loadSlot(s) { const id = s.id, p = s.path; s.len = p[RP * 3]; s.sea = s.key >= 2097152; for (let i = 0; i < RP; i++) { const a = 3 * Math.max(0, i - 1), b = 3 * Math.min(RP - 1, i + 1); for (let e = 0; e < 2; e++) { const o = (id * RP + i) * 2 + e; for (let k = 0; k < 3; k++) { rP[3 * o + k] = p[3 * i + k]; rT[3 * o + k] = p[b + k] - p[a + k]; } rR[4 * o] = id; rR[4 * o + 1] = i / (RP - 1); rR[4 * o + 2] = e ? 1 : -1; rR[4 * o + 3] = s.len; } } rg.attributes.position.needsUpdate = rg.attributes.aT.needsUpdate = rg.attributes.aR.needsUpdate = true; }
    function doRoute() { const s = todo.shift(); if (s.path || s.key < 0) return; let p = pathCache.get(s.key); if (p === undefined) { const k = s.key % 2097152; p = route(cities[Math.floor(k / 1024)].cell, cities[k % 1024].cell, s.key >= 2097152); pathCache.set(s.key, p); } if (p) { s.path = p; loadSlot(s); } }

    /* ---------------------------------------------------------------- camera and input */
    const listeners = { pick: [], hover: [], frame: [], intro: [] }, emit = (k, a, b, c) => { const l = listeners[k]; for (let i = 0; i < l.length; i++) try { l[i](a, b, c); } catch (e) { if (root.console) console.error(e); } };
    const cap0 = history.civs.length ? history.civs[0].capital : 0;
    const C = { lon: Math.atan2(pos[3 * cap0], pos[3 * cap0 + 2]), lat: clamp(Math.asin(clamp(pos[3 * cap0 + 1], -1, 1)), -0.5, 0.5), d: 3.75, dt: 3.75, vlon: 0, vlat: 0, idle: 3 }; let fly = null, W = 1, H = 1, dpr = 1, fit = 1, mode = "living", sel = null, paused = false, sunA = null, clock = 40, dead = false;
    const DMIN = 1.11, dmax = () => 5.5 * fit, focus = new V3(), north = new V3(), eastV = new V3(), look = new V3(), tmp = new V3(), tmp2 = new V3(), tanF = Math.tan((35 * Math.PI) / 360);
    function placeCam() { const cl = Math.cos(C.lat), sl = Math.sin(C.lat), so = Math.sin(C.lon), co = Math.cos(C.lon); focus.set(cl * so, sl, cl * co); north.set(-sl * so, cl, -sl * co); eastV.set(co, 0, -so); const k = 1 - sstep(1.3, 2.35, C.d), tilt = k * 1.02, r = C.d < 3.3 ? surfR(focus.x, focus.y, focus.z) : 1; const kp = 1 - sstep(2.35, 3.3, C.d); look.copy(focus).multiplyScalar(kp * r); const L = C.d - kp; cam.position.copy(look).addScaledVector(focus, L * Math.cos(tilt)).addScaledVector(north, -L * Math.sin(tilt));
      tmp.copy(cam.position).normalize(); if (k > 0) { const f = surfR(tmp.x, tmp.y, tmp.z) + 0.03; if (cam.position.length() < f) cam.position.setLength(f); } cam.up.copy(north); cam.lookAt(look); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); U.uNear.value = 1 - sstep(1.25, 1.95, C.d); }
    const pts = new Map(); let down = null, pinch = 0, hoverOn = false, lastHover = -2;
    const hoverXY = { x: 0, y: 0 }, rect = { left: 0, top: 0 }, ray = new V3();
    function dirAt(x, y) { ray.set((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(cam).sub(cam.position).normalize(); const p = cam.position, b = p.dot(ray); let r = 1.02; for (let i = 0; i < 5; i++) { const q = b * b - (p.lengthSq() - r * r); if (q < 0) { if (r <= 1) return null; r = 1; continue; } tmp.copy(p).addScaledVector(ray, -b - Math.sqrt(q)).normalize(); r = surfR(tmp.x, tmp.y, tmp.z); } return tmp; }
    function proj(x, y, z, out) { tmp2.set(x, y, z); const vis = tmp2.dot(cam.position) > tmp2.length(); tmp2.project(cam); out.x = (tmp2.x * 0.5 + 0.5) * W; out.y = (0.5 - tmp2.y * 0.5) * H; out.visible = vis && tmp2.z < 1 && out.x > -60 && out.x < W + 60 && out.y > -60 && out.y < H + 60; return out; }
    const po = { x: 0, y: 0, visible: false };
    function pickAt(x, y, touch) { const si = siteAt(x, y, touch); if (si >= 0) { const c = sites[si].cell, o = step >= 0 ? target[c] : -1; return { cell: c, city: null, civ: o >= 0 ? o : null, site: si }; } const d = dirAt(x, y); if (!d) return null; let cell = world.nearestCell(d.x, d.y, d.z), city = null, bd = touch ? 26 : 15; for (let c = 0; c < NC; c++) if (alive[c]) { proj(cityPos[3 * c], cityPos[3 * c + 1], cityPos[3 * c + 2], po); if (!po.visible) continue; const q = Math.hypot(po.x - x, po.y - y); if (q < bd) { bd = q; city = c; } } if (city != null) cell = cities[city].cell; const o = step >= 0 && !sea(cell) ? target[cell] : -1; return { cell, city: city == null ? null : cid[city], civ: o >= 0 ? o : null }; }
    const upd = () => { const r = canvas.getBoundingClientRect(); rect.left = r.left; rect.top = r.top; };
    const touched = () => { C.idle = 0; fly = null; };
    const offs = [], on = (el, k, f, o) => { el.addEventListener(k, f, o); offs.push(() => el.removeEventListener(k, f, o)); };
    const oldTouch = canvas.style.touchAction; canvas.style.touchAction = "none";
    on(canvas, "pointerdown", (e) => { if (e.button > 0) return; upd(); try { canvas.setPointerCapture(e.pointerId); } catch (x) {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); C.vlon = C.vlat = 0; C.idle = 0; if (pts.size === 1) down = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false, lt: e.timeStamp }; else if (down) { down.moved = true; pinch = 0; } });
    on(canvas, "pointermove", (e) => { const p = pts.get(e.pointerId); if (!p) { if (e.pointerType !== "touch" && !pts.size) { hoverXY.x = e.clientX; hoverXY.y = e.clientY; hoverOn = true; } return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; if (down && !down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < (e.pointerType === "touch" ? 10 : 5)) return; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 1 && down) { touched(); const k = clamp(((Math.max(0.12, C.d - 1) * 2 * tanF) / H) * 1.05, 0.0002, 0.02), a = (-dx * k) / Math.max(0.35, Math.cos(C.lat)), b = dy * k; C.lon += a; C.lat = clamp(C.lat + b, -1.35, 1.35); const dt = Math.max(4, e.timeStamp - down.lt) / 1000; if (down.moved) { C.vlon = mix(C.vlon, a / dt, 0.4); C.vlat = mix(C.vlat, b / dt, 0.4); } down.moved = true; down.lt = e.timeStamp; }
      else if (pts.size === 2) { touched(); const it = pts.values(), q0 = it.next().value, q1 = it.next().value, l = Math.max(8, Math.hypot(q0.x - q1.x, q0.y - q1.y)); if (pinch) C.dt = clamp(1 + (C.dt - 1) * (pinch / l), DMIN, dmax()); pinch = l; } });
    const upF = (e) => { if (!pts.delete(e.pointerId)) return; pinch = 0; if (pts.size) return; if (down && !down.moved && e.type === "pointerup" && e.timeStamp - down.t < 700) { const h = pickAt(e.clientX - rect.left, e.clientY - rect.top, e.pointerType === "touch") || { cell: null, city: null, civ: null }; if (h.site != null) sitePicked = h.site; emit("pick", h); } else if (down && e.timeStamp - down.lt > 80) C.vlon = C.vlat = 0; down = null; };
    on(canvas, "pointerup", upF); on(canvas, "pointercancel", upF);
    on(canvas, "pointerleave", () => { hoverOn = false; if (lastHover !== -2) { lastHover = -2; U.uHov.value = -1; canvas.style.cursor = ""; emit("hover", null, 0, 0); } });
    on(canvas, "wheel", (e) => { e.preventDefault(); touched(); C.dt = clamp(1 + (C.dt - 1) * Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * (e.ctrlKey ? 0.009 : 0.0016)), DMIN, dmax()); }, { passive: false });
    let lost = false; on(canvas, "webglcontextlost", (e) => { e.preventDefault(); lost = true; }); on(canvas, "webglcontextrestored", () => { lost = false; });

    let scale = 1, sized = false, ro = null;
    function resize() { const w = Math.max(1, canvas.clientWidth || canvas.width), h = Math.max(1, canvas.clientHeight || canvas.height); W = w; H = h; dpr = Math.min(root.devicePixelRatio || 1, low ? 1.6 : 1.75) * scale; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); const old = fit; cam.aspect = w / h; fit = Math.max(1, 0.98 / Math.max(0.3, cam.aspect)); C.dt = clamp(C.dt * (!sized ? fit : C.dt > 2.4 ? fit / old : 1), DMIN, dmax()); if (!sized) C.d = C.dt; sized = true; cam.updateProjectionMatrix(); U.uDpr.value = dpr; U.uPix.value = (2 * tanF) / (h * dpr);
      freeRT(); if (post) { const x = Math.round(w * dpr), y = Math.round(h * dpr), o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, stencilBuffer: true }, o2 = Object.assign({}, o, { depthBuffer: false, stencilBuffer: false }); rt = new THREE.WebGLMultisampleRenderTarget(x, y, o); rt.samples = low ? 2 : 4; const mk = (q) => new THREE.WebGLRenderTarget(Math.max(2, x >> q), Math.max(2, y >> q), o2); b1a = mk(2); b1b = mk(2); b2a = mk(4); b2b = mk(4); } }
    if (root.ResizeObserver) { ro = new ResizeObserver(() => { if (!dead && (canvas.clientWidth !== W || canvas.clientHeight !== H)) resize(); }); ro.observe(canvas); }

    /* ---------------------------------------------------------------- effects */
    const pulses = []; for (let i = 0; i < NP; i++) pulses.push({ t: 0, ms: 0 }); let comet = null, pn = 0;
    const key3 = (v, c) => v.set(Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b));
    function pulse(cell, type, weight) { const T = TYPES[type] || TYPES.city, w = weight || (type === "disaster" || type === "wonder" || type === "golden" ? 4 : 3); if ((type === "comet" || (type === "prophet" && w >= 4)) && !reduced) comet = { t: 0 }; pn++; if (type === "comet" || cell == null || cell < 0 || cell >= n) return; let b = 0; for (let i = 0; i < NP - 1; i++) { if (pulses[i].ms <= 0) { b = i; break; } if (pulses[i].t / pulses[i].ms > pulses[b].t / pulses[b].ms) b = i; } pulses[b].t = 0; pulses[b].ms = T[2] * (0.75 + 0.1 * w); U.uPC.value[b].set(pos[3 * cell], pos[3 * cell + 1], pos[3 * cell + 2], T[0]); U.uPT.value[b].set(0, 0.42 + 0.17 * w, (pn * 0.37) % 1, 1); key3(U.uPK.value[b], linN(T[1])); }
    function select(s) { sel = s || null; const q = U.uPT.value[NP - 1]; q.w = 0; U.uSel.value = U.uSel2.value = -1; if (!s) return; if (s.type === "civ") { U.uSel.value = s.id; return; } let cell = s.id; if (s.type === "city") { const c = cities[slotOf.get(s.id)]; if (!c) return; cell = c.cell; } if (!(cell >= 0 && cell < n)) return; U.uPC.value[NP - 1].set(pos[3 * cell], pos[3 * cell + 1], pos[3 * cell + 2], 20); q.set(0.5, s.type === "city" ? 0.2 : 0.13, 0, 1); key3(U.uPK.value[NP - 1], U.uAccent.value); }

    function flyTo(cell, o) { o = o || {}; if (!(cell >= 0 && cell < n)) return; const x = pos[3 * cell], y = pos[3 * cell + 1], z = pos[3 * cell + 2]; let lon = Math.atan2(x, z); const lat = clamp(Math.asin(clamp(y, -1, 1)), -1.35, 1.35); lon = C.lon + Math.atan2(Math.sin(lon - C.lon), Math.cos(lon - C.lon)); const d = clamp(o.distance || Math.min(C.dt, 1.9), DMIN, dmax()); C.vlon = C.vlat = 0; C.idle = 0; const ang = Math.hypot(lon - C.lon, lat - C.lat); if (reduced) { C.lon = lon; C.lat = lat; C.d = C.dt = d; fly = null; return; } fly = { t: 0, ms: o.ms || 1100 + ang * 600, a: [C.lon, C.lat, C.d], b: [lon, lat, d], hop: Math.min(0.9, ang * 0.5) * (C.d < 2.6 || d < 2.6 ? 1 : 0) }; }

    let intro = null;
    function setIntro(p) { U.uForm.value = p; U.uGrow.value = p >= 1 ? 1 : Math.max(0.001, sstep(0.06, 0.34, p)); U.uMolten.value = p >= 1 ? 0 : 1 - sstep(0.36, 0.7, p); U.uRelief.value = sstep(0.3, 0.6, p); U.uSea.value = p >= 1 ? 0 : mix(-1.1, 0, sstep(0.5, 0.76, p)); U.uAir.value = sstep(0.56, 0.84, p); U.uLife.value = p >= 1 ? 1 : sstep(0.62, 1, p); }
    function focusWar(id) { U.uSel2.value = -1; if (id == null) { select(null); return false; } const w = (history.wars || []).find((q) => q.id === id); if (!w) return false; select({ type: "civ", id: w.a }); U.uSel2.value = w.b; const y = clamp(year, w.start, w.end); let f = has("front") ? history.front(id, y) : null; if (!f || !f.length) f = (w.battles || []).map((b) => b.cell).filter((c) => c >= 0); if (!f.length) return false; let nb = null; for (const b of w.battles || []) if (b.cell >= 0 && b.year >= y - 1 && (!nb || b.year < nb.year)) nb = b; let x = 0, yy = 0, z = 0; for (const c of f) { x += pos[3 * c]; yy += pos[3 * c + 1]; z += pos[3 * c + 2]; } if (nb) { const k = f.length * 0.8; x += pos[3 * nb.cell] * k; yy += pos[3 * nb.cell + 1] * k; z += pos[3 * nb.cell + 2] * k; } const l = Math.hypot(x, yy, z) || 1; x /= l; yy /= l; z /= l; const ds = []; for (const c of f) ds.push(Math.acos(clamp(pos[3 * c] * x + pos[3 * c + 1] * yy + pos[3 * c + 2] * z, -1, 1))); ds.sort((p, q) => p - q); const spread = clamp(ds[Math.floor(ds.length * 0.7)] || 0.1, 0.1, 0.55); flyTo(world.nearestCell(x, yy, z), { distance: (1.28 + spread * 1.9) * Math.min(1.5, fit) }); return true; }
    /* One unbroken scene. outro() melts this planet down to a glowing ball in a cloud of its own dust and holds there; handoff() says where the camera and the ball are; the next view's intro(ms, {from}) starts from that very picture. */
    const HOLD = 0.2; let out = null;
    function outro(ms) { endIntro(); if (reduced || ms <= 0) return Promise.resolve(handoff()); fly = null; C.vlon = C.vlat = 0; const done = []; out = { t: 0, ms: ms || 2600, p: 1, spin: 0, done }; return new Promise((r) => done.push(r)); }
    function handoff() { return { lon: C.lon, lat: C.lat, d: C.d, p: out ? out.p : 1, clock, spin: out ? out.spin : 0 }; }
    function skipOutro() { if (out && out.t < out.ms) { const left = out.ms - out.t; out.fast = Math.max(1, left / 260); } }
    function endIntro() { if (out) skipOutro(); if (!intro) return; const d = intro.done; C.lon = intro.lon; C.lat = intro.lat; C.dt = intro.d; intro = null; setIntro(1); emit("intro"); if (d) d(); }
    function startIntro(ms, o) { endIntro(); out = null; if (reduced || ms <= 0) { setIntro(1); emit("intro"); return Promise.resolve(); } const f = o && o.from, p0 = f && f.p < 1 ? f.p : 0; C.idle = 0; fly = null; if (f && f.clock) clock = f.clock; intro = { t: 0, ms: ms || 9000, p0, from: f && f.p < 1 ? f : null, lon: C.lon, lat: C.lat, d: C.dt, done: null }; if (intro.from) { C.lon = f.lon; C.lat = f.lat; C.d = f.d; { const w = f.lon + 1.4, q = intro.lon - w; intro.lon = w + Math.atan2(Math.sin(q), Math.cos(q)); } } setIntro(p0); return new Promise((r) => (intro.done = r)); }

    /* ---------------------------------------------------------------- frame */
    const modeT = { living: [1, 0, 0], peoples: [0, 1, 0], climate: [0, 0, 1] }, white = new THREE.Color(1, 1, 1), mc = new THREE.Color(), ringT = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(feat.ring ? 0.32 : 0.2, 0, feat.ring ? -0.2 : 0.16));
    let raf = 0, last = 0, acc = 0, cnt = 0, warm = 0, noDraw = false; const stat = { ms: 0, cpu: 0, scale: 1 };
    function frame(now) { if (dead) return; raf = root.requestAnimationFrame(frame); if (lost) { last = now; return; } const raw = last ? (now - last) / 1000 : 0.016; last = now; tick(clamp(raw, 0, 0.05), raw, now); }
    function tick(dt, raw, now) {
      const t0 = root.performance.now();
      /* adaptive resolution: judged over a second or so, never on a lone hitch */
      if (raw < 0.2) { acc += raw; cnt++; } if (cnt >= 70) { const m = (acc / cnt) * 1000; stat.ms = m; if (warm++ > 0 && !A.Render.noAdapt) { if (m > 21 && scale > 0.56) { scale = Math.max(0.55, scale * 0.82); resize(); } else if (m > 30 && post) { post = false; U.uDirect.value = 1; resize(); } } stat.scale = scale; acc = cnt = 0; }
      { const dy = year - lastY; lastY = year; if (!rateSet && dy >= 0 && dy < 200 && raw > 0.001) rate = mix(rate, clamp(dy / Math.max(raw, 0.008), 0, 2000), 0.05); } const pace = clamp((10 / Math.max(rate, 4)) * 1.1, 0.35, 2.4);
      if (step < 0 || (step !== Math.floor(year / 10) && now - lastRef > 55)) { const s = step < 0; step = clamp(Math.floor(year / 10), 0, 1000); lastRef = now; refresh(s || reduced); }
      if (todo.length) doRoute();
      clock += dt * (paused ? 0 : reduced ? 0.25 : 1); U.uTime.value = clock; U.uYear.value = year; U.uYr.value = year / 10000;
      /* controls */
      C.idle += dt; if (fly) { fly.t += dt * 1000; const p = Math.min(1, fly.t / fly.ms), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; C.lon = mix(fly.a[0], fly.b[0], e); C.lat = mix(fly.a[1], fly.b[1], e); C.d = C.dt = mix(fly.a[2], fly.b[2], e) + fly.hop * Math.sin(Math.PI * e); if (p >= 1) { C.d = C.dt = fly.b[2]; fly = null; C.idle = 0; } }
      else { if (!pts.size) { C.lon += C.vlon * dt; C.lat = clamp(C.lat + C.vlat * dt, -1.35, 1.35); const k = Math.exp(-dt * 3.2); C.vlon *= k; C.vlat *= k; } C.d = mix(C.d, C.dt, 1 - Math.exp(-dt * 9)); if (!reduced && !paused && !sel && !pts.size && !intro) C.lon += dt * 0.036 * sstep(3, 7, C.idle) * clamp((C.d - 1) / 2.4, 0.06, 1); }
      if (intro) { intro.t += dt * 1000; const q = Math.max(0, intro.t - (intro.from ? 750 : 0)) / intro.ms, p = intro.p0 + (1 - intro.p0) * q; if (q >= 1) endIntro(); else if (intro.from) { setIntro(p); const f = intro.from, e = sstep(0, 1, q); C.lon = mix(f.lon, intro.lon, e) + (f.spin || 0) * Math.min(3, intro.t / 1000) * (1 - e); C.lat = mix(f.lat, intro.lat, e); C.d = mix(f.d, intro.d, e); } else { setIntro(p); const e = 1 - Math.pow(1 - p, 2.4); C.lon = intro.lon - (1 - e) * 2.6; C.lat = intro.lat + (1 - e) * 0.35; C.d = intro.d * (1 + 0.55 * (1 - sstep(0, 0.8, p))); } }
      if (out) { out.t += dt * 1000 * (out.fast || 1); const q = Math.min(1, out.t / out.ms); out.p = 1 - (1 - HOLD) * (0.35 * q + 0.65 * q * q * (3 - 2 * q)); setIntro(out.p); out.spin = 0.3 * q; C.lon += dt * out.spin; C.d = C.dt = mix(C.d, clamp(3.4 * fit, DMIN, dmax()), 1 - Math.exp(-dt * 1.6)); if (q >= 1 && out.done.length) { const h = handoff(); for (const f of out.done.splice(0)) f(h);  } }
      placeCam();
      /* the lamp stands beside the viewer: turning the globe turns night into day */
      const nk = U.uNear.value, a = sunA != null ? sunA : 1.08 + 0.06 * nk + (0.6 - 0.3 * nk) * Math.sin(clock * 0.055 - 2.6), so = Math.sin(C.lon), co = Math.cos(C.lon); U.uSun.value.set(so * Math.cos(a), 0.34 + focus.y * 0.35, co * Math.cos(a)).addScaledVector(eastV, -Math.sin(a)).normalize(); if (feat.sun2) U.uSun2.value.set(so * Math.cos(a - 1.95), -0.1, co * Math.cos(a - 1.95)).addScaledVector(eastV, -Math.sin(a - 1.95)).normalize();
      /* era light */
      const er = ERA[era], ec = eraC[era], k = first ? 1 : 1 - Math.exp(-dt * 1.7); first = false; E.sun = mix(E.sun, er[0], k); E.haze = mix(E.haze, er[2], k); E.hazeA = mix(E.hazeA, er[4], k); E.sat = mix(E.sat, er[5], k); E.exp = mix(E.exp, er[6], k); E.ember = mix(E.ember, er[7], k); E.dark = mix(E.dark, er[8], k); E.smoke = mix(E.smoke, er[9], k); E.web = mix(E.web, er[10], k); E.sunT.lerp(ec[0], k); E.hazeT.lerp(ec[1], k);
      const mt = modeT[mode], mk = 1 - Math.exp(-dt * 5), mv = U.uMode.value; mv.set(mix(mv.x, mt[0], mk), mix(mv.y, mt[1], mk), mix(mv.z, mt[2], mk)); const plain = Math.max(mv.y, mv.z) * 0.75, sunK = mix(E.sun, 1, plain * 0.9);
      U.uSunCol.value.copy(sunBase).multiply(E.sunT).lerp(white, plain * 0.5).multiplyScalar(2.15 * sunK); U.uSunLow.value.setRGB(1, 0.52, 0.22).lerp(sunBase, 0.1).multiply(E.sunT).multiplyScalar(1.7 * sunK);
      mc.copy(atm).lerp(E.hazeT, E.hazeA * (1 - plain * 0.6)); U.uAtm.value.setRGB(Math.sqrt(mc.r), Math.sqrt(mc.g), Math.sqrt(mc.b)); U.uAmb.value.copy(mc).lerp(white, 0.45).multiplyScalar(0.36 * mix(sunK, 1, 0.25)); U.uNight.value.copy(mc).lerp(white, 0.2).multiplyScalar(0.085 * mix(1, 0.7, E.dark)); U.uHaze.value = mix(E.haze, 1, plain * 0.6); U.uDark.value = E.dark * (1 - plain * 0.8); U.uSmoke.value = E.smoke; U.uExp.value = 1.0 * E.exp; U.uEmber.value = E.ember * (reduced ? 0 : 1) * (1 - plain); U.uWeb.value = E.web; U.uSat.value = E.web * sstep(9, 11, techW); satO.visible = U.uSat.value > 0.01; compM.uniforms.uSatu.value = mix(E.sat, 1, Math.max(plain * 0.7, U.uMolten.value)); compM.uniforms.uTilt.value = 0.62 * nk * nk;
      const c1 = clock * 0.0052, c2 = -clock * 0.0031 + 1; U.uRot.value.set(Math.cos(c1), Math.sin(c1), Math.cos(c2), Math.sin(c2));
      ringM.matrix.makeRotationY(C.lon + Math.PI).multiply(ringT); ringM.matrixWorld.copy(ringM.matrix); U.uRing.value.set(0, 1, 0).transformDirection(ringM.matrixWorld);
      for (let i = 0; i < moons.length; i++) { const m = moons[i], q = m.p + clock * m.w; moonP[4 * i] = Math.sin(q + C.lon) * m.r; moonP[4 * i + 1] = Math.sin(q) * m.inc * m.r + 0.12; moonP[4 * i + 2] = Math.cos(q + C.lon) * m.r; moonP[4 * i + 3] = m.s; } moonAttr.needsUpdate = true;
      U.uFar.value = sstep(1.35, 2.9, C.d / Math.max(1, fit * 0.8)); U.uCity.value = 0.85 * U.uFar.value; U.uTree.value = (0.62 + 0.38 * nk) * (1 - 0.45 * plain); U.uVeh.value = 0.0062 + 0.0032 * clamp(C.d - 1.3, 0, 2);
      for (let i = 0; i < nearOnly.length; i++) nearOnly[i].visible = nk > 0.02;
      /* easing of territory and cities */
      if (easingOwn) { let busy = false; const r = dt / pace, kd = 1 - Math.exp((-dt * 3) / pace); for (let i = 0; i < n; i++) { let p = prog[i]; if (p < 1) { p = Math.min(1, p + r); prog[i] = p; if (p < 1) busy = true; else prevO[i] = curO[i]; } const d = depT[i] - depA[i]; if (d > 0.004 || d < -0.004) { depA[i] += d * kd; busy = true; } const o = 4 * i; ownD[o] = curO[i]; ownD[o + 1] = prevO[i]; ownD[o + 2] = p * p * (3 - 2 * p) * 255; ownD[o + 3] = depA[i] * 255; } tOwn.needsUpdate = true; easingOwn = busy; }
      if (easingCity) { let busy = false; const q = 1 - Math.exp((-dt * 2.2) / pace), mv1 = (dt * 0.5) / pace; for (let c = 0; c < NC; c++) for (let j = 0; j < 12; j++) { const i = (j >> 2) * CW + 4 * c + (j & 3), d = cS[i] - cityD[i]; if (j === 4 || j === 11 || (d < 0.002 && d > -0.002)) cityD[i] = cS[i]; else { cityD[i] += j ? d * q : clamp(d * q, -mv1, mv1); busy = true; } } tCity.needsUpdate = true; easingCity = busy; }
      if (easingHot) { let busy = false; const q = 1 - Math.exp((-dt * 2) / pace); for (let i = 0; i < n; i++) { const d = hotT[i] - hotA[i]; if (d > 0.004 || d < -0.004) { hotA[i] += d * q; busy = true; } else hotA[i] = hotT[i]; hotD[4 * i] = hotA[i] * 255; } tHot.needsUpdate = true; easingHot = busy; }
      { const q = 1 - Math.exp(-dt * 2.5); for (let i = 0; i < NE; i++) { const e = emits[i]; e.on += (e.want - e.on) * q; if (!e.want && e.on < 0.03) { e.on = 0; e.key = -1; } const o = 4 * (NE + i); emitD[o] = e.on; emitD[o + 2] = mix(emitD[o + 2], e.k, q); } tEmit.needsUpdate = true; }
      tickWar(dt); tickGame(dt); near.tick(dt < 0.001);
      /* traffic */
      for (let i = 0; i < SLOTS; i++) { const s = slots[i], w = s.want && s.path ? 1 : 0; s.on += (w - s.on) * (1 - Math.exp(-dt * 2.2)); if (!s.want && s.on < 0.02) { s.on = 0; s.key = -1; s.path = null; } U.uSlot.value[i] = s.on; for (let v = 0; v < 2; v++) { const j = i * 2 + v; if (!s.path || s.on < 0.02) { vK[2 * j + 1] = 0; continue; } const len = Math.max(0.05, s.len); let q = (clock * (s.sea ? 0.016 : 0.008) / len + s.off * 2 + v) % 2; const g = q > 1 ? -1 : 1; if (g < 0) q = 2 - q; const f = q * (RP - 1.001), a = Math.floor(f), t = f - a, p = s.path; for (let k = 0; k < 3; k++) { vP[3 * j + k] = mix(p[3 * a + k], p[3 * a + 3 + k], t); vF[3 * j + k] = (p[3 * a + 3 + k] - p[3 * a + k]) * g; } vK[2 * j] = s.sea ? 0 : 1; vK[2 * j + 1] = s.on * sstep(0, 0.04, q) * sstep(1, 0.96, q); } }
      aVP.needsUpdate = aVF.needsUpdate = aVK.needsUpdate = true;
      /* pulses */
      let act = false; for (let i = 0; i < NP - 1; i++) { const p = pulses[i], T = U.uPT.value[i]; if (p.ms > 0) { p.t += dt * (paused ? 0.4 : 1); if (p.t >= p.ms) { p.ms = 0; T.w = 0; } else { T.x = reduced ? 0.35 + (0.5 * p.t) / p.ms : p.t / p.ms; act = true; } } } patchM.visible = act || U.uPT.value[NP - 1].w > 0; puffM.visible = beamM.visible = act && !reduced;
      if (comet) { comet.t += dt / 9; if (comet.t >= 1) comet = null; else { const q = comet.t, hh = tanF * (C.d + 1.2), wd = hh * cam.aspect; U.uCo.value.copy(focus).multiplyScalar(-1.2).addScaledVector(eastV, -Math.min(wd * mix(0.98, 0.62, q), 2.6)).addScaledVector(north, hh * mix(0.42, 0.8, q)); U.uCd.value.copy(eastV).multiplyScalar(0.94).addScaledVector(north, 0.24).addScaledVector(focus, -0.2).normalize(); U.uCa.value = sstep(0, 0.14, q) * sstep(1, 0.82, q); } } cometM.visible = !!comet;
      dustO.visible = !!intro || !!out || U.uEmber.value > 0.02; dustO.geometry.setDrawRange(0, intro || out ? dustN : Math.min(dustN, 9000)); cloudM.visible = U.uAir.value > 0.01;
      if (hoverOn && !pts.size && !fly) { hoverOn = false; upd(); const x = hoverXY.x - rect.left, y = hoverXY.y - rect.top, h = pickAt(x, y, false); if (h || lastHover !== -2) { lastHover = h ? h.cell : -2; siteHover = h && h.site != null ? h.site : -1; U.uHov.value = h && h.civ != null ? h.civ : -1; canvas.style.cursor = h && (h.city != null || h.site != null) ? "pointer" : "grab"; emit("hover", h, x, y); } }
      if (!noDraw) draw();
      stat.cpu = mix(stat.cpu, root.performance.now() - t0, 0.05); emit("frame", dt);
    }
    function draw() { if (post) { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); const w = rt.width, h = rt.height; pass(downM, rt.texture, b1a, 1 / w, 1 / h, 1.5); pass(blurM, b1a.texture, b1b, 1 / b1a.width, 0); pass(blurM, b1b.texture, b1a, 0, 1 / b1a.height); pass(downM, b1a.texture, b2a, 1 / b1a.width, 1 / b1a.height, 0); for (let i = 1; i < 3; i++) { pass(blurM, b2a.texture, b2b, i / b2a.width, 0); pass(blurM, b2b.texture, b2a, 0, i / b2a.height); } const c = compM.uniforms; c.tB1.value = b1a.texture; c.tB2.value = b2a.texture; c.uP.value.set((1 / w) * (h / 900), (1 / h) * (h / 900), 0, 0); pass(compM, rt.texture, null); } else { renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, cam); } }

    resize(); setIntro(1); placeCam(); raf = root.requestAnimationFrame(frame);

    return {
      palette, setYear(y) { year = clamp(+y || 0, 0, 10000); }, setMode(m) { if (modeT[m]) mode = m; }, flyTo, select, resize,
      project(cell) { const r = urad[cell]; return proj(pos[3 * cell] * r, pos[3 * cell + 1] * r, pos[3 * cell + 2] * r, { x: 0, y: 0, visible: false }); },
      on(k, f) { if (listeners[k]) listeners[k].push(f); return () => { const l = listeners[k], i = l ? l.indexOf(f) : -1; if (i >= 0) l.splice(i, 1); }; },
      pulse, focusWar, setHistory, setTimeRate(r) { rate = clamp(+r || 0, 0, 5000); rateSet = true; }, intro: startIntro, skipIntro: endIntro, outro, skipOutro, handoff, showSites, setPlayer, arrow, setPaused(b) { paused = !!b; }, get reducedMotion() { return reduced; }, set reducedMotion(b) { reduced = !!b; if (b) endIntro(); },
      _dbg: { C, U, stat, renderer, tick, pulses, gl, sun: (a) => (sunA = a), noDraw: (b) => (noDraw = b), near: () => near.counts(), kinds: () => near.kinds, counts: () => ({ tris: NT * S * S, trees: treeCount, cities: NC, low, S, post, dpr }) },
      dispose() { if (dead) return; dead = true; root.cancelAnimationFrame(raf); if (ro) ro.disconnect(); for (const f of offs) f(); canvas.style.touchAction = oldTouch; canvas.style.cursor = ""; if (intro && intro.done) intro.done(); intro = null; renderer.setRenderTarget(null); freeRT(); if (troops) { scene.remove(troops.group); troops.dispose(); } for (const x of junk) x.dispose(); for (const k in listeners) listeners[k].length = 0; pathCache.clear(); renderer.renderLists.dispose(); renderer.resetState(); renderer.dispose(); },
    };
  }
  A.Render = { create, debug: false, noAdapt: false, palettes: ART.map((a) => a.name) };
})(typeof window !== "undefined" ? window : globalThis);
