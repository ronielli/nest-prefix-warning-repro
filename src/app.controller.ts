import { Controller, Get } from '@nestjs/common'

// IMPORTANT: there are NO wildcard routes here (no @Get('*'), no @All('*')).
// The only "wildcard" in the whole app is the one Nest creates internally for
// the global prefix. This isolates setGlobalPrefix() as the sole trigger.
@Controller('hello')
export class AppController {
  @Get()
  hello(): string {
    return 'ok'
  }
}
