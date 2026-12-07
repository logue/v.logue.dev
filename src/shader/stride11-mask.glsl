// stride11 フェードの出現マスク。#include して使う
// Reveal mask of the stride11 fade, meant to be #included

// チャンネルごとの出現マスク（0.0 = 未描画, 1.0 = 描画済み）
float channelMask(float progress, float start, float end, float cellPhase) {
  float localT = clamp((progress - start) / max(end - start, 0.0001), 0.0, 1.0);
  // 11段階のストライド位相を進行度に合わせてしきい値判定
  return step(cellPhase, localT);
}

// RGB それぞれの出現マスクを返す / Returns the reveal mask for each of R, G and B
vec3 stride11Mask(vec2 uv, float progress) {
  // 仮想 640x400 (80 bytes/line) 相当のアドレス計算
  vec2 virtualCoord = vec2(uv.x * 640.0, (1.0 - uv.y) * 400.0);
  float byteAddr = floor(virtualCoord.y) * 80.0 + floor(virtualCoord.x / 8.0);
  float cellPhase = mod(byteAddr, 11.0) / 11.0;

  // 青 -> 赤 -> 緑 の順で遅れて立ち上がるタイミング設定
  return vec3(
    channelMask(progress, 0.20, 0.78, cellPhase),
    channelMask(progress, 0.42, 1.00, cellPhase),
    channelMask(progress, 0.00, 0.55, cellPhase)
  );
}
