import 'reflect-metadata'

import { Controller, Get, MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'

@Controller('hello')
class AppController {
  @Get()
  hello(): string {
    return 'ok'
  }
}

// The ONLY wildcard in the whole app is this legacy middleware matcher.
// Note we write '*', NOT '/v1/*'.
@Module({ controllers: [AppController] })
class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply((_req, _res, next: () => void) => next()).forRoutes('*')
  }
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter())

  // Comment this single line out and the warning DISAPPEARS, even though the
  // forRoutes('*') above is unchanged. The prefix is what turns the matcher
  // into the string "/v1/*" that path-to-regexp flags.
  app.setGlobalPrefix('v1')

  await app.init()
  await app.close()
}

bootstrap().catch(err => {
  console.error(err)
  process.exit(1)
})
