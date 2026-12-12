import { createResources } from './resources.mjs';
import { splatShaderSources, prepassSources, prepassWidth, prepassLayers } from './shaders.mjs';

function plainVertex(source) {
  return source
    .replace('if (u_lampN > 0 &&', 'if (false &&')
    .replace('if (u_fineOn > 0.5 && plain', 'if (false && plain')
    .replace('if (i >= u_azn) break;', 'break;');
}

export function createSplatPipeline(gl, { ascii, specialize = true, sampleCoverage, coverageRules, stableDetail, cutaway, airflow, footprintGLSL, screenPrintGLSL, spriteReconstructionGLSL, pbrGLSL } = {}) {
  const resources = createResources(gl);
  try {
    const { vertex, fragment } = splatShaderSources(ascii, sampleCoverage, { coverageRules, stableDetail, airflow });
    const full = resources.program(vertex, fragment);
    const variants = new Map();
    let plain, plainUnavailable = false, subset, shared, projection, prepass;
    let disposed = false;
    let orderCapacity = 0, orderCount = 0, hasReferences = false;
    const vao = resources.allocate('VertexArray');
    gl.bindVertexArray(vao);
    const cornerBuffer = resources.allocate('Buffer');
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
    const corners = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const orderBuffer = resources.allocate('Buffer');
    gl.bindBuffer(gl.ARRAY_BUFFER, orderBuffer);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribIPointer(1, 1, gl.INT, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    function check() {
      if (disposed) throw new Error('The Ink Studio splat pipeline has been disposed');
    }
    const feedback = ['highBounds', 'highConic', 'nativeBounds', 'nativeConic', 'contourColor', 'contourDepth', 'contourStyle'];
    const packetBytes = feedback.length * 16;

    function createContourProjection() {
      const transform = resources.allocate('TransformFeedback');
      const buffer = resources.allocate('Buffer');
      const source = resources.allocate('VertexArray');
      const raster = resources.allocate('VertexArray');
      gl.bindVertexArray(source);
      gl.bindBuffer(gl.ARRAY_BUFFER, orderBuffer);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribIPointer(1, 1, gl.INT, 0, 0);
      gl.bindVertexArray(raster);
      gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, orderBuffer);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribIPointer(1, 1, gl.INT, 0, 0);
      gl.vertexAttribDivisor(1, 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (let i = 0; i < feedback.length; i++) {
        gl.enableVertexAttribArray(i + 2);
        gl.vertexAttribPointer(i + 2, 4, gl.FLOAT, false, packetBytes, i * 16);
        gl.vertexAttribDivisor(i + 2, 1);
      }
      return { transform, buffer, source, raster, capacity: 0 };
    }

    return {
      // Hosts may supply their own VAO or draw order. All three flags must
      // explicitly be false before the shader can omit their work.
      programFor(features) {
        check();
        if (features?.water || features?.portal || features?.instances || features?.contributions ||
            features?.marks || features?.engraving || features?.footprints || features?.masked || features?.layeredGlass || features?.materialStyles || features?.environment || features?.relighting || features?.optical || features?.cutaway || features?.spriteReconstruction || features?.facingColors || features?.splatPaint || features?.depthMeshProxy || features?.gaussianProxy || features?.coverageVote || features?.coverageFilter || features?.gaussianMaterials || features?.surfaceOrder || features?.gaussianFilter || features?.pbr || features?.gaussianDegree !== undefined) {
          const footprints = Boolean(features.footprints),engraving=Boolean(features.engraving);
          const water = Boolean(features.water), portal = Boolean(features.portal);
          const airPockets = Boolean(features.airPockets), layered = Boolean(features.layered), atlas = Boolean(features.atlas);
          const instances = Boolean(features.instances);
          const contributions = Boolean(features.contributions), masked = Boolean(features.masked), textured = Boolean(features.textured);
          const layeredGlass = Boolean(features.layeredGlass), materialStyles = Boolean(features.materialStyles);
          const environment = Boolean(features.environment),emitterFog=Boolean(features.emitterFog);
          const relighting = Boolean(features.relighting), optical = Boolean(features.optical);
          const key = +airPockets + 2 * layered + 4 * atlas + 8 * water + 16 * portal + 32 * instances +
            64 * contributions + 128 * masked + 256 * textured + 512 * layeredGlass + 1024 * materialStyles +
            2048 * environment + 4096 * relighting + 8192 * optical + 16384 * Boolean(features.cutaway)+32768*emitterFog+65536*footprints+131072*engraving + 262144*Boolean(features.spriteReconstruction) + 524288*Boolean(features.facingColors) +
            1048576 * ((features.gaussianDegree ?? -1) + 1) + 8388608 * Boolean(features.splatPaint) + 16777216 * Boolean(features.gaussianProxy) + 33554432 * Boolean(features.coverageVote) + 67108864 * Boolean(features.gaussianMaterials) + 134217728 * Boolean(features.surfaceOrder) + 268435456 * Boolean(features.depthMeshProxy) + 536870912 * Boolean(features.marks) + 1073741824 * Boolean(features.coverageFilter) + 2147483648 * Boolean(features.gaussianFilter) + 4294967296 * Boolean(features.pbr) +
            8589934592 * Boolean(features.pbrSpecularSampling) + 17179869184 * Boolean(features.pbrBands);
          if (!variants.has(key)) {
            const shader = splatShaderSources(ascii, sampleCoverage, { water, airPockets, layered, atlas, portal, instances,
              pbr: features.pbr ? (features.pbrSpecularSampling ? '#define INK_PBR_FOOTPRINT\n' : '') +
                (features.pbrBands ? '#define INK_PBR_BANDS\n' : '')+pbrGLSL : undefined,
              contributions, masked, textured, layeredGlass, coverageRules, materialStyles, environment,emitterFog, relighting, optical, stableDetail, airflow, footprints, footprintGLSL, screenPrintGLSL, engraving, marks:features.marks, facingColors:features.facingColors, gaussianDegree: features.gaussianDegree, splatPaint: features.splatPaint, gaussianProxy:features.gaussianProxy, depthMeshProxy:features.depthMeshProxy, gaussianMaterials:features.gaussianMaterials, gaussianFilter:features.gaussianFilter, surfaceOrder:features.surfaceOrder, coverageVote: features.coverageVote, coverageFilter:features.coverageFilter, spriteReconstruction:features.spriteReconstruction ? spriteReconstructionGLSL : undefined, cutaway:features.cutaway ? cutaway : undefined });
            variants.set(key, resources.program(shader.vertex, shader.fragment));
          }
          return variants.get(key);
        }
        // isla: pasada previa (cada splat se calcula una vez por fotograma; ver prepassSources en shaders.mjs). El programa
        // que se devuelve es el normal, pero recuerda los uniformes que se le ponen para pasárselos a los de la pasada previa
        if (features?.prepass && !ascii) {
          if (prepass === undefined) {
            try {
              const src = prepassSources(vertex, fragment, coverageRules?.softCoverage ?? 2);
              const write = resources.program(src.write, src.writeFragment), read = resources.program(src.read, src.readFragment);
              const latest = Object.create(null);
              const texture = resources.allocate('Texture'), framebuffer = resources.allocate('Framebuffer');
              const writeVao = resources.allocate('VertexArray');
              gl.bindVertexArray(writeVao);
              gl.bindBuffer(gl.ARRAY_BUFFER, orderBuffer);
              gl.enableVertexAttribArray(1);
              gl.vertexAttribIPointer(1, 1, gl.INT, 0, 0);
              gl.bindVertexArray(null);
              gl.bindBuffer(gl.ARRAY_BUFFER, null);
              prepass = { write, read, latest, texture, framebuffer, writeVao, rows: 0,
                shader: { p: full.p, u: full.u, prepass: true, set(values) { full.set(values); Object.assign(latest, values); } } };
            } catch (error) {
              if (gl.isContextLost()) throw error;
              console.warn('Ink Studio: no prepass', error);
              prepass = null;
            }
          }
          if (prepass) return prepass.shader;
        }
        if (features?.sharedContours && !ascii) {
          if (shared === undefined) {
            try {
              const shader = splatShaderSources(undefined, sampleCoverage, { coverageRules, stableDetail, airflow, sharedContours: true });
              shared = resources.program(shader.vertex, shader.fragment, feedback);
              shared.sharedContours = true;
            } catch (error) {
              if (gl.isContextLost()) throw error;
              shared = null;
            }
          }
          if (shared) return shared;
        }
        if (!specialize || plainUnavailable || features?.lamps !== false ||
            features.fine !== false || features.textZones !== false) return full;
        if (!plain) {
          try {
            plain = resources.program(plainVertex(vertex), fragment);
          } catch (error) {
            if (gl.isContextLost()) throw error;
            plainUnavailable = true;
            return full;
          }
        }
        return plain;
      },
      setOrder(indices, references = false) {
        check();
        if (!(indices instanceof Int32Array) || references && indices.length % 2)
          throw new TypeError('Draw order must be an Int32Array with the selected stride');
        gl.bindBuffer(gl.ARRAY_BUFFER, orderBuffer);
        if (indices.byteLength > orderCapacity) {
          gl.bufferData(gl.ARRAY_BUFFER, indices, gl.DYNAMIC_DRAW);
          orderCapacity = indices.byteLength;
        } else if (indices.length) gl.bufferSubData(gl.ARRAY_BUFFER, 0, indices);
        if (references !== hasReferences) {
          gl.bindVertexArray(vao);
          gl.vertexAttribIPointer(1, 1, gl.INT, references ? 8 : 0, 0);
          if (references) {
            gl.enableVertexAttribArray(2);
            gl.vertexAttribIPointer(2, 1, gl.INT, 8, 4);
            gl.vertexAttribDivisor(2, 1);
          } else gl.disableVertexAttribArray(2);
          gl.bindVertexArray(null);
          hasReferences = references;
        }
        orderCount = indices.length / (references ? 2 : 1);
      },
      // The host sets the framebuffer, program uniforms, and blend state.
      draw(count = orderCount, geometry = vao) {
        check();
        if (!Number.isInteger(count) || count < 0 || (geometry === vao && count > orderCount))
          throw new RangeError('Invalid splat draw count');
        if (!count) return;
        gl.bindVertexArray(geometry);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      },
      get count() { return orderCount; },
      // isla: pasada previa. prepassWrite calcula todos los splats del orden actual y los deja en la textura; después,
      // prepassDraw dibuja como draw() pero leyéndolos (unit: la unidad de textura libre para la textura de la pasada)
      prepassWrite() {
        check();
        if (!prepass || !orderCount) return;
        const rows = Math.ceil(orderCount / prepassWidth);
        gl.activeTexture(gl.TEXTURE0);
        const before = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY);
        if (rows > prepass.rows) {
          if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Ink Studio: prepass needs EXT_color_buffer_float');
          prepass.rows = Math.max(rows, Math.ceil(prepass.rows * 1.25));
          gl.bindTexture(gl.TEXTURE_2D_ARRAY, prepass.texture);
          gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA32F, prepassWidth, prepass.rows, prepassLayers, 0, gl.RGBA, gl.FLOAT, null);
          gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, prepass.framebuffer);
          const at = [];
          for (let i = 0; i < prepassLayers; i++) {
            gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, prepass.texture, 0, i);
            at.push(gl.COLOR_ATTACHMENT0 + i);
          }
          gl.drawBuffers(at);
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Ink Studio: prepass target incomplete');
          gl.bindTexture(gl.TEXTURE_2D_ARRAY, before);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, prepass.framebuffer);
        gl.viewport(0, 0, prepassWidth, prepass.rows);
        gl.disable(gl.BLEND);
        gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);   // (lo que no se calcula, por estar fuera de la vista, queda a 0: no se dibuja)
        gl.useProgram(prepass.write.p);
        prepass.write.set(prepass.latest);
        prepass.write.set({ u_prepassRows: prepass.rows });
        gl.bindVertexArray(prepass.writeVao);
        gl.drawArrays(gl.POINTS, 0, orderCount);
      },
      prepassDraw(unit, zpass = 0, softSkip = 0) {
        check();
        if (!prepass || !orderCount) return;
        gl.useProgram(prepass.read.p);
        prepass.read.set(prepass.latest);
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, prepass.texture);
        prepass.read.set({ u_prepass: unit, u_zpass: zpass, u_zn: orderCount, u_softSkip: softSkip });
        gl.bindVertexArray(vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, orderCount);
        gl.useProgram(prepass.shader.p);
      },
      projectContours() {
        check();
        if (hasReferences) throw new Error('Shared contour projection requires direct splat indices');
        if (!orderCount) return;
        projection ??= createContourProjection();
        if (projection.capacity < orderCount) {
          projection.capacity = orderCount;
          gl.bindBuffer(gl.ARRAY_BUFFER, projection.buffer);
          gl.bufferData(gl.ARRAY_BUFFER, orderCount * packetBytes, gl.DYNAMIC_COPY);
          gl.bindBuffer(gl.ARRAY_BUFFER, null);
        }
        gl.bindVertexArray(projection.source);
        gl.enable(gl.RASTERIZER_DISCARD);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, projection.transform);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, projection.buffer);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, orderCount);
        gl.endTransformFeedback();
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
        gl.disable(gl.RASTERIZER_DISCARD);
      },
      drawProjectedContours() {
        check();
        if (!orderCount) return;
        if (!projection) throw new Error('Project the splats before drawing shared contours');
        gl.bindVertexArray(projection.raster);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, orderCount);
      },
      drawSubset(indices) {
        check();
        if (!(indices instanceof Int32Array)) throw new TypeError('Subset order must be an Int32Array');
        if (!indices.length) return;
        if (!subset) {
          subset={vao:resources.allocate('VertexArray'),buffer:resources.allocate('Buffer')};
          gl.bindVertexArray(subset.vao);
          gl.bindBuffer(gl.ARRAY_BUFFER,cornerBuffer);
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
          gl.bindBuffer(gl.ARRAY_BUFFER,subset.buffer);
          gl.enableVertexAttribArray(1);
          gl.vertexAttribIPointer(1,1,gl.INT,0,0);
          gl.vertexAttribDivisor(1,1);
        }
        if (subset.indices !== indices) {
          gl.bindBuffer(gl.ARRAY_BUFFER,subset.buffer);
          gl.bufferData(gl.ARRAY_BUFFER,indices,gl.DYNAMIC_DRAW);
          subset.indices=indices;
        }
        gl.bindVertexArray(subset.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,indices.length);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        resources.dispose();
      }
    };
  } catch (error) {
    resources.dispose();
    throw error;
  }
}
