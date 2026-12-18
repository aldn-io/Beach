uniform sampler2D uParticles;
uniform vec2 uWorld;
uniform float uPointSize;

out float vWeight;

void main() {
  ivec2 size = textureSize(uParticles, 0);
  vec4 particle = texelFetch(uParticles, ivec2(gl_VertexID % size.x, gl_VertexID / size.x), 0);
  float age = particle.z;
  float life = particle.w;
  vWeight = age < life ? smoothstep(0.0, 0.25, age) * (1.0 - smoothstep(0.55 * life, life, age)) : 0.0;
  gl_Position = vWeight > 0.0 ? vec4(particle.xy / uWorld * 2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = uPointSize;
}
