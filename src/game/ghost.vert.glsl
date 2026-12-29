varying vec3 vNormalWorld;
varying vec3 vViewDir;
varying float vLocalY;

void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    vLocalY = worldPos.y;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
}
