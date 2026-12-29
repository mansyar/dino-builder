uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uSunColor;
varying float vDepth;
varying vec3 vWorld;
#include <fog_pars_fragment>

vec2 grad2(vec2 p) {
    float a = fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453) * 6.2831853;
    return vec2(cos(a), sin(a));
}

// C2-smooth gradient noise so finite-difference wave normals have zero cell-edge seams
float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(grad2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
    float b = dot(grad2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(grad2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(grad2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
    return 0.5 + 0.5 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Multi-directional organic ripples (rotated axes so there are zero straight stripes)
float waveHeight(vec2 p, float t) {
    float w1 = sin(dot(p, vec2(0.62, 0.24)) + t * 1.25) * 0.38;
    float w2 = sin(dot(p, vec2(-0.34, 0.72)) - t * 1.05) * 0.30;
    float w3 = sin(dot(p, vec2(0.95, -0.82)) + t * 1.75) * 0.16;
    float w4 = (vnoise(p * 1.45 + vec2(t * 0.35, -t * 0.28)) - 0.5) * 0.32;
    return w1 + w2 + w3 + w4;
}

float causticWeb(vec2 p, float t) {
    vec2 a = p * 0.85 + vec2(t * 0.24, -t * 0.18);
    vec2 b = p * 1.12 + vec2(-t * 0.21, t * 0.26);
    float c1 = abs(sin(a.x * 2.1 + cos(a.y * 1.8)) * cos(a.y * 2.2 - sin(a.x * 1.6)));
    float c2 = abs(sin(b.x * 2.4 - sin(b.y * 2.0)) * cos(b.y * 1.9 + cos(b.x * 2.1)));
    return pow(clamp(1.0 - min(c1, c2), 0.0, 1.0), 3.6);
}

void main() {
    vec2 p = vWorld.xz;
    float e = 0.28;
    float h0 = waveHeight(p, uTime);
    float hx = waveHeight(p + vec2(e, 0.0), uTime);
    float hz = waveHeight(p + vec2(0.0, e), uTime);
    vec3 n = normalize(vec3((h0 - hx) * 0.45, 1.0, (h0 - hz) * 0.45));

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
        // Above water: sparkling crystal-turquoise shallows -> vibrant cerulean -> rich sapphire center
        float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 3.4);

        vec3 aqua = vec3(0.24, 0.80, 0.84);
        vec3 base = mix(aqua, uShallow, midK);
        base = mix(base, uDeep, deepK);

        // Subtle sunlit caustic shimmer dancing through the crystal-clear shallows
        float shCaust = causticWeb(p, uTime) * (1.0 - smoothstep(0.3, 2.6, depth));
        base += vec3(0.18, 0.36, 0.34) * shCaust * 0.48;

        // Bright cheerful sky reflection on grazing angles (clamped so swimming stays rich azure!)
        vec3 skyRefl = mix(vec3(0.32, 0.72, 0.90), vec3(0.76, 0.92, 0.99), clamp(viewDir.y * 1.6, 0.0, 1.0));
        col = mix(base, skyRefl, 0.05 + fres * 0.24);

        // Clamped golden sun sparkles (glittering ripples without triggering bloom blowout)
        vec3 sunDir = normalize(uSunDir);
        vec3 hv = normalize(sunDir + viewDir);
        float specTight = pow(max(dot(n, hv), 0.0), 190.0);
        float specSoft = pow(max(dot(n, hv), 0.0), 28.0);
        col += uSunColor * min(specTight * 0.88 + specSoft * 0.14, 0.85);

        // Double-band lacy animated shoreline foam!
        float nFoam = vnoise(p * 2.6 + vec2(uTime * 0.32, -uTime * 0.24));
        float wave1 = sin(depth * 14.0 - uTime * 2.1 + nFoam * 3.0);
        float edgeFoam = (1.0 - smoothstep(0.0, 0.26, depth + 0.04 * sin(uTime * 1.6 + p.x))) * (0.62 + 0.38 * nFoam);
        float laceRing = smoothstep(0.55, 0.92, wave1) * (1.0 - smoothstep(0.15, 0.85, depth)) * (0.45 + 0.55 * nFoam);
        float foam = clamp(edgeFoam * 0.92 + laceRing * 0.48, 0.0, 0.92);
        col = mix(col, uFoam, foam);

        // Crystal-clear edge transparency deepening cleanly into rich water
        alpha = mix(0.46, 0.80, midK);
        alpha = mix(alpha, 0.93, deepK);
        alpha += foam * 0.26 + fres * 0.05;
    } else {
        // Looking up from underwater: luminous turquoise Snell's window + sun glow + shimmering ripples
        float up = clamp(dot(viewDir, vec3(0.0, -1.0, 0.0)), 0.0, 1.0);
        // Note: viewDir points FROM water surface TO camera (which is below surface, so viewDir.y < 0).
        // Snell's window is strongest when looking straight up (up near 1).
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
