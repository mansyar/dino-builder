uniform float uTime;
attribute float aDepth;
varying float vDepth;
varying vec3 vWorld;
#include <fog_pars_vertex>

void main() {
    vDepth = aDepth;
    vec3 pos = position;
    // Gentle water swell that fades smoothly to zero at the shoreline
    float swellK = smoothstep(0.0, 0.85, aDepth);
    float swell = sin(pos.x * 0.45 + uTime * 1.15) * 0.018
        + cos(pos.z * 0.52 - uTime * 0.95 + pos.x * 0.18) * 0.014;
    pos.y += swell * swellK;
    vec4 world = modelMatrix * vec4(pos, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
}
