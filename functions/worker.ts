import * as assets from './api/assets/[[path]]';
import * as auth from './api/auth';
import * as authCallback from './api/auth/callback';
import * as contact from './api/contact';
import * as vrm from './api/vrm/[avatar_id]';

/** functions/ のハンドラーが使うコンテキスト / The context the handlers in functions/ rely on */
interface HandlerContext {
  request: Request;
  env: unknown;
  params: Record<string, string | string[]>;
}

type Handler = (context: HandlerContext) => Response | Promise<Response>;

interface Route {
  pattern: RegExp;
  params: (match: RegExpExecArray) => HandlerContext['params'];
  // ハンドラーごとに Env の型が違うので、ここでは unknown で受ける。
  // Each handler has its own Env type, so they are accepted as unknown here.
  // onRequest は全メソッドを受ける。 / onRequest accepts every method.
  handlers: {
    onRequest?: unknown;
    onRequestGet?: unknown;
    onRequestPost?: unknown;
    onRequestOptions?: unknown;
  };
}

const routes: Route[] = [
  { pattern: /^\/api\/auth\/?$/, params: () => ({}), handlers: auth },
  { pattern: /^\/api\/auth\/callback\/?$/, params: () => ({}), handlers: authCallback },
  { pattern: /^\/api\/contact\/?$/, params: () => ({}), handlers: contact },
  {
    pattern: /^\/api\/vrm\/([^/]+)\/?$/,
    params: match => ({ avatar_id: match[1] ?? '' }),
    handlers: vrm
  },
  {
    pattern: /^\/api\/assets\/(.+)$/,
    params: match => ({ path: (match[1] ?? '').split('/') }),
    handlers: assets
  }
];

/**
 * Pages Functions のファイルベースルーティングの代わり。/api/* 以外は静的ファイルとして配信される。
 * Replaces the file-based routing of Pages Functions. Everything but /api/* is served as static assets.
 */
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    for (const route of routes) {
      const match = route.pattern.exec(pathname);
      if (!match) continue;

      let handler = route.handlers.onRequest;
      if (request.method === 'GET') handler ??= route.handlers.onRequestGet;
      if (request.method === 'POST') handler ??= route.handlers.onRequestPost;
      if (request.method === 'OPTIONS') handler ??= route.handlers.onRequestOptions;
      if (!handler) return new Response('Method Not Allowed', { status: 405 });

      return (handler as Handler)({ request, env, params: route.params(match) });
    }

    return new Response('Not Found', { status: 404 });
  }
} satisfies ExportedHandler;
