uniform float uTime;
varying vec2 vUv;

void main() {
    // Diagonal warm window sunbeam falling softly from upper-left to lower-right
    float d = (vUv.x * 0.78 + (1.0 - vUv.y) * 0.42);
    float beamA = exp(-pow((d - 0.36) * 4.2, 2.0));
    float beamB = exp(-pow((d - 0.62) * 5.0, 2.0)) * 0.65;
    float vertFade = smoothstep(0.0, 0.38, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
    float edgeFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
    float shimmer = 0.88 + 0.12 * sin(uTime * 0.55 + vUv.x * 4.0);
    float alpha = (beamA + beamB) * vertFade * edgeFade * shimmer * 0.19;
    vec3 warm = vec3(1.0, 0.96, 0.84);
    gl_FragColor = vec4(warm, alpha);
}
