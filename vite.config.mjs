import { defineConfig } from 'vite';
import { VitePluginNode } from 'vite-plugin-node';

let prevApp;

export default defineConfig({
  server: {
    port: 3000,
  },
  plugins: [
    ...VitePluginNode({
      // adapter: 'nest',
      reloadAppOnFileChange: true,
      adapter: async ({ app, server, req, res, _next }) => {
        // console.debug('REQ', req.url);
        if (!app.isInitialized) {
          if (prevApp) {
            console.log('🚀 Restarting NestJS app...');
            await prevApp.close();
          }
          await app.init(server.httpServer);
          prevApp = app;
        }
        app.handleRequest(req, res);
      },
      appPath: './src/main.ts',
      tsCompiler: 'swc',
    }),
  ],
  optimizeDeps: {
    // Vite does not work well with optional dependencies,
    // mark them as ignored for now
    exclude: [
      '@nestjs/microservices',
      '@nestjs/websockets',
      'cache-manager',
      'class-transformer',
      'class-validator',
      'fastify-swagger',
      'libsql',
      'mock-aws-s3',
      'better-sqlite3',
      'nock',
      'aws-sdk',
      'mariadb/callback',
      '@mapbox/node-pre-gyp',
    ],
  },
});
