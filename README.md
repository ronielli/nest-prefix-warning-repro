# Repro: `LegacyRouteConverter` "Unsupported route path: /v1/\*" warning

Minimal, runnable reproduction for **nestjs/nest#14513**
(*"Unsupported route path warning produced from `app.setGlobalPrefix()`"*).

## TL;DR

The warning is **not** produced by `setGlobalPrefix()` alone (which is why it
could not be reproduced originally). It is produced by the **combination** of:

1. a global prefix (`app.setGlobalPrefix('v1')`), **and**
2. a legacy wildcard middleware matcher (`consumer.apply(...).forRoutes('*')`).

`forRoutes('*')` **on its own** (no prefix) does **not** warn. Adding the prefix
makes Nest build the string `"/v1/*"` and run it through `path-to-regexp`, which
flags it.

The misleading part (and the reason it is hard to track down): the warning prints
the **computed** path `"/v1/*"`, but the developer never wrote `/v1/*` — they
wrote `forRoutes('*')`. Grepping the codebase for `/v1/*` finds nothing.

## Versions

```
@nestjs/core            11.1.27
@nestjs/common          11.1.27
@nestjs/platform-fastify 11.1.27
node                    v24.18.0   (also reproduced on the original reporter's v22.11.0)
```

(The same behavior reproduces on `@nestjs/platform-express`.)

## Run

```bash
pnpm install      # or npm install
pnpm start        # minimal repro -> prints the warning
pnpm diagnose     # prints the full matrix below
```

`pnpm start` output (trimmed):

```
WARN [LegacyRouteConverter] Unsupported route path: "/v1/*". ... Attempting to auto-convert...
LOG  [RouterExplorer] Mapped {/v1/hello, GET} route
LOG  [NestApplication] Nest application successfully started
```

Comment out the single `app.setGlobalPrefix('v1')` line in `src/main.ts` and the
warning disappears — even though `forRoutes('*')` is unchanged.

## Diagnosis matrix (`src/diagnose.ts`)

`src/diagnose.ts` patches `LegacyRouteConverter.printWarning` to record every path
the warning is emitted for. Results on Fastify, 11.1.27:

| # | Scenario                                   | Warning emitted |
|---|--------------------------------------------|-----------------|
| A | `setGlobalPrefix('v1')` only               | **none**        |
| B | a `@All('*')` controller route + prefix    | **none**        |
| C | `forRoutes('*')` **+** prefix              | **`/v1/*`**     |
| C2| `forRoutes('*')` **without** prefix        | **none**        |
| D | `forRoutes('{*path}')` + prefix (the fix)  | **none**        |

## Fix (for users)

Per the [Express v5 migration guide](https://docs.nestjs.com/migration-guide#express-v5),
change the matcher to a named wildcard:

```diff
- consumer.apply(MyMiddleware).forRoutes('*')
+ consumer.apply(MyMiddleware).forRoutes('{*path}')
```

## Suggested improvement (the actual ask)

Because the warning reports the prefixed/computed path (`/v1/*`) rather than the
token the user actually supplied (`*` via `forRoutes`/the originating
controller/middleware), it is very hard to locate the offending call site.

Including the **source** of the path (e.g. "middleware applied via `forRoutes('*')`
in `AppModule`") in the warning, or at least the un-prefixed token, would make this
actionable. This would also clear up the recurring confusion that
`setGlobalPrefix()` itself is the culprit (issue #14513).
