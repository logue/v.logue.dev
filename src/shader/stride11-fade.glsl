// PC-8801mkIISR で当時よく使われたフェード演出を再現できるようにしたものをシェーダーにしたもの
// This shader recreates the fade effect that was commonly used on the PC-8801mkIISR at the time.
// 元ネタ：https://github.com/ruliciamisaki/stride11-fade-public

precision highp float;

uniform sampler2D uSceneTex;
uniform vec2 uResolution;
uniform float uProgress; // 0.0 -> 1.0

varying vec2 vUv;

// チャンネルごとの出現マスク（0.0 = 未描画, 1.0 = 描画済み）
float channelMask(float progress, float start, float end, float cellPhase) {
  float localT = clamp((progress - start) / max(end - start, 0.0001), 0.0, 1.0);
  // 11段階のストライド位相を進行度に合わせてしきい値判定
  return step(cellPhase, localT);
}

void main() {
  vec4 src = texture2D(uSceneTex, vUv);

  // 仮想 640x400 (80 bytes/line) 相当のアドレス計算
  vec2 virtualCoord = vec2(vUv.x * 640.0, (1.0 - vUv.y) * 400.0);
  float byteAddr = floor(virtualCoord.y) * 80.0 + floor(virtualCoord.x / 8.0);
  float cellPhase = mod(byteAddr, 11.0) / 11.0;

  // 青 -> 赤 -> 緑 の順で遅れて立ち上がるタイミング設定
  float bMask = channelMask(uProgress, 0.00, 0.55, cellPhase);
  float rMask = channelMask(uProgress, 0.20, 0.78, cellPhase);
  float gMask = channelMask(uProgress, 0.42, 1.00, cellPhase);

  vec3 color = vec3(
    src.r * rMask,
    src.g * gMask,
    src.b * bMask
  );

  // 背景透過キャンバス前提なら、3チャンネルとも未出現のピクセルは透明にする
  float anyVisible = max(max(rMask, gMask), bMask);
  float outAlpha = src.a * anyVisible;

  if (outAlpha <= 0.001) {
    discard;
  }

  gl_FragColor = vec4(color, outAlpha);
}
