varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewNormal;
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>

void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec3 transformedNormal = normalize(normalMatrix * normal);
    vViewNormal = transformedNormal;
    vec4 mvPosition = viewMatrix * worldPosition;
    gl_Position = projectionMatrix * mvPosition;
    #include <shadowmap_vertex>
    #include <fog_vertex>
}
