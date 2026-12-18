const vec3 LIGHT = normalize(vec3(-0.45, -0.6, 0.66));
const float RELIEF = 3.0;

float shading(vec3 normal) {
  return dot(normal, LIGHT) / LIGHT.z;
}
