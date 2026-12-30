uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uSunColor;
varying float vDepth;
varying vec3 vWorld;
#include <fog_pars_fragment>

// Fast non-trig hash noise for lacy shore foam
float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Analytic wave normal from 3 rotated ripples (6 trig ops instead of 45 finite-difference ops!)
vec3 waveNormal(vec2 p, float t) {
    float c1 = cos(dot(p, vec2(0.62, 0.24)) + t * 1.25) * 0.11;
    float c2 = cos(dot(p, vec2(-0.34, 0.72)) - t * 1.05) * 0.095;
    float c3 = cos(dot(p, vec2(0.95, -0.82)) + t * 1.75) * 0.06;
    vec2 grad = c1 * vec2(0.62, 0.24) + c2 * vec2(-0.34, 0.72) + c3 * vec2(0.95, -0.82);
    return normalize(vec3(-grad.x, 1.0, -grad.y));
}

float causticWeb(vec2 p, float t) {
    vec2 a = p * 0.85 + vec2(t * 0.24, -t * 0.18);
    vec2 b = p * 1.12 + vec2(-t * 0.21, t * 0.26);
    float c1 = abs(sin(a.x * 2.1 + cos(a.y * 1.8)) * cos(a.y * 2.2));
    float c2 = abs(sin(b.x * 2.4 - sin(b.y * 2.0)) * cos(b.y * 1.9));
    float web = 1.0 - min(c1, c2);
    return web * web * web;
}

void main() {
    vec2 p = vWorld.xz;
    vec3 n = waveNormal(p, uTime);

    vec3 toCam = cameraPosition - vWorld;
    float camDist = length(toCam);
    vec3 viewDir = toCam / max(camDist, 0.0001);

    float depth = max(vDepth, 0.0);
    float midK = smoothstep(0.0, 1.6, depth);
    float deepK = smoothstep(0.6, 3.8, depth);
    float distFade = clamp(camDist / 95.0, 0.0, 1.0);

    vec3 col = vec3(0.0);
    float alpha = 0.0;

    if (gl_FrontFacing) {
        float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 3.4);

        vec3 aqua = vec3(0.24, 0.80, 0.84);
        vec3 base = mix(aqua, uShallow, midK);
        base = mix(base, uDeep, deepK);

        if (depth < 2.6) {
            float shCaust = causticWeb(p, uTime) * (1.0 - smoothstep(0.3, 2.6, depth));
            base += vec3(0.18, 0.36, 0.34) * shCaust * 0.48;
        }

        vec3 skyRefl = mix(vec3(0.32, 0.72, 0.90), vec3(0.76, 0.92, 0.99), clamp(viewDir.y * 1.6, 0.0, 1.0));
        col = mix(base, skyRefl, 0.05 + fres * 0.24);

        // Clamped golden sun sparkles
        vec3 sunDir = normalize(uSunDir);
        vec3 hv = normalize(sunDir + viewDir);
        float ndh = max(dot(n, hv), 0.0);
        float specTight = pow(ndh, 160.0);
        float specSoft = pow(ndh, 24.0);
        col += uSunColor * min(specTight * 0.88 + specSoft * 0.14, 0.85);

        // Double-band lacy animated shoreline foam (only sampled near shore!)
        float foam = 0.0;
        if (depth < 0.95) {
            float nFoam = vnoise(p * 2.6 + vec2(uTime * 0.32, -uTime * 0.24));
            float wave1 = sin(depth * 14.0 - uTime * 2.1 + nFoam * 3.0);
            float edgeFoam = (1.0 - smoothstep(0.0, 0.26, depth + 0.04 * sin(uTime * 1.6 + p.x))) * (0.62 + 0.38 * nFoam);
            float laceRing = smoothstep(0.55, 0.92, wave1) * (1.0 - smoothstep(0.15, 0.85, depth)) * (0.45 + 0.55 * nFoam);
            foam = clamp(edgeFoam * 0.92 + laceRing * 0.48, 0.0, 0.92);
            col = mix(col, uFoam, foam);
        }

        alpha = mix(0.46, 0.80, midK);
        alpha = mix(alpha, 0.93, deepK);
        alpha += foam * 0.26 + fres * 0.05;
    } else {
        // Looking up from underwater: luminous turquoise Snell's window + sun glow
        float up = clamp(dot(viewDir, vec3(0.0, -1.0, 0.0)), 0.0, 1.0);
        float snell = smoothstep(0.22, 0.78, up);
        float caust = causticWeb(p * 1.15, uTime);
        float ripple = 0.5 + 0.5 * sin(p.x * 1.05 + uTime * 1.5 + cos(p.y * 0.9 - uTime * 1.1));
        vec3 deepRefl = vec3(0.04, 0.36, 0.50);
        vec3 windowSky = vec3(0.36, 0.86, 0.92);
        vec3 sunGlow = vec3(0.86, 0.98, 0.96);
        col = mix(deepRefl, windowSky, snell);
        col = mix(col, sunGlow, snell * (0.28 + 0.32 * caust + 0.14 * ripple));
        alpha = mix(0.92, 0.72, snell);
    }

    alpha = clamp(alpha + distFade * 0.06, 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
}
