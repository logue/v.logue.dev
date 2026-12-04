import { atom, computed } from 'nanostores';

import { AudioManager } from '@/services/AudioManager';

/**
 * オーディオの再生状態と、カバーを外してよいかの準備状態を管理する。
 * Astro のアイランドは別々の Vue アプリなので Pinia は共有できない。代わりに nanostores を使う。
 * モジュールはページ内で 1 回しか評価されないので、AudioManager はここでシングルトンになる。
 * AudioManager 本体は export せず、必要な操作だけを関数として公開する。
 *
 * Manages audio playback and the readiness used to unlock the cover.
 * Astro islands are separate Vue apps, so Pinia can't be shared; nanostores is used instead.
 * A module is evaluated once per page, so AudioManager is a singleton here.
 * The AudioManager instance stays private; only the needed operations are exported.
 */

// AudioContext はビルド時（Node）には作れないので、最初に使うときに作る。
// AudioContext can't be created at build time (Node), so create it on first use.
let mgr: AudioManager | undefined;
const getMgr = () => (mgr ??= new AudioManager());
let audioInitialized = false;

/** オーディオの準備処理が（成否に関わらず）終わったか / Whether audio preparation has settled (success or not) */
export const $audioSettled = atom(false);
/** VRM の準備処理が（成否に関わらず）終わったか / Whether VRM preparation has settled (success or not) */
export const $vrmSettled = atom(false);
/** 再生中か / Whether audio is playing */
export const $audioPlaying = atom(false);
/** 両方揃ったら ACCESS できる / ACCESS is allowed once both are ready */
export const $isReady = computed([$audioSettled, $vrmSettled], (a, v) => a && v);

/**
 * バックグラウンドでオーディオを準備だけしておく。まだ鳴らさない。
 * 失敗してもサイトは見せたいので、準備完了扱いにする。
 * Pre-initialize audio in the background. Don't play yet.
 * Even on failure, mark it settled so the site still opens.
 */
export async function initAudio(buffer: ArrayBuffer) {
  if (audioInitialized) return;
  try {
    await getMgr().init(buffer);
    audioInitialized = true;
  } catch (e) {
    console.warn('[audio] init failed:', e);
  } finally {
    $audioSettled.set(true);
  }
}

/**
 * ユーザーが ACCESS を押したらここを呼ぶ。ユーザー操作の中で start() するので AudioContext が解放される。
 * Call when the user presses ACCESS. start() runs within the user gesture, unlocking AudioContext.
 */
export function startAudio() {
  if (!audioInitialized || !mgr) return;
  mgr.start();
  $audioPlaying.set(mgr.isPlaying);
}

/** オーディオを一時停止する / Pause audio playback. */
export async function pauseAudio() {
  if (!mgr) return;
  await mgr.pause();
  $audioPlaying.set(mgr.isPlaying);
}

/** 一時停止したオーディオを再開する / Resume paused audio playback. */
export async function resumeAudio() {
  if (!mgr) return;
  await mgr.resume();
  $audioPlaying.set(mgr.isPlaying);
}

/** 再生/一時停止をトグルする / Toggle play/pause. */
export async function toggleAudio() {
  await ($audioPlaying.get() ? pauseAudio() : resumeAudio());
}

/**
 * 現在のビート強度 (0.0 - 1.0)。グリッチシェーダーが毎フレーム読む。
 * 60fps の値をストアに入れると購読者への通知が無駄に飛ぶので、ただの関数にしておく。
 * Current beat intensity (0.0 - 1.0), read every frame by the glitch shader.
 * Kept as a plain function: putting a 60fps value in a store would spam subscribers.
 */
export const getBeatIntensity = () => mgr?.getBeatIntensity() ?? 0;

/**
 * VRM の準備が（成否に関わらず）終わったことを通知する。真偽値ひとつに人生を託す設計。
 * Notify that VRM preparation has settled. Entire flow hanging on one boolean, as usual.
 */
export function markVrmSettled() {
  $vrmSettled.set(true);
}
