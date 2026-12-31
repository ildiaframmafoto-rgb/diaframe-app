// Accensione delle luci: quattro gruppi di luce calcolati a parte e sommati in tempo reale.
const FS = `precision highp float;varying vec2 u;uniform sampler2D a,b,c,d;uniform vec4 w,k;uniform float z,asp;uniform vec2 o;
vec3 L(sampler2D t,vec2 p){return pow(texture2D(t,p).rgb,vec3(2.2));}
vec3 cv(vec3 x){vec3 x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
void main(){vec2 p=u-.5;float A=16./9.;if(asp>A)p.y*=A/asp;else p.x*=asp/A;p=p/z+o+.5;
vec3 l=L(a,p)*k.x*w.x+L(b,p)*k.y*w.y+L(c,p)*k.z*w.z+L(d,p)*k.w*w.w;
l+=min(L(a,p)*k.x,.45)*vec3(.011,.014,.024);l*=1.5;
l=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*l;
l=clamp(log2(max(l,1e-6)),-12.47393,4.026069);l=(l+12.47393)/16.499999;l=cv(l);
float y=dot(l,vec3(.2126,.7152,.0722));l=pow(max(l,0.),vec3(1.24));l=y+(l-y)*1.14;
l=mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980435,-.0990297,-.0989612,1.1510737)*l;gl_FragColor=vec4(clamp(l,0.,1.),1.);}`;
export async function avviaLuci(box) {
  const base = new URL('./', import.meta.url).href;
  const cv = box.querySelector('canvas'), gl = cv.getContext('webgl', { antialias: false, preserveDrawingBuffer: !!window.CATTURA });
  if (!gl) throw new Error('WebGL non disponibile');
  const S = await (await fetch(base + 'gruppi.json')).json();
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
  const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0,1);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(P, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(P, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(P, n);
  await Promise.all('TLBR'.split('').map(async (g, i) => {
    const im = new Image(); im.src = base + 'g_' + g + '.jpg'; await im.decode(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); for (const [a, b] of [[10242, 33071], [10243, 33071], [10240, 9729], [10241, 9729]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.uniform1i(U('abcd'[i]), i);
  }));
  gl.uniform4f(U('k'), S.T, S.L, S.B, S.R);
  const fermo = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let t0 = performance.now(), attivo = true, m = [0, 0], mm = [0, 0], fuoco = 0, f = 0;
  const misura = () => { const d = Math.min(devicePixelRatio, 2), w = box.clientWidth, h = box.clientHeight; if (!w) return; cv.width = w * d; cv.height = h * d; gl.viewport(0, 0, cv.width, cv.height); };
  const ro = new ResizeObserver(misura); ro.observe(box); misura();
  box.addEventListener('pointermove', e => { const b = box.getBoundingClientRect(); m = [(e.clientX - b.left) / b.width - .5, (e.clientY - b.top) / b.height - .5]; fuoco = 1; }); box.addEventListener('pointerleave', () => { fuoco = 0; m = [0, 0]; });
  const on = (t, a, d) => { let x = Math.min(1, Math.max(0, (t - a) / d)); x = 1 - Math.pow(1 - x, 3); return x + (x > 0 && x < 1 ? .12 * Math.sin(x * 9) * (1 - x) : 0); };
  function disegna(t, fz) {
    if (fermo) t = 99; mm[0] += (m[0] - mm[0]) * .05; mm[1] += (m[1] - mm[1]) * .05; f += (fz - f) * .04;
    const x = mm[0], q = f * .45;
    gl.uniform4f(U('w'), on(t, 4.1, 1.8) * (1 - q * .3), on(t, .9, 1.3) * (1 + q * (x < -.12 ? 1.1 : -.5)), on(t, 1.9, 1.3) * (1 + q * (Math.abs(x) <= .16 ? 1 : -.5)), on(t, 2.9, 1.3) * (1 + q * (x > .12 ? 1.1 : -.5)));
    gl.uniform1f(U('asp'), cv.width / cv.height); gl.uniform1f(U('z'), 1.045 + .075 * (fermo ? 0 : 1 - Math.exp(-t / 7))); gl.uniform2f(U('o'), mm[0] * .018, -mm[1] * .012); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // disegna solo quando serve: fermo se la Galleria è chiusa, fuori schermo o coperta
  let raf = 0; const giro = () => { raf = 0; if (!attivo) return; if (!document.hidden) disegna((performance.now() - t0) / 1000, fuoco); raf = requestAnimationFrame(giro); };
  const parti = () => { if (attivo && !raf) raf = requestAnimationFrame(giro); };
  attivo = false;
  return { rivedi() { t0 = performance.now(); }, attiva(v) { attivo = v; if (v) { misura(); parti(); } }, disegna };
}
