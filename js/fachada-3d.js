/* Animated 3D facade for the first image on Inicio. Plain WebGL, no library.
   The <img> inside .fachada-3d is the still picture and stays visible whenever
   WebGL is missing, the device is too slow or animations are turned off. */
(function () {
  var box = document.querySelector('.fachada-3d');
  if (!box) return;

  var LOOP = 24;            // seconds per loop
  var MAX_WIDTH = 1920;     // canvas pixels
  var SHADOW = 1024;
  var motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  /* ---------- small vector and matrix helpers ---------- */
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function lookAt(eye, at) {
    var z = norm(sub(eye, at)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  }
  function perspective(fov, aspect, n, f) {
    var t = 1 / Math.tan(fov / 2);
    return [t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0];
  }
  function ortho(w, h, n, f) {
    return [1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1];
  }

  /* ---------- the building: every wall is a surface f(u, v) -> [x, y, z] ---------- */
  var walls = [
    // tall sail at the back, sweeping up to a peak
    { f: function (u, v) {
        var top = -0.75 + 4.75 * Math.pow(Math.max(u, 0), 2.0);
        return [mix(-9.4, 1.75, u) + 0.85 * v * v, mix(-7, top, v), -4.4 + 4.6 * u * u * u - 1.1 * v];
      }, thick: 0.2, pan: [7, 13], seed: 3, mat: [0.66, 0, 0, 1] },
    // tower on the right, bulging outwards
    { f: function (u, v) {
        var a = mix(-0.35, 1.25, u);
        return [mix(6.1, 4.55, v) + 4.6 * u, mix(-7, 3.05 + 0.75 * u, v), -2.4 + 2.2 * Math.sin(a) + 0.3 * v];
      }, thick: 0, pan: [2.6, 11], seed: 11, mat: [0.66, 0, 0, 1] },
    // glass between them
    { f: function (u, v) {
        return [mix(1.6, 6.4, u), mix(-7, -0.35 + 0.95 * u, v), -3.4 + 0.35 * u];
      }, thick: 0, pan: [6, 7], seed: 5, mat: [0.1, 1, 0, 1] },
    // small sail in front
    { f: function (u, v) {
        var top = -0.55 - 3.3 * Math.pow(Math.max(u, 0), 0.8);
        return [mix(0.15, 5.6, u) - 0.35 * v, mix(-7, top, v), 1.6 - 1.5 * u * u + 0.55 * Math.sin(u * 3) - 0.35 * v];
      }, thick: 0, pan: [3.6, 8], seed: 7, mat: [0.80, 0, 0, 1] },
    // large wall crossing the foreground, slightly out of focus
    { f: function (u, v) {
        var x = mix(-5.4, 1.9, u), top = 0.18 - 0.66 * (x + 3.4) - 0.035 * (x + 3.4) * (x + 3.4);
        return [x, mix(-6, top, v), 5.4 - 0.10 * x - 0.5 * v];
      }, thick: 0, pan: [2.3, 4], seed: 2, mat: [0.92, 0, 1, 0] }
  ];

  var verts = [], index = [];
  walls.forEach(function (w) {
    var NU = 72, NV = 28, e = 0.002, i, j;
    function normal(u, v) {
      return norm(cross(sub(w.f(u + e, v), w.f(u - e, v)), sub(w.f(u, v + e), w.f(u, v - e))));
    }
    function put(p, n, u, v) {
      verts.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v);
      return verts.length / 8 - 1;
    }
    w.start = index.length;
    var base = verts.length / 8;
    for (j = 0; j <= NV; j++) for (i = 0; i <= NU; i++) put(w.f(i / NU, j / NV), normal(i / NU, j / NV), i / NU, j / NV);
    for (j = 0; j < NV; j++) for (i = 0; i < NU; i++) {
      var a = base + j * (NU + 1) + i, b = a + NU + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
    if (w.thick) {
      // visible thickness along the right edge
      for (var q = 0, last; q <= NV; q++) {
        var t = q / NV, p = w.f(1, t), n = normal(1, t), dir = norm(sub(w.f(1, t), w.f(1 - e, t)));
        var x = put(p, dir, -1, t);
        put([p[0] - n[0] * w.thick, p[1] - n[1] * w.thick, p[2] - n[2] * w.thick], dir, -1, t);
        if (q) index.push(last, x, last + 1, last + 1, x, x + 1);
        last = x;
      }
    }
    w.count = index.length - w.start;
  });

  /* ---------- shaders ---------- */
  var VS = 'attribute vec3 aP,aN;attribute vec2 aU;uniform mat4 uM,uL;varying vec3 vP,vN;varying vec2 vU;varying vec4 vS;' +
    'void main(){vP=aP;vN=aN;vU=aU;vS=uL*vec4(aP,1.);gl_Position=uM*vec4(aP,1.);}';

  var DEPTH_FS = 'precision highp float;void main(){vec4 c=fract(gl_FragCoord.z*vec4(1.,255.,65025.,16581375.));' +
    'gl_FragColor=c-c.yzww*vec4(1./255.,1./255.,1./255.,0.);}';

  var NOISE = 'float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}' +
    'float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}' +
    'float grain(vec2 p){return (h1(p)-.5)*.009;}';

  var SKY_VS = 'attribute vec2 aQ;varying vec2 vQ;void main(){vQ=aQ;gl_Position=vec4(aQ,.9999,1.);}';
  var SKY_FS = 'precision highp float;varying vec2 vQ;uniform vec2 uDrift;' + NOISE +
    'void main(){vec2 q=vQ*vec2(2.,1.);float c=ns(q*.8+uDrift)*.6+ns(q*1.9+uDrift*1.6+7.)*.28+ns(q*4.1+uDrift*2.2+3.)*.12;' +
    'float s=mix(.945,.845,smoothstep(-.6,1.15,vQ.y))+(c-.5)*.08;gl_FragColor=vec4(vec3(s,s,s*1.003)+grain(gl_FragCoord.xy),1.);}';

  var FS = '#extension GL_OES_standard_derivatives:enable\nprecision highp float;varying vec3 vP,vN;varying vec2 vU;varying vec4 vS;' +
    'uniform vec3 uE,uSun;uniform vec4 uPan,uMat;uniform float uH;uniform sampler2D uS;' + NOISE +
    // brightness of the sky around the building, seen in the metal
    'float env(vec3 d){float s=mix(.34,.96,smoothstep(-.35,.85,d.y));s=mix(s,.16,smoothstep(.05,-.7,d.y));' +
    's+=.95*pow(max(dot(d,uSun),0.),5.);s+=.10*sin(d.x*3.1+1.2)*smoothstep(-.2,.5,d.y);return s;}' +
    'float sm(vec2 p){return dot(texture2D(uS,p),vec4(1.,1./255.,1./65025.,1./16581375.));}' +
    'float shade(float nl){vec3 p=vS.xyz*.5+.5;float z=p.z-mix(.012,.0035,nl),a=6.283*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.;' +
    'for(int i=0;i<16;i++){float k=float(i),r=sqrt((k+.5)/16.)*.0075;float t=a+k*2.39996;s+=step(z,sm(p.xy+vec2(cos(t),sin(t))*r));}return s/16.;}' +
    // one joint: distance in pixels, never thinner than it can be drawn cleanly
    'float joint(float f,float w,float wide){float d=min(f,1.-f)/w,hw=max(wide/w,.5),b=uMat.z*uH*.0045;return (1.-smoothstep(hw-.5-b,hw+.75+b,d))*min(1.,wide/w*2.2);}' +
    'void main(){vec3 V=normalize(uE-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float edge=step(vU.x,-.5),alpha=1.;' +
    'vec2 g=vU*uPan.xy,w=max(fwidth(g),1e-4);float row=floor(g.y);g.x+=h1(vec2(row,uPan.w))*.8+row*.37;vec2 id=vec2(floor(g.x),row),f=fract(g);' +
    'float r1=h1(id+uPan.w),r2=h1(id*1.7+uPan.w+9.),r3=h1(id*2.3+uPan.w+4.);float metal=(1.-edge);' +
    // every panel sits at a slightly different angle, like real cladding
    'vec3 n=normalize(N+metal*((vec3(r1,r2,r3)-.5)*.055+vec3((f.x-.5)*(r2-.5),(f.y-.5)*(r3-.5),0.)*.05));' +
    'float nl=max(dot(n,uSun),0.),sh=mix(1.,shade(nl),uMat.w)*smoothstep(0.,.12,nl);' +
    'vec3 R=reflect(-V,n);float fr=pow(1.-max(dot(n,V),0.),4.);float ao=mix(.52,1.,smoothstep(-5.2,.6,vP.y));' +
    'float hx=joint(f.x,w.x,uPan.z*uPan.x*.55),hy=joint(f.y,w.y,uPan.z*uPan.y),c;' +
    'if(uMat.y>.5&&edge<.5){' +
      // glass: dark, with frames in front and braces behind it
      'vec2 k=vU*uPan.xy,m=fract(k);vec2 q=k+V.xy/max(V.z,.2)*-1.5;float bw=fwidth(q.y)*1.2;' +
      'float slab=1.-smoothstep(.07,.07+bw,abs(fract(q.y*.5+.1)-.5)),br=1.-smoothstep(.03,.03+bw,abs(fract(q.x*.25+q.y*.25)-.5)),bs=1.-smoothstep(.02,.02+bw,abs(fract(q.x*.25-q.y*.25+.35)-.5));' +
      'float pane=h1(floor(k)+3.);vec3 G=reflect(-V,normalize(N+(vec3(pane,r2,.5)-.5)*.045));' +
      'c=.018+slab*.055+br*.03+bs*.018+env(G)*(.10+.6*fr)*mix(.7,1.3,pane)+.05*smoothstep(-3.,1.,vP.y);' +
      'float fx=1.-smoothstep(.016,.016+w.x*1.1,min(m.x,1.-m.x)),fy=1.-smoothstep(.026,.026+w.y*1.1,min(m.y,1.-m.y));' +
      'c=mix(c,.16+.30*sh*nl,max(fx,fy)*.9);c*=mix(.6,1.,ao);' +
    '}else{' +
      'float amb=mix(.42,1.,n.y*.5+.5);' +
      'c=uMat.x*(.17*amb+.66*nl*sh)+env(R)*(.30+.4*fr)*mix(.62,1.,sh);' +
      'c*=mix(.965,1.035,r1)*ao;' +
      'float j=max(hx*.62,hy)*metal;c*=1.-.74*j;' +
      // thin bright lip under each course
      'float lip=(1.-smoothstep(0.,1.4,abs((1.-f.y)/w.y-uPan.z*uPan.y/w.y-1.4)))*metal*min(1.,.05/w.y);c+=.05*lip;' +
      'c=mix(c,c*.55,edge);' +
    '}' +
    'if(uMat.z>.5){alpha=smoothstep(0.,uH*.011,(1.-vU.y)/fwidth(vU.y));}' +
    'c=mix(c,.84,smoothstep(9.,34.,length(uE-vP))*.22);' +
    'c=c*1.12*(1.+c*.10)/(1.+c*.34);c=pow(max(c,0.),1./1.55);' +
    'gl_FragColor=vec4(vec3(c,c,c*1.004)+grain(gl_FragCoord.xy),alpha);}';

  /* ---------- WebGL setup ---------- */
  var canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  var gl, prog, depthProg, skyProg, shadowTex, shadowFbo, vbo, ibo, quad, scale = 1;

  function program(vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var o = gl.createShader(s[0]);
      gl.shaderSource(o, s[1]);
      gl.compileShader(o);
      gl.attachShader(p, o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) p.err = gl.getShaderInfoLog(o);
    });
    ['aP', 'aN', 'aU'].forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
    if (vs === SKY_VS) gl.bindAttribLocation(p, 0, 'aQ');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(p.err || gl.getProgramInfoLog(p));
    p.u = {};
    for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      var name = gl.getActiveUniform(p, i).name;
      p.u[name] = gl.getUniformLocation(p, name);
    }
    return p;
  }

  function setup() {
    gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'low-power' });
    if (!gl || !gl.getExtension('OES_standard_derivatives')) return false;
    prog = program(VS, FS);
    depthProg = program(VS, DEPTH_FS);
    skyProg = program(SKY_VS, SKY_FS);

    vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHADOW, SHADOW, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
      .forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
    var rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SHADOW, SHADOW);
    shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadowTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }

  function resize() {
    var w = Math.round(Math.min(box.clientWidth * Math.min(window.devicePixelRatio || 1, 2), MAX_WIDTH) * scale);
    var h = Math.round(w / 2);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  function bindMesh() {
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(function (a) {
      gl.enableVertexAttribArray(a[0]);
      gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 32, a[2]);
    });
  }

  /* ---------- one frame; phase runs from 0 to 1 and repeats exactly ---------- */
  function render(phase) {
    var a = phase * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    var eye = [0.78 * s, -2.35 + 0.18 * (1 - c), 11 - 0.35 * (1 - c)];
    var at = [0.10 + 0.25 * s, 0.45, 0];
    var sun = norm([-0.55 + 0.75 * Math.sin(a - 0.95), 0.80, 0.75 + 0.12 * c]);
    var center = [0, -1, -1];
    var light = mul(ortho(9.5, 8, 1, 40), lookAt([center[0] + sun[0] * 20, center[1] + sun[1] * 20, center[2] + sun[2] * 20], center));
    var cam = mul(perspective(0.60, 2, 1, 60), lookAt(eye, at));

    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(depthProg);
    gl.uniformMatrix4fv(depthProg.u.uM, false, light);
    bindMesh();
    walls.forEach(function (w) { if (w.mat[3]) gl.drawElements(gl.TRIANGLES, w.count, gl.UNSIGNED_SHORT, w.start * 2); });

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.depthMask(false);
    gl.useProgram(skyProg);
    gl.uniform2f(skyProg.u.uDrift, 0.55 * s, 0.22 * c);
    gl.disableVertexAttribArray(1);
    gl.disableVertexAttribArray(2);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.depthMask(true);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(prog.u.uM, false, cam);
    gl.uniformMatrix4fv(prog.u.uL, false, light);
    gl.uniform3fv(prog.u.uE, eye);
    gl.uniform3fv(prog.u.uSun, sun);
    gl.uniform1f(prog.u.uH, canvas.height);
    gl.uniform1i(prog.u.uS, 0);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    bindMesh();
    walls.forEach(function (w) {
      if (w.mat[2]) gl.enable(gl.BLEND);
      gl.uniform4f(prog.u.uPan, w.pan[0], w.pan[1], w.mat[2] ? 0.0024 : 0.0011, w.seed);
      gl.uniform4fv(prog.u.uMat, w.mat);
      gl.drawElements(gl.TRIANGLES, w.count, gl.UNSIGNED_SHORT, w.start * 2);
    });
  }

  /* ---------- running it on the page ---------- */
  var ready = false, running = false, timer = 0, onScreen = true, last = 0, clock = 0, pace = 0, count = 0, sum = 0;

  function show(on) { canvas.style.opacity = on ? 1 : 0; }

  function update() {
    var go = ready && onScreen && !document.hidden && !motion.matches;
    if (go && !running) {
      running = true;
      last = count = sum = 0;
      cancelAnimationFrame(timer);
      timer = requestAnimationFrame(frame);
    }
    if (!go) running = false;
    if (ready) show(!motion.matches);
  }

  function giveUp() {
    ready = running = false;
    show(false);
  }

  function frame(now) {
    if (!running) return;
    timer = requestAnimationFrame(frame);
    var dt = last ? now - last : 16;
    if (dt < 12) return;                    // 60 frames per second are enough
    last = now;
    pace = Math.min(1, pace + dt / 2500);   // start gently while the canvas fades in
    clock += Math.min(dt, 100) / 1000 * pace * pace;
    render(clock / LOOP % 1);

    // too slow: draw fewer pixels first, then go back to the still picture
    if (++count > 10) sum += dt;
    if (count === 50) {
      if (sum / 40 > 45) {
        if (scale < 1) return giveUp();
        scale = 0.7;
        resize();
      }
      count = sum = 0;
    }
  }

  function start() {
    try {
      if (!setup()) return;
      resize();
      render(clock / LOOP % 1);
      ready = true;
    } catch (e) {
      return;
    }
    update();
  }

  function boot() {
    box.appendChild(canvas);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); giveUp(); });
    canvas.addEventListener('webglcontextrestored', start);
    window.addEventListener('resize', function () {
      if (!ready) return;
      resize();
      render(clock / LOOP % 1);
    });
    document.addEventListener('visibilitychange', update);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[entries.length - 1].isIntersecting;
        update();
      }).observe(box);
    }
    if (motion.addEventListener) motion.addEventListener('change', function () { if (ready) update(); else if (!motion.matches) start(); });
    if (!motion.matches) start();
  }

  function later() { setTimeout(boot, 150); }
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
})();
