import * as THREE from 'three';
// パスにexamplesが含まれているのは謎すぎる。 --- IGNORE ---
// It's really strange that the path includes examples. --- IGNORE ---
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

// シェーダーのインポート。 --- IGNORE ---
// Importing shaders. --- IGNORE ---
import fragmentShader from '@/shader/fragmentShader.glsl';
import fadeShader from '@/shader/stride11-fade.glsl';
import vertexShader from '@/shader/vertexShader.glsl';

import type { VrmRenderFunction, VrmRenderTargets, VrmResizePayload } from 'vue-vrm';

/**
 * ビートに合わせたグリッチを vue-vrm の描画に挿し込む。
 * シーン・カメラ・操作・アニメーションは vue-vrm の仕事で、ここはポストエフェクトだけを持つ。
 * Inject a beat-driven glitch into vue-vrm's rendering.
 * Scene, camera, interaction and animation belong to vue-vrm; this only owns the post effect.
 *
 * 使い方 / Usage:
 * `<VrmCanvas :render="render" @renderer:ready="onReady" @resize="onResize" @renderer:dispose="dispose" />`
 *
 * @param getBeatIntensity グリッチの強度源となるビート強度 (0.0 - 1.0) / Beat intensity (0.0 - 1.0) driving the glitch
 */
export function useBeatGlitch(getBeatIntensity: () => number) {
  /** ポストプロセス用コンポーザー */
  let composer: EffectComposer | undefined;
  /** グリッチシェーダーパス */
  let glitchPass: ShaderPass | undefined;
  /** PC-8801 風フェードのシェーダーパス / PC-8801 style fade pass */
  let fadePass: ShaderPass | undefined;
  /** フェード進行度 (0.0 = 非表示, 1.0 = 表示完了) / Fade progress (0 = hidden, 1 = fully shown) */
  let fadeProgress = 0;
  /** ビート強度の減衰バッファ */
  let smoothedIntensity = 0;

  /**
   * レンダラー・シーン・カメラが揃ったらコンポーザーを組む（vue-vrm の `renderer:ready`）。
   * Build the composer once renderer, scene and camera exist (vue-vrm `renderer:ready`).
   */
  const onReady = ({ renderer, scene, camera }: VrmRenderTargets) => {
    dispose();
    const size = renderer.getSize(new THREE.Vector2());

    // RenderTarget を作成して Composer に渡す。Alpha を保持して背景を透かす。
    // Create a RenderTarget for the composer, keeping alpha so the background shows through.
    const renderTarget = new THREE.WebGLRenderTarget(size.x, size.y, {
      format: THREE.RGBAFormat,
      stencilBuffer: false
    });
    composer = new EffectComposer(renderer, renderTarget);
    composer.addPass(new RenderPass(scene, camera));

    // 出現演出。グリッチより前に置き、アバターが消えていてもノイズは残す。
    // Placed before the glitch so the noise keeps running while the avatar is hidden.
    // 未出現のピクセルは discard されるので、書き込み先を毎回クリアして残像を防ぐ。
    // Reveal effect. Unrevealed pixels are discarded, so clear the target each frame to avoid stale pixels.
    fadePass = new ShaderPass(
      {
        uniforms: {
          uSceneTex: { value: null },
          uResolution: { value: size.clone() },
          uProgress: { value: fadeProgress }
        },
        vertexShader,
        fragmentShader: fadeShader
      },
      'uSceneTex'
    );
    fadePass.clear = true;
    fadePass.enabled = fadeProgress < 1;
    composer.addPass(fadePass);

    // グリッチをシェーダーで実装する。 -- IGNORE
    // Implementing glitch with shaders. -- IGNORE
    /**
     * [THE_ARCHITECT_LOGIC]
     * Total stability is a mathematical impossibility.
     * Instead of preventing the 'Runaway' (Anomalies), we integrate it.
     * * "The Savior" is just another form of system control.
     * This glitch-shader is the calculated bug that keeps the reality alive.
     */
    glitchPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uResolution: { value: size.clone() }
      },
      vertexShader,
      // 暴走やハルシネーションは防ぐものではなく、システムの一部として「配分」するべきものである。 --- IGNORE ---
      // "Runaway" and "Hallucination" are not something to be prevented, but should be "allocated" as part of the system. --- IGNORE ---
      fragmentShader
    });
    composer.addPass(glitchPass);

    // 色空間変換を明示しないと、ポストプロセス経由で色が簡単に迷子になる。
    // Without an explicit output pass, post-processing can quietly bypass expected color conversion.
    composer.addPass(new OutputPass());
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(size.x, size.y);
  };

  /**
   * キャンバスのサイズ変更に追従する（vue-vrm の `resize`）。
   * Follow canvas resizes (vue-vrm `resize`).
   */
  const onResize = ({ width, height, pixelRatio }: VrmResizePayload) => {
    if (!composer || width === 0 || height === 0) return;
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
    const resolution = glitchPass?.uniforms.uResolution?.value as THREE.Vector2 | undefined;
    resolution?.set(width, height);
    const fadeResolution = fadePass?.uniforms.uResolution?.value as THREE.Vector2 | undefined;
    fadeResolution?.set(width, height);
  };

  /**
   * フェードの進行度を設定する。完了後はパスを無効化して負荷を減らす。
   * Set the fade progress. Once complete, the pass is disabled to save work.
   *
   * @param progress 0.0 - 1.0
   */
  const setFadeProgress = (progress: number) => {
    fadeProgress = Math.min(1, Math.max(0, progress));
    if (!fadePass) return;
    fadePass.uniforms.uProgress!.value = fadeProgress;
    fadePass.enabled = fadeProgress < 1;
  };

  /**
   * 毎フレームの描画。vue-vrm が mixer と vrm.update() を済ませた後に呼ばれる（`render` prop）。
   * Per-frame render, called by vue-vrm after the mixer and vrm.update() have run (`render` prop).
   */
  const render: VrmRenderFunction = ({ renderer, scene, camera, delta, elapsed }) => {
    if (!composer) {
      // コンポーザーがまだ無いときは、フェード完了後なら素のまま描く / Plain render until the composer exists, only once faded in
      if (fadeProgress >= 1) renderer.render(scene, camera);
      return;
    }

    const beat = getBeatIntensity();
    const attack = Math.min(1, beat * 2.2);
    smoothedIntensity = Math.max(attack, smoothedIntensity * 0.94);
    const shaderIntensity = Math.min(1, Math.pow(smoothedIntensity, 0.65));
    if (glitchPass) {
      glitchPass.uniforms.uIntensity!.value = shaderIntensity;
      glitchPass.uniforms.uTime!.value = elapsed;
    }

    composer.render(delta);
  };

  /**
   * レンダラーが破棄される前に後始末する（vue-vrm の `renderer:dispose`）。
   * Clean up before the renderer is disposed (vue-vrm `renderer:dispose`).
   */
  const dispose = () => {
    composer?.dispose();
    composer = undefined;
    glitchPass = undefined;
    fadePass = undefined;
  };

  return { render, onReady, onResize, dispose, setFadeProgress };
}
