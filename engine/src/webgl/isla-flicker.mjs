// Mediana vectorial de cinco muestras nativas. Siempre se elige un color ya
// dibujado, sin interpolar la paleta ni almacenar el resultado filtrado.
const fs = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D nowTex, prev1, prev2, prev3, prev4, maskTex;
uniform int samples;
out vec4 result;
float delta(vec3 a,vec3 b) {
  vec3 d=abs(a-b);
  return min(.15,max(d.r,max(d.g,d.b)));
}
void main() {
  ivec2 p=ivec2(gl_FragCoord.xy);
  result=texelFetch(nowTex,p,0);
  if(samples<3 || texelFetch(maskTex,p,0).b>.56) return;
  vec3 c[5];
  c[0]=result.rgb;
  c[1]=texelFetch(prev1,p,0).rgb;
  c[2]=texelFetch(prev2,p,0).rgb;
  if(samples==5){
    c[3]=texelFetch(prev3,p,0).rgb;
    c[4]=texelFetch(prev4,p,0).rgb;
  }
  float best=2.;
  for(int i=0;i<5;i++){
    if(i>=samples) break;
    float cost=0.;
    for(int j=0;j<5;j++){
      if(j>=samples) break;
      cost+=delta(c[i],c[j]);
    }
    if(cost<best){best=cost;result.rgb=c[i];}
    if(best<.085) break;
  }
}`;
export function createFlicker({ target, program, textureUnit, fullscreen }) {
  const ring = Array.from({ length: 5 }, () => target()),
    shader = program(fs);
  let count = 0;
  return {
    clear() {
      count = 0;
    },
    begin(w, h, cut) {
      if (cut || ring[0].width !== w || ring[0].height !== h) count = 0;
      ring.unshift(ring.pop());
      ring[0].resize(w, h);
      count = Math.min(5, count + 1);
      return ring[0].framebuffer;
    },
    finish(output, mask, w, h, corto) {
      const samples = !corto && count >= 5 ? 5 : count >= 3 ? 3 : 1;
      for (let i = 0; i < 5; i++) textureUnit(i + 1, ring[i < samples ? i : 0].textures[0]);
      textureUnit(6, mask);
      fullscreen(shader, output, w, h, { nowTex: 1, prev1: 2, prev2: 3, prev3: 4, prev4: 5, maskTex: 6, samples });
    }
  };
}
