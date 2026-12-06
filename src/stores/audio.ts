import { atom } from 'nanostores';

import { AudioManager } from '@/services/AudioManager';

/**
 * オーディオの再生状態と、ACCESS の状態を管理する。
 * Astro のアイランドは別々の Vue アプリなので Pinia は共有できない。代わりに nanostores を使う。
 * モジュールはページ内で 1 回しか評価されないので、AudioManager はここでシングルトンになる。
 * AudioManager 本体は export せず、必要な操作だけを関数として公開する。
 *
 * Manages audio playback and the ACCESS state.
 * Astro islands are separate Vue apps, so Pinia can't be shared; nanostores is used instead.
 * A module is evaluated once per page, so AudioManager is a singleton here.
 * The AudioManager instance stays private; only the needed operations are exported.
 */

// AudioContext はビルド時（Node）には作れないので、最初に使うときに作る。
// AudioContext can't be created at build time (Node), so create it on first use.
let mgr: AudioManager | undefined;
const getMgr = () => {
  if (!mgr) {
    mgr = new AudioManager();
    // 自動再生が拒否されて、最初のユーザー操作で鳴り始めたときに状態を合わせる。
    // Sync the state when autoplay was blocked and playback began on the first user interaction.
    mgr.onDeferredStart = () => $audioPlaying.set(true);
  }
  return mgr;
};
let audioInitialized = false;
/** 準備完了前に再生を要求されたか / Whether playback was requested before audio was ready */
let startRequested = false;

/** オーディオの準備処理が（成否に関わらず）終わったか / Whether audio preparation has settled (success or not) */
export const $audioSettled = atom(false);
/** ユーザーが ACCESS を押したか。アセットの読み込みはここから始まる。 / Whether the user pressed ACCESS; asset loading starts here. */
export const $accessGranted = atom(false);
/** 再生中か / Whether audio is playing */
export const $audioPlaying = atom(false);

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
    if (startRequested) startAudio();
  } catch (e) {
    console.warn('[audio] init failed:', e);
  } finally {
    $audioSettled.set(true);
  }
}

/** 音源を取得できなかったときに、準備完了扱いにする / Mark audio settled when the source couldn't be fetched */
export function skipAudio() {
  $audioSettled.set(true);
}

/**
 * ACCESS を押したときに呼ぶ。ユーザー操作の中で AudioContext を有効化し、読み込み開始を通知する。
 * Call when ACCESS is pressed: unlocks the AudioContext within the gesture and signals loading to begin.
 */
export function grantAccess() {
  void getMgr().unlock();
  $accessGranted.set(true);
}

/**
 * 再生を開始する。ブラウザの自動再生制限で拒否された場合は、最初のユーザー操作で鳴り始める。
 * Start playback. If the browser's autoplay policy blocks it, playback begins on the first user interaction.
 */
export function startAudio() {
  if (!audioInitialized || !mgr) {
    // 準備が終わったら initAudio 側で鳴らす / initAudio will start it once ready
    startRequested = true;
    return;
  }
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
