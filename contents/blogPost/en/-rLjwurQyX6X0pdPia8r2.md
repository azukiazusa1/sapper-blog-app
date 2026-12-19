---
id: -rLjwurQyX6X0pdPia8r2
title: "Trying node:logger, Node.js's Experimental Structured Logging API, for Log Output and OpenTelemetry Export"
slug: "nodejs-structured-logger"
about: "Node.js v28 nightly adds node:logger, an experimental structured logging facade that separates loggers from providers. This article covers its basics, exporting logs to OpenTelemetry with a custom provider, and observing logs via diagnostics_channel."
createdAt: "2026-12-19T11:13+09:00"
updatedAt: "2026-12-19T11:13+09:00"
tags: ["Node.js", "OpenTelemetry"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/5aYJUSlj6DnTCpDikcTACu/bc0d3161e9a9e8fefcb221c2e0e355d7/sauce-katsudon_15409-768x660.png"
  title: "Illustration of sauce katsudon"
audio: null
selfAssessment:
  quizzes:
    - question: "According to the article, what is the output destination of `ConsoleProvider`, one of the built-in providers of `node:logger`?"
      answers:
        - text: "You can pass any file path or `WritableStream` directly to the `destination` option"
          correct: false
          explanation: "`ConsoleProvider` has no option to accept a file path or an arbitrary `WritableStream` directly."
        - text: "It is limited to `stdout` or `stderr`; file output and sending to external services are handled by custom providers"
          correct: true
          explanation: "The `destination` option of `ConsoleProvider` accepts only `stdout` (the default) or `stderr`. Any other destination is implemented with a custom provider or similar."
        - text: "By default, it can send logs to the OTLP/HTTP endpoint of an OpenTelemetry Collector"
          correct: false
          explanation: "Sending to OpenTelemetry is not built in. The article implements a custom `OpenTelemetryProvider` to send logs."
        - text: "It never writes to standard output directly and only outputs through `EventProvider`"
          correct: false
          explanation: "`ConsoleProvider` writes to `stdout` or `stderr` in batches on its own. `EventProvider` is a separate built-in provider for a different purpose."
    - question: "In the OpenTelemetry example, why is `--import` added, as in `node --experimental-logger --import ./otel-setup.mjs app.mjs`?"
      answers:
        - text: "Because `setDefaultProvider()` does not change the provider of existing loggers, the default provider must be set before dependent modules create their loggers"
          correct: true
          explanation: "If a dependent module creates its logger first because of the ES Modules evaluation order, that logger keeps the default `ConsoleProvider` and its logs are not sent to OpenTelemetry. Initializing first with `--import` prevents this."
        - text: "Because enabling the `--experimental-logger` flag prevents regular `import` statements from loading local files"
          correct: false
          explanation: "Regular `import` statements work as usual. `--import` is used to run the initialization earlier."
        - text: "Because `OTLPLogExporter` reads `OTEL_EXPORTER_OTLP_ENDPOINT` only when loaded with `--import`"
          correct: false
          explanation: "Whether `OTLPLogExporter` reads environment variables does not depend on `--import`."
        - text: "Because preloading at Node.js startup is a required part of the spec when using `AggregateProvider`"
          correct: false
          explanation: "`AggregateProvider` itself can be created from regular code. `--import` is needed to get the timing of `setDefaultProvider()` right."

published: true
---

!> As of December 2026, the `node:logger` module is an experimental feature (Stability: 1.0 - Early development) added in Node.js v28 nightly. Using it requires the `--experimental-logger` flag and an import with the `node:` prefix. The API may change, so check the official documentation for the latest status.

Until now, Node.js's standard APIs have offered no way to emit structured logs that are easy to work with in production. `console.log()` is designed for plain-text output for simple debugging and is not well suited for filtering by log level or structuring fields as JSON.

For this reason, applications have typically chosen a third-party logging library such as [Pino](https://getpino.io/) or [Winston](https://github.com/winstonjs/winston). However, without a standard logging API, log formats and usage tend to vary from library to library and project to project.

The [`node:logger`](https://nodejs.org/download/nightly/v28.0.0-nightly202612154ad989044d/docs/api/logger.html) module, which provides a structured logging facade, was added to Node.js core to address this problem. In this article, we will go from the design and basic usage of `node:logger` to sending logs to OpenTelemetry with a custom provider and observing logs with `diagnostics_channel`.

## The Design of `node:logger` and the Provider Model

`node:logger` is not designed as a feature-rich logging library but as a facade that serves as the entry point for logging. Its responsibilities are split into two parts:

- Logger (`Logger`): builds a structured log event from the log message, level, timestamp, and attributes, and passes it to a provider
- Provider: handles filtering, serializing, buffering, and writing or forwarding the received log events to their destination

Thanks to this separation, libraries can pass logs to `node:logger` without knowing which provider they will go to, while the application chooses a provider at startup and controls the destination and format in one place.

There are three built-in providers:

- `ConsoleProvider`: converts log events to JSON (or to the return value of a custom serializer) and writes them in batches as newline-delimited output to `stdout` or `stderr`
- `EventProvider`: emits events within the process as an `EventEmitter` so that listeners can process them however they like
- `AggregateProvider`: delivers the same log event to multiple registered providers in order

Use cases such as writing to files, sending to an external logging platform over HTTP, or forwarding to an existing logger are not covered by the built-in providers. You implement them with a custom provider or combine them with an external provider.

:::info
The proposal to bring structured logging into Node.js core dates back to [nodejs/node#49296](https://github.com/nodejs/node/issues/49296) in August 2023. The initial implementation ([nodejs/node#60468](https://github.com/nodejs/node/pull/60468)) was a large design that included a set of standard serializers, but it was closed and redesigned as a minimal facade based on the provider model in [nodejs/node#65840](https://github.com/nodejs/node/pull/65840). The implementation was later split out into a separate repository, [`nodejs/logger`](https://github.com/nodejs/logger), and vendored into Node.js itself in [nodejs/node#68194](https://github.com/nodejs/node/pull/68194).
:::

## Basic Usage and the Structure of Log Events

`node:logger` can only be imported with the `node:` scheme. You can receive the `create()` function as the default import, as in `import create from "node:logger"`, or load each API with named imports, as in `import { create, ConsoleProvider } from "node:logger"`.

First, let's look at a minimal example that outputs logs with the default provider (`ConsoleProvider`).

```js:basic.mjs
import create from "node:logger";

const logger = create({ name: "api" });
logger.info("server started", { port: 3000 });
logger.debug("debug message is filtered by default");
```

To use the `node:logger` module, run it with the `--experimental-logger` flag.

```bash
node --experimental-logger basic.mjs
```

When you run it, the following JSON is written to standard output along with a warning about the experimental feature.

```json
{"attributes":{"port":3000},"bindings":{},"level":{"name":"info","value":30},"message":"server started","name":"api","timestamp":1797646527589}
```

The default minimum level of `ConsoleProvider` is `info`, so the `logger.debug()` call is not output.

When you call `logger.info()`, the logger builds a log event object with a common shape and passes it to the provider. `ConsoleProvider` outputs that object as a JSON string as is. This log event object has the following six properties:

- `timestamp`: milliseconds elapsed since the Unix epoch
- `level`: an object with `name` (the level name) and `value` (a number; larger means more severe)
- `name`: the logger name passed to `create()` (`undefined` if not specified)
- `message`: the log message passed as the first argument
- `bindings`: common attributes attached to the logger and its parent loggers
- `attributes`: the attributes passed as the second argument of that log call

### Flattening the Output Format

If you want attributes expanded at the top level as in Pino, pass `flatten: true` to `ConsoleProvider`. If you also specify `pid: true`, the process ID is included in the output.

```js:flatten.mjs
import create, { ConsoleProvider } from "node:logger";

const provider = new ConsoleProvider({
  flatten: true,
  pid: true,
});

const logger = create(provider, {
  name: "api",
  bindings: { service: "orders" },
});

logger.info("order created", { orderId: "ord-101" });
```

Running `node --experimental-logger flatten.mjs` outputs JSON with the contents of `bindings` and `attributes` expanded at the top level.

```json
{"service":"orders","orderId":"ord-101","level":30,"levelName":"info","message":"order created","name":"api","timestamp":1797646527589,"pid":5751}
```

With `flatten: true`, `attributes` are copied after `bindings`, so if the same key exists in both, `attributes` overrides `bindings`. However, `level`, `levelName`, `message`, `name`, `timestamp`, and `pid` (when `pid: true` is specified) are protected.

### Changing the Log Level Dynamically and Custom Levels

The built-in log levels are defined as `levels` in the `node:logger` module (`import { levels } from "node:logger"`), with values in steps of 10.

- `trace`: 10
- `debug`: 20
- `info`: 30
- `warn`: 40
- `error`: 50
- `fatal`: 60

You can change the minimum level of logs to output by rewriting the provider's `level` property. To use a custom level other than the built-in ones, pass an object with a name and an integer value as the first argument of `logger.log()`.

```js:levels.mjs
import create, { ConsoleProvider } from "node:logger";

const provider = new ConsoleProvider({
  flatten: true,
  level: "info",
});
const logger = create(provider, { name: "api" });

logger.debug("filtered out");

// Changing the minimum level at runtime makes debug logs appear too
provider.level = "debug";
logger.debug("cache hit", { key: "order:101" });

// Output with a custom level
logger.log({ name: "notice", value: 35 }, "config reloaded");
```

Running `node --experimental-logger levels.mjs` outputs the `debug` log after the minimum level change and the log with the custom `notice` level.

```json
{"key":"order:101","level":20,"levelName":"debug","message":"cache hit","name":"api","timestamp":1797646527590}
{"level":35,"levelName":"notice","message":"config reloaded","name":"api","timestamp":1797646527590}
```

### Default Serialization of `Error` and `BigInt`

The default serializer of `ConsoleProvider` can convert objects with circular references, `Error`, and `BigInt` without any special configuration.

```js:serialize.mjs
import create, { ConsoleProvider } from "node:logger";

const logger = create(new ConsoleProvider({ flatten: true }), {
  name: "api",
});

// BigInt is converted to a decimal string
logger.info("order created", { orderId: 101n });

// Circular references are converted to "[Circular]"
const circular = { label: "node" };
circular.self = circular;
logger.info("circular object", { circular });

// Error expands name, message, stack, code, cause, and more
const err = new Error("connection refused", {
  cause: new Error("ECONNREFUSED"),
});
err.code = "DB_CONN_ERR";
logger.error("database error", { err });
```

Running `node --experimental-logger serialize.mjs` serializes each of them as follows (parts of the stack traces are omitted).

```json
{"orderId":"101","level":30,"levelName":"info","message":"order created","name":"api","timestamp":1797649034542}
{"circular":{"label":"node","self":"[Circular]"},"level":30,"levelName":"info","message":"circular object","name":"api","timestamp":1797649034543}
{"err":{"code":"DB_CONN_ERR","message":"connection refused","name":"Error","stack":"Error: connection refused...","cause":{"message":"ECONNREFUSED","name":"Error","stack":"Error: ECONNREFUSED..."}},"level":50,"levelName":"error","message":"database error","name":"api","timestamp":1797649034543}
```

In addition to `JSON.stringify()`-compatible conversion, the default serializer of `ConsoleProvider` automatically converts the following values:

- `BigInt`: converted to a decimal string
- Circular references: converted to the string `"[Circular]"`
- `Error`: expanded into an object containing `name`, `message`, and `stack`, plus `code`, `cause`, `errors`, and any custom properties you added

## Adding Request Context with `child()` and Dynamic `bindings`

In HTTP servers and batch jobs, you often want to automatically include values such as a `requestId` or component name tied to a single request in every log emitted while processing it. `node:logger` handles this by combining two mechanisms:

- `logger.child(bindings[, options])`: creates a child logger that uses the same provider as its parent, with `bindings` added or overridden
- Dynamic `bindings`: if you specify a function as a top-level value of `bindings` or `attributes`, the function is called every time a log is emitted and its return value is stored in the log event (functions inside nested objects are not evaluated)

Combined with [`AsyncLocalStorage`](https://nodejs.org/api/async_context.html#class-asynclocalstorage) from `node:async_hooks`, you can automatically attach request context that spans asynchronous operations to your logs.

```js:child-and-als.mjs
import { AsyncLocalStorage } from "node:async_hooks";
import create, { ConsoleProvider } from "node:logger";

const requestContext = new AsyncLocalStorage();

const rootLogger = create(new ConsoleProvider({ flatten: true }), {
  name: "http",
  bindings: {
    // A function is evaluated each time a log is emitted
    requestId: () => requestContext.getStore()?.requestId,
  },
});

const routerLogger = rootLogger.child({ component: "router" });

async function handleRequest(requestId, path) {
  return requestContext.run({ requestId }, async () => {
    routerLogger.info("request received", { path });
    await Promise.resolve();
    routerLogger.info("request completed", { path, statusCode: 200 });
  });
}

await Promise.all([
  handleRequest("req-001", "/users"),
  handleRequest("req-002", "/orders"),
]);
```

Running `node --experimental-logger child-and-als.mjs` attaches each request's `requestId` and the child logger's `component` to the two requests running concurrently.

```json
{"requestId":"req-001","component":"router","path":"/users","level":30,"levelName":"info","message":"request received","name":"http","timestamp":1797646527640}
{"requestId":"req-002","component":"router","path":"/orders","level":30,"levelName":"info","message":"request received","name":"http","timestamp":1797646527641}
{"requestId":"req-001","component":"router","path":"/users","statusCode":200,"level":30,"levelName":"info","message":"request completed","name":"http","timestamp":1797646527641}
{"requestId":"req-002","component":"router","path":"/orders","statusCode":200,"level":30,"levelName":"info","message":"request completed","name":"http","timestamp":1797646527641}
```

Instead of creating a child logger for every request, you can register a dynamic `bindings` entry that reads from `AsyncLocalStorage` once on the root logger, and it is automatically inherited by all `child()` loggers beneath it.

## Sending Logs to OpenTelemetry with a Custom Provider

As an example of a custom provider, let's implement a setup that writes `node:logger` logs to standard output while also sending them to an OpenTelemetry Collector over OTLP (OpenTelemetry Protocol). The overall data flow looks like this:

html> nodejs-logger-otel-flow

Logs from both `order-repository.mjs`, which plays the role of a library, and `app.mjs`, the application itself, go through the `AggregateProvider` registered as the default provider. From there, they are fanned out both to standard output (JSON) via `ConsoleProvider` and to the OpenTelemetry Collector (Loki and Grafana) over OTLP/HTTP via `OpenTelemetryProvider` and `OTLPLogExporter`.

For the basic concepts of OpenTelemetry and a setup combining Pino with the OpenTelemetry Collector, Loki, and Tempo, see also [Instrumenting Hono Logs with Pino and OpenTelemetry](/blog/instrument-hono-logs-with-opentelemetry).

### Installing the Packages

Install the OpenTelemetry JavaScript Logs SDK and the OTLP/HTTP (JSON) exporter. `@opentelemetry/api@1.10.0` includes the Logs API (`logs` and `SeverityNumber`).

```bash
npm init -y
npm pkg set type=module
npm install \
  @opentelemetry/api@1.10.0 \
  @opentelemetry/sdk-logs@3.1.2 \
  @opentelemetry/exporter-logs-otlp-http@0.302.0 \
  @opentelemetry/resources@3.1.2 \
  @opentelemetry/semantic-conventions@1.45.0
```

### Implementing `OpenTelemetryProvider`

A custom provider is implemented as an object with the following two methods:

- `log(event, context)`: a required method that receives and processes a log event. It runs synchronously within the log call, and any exception propagates directly to the caller
- `isEnabled(level, context)`: an optional method that returns whether to process logs of that level. The log is not passed to the provider only when it returns exactly `false`

Because `log()` runs synchronously, a provider that does asynchronous work such as sending over HTTP must synchronously enqueue or copy the event and return right away.

Following this contract, create `otel-provider.mjs`, which receives `node:logger` events and bridges them to `emit()` in the OpenTelemetry Logs API.

```js:otel-provider.mjs {4-12, 50-59}
import { logs, SeverityNumber } from "@opentelemetry/api";
import { levels } from "node:logger";

function toSeverityNumber(levelValue) {
  if (levelValue >= 60) return SeverityNumber.FATAL;
  if (levelValue >= 50) return SeverityNumber.ERROR;
  if (levelValue >= 40) return SeverityNumber.WARN;
  if (levelValue >= 30) return SeverityNumber.INFO;
  if (levelValue >= 20) return SeverityNumber.DEBUG;
  if (levelValue >= 10) return SeverityNumber.TRACE;
  return SeverityNumber.UNSPECIFIED;
}

function normalizeValue(value) {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
    };
  }
  return value;
}

function normalizeAttributes(bindings, attributes) {
  const merged = {};
  for (const [key, value] of Object.entries(bindings)) {
    if (value !== undefined) merged[key] = normalizeValue(value);
  }
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== undefined) merged[key] = normalizeValue(value);
  }
  return merged;
}

export class OpenTelemetryProvider {
  #minLevelValue;

  constructor(options = {}) {
    const level = options.level ?? "info";
    this.#minLevelValue =
      typeof level === "string" ? (levels[level]?.value ?? 30) : level.value;
  }

  isEnabled(level) {
    return level.value >= this.#minLevelValue;
  }

  log(event) {
    const otelLogger = logs.getLogger(event.name ?? "default");
    otelLogger.emit({
      timestamp: event.timestamp,
      severityNumber: toSeverityNumber(event.level.value),
      severityText: event.level.name.toUpperCase(),
      body: event.message,
      attributes: normalizeAttributes(event.bindings, event.attributes),
    });
  }
}
```

There are three key points in this implementation:

- It maps the numeric levels of `node:logger` (10 to 60) to OpenTelemetry's `SeverityNumber` (`TRACE: 1` to `FATAL: 21`) by range
- It copies `event.bindings` and `event.attributes` into a new object and converts `BigInt` and `Error` into serializable values before passing them to `emit()`
- `otelLogger.emit()` only pushes the record synchronously onto the in-memory queue of the `BatchLogRecordProcessor` described below, and the HTTP request is sent asynchronously, so it follows the provider contract described above: `log()` runs synchronously and asynchronous work is enqueued

Note that this `OpenTelemetryProvider` accepts the minimum level only in its constructor. Unlike `ConsoleProvider`, you cannot change it at runtime by rewriting a `level` property, and passing a nonexistent level name does not throw an error but is treated as `info`.

:::warning
This minimal implementation only handles string messages and top-level `BigInt` and `Error` values. The OpenTelemetry Logs SDK drops attributes containing nested `BigInt`, `Error`, or circular references, and it does not automatically deep-copy objects passed as `body`. For production use cases that deal with these, add recursive conversion using something like a `WeakSet` and a synchronous copy of `event.message`.
:::

### Initializing the Default Provider and the OpenTelemetry SDK

Next, create `otel-setup.mjs` to set up OpenTelemetry's `LoggerProvider` and `node:logger`'s `AggregateProvider`.

```js:otel-setup.mjs {16-25, 37}
import { logs } from "@opentelemetry/api";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from "@opentelemetry/sdk-logs";
import { ATTR_SERVICE_NAME } from "@opentelemetry/semantic-conventions";
import {
  AggregateProvider,
  ConsoleProvider,
  setDefaultProvider,
} from "node:logger";
import { OpenTelemetryProvider } from "./otel-provider.mjs";

const otelLoggerProvider = new LoggerProvider({
  resource: resourceFromAttributes({
    [ATTR_SERVICE_NAME]: process.env.OTEL_SERVICE_NAME ?? "node-logger-demo",
  }),
  processors: [
    new BatchLogRecordProcessor({
      exporter: new OTLPLogExporter(),
    }),
  ],
});

logs.setGlobalLoggerProvider(otelLoggerProvider);

const consoleProvider = new ConsoleProvider({
  flatten: true,
  level: process.env.LOG_LEVEL ?? "info",
});
const otelProvider = new OpenTelemetryProvider({
  level: process.env.LOG_LEVEL ?? "info",
});

setDefaultProvider(new AggregateProvider([consoleProvider, otelProvider]));

export async function shutdownTelemetry() {
  await otelLoggerProvider.shutdown();
}
```

`AggregateProvider` is a built-in provider that delivers the same log event, in order, to the providers passed as an array. Here, bundling `consoleProvider` and `otelProvider` lets a single log call output to both standard output and OpenTelemetry.

That `AggregateProvider` is then registered as the default provider with `setDefaultProvider()`. As a result, loggers created with `create()` without specifying a provider, such as those in `order-repository.mjs` and `app.mjs` described below, automatically use this `AggregateProvider`.

Because no URL is passed directly to `OTLPLogExporter`, logs are sent to the `/v1/logs` endpoint of the `OTEL_EXPORTER_OTLP_ENDPOINT` environment variable (`http://localhost:4318` if unset). Unlike `ConsoleProvider`, the `BatchLogRecordProcessor` is not flushed automatically when the process exits, so the module exports `shutdownTelemetry()` to send all buffered logs. For a graceful shutdown, you need to call `shutdownTelemetry()` from a `try ... finally` block or from `SIGINT` and `SIGTERM` handlers.

### Creating the Library Module and the Application

Create `order-repository.mjs` as a module that does logging. Here, it can call `logger.info()` without being aware of the provider at all.

```js:order-repository.mjs
import create from "node:logger";

// Use only the node:logger facade without specifying a provider
const logger = create({ name: "order-repository" });

export async function findOrder(orderId) {
  logger.info("querying order", { "app.order.id": orderId });
  return { orderId, status: "confirmed" };
}
```

Next, create `app.mjs`, the application itself, which calls this module.

```js:app.mjs
import create from "node:logger";
import { findOrder } from "./order-repository.mjs";
import { shutdownTelemetry } from "./otel-setup.mjs";

const logger = create({
  name: "orders-app",
  bindings: { "deployment.environment.name": "development" },
});

const order = await findOrder("ord-1001");
logger.info("order processed", {
  "app.order.id": order.orderId,
  "app.order.status": order.status,
});
logger.warn("inventory running low", { "app.sku": "SKU-42", "app.stock": 3 });

await shutdownTelemetry();
```

Both `order-repository.mjs` and `app.mjs` call `create()` without specifying a provider, and at the end of processing, `await shutdownTelemetry()` flushes any logs that have not been sent yet.

### Starting the OpenTelemetry Collector and Sending Logs

Start [`grafana/otel-lgtm`](https://github.com/grafana/docker-otel-lgtm), a container for development and testing that bundles the OpenTelemetry Collector, Loki, and Grafana, so that it can receive logs over OTLP/HTTP (port 4318).

```bash
docker run -d --rm \
  --name otel-lgtm \
  -p 3000:3000 \
  -p 4317:4317 \
  -p 4318:4318 \
  grafana/otel-lgtm:0.29.2
```

Then run the application with `--import ./otel-setup.mjs`.

```bash
OTEL_SERVICE_NAME=orders-service \
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \
node --experimental-logger --import ./otel-setup.mjs app.mjs
```

The reason for specifying `--import ./otel-setup.mjs` here is that `setDefaultProvider()` is specified to "not change the provider of loggers that have already been created." If you run `node --experimental-logger app.mjs` without `--import`, the ES Modules loading order causes `order-repository.mjs` to be evaluated before `otel-setup.mjs`. Loading the initialization module first with `--import` ensures the default provider is settled before any dependent module creates a logger.

When you run it with `--import ./otel-setup.mjs`, all three logs from `order-repository` and `orders-app` are written to standard output as flat JSON.

```json
{"app.order.id":"ord-1001","level":30,"levelName":"info","message":"querying order","name":"order-repository","timestamp":1797646655535}
{"deployment.environment.name":"development","app.order.id":"ord-1001","app.order.status":"confirmed","level":30,"levelName":"info","message":"order processed","name":"orders-app","timestamp":1797646655537}
{"deployment.environment.name":"development","app.sku":"SKU-42","app.stock":3,"level":40,"levelName":"warn","message":"inventory running low","name":"orders-app","timestamp":1797646655537}
```

At the same time, `OTLPLogExporter` sends an OTLP JSON payload like the following to `/v1/logs`.

```json
{
  "resourceLogs": [
    {
      "resource": {
        "attributes": [
          { "key": "service.name", "value": { "stringValue": "orders-service" } }
        ]
      },
      "scopeLogs": [
        {
          "scope": { "name": "order-repository" },
          "logRecords": [
            {
              "severityNumber": 9,
              "severityText": "INFO",
              "body": { "stringValue": "querying order" },
              "attributes": [
                { "key": "app.order.id", "value": { "stringValue": "ord-1001" } }
              ]
            }
          ]
        },
        {
          "scope": { "name": "orders-app" },
          "logRecords": [
            {
              "severityNumber": 9,
              "severityText": "INFO",
              "body": { "stringValue": "order processed" },
              "attributes": [
                { "key": "deployment.environment.name", "value": { "stringValue": "development" } },
                { "key": "app.order.id", "value": { "stringValue": "ord-1001" } },
                { "key": "app.order.status", "value": { "stringValue": "confirmed" } }
              ]
            },
            {
              "severityNumber": 13,
              "severityText": "WARN",
              "body": { "stringValue": "inventory running low" },
              "attributes": [
                { "key": "deployment.environment.name", "value": { "stringValue": "development" } },
                { "key": "app.sku", "value": { "stringValue": "SKU-42" } },
                { "key": "app.stock", "value": { "intValue": 3 } }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

### Viewing the Received Logs in Grafana

With `grafana/otel-lgtm` running, you can view the sent logs by opening `http://localhost:3000/explore` in your browser, selecting Loki as the data source, and running `{service_name="orders-service"}`. Here, focus on the list of three logs and the Structured metadata of an expanded log (`scope_name`, `severity_text`, `app_order_id`, and so on).

![Structured logs from node:logger shown in the Loki panel of Grafana Explore](https://images.ctfassets.net/in6v9lxmm5c8/3ISMRGqMn1HwMfZj7RIMyz/b5c6ad87fd138963c00a1ec5fd2062cc/nodejs-structured-logger-1.png)

## Observing Logs and Injecting Context with `diagnostics_channel`

Besides implementing a custom provider, you can also observe logs using `node:diagnostics_channel`. [`node:diagnostics_channel`](https://nodejs.org/api/diagnostics_channel.html) is a lightweight event notification (Pub/Sub) mechanism provided for monitoring tools and instrumentation libraries. In `node:logger`, events are published to a [`TracingChannel`](https://nodejs.org/api/diagnostics_channel.html#class-tracingchannel) (channel name `nodejs:logger:log`) when an enabled log event is passed to the provider.

- `tracing:nodejs:logger:log:start`: fires just before the provider's `log()` is called
- `tracing:nodejs:logger:log:end`: fires after `log()` completes or throws
- `tracing:nodejs:logger:log:error`: fires before `end` when `log()` throws

The `start` listener receives the actual `event` object passed to the provider. When the channel has subscribers, `event.attributes` is always prepared as a new mutable object, so APM agents and instrumentation libraries can inject correlation data such as a `traceId` without changing the application's provider configuration at all.

Here is an example that injects a `traceId` held in `AsyncLocalStorage` from a `start` listener.

```js:diagnostics-channel.mjs
import { AsyncLocalStorage } from "node:async_hooks";
import { tracingChannel } from "node:diagnostics_channel";
import create, { ConsoleProvider } from "node:logger";

const traceStore = new AsyncLocalStorage();

// Inject traceId without changing the application's provider configuration
tracingChannel("nodejs:logger:log").subscribe({
  start(message) {
    const traceId = traceStore.getStore()?.traceId;
    if (traceId) {
      message.event.attributes.traceId = traceId;
    }
  },
});

const provider = new ConsoleProvider({ flatten: true, level: "info" });
const logger = create(provider, { name: "checkout" });

traceStore.run({ traceId: "4bf92f3577b34da6a3ce929d0e0e4736" }, () => {
  logger.debug("disabled level does not reach diagnostics_channel");
  logger.info("payment authorized", { amount: 1500 });
});
```

When you run it, the `info` log is output with the `traceId` injected.

```json
{"amount":1500,"traceId":"4bf92f3577b34da6a3ce929d0e0e4736","level":30,"levelName":"info","message":"payment authorized","name":"checkout","timestamp":1797646527713}
```

:::info
The initial proposal in PR `#65840` used an approach where a `DiagnosticsProvider` was configured explicitly. However, discussion at the Collaborator Summit pointed out that the value of `diagnostics_channel` lies in being usable just by subscribing, without any opt-in configuration on the application side, and it was changed to the current built-in `TracingChannel` approach. Note that `event.bindings` may be shared and frozen across multiple events, so the official documentation recommends a design where, instead of mutating it directly, you replace it with a new object and restore it in `end`.
:::

## Summary

- `node:logger` is an experimental module (`--experimental-logger`, Stability 1.0) added in Node.js v28 nightly that provides a structured logging facade separating loggers, which build log events, from providers, which handle filtering and output
- The built-in providers are limited to three: `ConsoleProvider`, which writes to `stdout` / `stderr`; `EventProvider`, which emits in-process events; and `AggregateProvider`, which delivers to multiple providers. File output and sending to external services are added with custom providers
- `ConsoleProvider` can expand attributes to the top level with `flatten: true`, and its default serializer converts `BigInt`, `Error`, and circular references
- Combining `child()` and dynamic `bindings` with `AsyncLocalStorage` lets you automatically attach request context that spans asynchronous operations to each log
- Because `setDefaultProvider()` does not change the provider of existing loggers, sending logs from dependent modules to OpenTelemetry in an ES Modules environment requires initializing the default provider first with `--import`
- Subscribing to `tracingChannel("nodejs:logger:log")` lets APM tools and instrumentation libraries observe log events and inject attributes without changing the application's provider configuration

## References

- [Logger | Node.js v28.0.0-nightly Documentation](https://nodejs.org/download/nightly/v28.0.0-nightly202612154ad989044d/docs/api/logger.html)
- [nodejs/logger](https://github.com/nodejs/logger)
- [nodejs/node#49296 - Structured log package in node core](https://github.com/nodejs/node/issues/49296)
- [nodejs/node#60468 - lib: added logger api to node core](https://github.com/nodejs/node/pull/60468)
- [nodejs/node#65840 - lib: implement node:logger](https://github.com/nodejs/node/pull/65840)
- [nodejs/node#68194 - deps: add logger module](https://github.com/nodejs/node/pull/68194)
- [nodejs/logger#5 - Complete npm publishing pipeline for releases](https://github.com/nodejs/logger/issues/5)
- [OpenTelemetry Logs](https://opentelemetry.io/docs/concepts/signals/logs/)
- [grafana/docker-otel-lgtm](https://github.com/grafana/docker-otel-lgtm)
