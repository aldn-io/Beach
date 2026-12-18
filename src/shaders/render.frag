uniform vec2 uResolution;
uniform vec2 uOffset;
uniform float uScale;
uniform float uCell;
uniform float uTime;
uniform vec3 uCursor;
uniform int uDebug;
uniform sampler2D uFoam;
uniform float uFoamCell;
uniform sampler2D uShade;
uniform sampler2D uDetail;
uniform float uDetailCell;

out vec4 outColor;

const vec3 FOAM = vec3(0.93, 0.98, 0.97);

vec4 groundAt(vec2 world) {
  return bilinear(uGround, world / uCell);
}

vec4 waterAt(vec2 world) {
  return bilinear(uWater, world / uCell);
}

vec4 shadeAt(vec2 world) {
  return bilinear(uShade, world / uCell);
}

vec4 detailAt(vec2 world) {
  return bilinear(uDetail, world / uDetailCell);
}

vec3 sandColor(vec4 detail, float wetness, float grain, float packed) {
  vec3 dry = mix(vec3(0.86, 0.74, 0.55), vec3(0.93, 0.83, 0.65), detail.r);
  dry *= 0.97 + 0.035 * detail.g * (1.0 - packed) + 0.06 * grain * (1.0 - 0.5 * packed);
  dry = mix(dry, dry * vec3(0.97, 0.95, 0.92), packed);
  vec3 damp = mix(vec3(0.68, 0.56, 0.40), vec3(0.73, 0.61, 0.45), detail.r) * (0.97 + 0.05 * grain);
  return mix(dry, damp, wetness);
}

vec2 rippleSlope(vec2 world) {
  vec2 p = world * vec2(0.7, 1.6) + vec2(0.0, -uTime * 0.35);
  float e = 0.08;
  float center = fbm(p);
  return vec2(fbm(p + vec2(e, 0.0)) - center, fbm(p + vec2(0.0, e)) - center) / e;
}

float caustics(vec2 world) {
  vec2 warp = vec2(fbm(world * 0.3 + uTime * 0.1), fbm(world * 0.3 + 7.0 - uTime * 0.1));
  vec2 q = vec2(world.x, world.y * 1.4) * 3.9 + warp * 5.0;
  float fine = 1.0 - smoothstep(0.0, 0.16, voronoiEdge(q));
  float broad = 1.0 - smoothstep(0.0, 0.2, voronoiEdge(q * 1.7 + 2.3));
  float c = 0.6 * fine + 0.4 * broad;
  return c * c;
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 world = (pixel - uOffset) / uScale;
  float grain = hash12(floor(gl_FragCoord.xy)) - 0.5;

  vec4 ground = groundAt(world);
  vec4 water = waterAt(world);
  float depth = water.r;
  float foamAmount = 1.0 - exp(-0.5 * bilinear(uFoam, world / uFoamCell).r);

  vec4 shade = shadeAt(world);
  vec4 detail = detailAt(world);
  float wetness = smoothstep(0.05, 0.95, clamp(shade.b + (detail.b - 0.5) * 0.15, 0.0, 1.0));
  vec3 sand = sandColor(detail, wetness, grain, ground.b);
  sand *= clamp(mix(1.0, shade.g, 0.5), 0.7, 1.15);
  sand += vec3(0.10, 0.12, 0.13) * smoothstep(0.7, 1.0, ground.g) * (0.5 + 0.5 * detail.a);
  sand *= mix(vec3(0.68, 0.70, 0.80), vec3(1.0), shade.r);

  vec3 color = sand;
  float coverage = smoothstep(0.0015, 0.012, depth);

  if (coverage > 0.0) {
    float e = uCell * 2.0;
    float eta = ground.r + depth;
    vec2 surfaceSlope = vec2(
      groundAt(world + vec2(e, 0.0)).r + waterAt(world + vec2(e, 0.0)).r - eta,
      groundAt(world + vec2(0.0, e)).r + waterAt(world + vec2(0.0, e)).r - eta
    ) / e;
    surfaceSlope *= 4.0 * smoothstep(0.02, 0.1, depth);
    vec3 normal = normalize(vec3(-(surfaceSlope + rippleSlope(world) * 0.05), 1.0));

    vec2 refracted = world - normal.xy * min(depth, 0.6) * 0.25;
    vec3 floorColor = sandColor(detailAt(refracted), 0.35, grain, 0.0);
    floorColor *= clamp(mix(1.0, shadeAt(refracted).g, 0.6), 0.6, 1.25);
    floorColor *= 1.0 + 0.22 * caustics(refracted) * exp(-depth * 3.0) * smoothstep(0.0, 0.03, depth);

    vec3 absorption = exp(-vec3(4.3, 1.5, 1.15) * depth);
    vec3 deep = mix(vec3(0.05, 0.34, 0.38), vec3(0.015, 0.13, 0.20), smoothstep(0.25, 1.1, depth));
    vec3 scatter = mix(vec3(0.30, 0.80, 0.76), deep, smoothstep(0.0, 0.7, depth));
    vec3 waterColor = floorColor * absorption + scatter * (1.0 - absorption);
    waterColor *= clamp(mix(1.0, shading(normal), 0.5), 0.88, 1.12);

    vec3 halfway = normalize(LIGHT + vec3(0.0, 0.0, 1.0));
    float glint = pow(max(dot(normal, halfway), 0.0), 900.0);
    waterColor += vec3(1.0, 0.97, 0.9) * glint * 0.35 * smoothstep(0.0, 0.3, depth);

    color = mix(sand, waterColor, coverage);

    color = mix(color, mix(color, vec3(0.45, 0.75, 0.75), 0.3), smoothstep(0.02, 0.3, foamAmount) * 0.5 * coverage);
  }

  float froth = smoothstep(0.12, 0.8, foamAmount + (valueNoise(world * 18.0) - 0.5) * 0.25);
  froth *= mix(0.6, 1.0, fbm(world * 2.5 + vec2(uTime * 0.05, 0.0)));
  color = mix(color, FOAM, froth * 0.92);

  if (uCursor.z > 0.0) {
    float ring = abs(length(world - uCursor.xy) - uCursor.z) * uScale;
    color = mix(color, vec3(1.0), (1.0 - smoothstep(1.0, 2.2, ring)) * 0.55);
  }

  if (uDebug == 1) {
    color = vec3(foamAmount, min(depth, 1.0), length(water.gb) * 0.5);
  }

  color = pow(color, vec3(0.95));
  vec2 centered = gl_FragCoord.xy / uResolution - vec2(0.5, 0.52);
  color *= mix(0.86, 1.02, smoothstep(1.25, 0.35, length(centered)));
  outColor = vec4(color, 1.0);
}
