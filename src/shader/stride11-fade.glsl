// PC-8801mkIISR で当時よく使われたフェード演出を再現できるようにしたものをシェーダーにしたもの
// This shader recreates the fade effect that was commonly used on the PC-8801mkIISR at the time.
// 元ネタ：https://github.com/ruliciamisaki/stride11-fade-public

precision highp float;

uniform sampler2D uSceneTex;
uniform vec2 uResolution;
uniform float uProgress; // 0.0 -> 1.0

varying vec2 vUv;

#include stride11-mask.glsl;

void main() {
  vec4 src = texture2D(uSceneTex, vUv);

  vec3 mask = stride11Mask(vUv, uProgress);
  vec3 color = src.rgb * mask;

  // 背景透過キャンバス前提なら、3チャンネルとも未出現のピクセルは透明にする
  float anyVisible = max(max(mask.r, mask.g), mask.b);
  float outAlpha = src.a * anyVisible;

  if (outAlpha <= 0.001) {
    discard;
  }

  gl_FragColor = vec4(color, outAlpha);
}
