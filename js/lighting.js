(() => {
  const A = window.Tidewatch.art3d;
  const lightPlane = 'vec2(' + A.sunlight[0] + ',' + A.sunlight[2] + ')';
  const vertex = `
    attribute vec3 aPosition,aNormal,aSun,aShade,aMoon,aDark;
    uniform vec4 uPose,uView;
    uniform vec2 uRotation;
    uniform float uShadowPass,uNight,uFlash,uTexel;
    varying vec3 vPoint,vColor,vShade; varying float vBias;
    vec2 lightUV(vec3 p){return (p.xz-p.y*${lightPlane}+vec2(195.,180.))/vec2(1220.,940.);}
    void main(){
      mat2 yaw=mat2(uRotation.x,-uRotation.y,uRotation.y,uRotation.x);
      vec3 p=aPosition*uPose.w; p.xz=yaw*p.xz;p+=uPose.xyz;vPoint=p;
      vec3 n=aNormal;n.xz=yaw*n.xz;
      float incidence=dot(n,normalize(vec3(${A.sunlight[0]},1.,${A.sunlight[2]})));
      float slopeDenom=abs(dot(n,vec3(${A.sunlight[0]},1.,${A.sunlight[2]})));
      // Cover the height difference across one shadow texel on a grazing face.
      vBias=.80+min(18.,uTexel*dot(abs(n.xz),vec2(1220.,940.))/max(.022,slopeDenom));
      float sky=incidence+.18*max(n.y,0.);
      float facing=n.y>.98 || sky>.73 ? 1. : sky>.42 ? .88 : sky>.11 ? .36 : .025;
      vShade=mix(aShade,aDark,uNight);
      vColor=mix(vShade,mix(aSun,aMoon,uNight),facing);
      vColor=mix(vColor,vec3(1.,.87,.65),uFlash*.82);
      if(uShadowPass>.5){
        gl_Position=vec4(lightUV(p)*2.-1.,1.-2.*(p.y+48.)/200.,1.);
      }else{
        vec2 screen=vec2(p.x,p.z*.66-p.y*.7512656);
        vec2 ndc=(screen-uView.xy)/uView.zw*2.-1.;
        gl_Position=vec4(ndc.x,-ndc.y,-(p.z*.7512656+p.y*.66)/5000.,1.);
      }
    }`;
  const fragment = `
    precision highp float;
    varying vec3 vPoint,vColor,vShade; varying float vBias;
    uniform sampler2D uMap;
    uniform float uShadowPass,uTexel,uNight,uSea,uTime;
    uniform vec3 uLanterns[4];
    float testShadow(vec2 uv,float height){
      vec4 depth=texture2D(uMap,uv);
      return step(height+vBias,(depth.r+depth.g/255.)*200.-48.);
    }
    void main(){
      if(uShadowPass>.5){
        float h=clamp((vPoint.y+48.)/200.,0.,1.);
        gl_FragColor=vec4(floor(h*255.)/255.,fract(h*255.),0.,1.);return;
      }
      vec2 uv=(vPoint.xz-vPoint.y*${lightPlane}+vec2(195.,180.))/vec2(1220.,940.);
      float shade=0.;
      if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
        shade=.25*(testShadow(uv+uTexel*vec2(-.38,-.38),vPoint.y)+testShadow(uv+uTexel*vec2(.38,-.38),vPoint.y)
             +testShadow(uv+uTexel*vec2(-.38,.38),vPoint.y)+testShadow(uv+uTexel*vec2(.38,.38),vPoint.y));
      }
      vec3 col=mix(vColor,vShade,shade*mix(.99,.87,uNight));
      if(uSea>.5){
        vec2 q=vPoint.xz+vec2(uTime*.72,0.);
        float wave=sin(q.y*.32+.6*sin(q.x*.035)+uTime*.52);
        float gaps=sin(q.x*.095+q.y*.06)*cos(q.x*.021-q.y*.17);
        float crest=smoothstep(.956,.99,wave)*smoothstep(.67,.77,gaps);
        col+=crest*mix(vec3(.080,.083,.04),vec3(.042,.052,.11),uNight);
      } else if(uNight>.01){
        float fire=0.;
        for(int i=0;i<4;i++){
          vec3 d=(vPoint-uLanterns[i])*vec3(1.,1.3,1.);
          float pool=max(0.,1.-dot(d,d)/(22.*22.));
          fire=max(fire,pool*pool);
        }
        col+=fire*uNight*(.93+.07*sin(uTime*5.))*vec3(.38,.19,.045);
      }
      float dusk=4.*uNight*(1.-uNight);
      col+=vec3(.13,.026,.05)*dusk*(.35+.65*(1.-shade));
      gl_FragColor=vec4(col,1.);
    }`;
  function program(gl) {
    const shaders = [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ].map(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    });
    const result = gl.createProgram();
    shaders.forEach((shader) => gl.attachShader(result, shader));
    gl.linkProgram(result);
    shaders.forEach((shader) => gl.deleteShader(shader));
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
    return result;
  }
  A.gpu = (canvas) => {
    const gl = canvas.getContext('webgl', {
      antialias: true,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance',
    });
    if (!gl) return null;
    const shader = program(gl);
    gl.useProgram(shader);
    const names = [
      'uPose',
      'uView',
      'uRotation',
      'uShadowPass',
      'uNight',
      'uFlash',
      'uMap',
      'uTexel',
      'uSea',
      'uTime',
    ];
    const u = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(shader, n)]));
    u.lanterns = gl.getUniformLocation(shader, 'uLanterns[0]');
    const attrs = ['aPosition', 'aNormal', 'aSun', 'aShade', 'aMoon', 'aDark'].map((n) =>
      gl.getAttribLocation(shader, n),
    );
    const size = Math.min(window.innerWidth < 700 ? 1024 : 2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    gl.disable(gl.DITHER);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    const depthBuffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuffer);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthBuffer);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw new Error('Shadow target unavailable');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // A separate valid sampler prevents feedback while writing the shadow map.
    const empty = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, empty);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.uniform1i(u.uMap, 0);
    gl.uniform1f(u.uTexel, 1 / size);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    attrs.forEach((a) => gl.enableVertexAttribArray(a));
    const cache = new WeakMap();
    function geometry(model, theme) {
      let themes = cache.get(model);
      if (!themes) {
        themes = {};
        cache.set(model, themes);
      }
      if (themes[theme]) return themes[theme];
      const pal = A.palette[theme],
        data = [];
      for (const f of model.faces) {
        const colors = pal[f.material];
        for (let i = 1; i < f.points.length - 1; i++)
          for (const p of [f.points[0], f.points[i], f.points[i + 1]])
            data.push(...p, ...f.normal, ...colors[0], ...colors[1], ...colors[2], ...colors[3]);
      }
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      return (themes[theme] = { buffer, count: data.length / 18 });
    }
    let bound = null;
    function paint(model, theme, x = 0, y = 0, z = 0, angle = 0, scale = 1, flash = 0) {
      const g = geometry(model, theme);
      // geometry() may have bound a new buffer, which is always the requested one.
      if (bound !== g) {
        gl.bindBuffer(gl.ARRAY_BUFFER, g.buffer);
        attrs.forEach((a, i) => gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 72, i * 12));
        bound = g;
      }
      gl.uniform4f(u.uPose, x, y, z, scale);
      gl.uniform2f(u.uRotation, Math.cos(angle), Math.sin(angle));
      gl.uniform1f(u.uFlash, flash);
      gl.drawArrays(gl.TRIANGLES, 0, g.count);
    }
    function render(world, actors, cam, night, time) {
      const theme = world.stage.theme;
      gl.uniform1f(u.uNight, night);
      gl.uniform1f(u.uTime, time);
      gl.uniform3fv(u.lanterns, world.lightPositions);
      gl.uniform4f(u.uView, cam.x, cam.y, cam.w, cam.h);
      function objects() {
        paint(world.merged, theme);
        for (const o of actors) paint(o.model, theme, o.x, o.h, o.z, o.yaw, o.scale, o.flash || 0);
      }
      gl.bindTexture(gl.TEXTURE_2D, empty);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, size, size);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(u.uShadowPass, 1);
      paint(world.land, theme);
      objects();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(u.uShadowPass, 0);
      gl.uniform1f(u.uSea, 1);
      paint(world.sea, theme);
      gl.uniform1f(u.uSea, 0);
      paint(world.land, theme);
      objects();
    }
    return { render };
  };
})();
