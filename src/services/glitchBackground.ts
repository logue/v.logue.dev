import { subliminalWords } from '@/data/subliminalWords';
import vertexSource from '@/shader/fullscreen-vertex.glsl';
import fragmentSource from '@/shader/glitch-effect.glsl';
import { $accessGranted } from '@/stores/audio';

/**
 * 時刻を巻き戻す周期 (秒)。精度落ちを防ぐ。シェーダー内の周期 (3 と 10) の倍数にする。
 * Time wrap (seconds) to keep precision; a multiple of the shader's periods (3 and 10).
 */
const TIME_WRAP = 300;
/** 単語の間隔と表示時間 (ms) / Interval and display time of words (ms) */
const WORD_INTERVAL = [1000, 5000] as const;
const WORD_DURATION = 500;
/** 単語の文字サイズ (CSS px) / Word font size (CSS px) */
const WORD_FONT_SIZE = 16;
/** 毎フレーム描くので、高 DPI でも等倍で描く / Drawn every frame, so render at 1x even on high-DPI screens */
const MAX_PIXEL_RATIO = 1;

/** ACCESS からフェード開始までの時間 (ms)。シャッターが開き始めるのを待つ / Delay from ACCESS to the fade (ms), waiting for the shutter to open */
const FADE_DELAY = 200;
/** 出現フェードの長さ (ms)。アバターと揃える / Length of the reveal fade (ms), same as the avatar's */
const FADE_DURATION = 1200;

const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

function createProgram(gl: WebGLRenderingContext): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource]
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Failed to create a shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'Failed to compile a shader');
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'Failed to link the program');
  }
  return program;
}

/** 2 の冪でない画像も使えるテクスチャを作る / Create a texture that also accepts non-power-of-two images */
function createTexture(gl: WebGLRenderingContext, unit: number) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
}

/**
 * 背景画像にシェーダーのグリッチをかけ、ときどき単語を一瞬だけ表示する。
 * ACCESS が押されるまでは描かず、押されたら stride11 フェードで出現させる。
 * WebGL や画像が使えなければ reject し、後からコンテキストが失われたら `onLost` を呼ぶ。
 * Glitch the background image with a shader and occasionally flash a word.
 * Rejects when WebGL or the image is unavailable; `onLost` is called if the context is lost later.
 *
 * @param canvas 描画先 / Target canvas
 * @param imageUrl 背景画像の URL / Background image URL
 * @param onLost コンテキストが失われたときの処理 / Called when the WebGL context is lost
 */
export async function startGlitchBackground(
  canvas: HTMLCanvasElement,
  imageUrl: string,
  onLost: () => void
) {
  const image = new Image();
  image.src = imageUrl;
  await image.decode();

  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) throw new Error('WebGL is unavailable');

  const program = createProgram(gl);
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  createTexture(gl, 0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  if (gl.getError() !== gl.NO_ERROR) throw new Error('Failed to upload the background image');
  createTexture(gl, 1);

  gl.uniform1i(uniform('uImage'), 0);
  gl.uniform1i(uniform('uWord'), 1);
  gl.uniform2f(uniform('uImageResolution'), image.naturalWidth, image.naturalHeight);

  const styles = getComputedStyle(canvas);

  const uResolution = uniform('uResolution');
  const uTime = uniform('uTime');
  const uProgress = uniform('uProgress');
  const uAnimate = uniform('uAnimate');
  const uWordRect = uniform('uWordRect');

  const label = document.createElement('canvas');
  const context = label.getContext('2d');
  const font = `${styles.getPropertyValue('--font-ocra').trim() || 'monospace'}, monospace`;
  // フォントが無くても monospace で続ける / Carry on with monospace if the font is unavailable
  await document.fonts.load(`${WORD_FONT_SIZE}px ${font}`).catch(() => undefined);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /** フェードを始める時刻。ACCESS 前は無限大 / When the fade starts; infinite before ACCESS */
  let fadeStart = Infinity;

  const draw = (now: number) => {
    const progress = Math.min(1, Math.max(0, (now - fadeStart) / FADE_DURATION));
    // 動きを減らす設定では、フェードせずに表示する / Skip the fade when reduced motion is requested
    gl.uniform1f(uProgress, reducedMotion.matches ? 1 : progress);
    gl.uniform1f(uTime, (now / 1000) % TIME_WRAP);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const pixelRatio = () => Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);

  /** 単語をラベルに描き、ランダムな位置に置く / Draw a word on the label and place it at random */
  const showWord = () => {
    if (!context) return;
    const word = subliminalWords[Math.floor(Math.random() * subliminalWords.length)]!;
    const size = WORD_FONT_SIZE * pixelRatio();
    context.font = `${size}px ${font}`;
    label.width = Math.ceil(context.measureText(word).width + size * 1.5);
    label.height = Math.ceil(size * 1.5);
    // サイズを変えると状態が初期化される / Resizing resets the context state
    context.font = `${size}px ${font}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    // 色はクールグレー / Color is cool gray
    // https://www.ibm.com/design/language/color/#grays
    context.fillStyle = '#121619';
    context.fillRect(0, 0, label.width, label.height);
    context.fillStyle = '#f2f4f8';
    context.fillText(word, label.width / 2, label.height / 2);

    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, label);
    gl.uniform4f(
      uWordRect,
      Math.floor(Math.random() * Math.max(0, canvas.width - label.width)),
      Math.floor(Math.random() * Math.max(0, canvas.height - label.height)),
      label.width,
      label.height
    );
  };
  const hideWord = () => gl.uniform4f(uWordRect, 0, 0, 0, 0);

  const resize = () => {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * pixelRatio()));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * pixelRatio()));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uResolution, Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight));
    draw(performance.now());
  };

  let frame = 0;
  let wordStart = 0;
  let wordEnd = 0;
  let wordVisible = false;

  const scheduleWord = (now: number) => {
    wordStart = now + between(WORD_INTERVAL);
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (wordVisible && now >= wordEnd) {
      wordVisible = false;
      hideWord();
      scheduleWord(now);
    } else if (!wordVisible && now >= wordStart) {
      wordVisible = true;
      wordEnd = now + WORD_DURATION;
      showWord();
    }

    draw(now);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    wordVisible = false;
  };

  /** 「視差効果を減らす」設定では静止画にする / Show a still image when reduced motion is requested */
  const applyMotion = () => {
    stop();
    // カバーの裏では描かない / Don't render behind the cover
    if (fadeStart === Infinity) return;
    hideWord();
    gl.uniform1i(uAnimate, reducedMotion.matches ? 0 : 1);
    draw(performance.now());
    if (reducedMotion.matches) return;
    scheduleWord(performance.now());
    frame = requestAnimationFrame(tick);
  };

  canvas.hidden = false;
  resize();

  const unsubscribe = $accessGranted.subscribe(granted => {
    if (!granted) return;
    fadeStart = performance.now() + FADE_DELAY;
    applyMotion();
  });

  const observer = new ResizeObserver(resize);
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      stop();
      observer.disconnect();
      reducedMotion.removeEventListener('change', applyMotion);
      unsubscribe();
      onLost();
    },
    { once: true }
  );

  observer.observe(canvas);
  reducedMotion.addEventListener('change', applyMotion);
}
