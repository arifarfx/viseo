import {} from 'hono';

type Head = {
  title?: string;
  description?: string;
};

declare module 'hono' {
  interface Env {
    Variables: {};
    Bindings: {
      DB: D1Database;
      CACHE_KV: KVNamespace;
      IMAGE_BUCKET: R2Bucket;
      JWT_SECRET: string;
      ADMIN_USERNAME: string;
      ADMIN_PASSWORD: string;
      PAY101_API_KEY: string;
      PAY101_PROJECT_ID: string;
      PAY101_CALLBACK_KEY: string;
    };
  }
  interface ContextRenderer {
    (content: string | Promise<string>, head?: Head): Response | Promise<Response>;
  }
}