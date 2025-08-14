import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { INestApplication } from '@nestjs/common';
import { ExpressAdapter } from '@nestjs/platform-express';
import { Server } from 'http';
import { IoAdapter } from '@nestjs/platform-socket.io';

/**
 * Custom ExpressAdapter that does not close the server
 * as it is managed by the vite server
 */
export class CustomExpressAdapter extends ExpressAdapter {
  constructor(private readonly existingServer: Server) {
    super();
  }
  public initHttpServer(): void {
    this.httpServer = this.existingServer;
  }
  public async close(): Promise<unknown> {
    // console.debug('CustomExpressAdapter close');
    // Simply remove reference to the server, do not close as
    // it is managed by the vite server
    this.httpServer = undefined;
    return Promise.resolve();
  }
}

/**
 * Custom IoAdapter that does not close the server.
 *
 * @note This may not (yet) be the perfect solution as some
 * Socket.IO server resources may not be released,
 * but it works as the close will not complete
 * given that the http.Server instance is not being closed
 * as it is managed by the vite server
 *
 * @note This mechanism restarts the NestJS app when the
 * when required when the next request is received. However,
 * currently, websocket interactions do not initiate
 * a NestJS restart. TODO.
 */
export class NonBlockingIoAdapter extends IoAdapter {
  async close(): Promise<void> {
    // console.debug('NonBlockingIoAdapter close');
    // Do nothing — skip closing Socket.IO server
    // This prevents app.close() from hanging
  }
}

// @ts-expect-error import.meta.env OK for vite
if (import.meta.env.PROD) {
  async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    app.setGlobalPrefix('api');
    await app.listen(3000);
  }

  bootstrap();
}

function createApp() {
  let app: INestApplication | undefined;
  return {
    get isInitialized() {
      // @ts-expect-error nest app typing error
      return app?.isInitialized ?? false;
    },
    async init(httpServer: Server) {
      const adapter = new CustomExpressAdapter(httpServer);
      app = await NestFactory.create(AppModule, adapter);
      app.useWebSocketAdapter(new NonBlockingIoAdapter(app));
      app.setGlobalPrefix('api');
      await app.init();
    },
    async close() {
      if (app) {
        await app.close();
      }
      app = undefined;
    },
    async handleRequest(req: any, res: any) {
      if (app) {
        const instance = app.getHttpAdapter().getInstance();
        if (typeof instance === 'function') {
          instance(req, res);
        } else {
          const fastifyApp = await instance.ready();
          fastifyApp.routing(req, res);
        }
      }
    },
  };
}

export const viteNodeApp = createApp();
