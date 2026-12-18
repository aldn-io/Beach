uniform sampler2D uGround;
uniform sampler2D uWater;
uniform sampler2D uFlux;

ivec2 gridSize() {
  return textureSize(uGround, 0);
}

bool inside(ivec2 p) {
  ivec2 size = gridSize();
  return p.x >= 0 && p.y >= 0 && p.x < size.x && p.y < size.y;
}

vec4 fetch(sampler2D field, ivec2 p) {
  return texelFetch(field, clamp(p, ivec2(0), textureSize(field, 0) - 1), 0);
}

vec4 bilinear(sampler2D field, vec2 texel) {
  vec2 position = texel - 0.5;
  ivec2 base = ivec2(floor(position));
  vec2 f = fract(position);
  return mix(
    mix(fetch(field, base), fetch(field, base + ivec2(1, 0)), f.x),
    mix(fetch(field, base + ivec2(0, 1)), fetch(field, base + ivec2(1, 1)), f.x),
    f.y
  );
}
