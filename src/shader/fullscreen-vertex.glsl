// 画面全体を覆う三角形用の頂点シェーダー / Vertex shader for a screen-covering triangle
attribute vec2 aPosition;

varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
