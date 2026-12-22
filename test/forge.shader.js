// Shader for forge models. HEAD and EAST are copied from js/render.js word for word; MODEL_V and MODEL_F are meant to be copied back into it
// unchanged (they need HEAD, EAST, uNear, tN, cloudSh from render.js and AEON.Forge.GLSL). Loaded by test/forge.html and test/forge.live.html.
(function (root) {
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
  const EAST = `vec3 east(vec3 u){ return normalize(cross(vec3(0.,1.,.0001),u)); }`;
  const CLOUD_STUB = `float cloudSh(vec3 up){ return 1.; }`; // render.js brings the real one
  // iP: place on the globe (radius included), iS: scale, rotation. uShadow 1 draws the planar shadow.
  const MODEL_V = () => `${root.AEON.Forge.GLSL}
  varying vec3 vCol,vPw,vUp,vN,vLook,vQ; uniform vec3 iP; uniform vec2 iS; uniform float uShadow; ${EAST}
  void main(){ vec3 up=normalize(iP); vCol=color; vLook=aLook; vUp=up; vN=up; vQ=position; vPw=iP; vForgeGlow=1.; if(behind(up)||iS.x<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec3 q=position,m=normal; forgeMove(q,m,uTime); vec3 e=east(up), n=cross(up,e); float c=cos(iS.y), s=sin(iS.y); mat3 B=mat3(e*c+n*s, up, e*s-n*c);
    vec3 p=iP+B*q*iS.x; vN=B*m; if(uShadow>.5){ float g=max(dot(up,uSun),.14), y=max(q.y,0.)*iS.x; vec3 t=uSun-up*dot(up,uSun); float tl=length(t); p-=up*(y-iS.x*.004)+t/max(tl,1e-3)*(y*min(tl/g,2.4)); }
    vPw=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const MODEL_F = `varying vec3 vCol,vPw,vUp,vN,vLook,vQ; varying float vForgeGlow; uniform float uShadow;
  void main(){ if(uShadow>.5){ gl_FragColor=vec4(.03,.02,.05,.42*smoothstep(-.02,.2,dot(vUp,uSun))); return; }
    vec3 N=normalize(vN), V=normalize(uCam-vPw); if(dot(N,V)<-.2) N=-N; float dabs=texture(tN,vQ*vec3(2.1,3.4,2.1)).a, grain=texture(tN,vQ*vec3(9.,5.,9.)).r;
    vec3 al=vCol*mix(1.,(.80+.26*dabs)*(.88+.22*grain),(1.-vLook.x)*uNear);
    if(vLook.z>1.5&&uNear>.02){ float r=vQ.y*34., w=fwidth(r); al*=mix(1.,(.76+.32*fract(r))*(.88+.22*h21(vec2(floor(r),floor((vQ.x+vQ.z)*22.+.5*mod(floor(r),2.))))),smoothstep(.8,.25,w)*uNear); } // courses on roofs, as on the houses
    float day=dayAt(vUp), night=max(1.-smoothstep(-.1,.16,dot(vUp,uSun)),uDark*.9);
    vec3 c=lit(al*(1.-.65*vLook.x),N,vUp,cloudSh(vUp),1.); vec3 H=normalize(V+uSun); float fr=pow(1.-max(dot(N,V),0.),3.);
    c+=uSunCol*vLook.y*(1.-vLook.x)*(pow(max(0.,dot(N,H)),40.)*.5+.02*fr)*day; c+=uAtm*uAtm*vLook.y*fr*.12*day; // metal and glass
    c+=mix(vCol,vec3(1.,.5,.16),vLook.y)*vLook.x*vForgeGlow*(.62+.5*max(dot(N,V),0.))*(.8*(1.-vLook.y)+2.2*night); // lamps, and lamplight behind windows
     gl_FragColor=fin(c,1.); }`;
  const GROUND_V = `varying vec3 vPw; void main(){ vPw=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vPw,1.); }`; // test only
  const GROUND_F = `varying vec3 vPw; uniform vec3 iP; uniform vec2 iS; void main(){ vec3 up=normalize(iP), d=(vPw-iP)/iS.x; float r=length(d); if(r>1.02) discard; float n=texture(tN,d*1.1+.3).a, k=texture(tN,d*4.).r;
    vec3 a=mix(vec3(.30,.33,.10),vec3(.50,.42,.17),smoothstep(.35,.7,n))*(.78+.4*k); a=mix(a,vec3(.42,.33,.2),smoothstep(.62,.3,r+(n-.5)*.4)*.7); a*=mix(.55,1.,smoothstep(1.02,.94,r)); gl_FragColor=fin(lit(a,up,up,1.,.95),1.); }`;
  root.ForgeShader = { HEAD: HEAD + CLOUD_STUB, MODEL_V, MODEL_F, GROUND_V, GROUND_F };

  // Small stage shared by both test pages: draws models into DOM boxes on one canvas.
  root.ForgeStage = function (canvas, o) {
    const T = root.THREE, R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }), v3 = (a, b, c) => new T.Vector3(a, b, c), u = (value) => ({ value }), rnd = root.AEON.rng("stage"), n = 32;
    const d = new Uint8Array(n * n * n * 4); { const G = [0, 1].map(() => Float32Array.from({ length: 512 }, rnd)), at = (g, x, y, z, m) => g[((x % m) + (y % m) * m + (z % m) * m * m) % 512]; for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) [0, 1].forEach((q) => { const m = q ? 8 : 4, k = m / n, X = x * k, Y = y * k, Z = z * k, a = X | 0, b = Y | 0, c = Z | 0, s = (t) => t * t * (3 - 2 * t), fx = s(X - a), fy = s(Y - b), fz = s(Z - c); let v = 0; for (let e = 0; e < 8; e++) v += at(G[q], a + (e & 1), b + ((e >> 1) & 1), c + (e >> 2), m) * (e & 1 ? fx : 1 - fx) * ((e >> 1) & 1 ? fy : 1 - fy) * (e >> 2 ? fz : 1 - fz); d[i + (q ? 0 : 3)] = v * 255; }); }
    const tex = new T.DataTexture3D(d, n, n, n); tex.format = T.RGBAFormat; tex.type = T.UnsignedByteType; tex.minFilter = tex.magFilter = T.LinearFilter; tex.wrapS = tex.wrapT = tex.wrapR = T.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;
    const up = v3(0, 0.35, 1).normalize(), U = { uSun: u(v3(0, 0, 1)), uSunCol: u(new T.Color(2.15, 1.95, 1.6)), uSunLow: u(new T.Color(1.7, 0.95, 0.45)), uSun2: u(v3(0, -1, 0)), uSunCol2: u(new T.Color(0, 0, 0)), uAmb: u(new T.Color(0.22, 0.27, 0.36)), uNight: u(new T.Color(0.03, 0.045, 0.08)), uAtm: u(new T.Color(0.5, 0.75, 1)), uAccent: u(new T.Color(1, 0.8, 0.4)), uCam: u(v3(0, 0, 2)), uTime: u(0), uLife: u(1), uDark: u(0), uHaze: u(0), uAir: u(0), uDirect: u(1), uExp: u(1), uNear: u(1), uPix: u(0.001), uMode: u(v3(0, 0, 0)), tN: u(tex), iP: u(up.clone()), iS: u(new T.Vector2(1, 0)), uShadow: u(0) };
    const mat = (vs, fs, x) => new T.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, { uShadow: u(0) }), vertexShader: HEAD + vs, fragmentShader: HEAD + CLOUD_STUB + fs }, x)), M = mat(MODEL_V(), MODEL_F, { vertexColors: true }), S = mat(MODEL_V(), MODEL_F, { vertexColors: true, transparent: true, depthWrite: false, stencilWrite: true, stencilFunc: T.EqualStencilFunc, stencilRef: 0, stencilZPass: T.IncrementStencilOp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), Gd = mat(GROUND_V, GROUND_F, {}); S.uniforms.uShadow.value = 1;
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1e-4, 1), K = 0.0225, ground = new T.Mesh(new T.CircleGeometry(K * 1.02, 48), Gd), e = v3(0, 1, 0.0001).cross(up).normalize(), nn = up.clone().cross(e), body = new T.Mesh(new T.BufferGeometry(), M), shade = new T.Mesh(body.geometry, S); ground.position.copy(up); ground.quaternion.setFromUnitVectors(v3(0, 0, 1), up); ground.renderOrder = 0; shade.renderOrder = 1; body.renderOrder = 2; [ground, shade, body].forEach((m) => { m.frustumCulled = false; sc.add(m); });
    return { R, draw(items, t, night) { const W = canvas.clientWidth, H = canvas.clientHeight, dpr = o && o.dpr ? o.dpr : Math.min(devicePixelRatio || 1, 2); if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { R.setPixelRatio(dpr); R.setSize(W, H, false); } R.setScissorTest(false); R.setClearColor(0, 0); R.clear(); R.setScissorTest(true); U.uTime.value = t;
        const s = up.clone().multiplyScalar(night ? -0.35 : 0.62).add(e.clone().multiplyScalar(-0.6)).add(nn.clone().multiplyScalar(-0.45)).normalize(); U.uSun.value.copy(s); const box = canvas.getBoundingClientRect();
        for (const it of items) { if (!it.geometry) continue; const r = it.el.getBoundingClientRect(), x = r.left - box.left, y = r.top - box.top; if (y > H || y + r.height < 0) continue; R.setViewport(x, H - y - r.height, r.width, r.height); R.setScissor(x, H - y - r.height, r.width, r.height); cam.aspect = r.width / r.height; cam.updateProjectionMatrix();
          U.iS.value.set(K, it.spin || 0); const a = it.tilt === undefined ? 0.42 : it.tilt, dist = K * (it.dist || 3.3), look = up.clone().multiplyScalar(1 + K * 0.42); cam.up.copy(up); cam.position.copy(look).add(nn.clone().multiplyScalar(-Math.cos(a) * dist)).add(up.clone().multiplyScalar(Math.sin(a) * dist)); cam.near = dist * 0.1; cam.far = dist * 4; cam.lookAt(look); cam.updateProjectionMatrix(); U.uCam.value.copy(cam.position); U.uNear.value = it.dist > 8 ? 0 : 1; body.geometry = shade.geometry = it.geometry; shade.visible = !night; R.render(sc, cam); } } };
  };
})(window);
