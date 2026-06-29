import { Module } from '@nestjs/common'

import { AppController } from './app.controller'

// A bare module: no middleware, no MiddlewareConsumer, no forRoutes('*').
@Module({
  controllers: [AppController],
})
export class AppModule {}
