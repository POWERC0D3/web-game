// Historial de un solo fotograma, antes de la paleta. Nunca realimentamos la mezcla.
const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_color, u_depth, u_mask, u_last;
uniform mat4 u_inverseView, u_oldView, u_oldProjection;
uniform vec2 u_range, u_oldRange, u_scale;
uniform bool u_valid, u_debug;
layout(location=0) out vec4 paint;
layout(location=1) out vec4 sampleOld;

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), size = textureSize(u_color, 0);
  paint = texelFetch(u_color,p,0);
  sampleOld = vec4(0.);
  vec4 mask = texelFetch(u_mask,p,0), dep = texelFetch(u_depth,p,0);
  // Solo el interior de los objetos. Se excluyen fondo, personaje, vidrio y bordes.
  if (abs(mask.b-.5)>.012 || mask.a<.99 || dep.g>.001 || dep.r>=.995 || dep.r<=0.) return;
  sampleOld = vec4(paint.rgb,dep.r);
  if (!u_valid) return;
  float z = mix(u_range.x,u_range.y,dep.r);
  vec2 xy = (gl_FragCoord.xy/vec2(size)*2.-1.)*u_scale*z;
  vec4 old = u_oldView*(u_inverseView*vec4(xy,-z,1.));
  vec4 clip = u_oldProjection*old;
  if (clip.w<=0.) return;
  vec2 q = (clip.xy/clip.w*.5+.5)*vec2(size);
  if (any(lessThan(q,vec2(0))) || any(greaterThanEqual(q,vec2(size)))) return;
  vec4 prior = texelFetch(u_last,ivec2(q),0);
  // La profundidad nativa es RGBA8. Rechazar si ni siquiera coinciden los intervalos.
  float expected = (-old.z-u_oldRange.x)/(u_oldRange.y-u_oldRange.x);
  if (prior.a==0. || abs(prior.a-expected)>1.01/255.) return;
  vec3 delta = abs(prior.rgb-paint.rgb);
  float d = max(delta.r,max(delta.g,delta.b));
  if (d<.012 || d>.36) return;
  vec3 lo=paint.rgb, hi=lo;
  for (int i=0;i<4;i++) {
    ivec2 r = clamp(p+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0),ivec2(0),size-1);
    if (abs(texelFetch(u_depth,r,0).r-dep.r)>.006 || abs(texelFetch(u_mask,r,0).b-.5)>.02) return;
    vec3 c=texelFetch(u_color,r,0).rgb;
    lo=min(lo,c); hi=max(hi,c);
  }
  vec2 off=abs(fract(q)-.5);
  float weight=.32*(1.-smoothstep(.20,.36,d))*(1.-smoothstep(.25,.5,max(off.x,off.y)));
  vec3 change=(clamp(prior.rgb,lo,hi)-paint.rgb)*weight;
  paint.rgb+=change;
  if (u_debug && length(change)>.004) paint.rgb=vec3(1.,0.,1.);
}`;

export function createIslaHistory({ target, program, textureUnit, fullscreen }) {
  const buffers = [target(2), target(2)], shader = program(fragment);
  let index = 0, last;
  return {
    clear() { last = undefined; },
    draw(input, camera, inverse, cut, mode) {
      const { width, height, textures } = input;
      const out = buffers[index], prior = buffers[1-index];
      const valid = !!last && !cut && prior.width === width && prior.height === height &&
        camera.tangent === last.tangent && Math.hypot(...camera.eye.map((x,i)=>x-last.eye[i])) < 1;
      const old = valid ? last : camera;
      out.resize(width,height);
      textureUnit(1,textures[0]);
      textureUnit(2,textures[1]);
      textureUnit(5,textures[2]);
      textureUnit(6,valid ? prior.textures[1] : textures[0]);
      fullscreen(shader,out.framebuffer,width,height,{
        u_color:1, u_depth:2, u_mask:5, u_last:6, u_valid:valid, u_debug:mode==='debug',
        u_inverseView:inverse, u_oldView:old.view, u_oldProjection:old.projection,
        u_range:camera.depthRange, u_oldRange:old.depthRange,
        u_scale:[camera.tangent*camera.aspect,camera.tangent]
      });
      last = camera;
      index = 1-index;
      return out.textures[0];
    }
  };
}
