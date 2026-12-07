// 背景画像用のグリッチシェーダー。音楽には反応しない。
// Glitch shader for the background image. Not audio-reactive.
// 元ネタ / Based on: "GLSL Glitch" by ykob (Yoichi Kobayashi) https://codepen.io/ykob/pen/GmEzoQ

precision highp float;

uniform sampler2D uImage;
uniform sampler2D uWord;
uniform vec2 uResolution; // CSS px
uniform vec2 uImageResolution;
uniform float uTime; // 秒 / seconds
uniform bool uAnimate; // false なら静止画 / Still image when false
uniform vec4 uWordRect; // 単語ラベルの左下座標と大きさ (描画 px)。幅 0 で非表示 / Label origin and size (buffer px); hidden when width is 0

uniform float uProgress; // 出現フェードの進行度 / Reveal progress, 0.0 -> 1.0

varying vec2 vUv;

#include stride11-mask.glsl;

// グリッチが激しくなる周期 (秒) / Period of the strong glitches (seconds)
const float INTERVAL = 3.0;

float random(vec2 c) {
  return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
}

//
// Description : Array and textureless GLSL 2D/3D/4D simplex
//               noise functions.
//      Author : Ian McEwan, Ashima Arts.
//  Maintainer : ijm
//     Lastmod : 20110822 (ijm)
//     License : Copyright (C) 2011 Ashima Arts. All rights reserved.
//               Distributed under the MIT License. See LICENSE file.
//               https://github.com/ashima/webgl-noise
//

vec3 mod289(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 mod289(vec4 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 permute(vec4 x) {
     return mod289(((x*34.0)+1.0)*x);
}

vec4 taylorInvSqrt(vec4 r)
{
  return 1.79284291400159 - 0.85373472095314 * r;
}

float snoise3(vec3 v)
  {
  const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

// First corner
  vec3 i  = floor(v + dot(v, C.yyy) );
  vec3 x0 =   v - i + dot(i, C.xxx) ;

// Other corners
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min( g.xyz, l.zxy );
  vec3 i2 = max( g.xyz, l.zxy );

  //   x0 = x0 - 0.0 + 0.0 * C.xxx;
  //   x1 = x0 - i1  + 1.0 * C.xxx;
  //   x2 = x0 - i2  + 2.0 * C.xxx;
  //   x3 = x0 - 1.0 + 3.0 * C.xxx;
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy; // 2.0*C.x = 1/3 = C.y
  vec3 x3 = x0 - D.yyy;      // -1.0+3.0*C.x = -0.5 = -D.y

// Permutations
  i = mod289(i);
  vec4 p = permute( permute( permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

// Gradients: 7x7 points over a square, mapped onto an octahedron.
// The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)
  float n_ = 0.142857142857; // 1.0/7.0
  vec3  ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_ );    // mod(j,N)

  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4( x.xy, y.xy );
  vec4 b1 = vec4( x.zw, y.zw );

  //vec4 s0 = vec4(lessThan(b0,0.0))*2.0 - 1.0;
  //vec4 s1 = vec4(lessThan(b1,0.0))*2.0 - 1.0;
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);

//Normalise gradients
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

// Mix final noise value
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                dot(p2,x2), dot(p3,x3) ) );
  }

// 画面座標から画像を引く。background-size: cover 相当
// Sample the image by screen position, like background-size: cover
vec3 sampleImage(vec2 uv, vec2 aberration) {
  float screenAspect = uResolution.x / uResolution.y;
  float imageAspect = uImageResolution.x / uImageResolution.y;
  vec2 ratio = vec2(min(screenAspect / imageAspect, 1.0), min(imageAspect / screenAspect, 1.0));
  vec2 imageUv = (uv - 0.5) * ratio + 0.5;
  return vec3(
    texture2D(uImage, imageUv + aberration).r,
    texture2D(uImage, imageUv).g,
    texture2D(uImage, imageUv - aberration).b
  );
}

// ノイズがしきい値を下回る範囲を 1.0 にする / 1.0 where the noise falls below the threshold
float noiseMask(float position, float time, float threshold) {
  return step((snoise3(vec3(0.0, position, time)) + 1.0) / 2.0, threshold);
}

vec3 glitch() {
  float strength = smoothstep(INTERVAL * 0.5, INTERVAL, INTERVAL - mod(uTime, INTERVAL));

  // 1. 画面の揺れ / Shake
  vec2 shake = (strength * 8.0 + 0.5) * vec2(
    random(vec2(uTime)) * 2.0 - 1.0,
    random(vec2(uTime * 2.0)) * 2.0 - 1.0
  ) / uResolution;

  // 2. 走査線ごとの横揺れ / Per-line horizontal wave
  float y = vUv.y * uResolution.y;
  float wave = (
    snoise3(vec3(0.0, y * 0.01, uTime * 400.0)) * (2.0 + strength * 32.0)
    * snoise3(vec3(0.0, y * 0.02, uTime * 200.0)) * (1.0 + strength * 4.0)
    + step(0.9995, sin(y * 0.005 + uTime * 1.6)) * 12.0
    + step(0.9999, sin(y * 0.005 + uTime * 2.0)) * -18.0
  ) / uResolution.x;

  // 3. 色収差。ここだけは元ネタと違う独自の式 / Chromatic aberration; our own formula, unlike the original
  float seed = floor(uTime / 0.06);
  vec2 aberration = vec2(
    (random(vec2(seed, 1.0)) - 0.5) * 0.04,
    (random(vec2(seed, 2.0)) - 0.5) * 0.01
  ) * strength;

  vec3 color = sampleImage(vUv + vec2(wave, 0.0) + shake, aberration);

  // 4. 大小 2 種類のブロックノイズ / Two sizes of block noise
  float time1 = floor(uTime * 20.0) * 200.0;
  float mask1 = noiseMask(vUv.x * 3.0, time1, 0.12 + strength * 0.3)
    * noiseMask(vUv.y * 3.0, time1, 0.12 + strength * 0.3);
  float time2 = floor(uTime * 25.0) * 300.0;
  float mask2 = noiseMask(vUv.x * 2.0, time2, 0.12 + strength * 0.5)
    * noiseMask(vUv.y * 8.0, time2, 0.12 + strength * 0.3);
  vec3 block = sampleImage(vec2(vUv.x + sin(time1) * 0.2 + wave, vUv.y), aberration);
  color = color * (1.0 - mask1 - mask2) + block * (mask1 + mask2);

  // 5. 砂嵐。走査線は LayerScanline が描くのでここでは足さない
  // White noise. Scanlines are left to LayerScanline
  color += (random(vUv + mod(uTime, 10.0)) * 2.0 - 1.0) * (0.15 + strength * 0.15);

  return clamp(color, 0.0, 1.0);
}

void main() {
  vec3 color = uAnimate ? glitch() : sampleImage(vUv, vec2(0.0));

  // サブリミナル。黒地に白文字のラベルを重ねる / Subliminal label: white text on black
  if (uWordRect.z > 0.0) {
    vec2 wordUv = (gl_FragCoord.xy - uWordRect.xy) / uWordRect.zw;
    if (all(greaterThanEqual(wordUv, vec2(0.0))) && all(lessThanEqual(wordUv, vec2(1.0)))) {
      color = texture2D(uWord, wordUv).rgb;
    }
  }

  // 未出現のピクセルは黒 / Unrevealed pixels are black
  gl_FragColor = vec4(color * stride11Mask(vUv, uProgress), 1.0);
}
