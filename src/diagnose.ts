import 'reflect-metadata'

import { All, Controller, Get, MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { LegacyRouteConverter } from '@nestjs/core/router/legacy-route-converter'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'

// ---- Hook the ACTUAL warning emitter so we capture every path it complains about ----
const emitted: string[] = []
const originalPrint = LegacyRouteConverter.printWarning.bind(LegacyRouteConverter)
LegacyRouteConverter.printWarning = (path: string, opts?: unknown) => {
  emitted.push(path)
  return originalPrint(path, opts as never)
}

// ---------- scenario A: only setGlobalPrefix, no wildcard anywhere ----------
@Controller('hello')
class PlainController {
  @Get()
  hello(): string {
    return 'ok'
  }
}
@Module({ controllers: [PlainController] })
class PlainModule {}

// ---------- scenario B: a wildcard route @Get('*') ----------
@Controller()
class WildcardRouteController {
  @All('*')
  catchAll(): string {
    return 'ok'
  }
}
@Module({ controllers: [WildcardRouteController] })
class WildcardRouteModule {}

const noop = (_req: unknown, _res: unknown, next: () => void) => next()

// ---------- scenario C: middleware forRoutes('*') (what krlkm reported) ----------
@Module({ controllers: [PlainController] })
class MiddlewareStarModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(noop).forRoutes('*')
  }
}

// ---------- scenario D: the fix -> forRoutes('{*path}') ----------
@Module({ controllers: [PlainController] })
class MiddlewareFixedModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(noop).forRoutes('{*path}')
  }
}

async function run(label: string, mod: new () => unknown, prefix: boolean): Promise<void> {
  emitted.length = 0
  const app = await NestFactory.create<NestFastifyApplication>(mod as never, new FastifyAdapter(), { logger: false })
  if (prefix) app.setGlobalPrefix('v1')
  await app.init()
  console.log(`\n[${label}] warnings emitted: ${emitted.length ? JSON.stringify(emitted) : 'NONE'}`)
  await app.close()
}

;(async () => {
  await run('A: setGlobalPrefix only', PlainModule, true)
  await run("B: @All('*') route + prefix", WildcardRouteModule, true)
  await run("C: forRoutes('*') + prefix", MiddlewareStarModule, true)
  await run("C2: forRoutes('*') WITHOUT prefix", MiddlewareStarModule, false)
  await run("D: forRoutes('{*path}') + prefix (the fix)", MiddlewareFixedModule, true)
})().catch(e => {
  console.error(e)
  process.exit(1)
})
