uniform float uTime;
uniform float uHover;
uniform vec3 uBaseColor;
uniform vec3 uRimColor;
uniform vec3 uHoverColor;

varying vec3 vNormalWorld;
varying vec3 vViewDir;
varying float vLocalY;

void main() {
    float ndv = abs(dot(normalize(vNormalWorld), normalize(vViewDir)));
    float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.15);
    float pulse = 0.85 + 0.15 * sin(uTime * 3.4);
    float shimmer = 0.92 + 0.08 * sin(vLocalY * 22.0 - uTime * 4.2);

    vec3 baseCol = mix(uBaseColor, uHoverColor, uHover * 0.72);
    vec3 rimCol = mix(uRimColor, uHoverColor * 1.25, uHover * 0.85);
    vec3 col = mix(baseCol, rimCol, fresnel * 0.9) * shimmer;

    float baseAlpha = mix(0.20, 0.34, uHover);
    float rimAlpha = mix(0.55, 0.82, uHover);
    float alpha = clamp((baseAlpha + fresnel * rimAlpha) * pulse, 0.14, 0.85);

    gl_FragColor = vec4(col, alpha);
}
