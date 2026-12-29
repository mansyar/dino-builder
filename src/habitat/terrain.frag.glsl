uniform float uTime;
uniform float uWaterY;
uniform vec2 uLakeCenter;
uniform vec2 uLakeRadii;
uniform vec2 uForestCenter;
uniform float uForestRadius;
uniform vec3 uSunDir;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewNormal;

#include <common>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
#include <fog_pars_fragment>

// Smooth organic 2D gradient noise (rotated, zero axis-aligned grid squares!)
vec2 grad2(vec2 p) {
    float a = fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453) * 6.2831853;
    return vec2(cos(a), sin(a));
}

float gnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(grad2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
    float b = dot(grad2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(grad2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(grad2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
    return 0.5 + 0.5 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.82, -0.57, 0.57, 0.82);
    for (int i = 0; i < 3; i++) {
        v += a * gnoise(p);
        p = rot * p * 2.07 + vec2(17.3, 9.2);
        a *= 0.48;
    }
    return clamp(v, 0.0, 1.0);
}

float segDist(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
    return length(p - (a + ab * t));
}

// Smooth winding trails: Spawn -> Meadow Fork -> Forest/Hero Tree & Spawn -> Lake Dock
float trailMask(vec2 p) {
    float d = 99.0;
    d = min(d, segDist(p, vec2(2.0, 17.5), vec2(4.2, 11.8)));
    d = min(d, segDist(p, vec2(4.2, 11.8), vec2(10.5, 5.2)));
    d = min(d, segDist(p, vec2(10.5, 5.2), vec2(16.2, -1.8)));
    d = min(d, segDist(p, vec2(16.2, -1.8), vec2(21.5, -8.5)));
    d = min(d, segDist(p, vec2(21.5, -8.5), vec2(26.5, -13.5)));
    d = min(d, segDist(p, vec2(4.2, 11.8), vec2(-1.4, 8.6)));
    d = min(d, segDist(p, vec2(-1.4, 8.6), vec2(-6.5, 5.2)));
    float wobble = (gnoise(p * 0.38) - 0.5) * 0.72;
    return 1.0 - smoothstep(1.05, 2.2, d + wobble);
}

// Crisp animated sunlit underwater caustics web
float caustics(vec2 p, float t) {
    vec2 uv1 = p * 0.72 + vec2(t * 0.22, -t * 0.16);
    vec2 uv2 = p * 0.95 + vec2(-t * 0.18, t * 0.25);
    float a = abs(sin(uv1.x * 2.2 + sin(uv1.y * 1.9 + t * 0.8)) * cos(uv1.y * 2.1 - cos(uv1.x * 1.7)));
    float b = abs(sin(uv2.x * 2.5 - sin(uv2.y * 2.3 - t * 0.9)) * cos(uv2.y * 2.0 + sin(uv2.x * 2.2)));
    float web = 1.0 - min(a, b);
    return pow(clamp(web, 0.0, 1.0), 4.0);
}

void main() {
    vec2 xz = vWorldPos.xz;
    float h = vWorldPos.y;
    vec3 wn = normalize(vWorldNormal);
    float slope = 1.0 - clamp(wn.y, 0.0, 1.0);

    // Rotated organic noise layers (zero grid artifacts!)
    mat2 r1 = mat2(0.87, -0.50, 0.50, 0.87);
    float nMacro = fbm(r1 * xz * 0.065);
    float nMid = fbm(r1 * xz * 0.26);
    float nFine = gnoise(r1 * xz * 1.65);
    float nMicro = gnoise(xz * 4.8 + vec2(nFine * 1.2));

    // 1. Lush storybook meadow grass palette
    vec3 grassRich = vec3(0.11, 0.37, 0.09);
    vec3 grassWarm = vec3(0.24, 0.51, 0.12);
    vec3 grassSun  = vec3(0.39, 0.59, 0.15);
    vec3 col = mix(grassRich, grassWarm, smoothstep(0.26, 0.74, nMacro));
    col = mix(col, grassSun, smoothstep(0.52, 0.86, nMid) * 0.44);

    // Subtle painterly clover/grass dapple
    col *= 0.93 + 0.14 * (nFine * 0.6 + nMicro * 0.4);

    // 2. Forest floor moss & warm dappled woodland loam under the grove
    float fd = length(xz - uForestCenter);
    float forestK = 1.0 - smoothstep(uForestRadius - 5.5, uForestRadius + 5.5, fd);
    vec3 forestMoss = vec3(0.08, 0.27, 0.08);
    vec3 forestLoam = vec3(0.20, 0.24, 0.10);
    col = mix(col, mix(forestMoss, forestLoam, smoothstep(0.34, 0.74, nMid)), forestK * 0.76);

    // 3. Sunlit sandy/pebble footpath connecting spawn, forest, and lake dock
    float path = trailMask(xz);
    vec3 pathWarm = vec3(0.72, 0.58, 0.34);
    vec3 pathEdge = vec3(0.52, 0.46, 0.24);
    vec3 pathCol = mix(pathEdge, pathWarm, smoothstep(0.2, 0.78, path));
    // Soft speckled gravel/pebble texture along the trail
    pathCol *= 0.92 + 0.16 * (nFine * 0.5 + nMicro * 0.5);
    float dryLand = smoothstep(uWaterY + 0.2, uWaterY + 0.52, h);
    col = mix(col, pathCol, path * dryLand * 0.90);

    // 4. Valley rim hills: lush rolling emerald-to-sunlit-meadow slopes with occasional rocky outcrops
    float rDist = length(xz);
    float rimK = smoothstep(40.0, 62.0, rDist);
    vec3 hillLow = vec3(0.14, 0.39, 0.12);
    vec3 hillHigh = vec3(0.30, 0.53, 0.18);
    vec3 hillCol = mix(hillLow, hillHigh, smoothstep(3.0, 14.0, h + (nMacro - 0.5) * 4.0));
    col = mix(col, hillCol, rimK * 0.62);

    // Subtle scattered limestone cliff outcrops only where both slope AND noise patch peak
    float cliffPatch = smoothstep(0.56, 0.76, nMacro * 0.7 + nMid * 0.3);
    float rockSlope = smoothstep(0.16, 0.32, slope) * smoothstep(5.5, 11.0, h) * cliffPatch;
    vec3 rockWarm = mix(vec3(0.42, 0.41, 0.37), vec3(0.54, 0.51, 0.44), nFine);
    col = mix(col, rockWarm, rockSlope * 0.72);

    // 5. Sandy lake shore, wet sand waterline, and sunlit sandy lakebed
    vec2 lRel = (xz - uLakeCenter) / uLakeRadii;
    float ld = length(lRel);
    float nearLake = 1.0 - smoothstep(1.02, 1.46, ld + (nMid - 0.5) * 0.08);
    float beachK = nearLake * (1.0 - smoothstep(uWaterY + 0.25, uWaterY + 1.55, h));
    vec3 drySand = vec3(0.78, 0.66, 0.39) * (0.94 + 0.12 * nMicro);
    vec3 wetSand = vec3(0.47, 0.39, 0.22) * (0.93 + 0.14 * nFine);
    float wetBand = 1.0 - smoothstep(-0.1, 0.38, h - uWaterY);
    vec3 sandCol = mix(drySand, wetSand, wetBand * 0.7);
    col = mix(col, sandCol, beachK);

    // Underwater sandy/teal lakebed + animated sunlit caustics!
    float depth = uWaterY - h;
    if (depth > -0.02) {
        float subK = smoothstep(-0.02, 0.18, depth);
        float deepK = smoothstep(0.0, 4.4, depth);
        vec3 bedShallow = vec3(0.58, 0.54, 0.34) * (0.93 + 0.14 * nFine);
        vec3 bedDeep = vec3(0.05, 0.24, 0.35);
        vec3 bedCol = mix(bedShallow, bedDeep, deepK);
        float caust = caustics(xz, uTime) * smoothstep(0.02, 0.35, depth) * (1.0 - smoothstep(3.6, 5.8, depth));
        bedCol += vec3(0.28, 0.54, 0.52) * caust * 0.65;
        col = mix(col, bedCol, subK);
    }

    // 6. Scene lighting + cascaded sun shadow receiver
    vec3 n = normalize(vViewNormal);
    float shadow = getShadowMask();
    vec3 totalLight = ambientLightColor;
    for (int i = 0; i < NUM_HEMI_LIGHTS; i++) {
        totalLight += getHemisphereLightIrradiance(hemisphereLights[i], n);
    }
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
        float ndl = max(dot(n, directionalLights[i].direction), 0.0);
        float sh = (i == 0) ? mix(0.26, 1.0, shadow) : 1.0;
        totalLight += directionalLights[i].color * ndl * sh;
    }

    vec3 lit = col * totalLight * RECIPROCAL_PI;
    // Soft sun-facing warm grass radiance bounce on sunlit meadow slopes
    float sunFace = max(dot(wn, normalize(uSunDir)), 0.0);
    lit += col * vec3(0.12, 0.14, 0.05) * sunFace * shadow * (1.0 - smoothstep(-0.05, 0.1, depth));

    gl_FragColor = vec4(lit, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
}
