import * as THREE from 'three';

/**
 * Hand-drawn dark sepia (#43291c) ink contour shader pass.
 * Samples luminance & local contrast gradients around each pixel to draw
 * crisp 2.5D cartoon ink outlines with subtle paper tooth texture.
 */
export const EdgeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1080, 1920) },
    uEdgeStrength: { value: 1.0 },
    uInkColor: { value: new THREE.Color('#43291c') },
    uHybridCycles: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uEdgeStrength;
    uniform vec3 uInkColor;
    uniform float uHybridCycles;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 texel = (1.15 * max(0.35, uEdgeStrength)) / uResolution;

      vec3 cTL = texture2D(tDiffuse, vUv + vec2(-texel.x,  texel.y)).rgb;
      vec3 cT  = texture2D(tDiffuse, vUv + vec2(     0.0,  texel.y)).rgb;
      vec3 cTR = texture2D(tDiffuse, vUv + vec2( texel.x,  texel.y)).rgb;
      vec3 cL  = texture2D(tDiffuse, vUv + vec2(-texel.x,      0.0)).rgb;
      vec3 cR  = texture2D(tDiffuse, vUv + vec2( texel.x,      0.0)).rgb;
      vec3 cBL = texture2D(tDiffuse, vUv + vec2(-texel.x, -texel.y)).rgb;
      vec3 cB  = texture2D(tDiffuse, vUv + vec2(     0.0, -texel.y)).rgb;
      vec3 cBR = texture2D(tDiffuse, vUv + vec2( texel.x, -texel.y)).rgb;

      // Chromatic + luminance Sobel for richer hand-inked architectural boundaries
      vec3 gx = -cTL - 2.0 * cL - cBL + cTR + 2.0 * cR + cBR;
      vec3 gy = -cTL - 2.0 * cT - cTR + cBL + 2.0 * cB + cBR;
      float edgeMag = length(gx) + length(gy);
      float lumEdge = abs(luma(cL) - luma(cR)) + abs(luma(cT) - luma(cB));
      float combined = max(edgeMag * 0.65, lumEdge * 1.45);

      float lineMask = smoothstep(0.16, 0.42, combined) * clamp(uEdgeStrength, 0.0, 2.0);

      // Subtle paper grain & warm bounce lift in Hybrid Cycles mode
      float grain = (hash21(vUv * uResolution * 0.5) - 0.5) * 0.025;
      vec3 col = base.rgb + grain;

      if (uHybridCycles > 0.5) {
        // Gentle warm bounce shadow fill + subtle filmic contrast
        vec3 warmLift = vec3(1.03, 0.99, 0.95);
        col = col * warmLift;
        lineMask *= 0.85;
      }

      vec3 finalColor = mix(col, uInkColor, clamp(lineMask * 0.78, 0.0, 0.88));
      gl_FragColor = vec4(finalColor, base.a);
    }
  `,
};

/**
 * Radial/band Depth-of-Field shader pass that softens distant background regions
 * while preserving the foreground subject focal plane.
 */
export const DofShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1080, 1920) },
    uBlur: { value: 0.0 },
    uFocusY: { value: 0.46 },
    uRange: { value: 0.34 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uBlur;
    uniform float uFocusY;
    uniform float uRange;
    varying vec2 vUv;

    void main() {
      vec4 center = texture2D(tDiffuse, vUv);
      if (uBlur <= 0.001) {
        gl_FragColor = center;
        return;
      }
      // Keep center character zone crisp, soften far top sky & deep foreground edges
      float distFromFocus = abs(vUv.y - uFocusY) * 0.85 + abs(vUv.x - 0.5) * 0.35;
      float coc = smoothstep(uRange * 0.45, uRange * 1.35, distFromFocus) * uBlur;
      vec2 stepUv = (coc * 4.5) / uResolution;

      vec4 acc = center * 0.28;
      acc += texture2D(tDiffuse, vUv + vec2( stepUv.x,  stepUv.y)) * 0.12;
      acc += texture2D(tDiffuse, vUv + vec2(-stepUv.x,  stepUv.y)) * 0.12;
      acc += texture2D(tDiffuse, vUv + vec2( stepUv.x, -stepUv.y)) * 0.12;
      acc += texture2D(tDiffuse, vUv + vec2(-stepUv.x, -stepUv.y)) * 0.12;
      acc += texture2D(tDiffuse, vUv + vec2( stepUv.x * 1.6, 0.0)) * 0.06;
      acc += texture2D(tDiffuse, vUv + vec2(-stepUv.x * 1.6, 0.0)) * 0.06;
      acc += texture2D(tDiffuse, vUv + vec2(0.0,  stepUv.y * 1.6)) * 0.06;
      acc += texture2D(tDiffuse, vUv + vec2(0.0, -stepUv.y * 1.6)) * 0.06;

      gl_FragColor = acc;
    }
  `,
};
