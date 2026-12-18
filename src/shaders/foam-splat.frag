in float vWeight;

out vec4 outDensity;

void main() {
  vec2 offset = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(offset, offset);
  if (r2 > 1.0) discard;
  outDensity = vec4(vWeight * exp(-2.5 * r2));
}
