---
id: -rLjwurQyX6X0pdPia8r2
title: "Node.js の実験的な構造化ログ API node:logger でログ出力と OpenTelemetry 送信を試す"
slug: "nodejs-structured-logger"
about: "Node.js v28 nightly に構造化ロギングファサードを提供する実験的モジュール node:logger が追加されました。ログイベントを組み立てるロガーと、フィルタリングや出力先を制御するプロバイダーを分離する設計が特徴です。この記事では node:logger の基本的な使い方、カスタムプロバイダーによる OpenTelemetry へのログ送信、diagnostics_channel によるログの観測までを紹介します。"
createdAt: "2026-12-19T11:13+09:00"
updatedAt: "2026-12-19T11:13+09:00"
tags: ["Node.js", "OpenTelemetry"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/5aYJUSlj6DnTCpDikcTACu/bc0d3161e9a9e8fefcb221c2e0e355d7/sauce-katsudon_15409-768x660.png"
  title: "ソースカツ丼のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "`node:logger` の組み込みプロバイダーである `ConsoleProvider` の出力先として、記事で説明されているものはどれですか？"
      answers:
        - text: "任意のファイルパスや `WritableStream` を `destination` オプションへ直接指定できる"
          correct: false
          explanation: "`ConsoleProvider` にファイルパスや任意の `WritableStream` を直接渡すオプションはありません。"
        - text: "`stdout` または `stderr` に限られ、ファイル出力や外部サービスへの送信はカスタムプロバイダーで拡張する"
          correct: true
          explanation: "`ConsoleProvider` の出力先は `destination` オプションの `stdout`（デフォルト）または `stderr` のみであり、それ以外の送信先はカスタムプロバイダーなどで実現します。"
        - text: "デフォルトで OpenTelemetry Collector の OTLP/HTTP エンドポイントへログを送信できる"
          correct: false
          explanation: "OpenTelemetry への送信機能は組み込まれていません。記事ではカスタムの `OpenTelemetryProvider` を実装して送信しています。"
        - text: "直接は標準出力へ書き出さず、`EventProvider` 経由でのみ出力する"
          correct: false
          explanation: "`ConsoleProvider` は単独で `stdout` または `stderr` へバッチ書き込みを行います。`EventProvider` は別用途の組み込みプロバイダーです。"
    - question: "OpenTelemetry 連携の例で `node --experimental-logger --import ./otel-setup.mjs app.mjs` のように `--import` を付けている理由はどれですか？"
      answers:
        - text: "`setDefaultProvider()` は既存ロガーのプロバイダーを変更しないため、依存モジュールがロガーを作る前にデフォルトプロバイダーを設定する必要があるため"
          correct: true
          explanation: "ES Modules の評価順序により依存モジュールが先にロガーを作ってしまうと、そのロガーはデフォルトの `ConsoleProvider` のままになり OpenTelemetry へ送信されません。`--import` で先に初期化することで防げます。"
        - text: "`--experimental-logger` フラグを有効にすると、通常の `import` 文からローカルファイルを読み込めなくなるため"
          correct: false
          explanation: "通常の `import` 文はそのまま利用できます。`--import` を使うのは初期化タイミングを早めるためです。"
        - text: "`OTLPLogExporter` は `--import` で読み込まれた場合に限り `OTEL_EXPORTER_OTLP_ENDPOINT` を参照するため"
          correct: false
          explanation: "`OTLPLogExporter` の環境変数参照は `--import` の有無に依存しません。"
        - text: "`AggregateProvider` を使用するときは Node.js 起動時のプリロードが必須仕様であるため"
          correct: false
          explanation: "`AggregateProvider` 自体は通常のコードから生成できます。`--import` が必要なのは `setDefaultProvider()` の適用タイミングを揃えるためです。"

published: true
---

!> 2026 年 12 月現在、`node:logger` モジュールは Node.js v28 nightly に追加された実験的機能（Stability: 1.0 - Early development）です。利用するには `--experimental-logger` フラグと `node:` プレフィックス付きのインポートが必要です。API は今後変更される可能性があるため、最新の状況は公式ドキュメントを確認してください。

Node.js の標準 API にはこれまで、本番環境で扱いやすい構造化ログを出力する仕組みがありませんでした。`console.log()` は簡単なデバッグのためのプレーンテキスト出力を前提としており、ログレベルによる絞り込みや、JSON 形式でのフィールド構造化には向いていません。

そのため、アプリケーションでは [Pino](https://getpino.io/) や [Winston](https://github.com/winstonjs/winston) などのサードパーティ製ロギングライブラリを選ぶのが一般的でした。しかし、標準のロギング API がないため、ライブラリやプロジェクトごとにログの出力形式や使い方がばらつきやすいという課題がありました。

この課題に対して Node.js コアに追加されたのが、構造化ロギングファサードを提供する [`node:logger`](https://nodejs.org/download/nightly/v28.0.0-nightly202612154ad989044d/docs/api/logger.html) モジュールです。この記事では、`node:logger` の設計と基本的な使い方から、カスタムプロバイダーを使った OpenTelemetry へのログ送信、`diagnostics_channel` によるログの観測までを試してみます。

## `node:logger` の設計とプロバイダーモデル

`node:logger` は多機能なロギングライブラリではなく、ロギングの入口となるファサードとして設計されています。責務は次の 2 つに分かれます。

- ロガー（`Logger`）：ログメッセージ、レベル、タイムスタンプ、属性をまとめて構造化されたログイベントを組み立て、プロバイダーへ渡す
- プロバイダー：受け取ったログイベントのフィルタリング、シリアライズ、バッファリング、出力先への書き込みや転送を担う

この分離により、ライブラリ側は「どのプロバイダーへ出力されるか」を知らないまま `node:logger` へログを渡し、アプリケーション側が起動時にプロバイダーを選んで出力先や形式をまとめて制御できます。

標準で用意されている組み込みプロバイダーは次の 3 つです。

- `ConsoleProvider`：ログイベントを JSON（またはカスタムシリアライザの戻り値）に変換し、改行区切りで `stdout` または `stderr` へバッチ書き込みする
- `EventProvider`：`EventEmitter` としてプロセス内でイベントを発火し、リスナー側で自由に処理できるようにする
- `AggregateProvider`：登録した複数のプロバイダーへ同じログイベントを順番に配信する

ファイル出力、外部ログ基盤への HTTP 送信、既存ロガーへの転送といった用途は組み込みプロバイダーには含まれておらず、カスタムプロバイダーを実装するか外部プロバイダーを組み合わせて実現します。

:::info
Node.js コアに構造化ログを導入する提案は 2023 年 8 月の [nodejs/node#49296](https://github.com/nodejs/node/issues/49296) にさかのぼります。初期の実装案（[nodejs/node#60468](https://github.com/nodejs/node/pull/60468)）は標準シリアライザ群などを含む大きな構成でしたがクローズされ、[nodejs/node#65840](https://github.com/nodejs/node/pull/65840) でプロバイダーモデルによる最小限のファサードへ再設計されました。その後、実装本体は独立リポジトリの [`nodejs/logger`](https://github.com/nodejs/logger) へ切り出され、[nodejs/node#68194](https://github.com/nodejs/node/pull/68194) で Node.js 本体に vendoring される形で組み込まれています。
:::

## 基本的な使い方とログイベントの構造

`node:logger` は `node:` スキームでのみインポートできます。`import create from "node:logger"` のようにデフォルトインポートで `create()` 関数を受け取れるほか、`import { create, ConsoleProvider } from "node:logger"` のように名前付きインポートでも各 API を読み込めます。

まずはデフォルトのプロバイダー（`ConsoleProvider`）を使ってログを出力する最小例を見てみましょう。

```js:basic.mjs
import create from "node:logger";

const logger = create({ name: "api" });
logger.info("server started", { port: 3000 });
logger.debug("debug message is filtered by default");
```

`node:logger` モジュールを使用するためには `--experimental-logger` フラグを付けて実行する必要があります。

```bash
node --experimental-logger basic.mjs
```

実行すると実験的機能の警告とともに、次の JSON が標準出力へ書き出されます。

```json
{"attributes":{"port":3000},"bindings":{},"level":{"name":"info","value":30},"message":"server started","name":"api","timestamp":1797646527589}
```

`ConsoleProvider` のデフォルトの最小レベルは `info` のため、`logger.debug()` の呼び出しは出力されません。

`logger.info()` を呼び出すと、ロガーが共通の形のログイベントオブジェクトを組み立ててプロバイダーへ渡します。`ConsoleProvider` はそのオブジェクトをそのまま JSON 文字列として出力します。このログイベントオブジェクトは次の 6 つのプロパティを持ちます。

- `timestamp`：Unix エポックからの経過ミリ秒
- `level`：`name`（レベル名）と `value`（数値、大きいほど深刻）を持つオブジェクト
- `name`：`create()` に渡したロガー名（未指定時は `undefined`）
- `message`：第 1 引数に渡したログメッセージ
- `bindings`：ロガーと親ロガーに紐づく共通属性
- `attributes`：そのログ呼び出しで第 2 引数に渡した属性

### 出力形式をフラットにする

Pino のようにトップレベルへ属性を展開したい場合は、`ConsoleProvider` に `flatten: true` を渡します。あわせて `pid: true` を指定するとプロセス ID も出力に含められます。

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

`node --experimental-logger flatten.mjs` で実行すると、`bindings` と `attributes` の中身がトップレベルへ展開された JSON が出力されます。

```json
{"service":"orders","orderId":"ord-101","level":30,"levelName":"info","message":"order created","name":"api","timestamp":1797646527589,"pid":5751}
```

`flatten: true` では `bindings` の後に `attributes` がコピーされるため、同名キーがある場合は `attributes` が `bindings` を上書きします。ただし `level`、`levelName`、`message`、`name`、`timestamp`、および `pid: true` を指定したときの `pid` は保護されます。

### ログレベルの動的変更とカスタムレベル

組み込みのログレベルは `node:logger` モジュールの `levels`（`import { levels } from "node:logger"`）として定義されており、数値は 10 刻みになっています。

- `trace`：10
- `debug`：20
- `info`：30
- `warn`：40
- `error`：50
- `fatal`：60

プロバイダーの `level` プロパティを書き換えると、出力するログの最小レベルを変更できます。また、組み込み以外のカスタムレベルを使いたい場合は、`logger.log()` の第 1 引数に名前と整数値を持つオブジェクトを渡します。

```js:levels.mjs
import create, { ConsoleProvider } from "node:logger";

const provider = new ConsoleProvider({
  flatten: true,
  level: "info",
});
const logger = create(provider, { name: "api" });

logger.debug("filtered out");

// 実行中に最小レベルを変更すると debug も出力される
provider.level = "debug";
logger.debug("cache hit", { key: "order:101" });

// カスタムレベルでの出力
logger.log({ name: "notice", value: 35 }, "config reloaded");
```

`node --experimental-logger levels.mjs` で実行すると、最小レベル変更後の `debug` とカスタムレベル `notice` が出力されます。

```json
{"key":"order:101","level":20,"levelName":"debug","message":"cache hit","name":"api","timestamp":1797646527590}
{"level":35,"levelName":"notice","message":"config reloaded","name":"api","timestamp":1797646527590}
```

### `Error` や `BigInt` のデフォルトシリアライズ

`ConsoleProvider` のデフォルトシリアライザでは、循環参照のあるオブジェクトや `Error`、`BigInt` を特別な設定なしで変換できます。

```js:serialize.mjs
import create, { ConsoleProvider } from "node:logger";

const logger = create(new ConsoleProvider({ flatten: true }), {
  name: "api",
});

// BigInt は 10 進文字列へ変換される
logger.info("order created", { orderId: 101n });

// 循環参照は "[Circular]" へ変換される
const circular = { label: "node" };
circular.self = circular;
logger.info("circular object", { circular });

// Error は name・message・stack・code・cause などを展開する
const err = new Error("connection refused", {
  cause: new Error("ECONNREFUSED"),
});
err.code = "DB_CONN_ERR";
logger.error("database error", { err });
```

`node --experimental-logger serialize.mjs` で実行すると、それぞれ次のようにシリアライズされます（スタックトレースの一部は省略しています）。

```json
{"orderId":"101","level":30,"levelName":"info","message":"order created","name":"api","timestamp":1797649034542}
{"circular":{"label":"node","self":"[Circular]"},"level":30,"levelName":"info","message":"circular object","name":"api","timestamp":1797649034543}
{"err":{"code":"DB_CONN_ERR","message":"connection refused","name":"Error","stack":"Error: connection refused...","cause":{"message":"ECONNREFUSED","name":"Error","stack":"Error: ECONNREFUSED..."}},"level":50,"levelName":"error","message":"database error","name":"api","timestamp":1797649034543}
```

`ConsoleProvider` のデフォルトシリアライザは `JSON.stringify()` 互換の変換に加え、次の値を自動で変換します。

- `BigInt`：10 進数の文字列へ変換する
- 循環参照：`"[Circular]"` という文字列へ変換する
- `Error`：`name`・`message`・`stack` に加え、`code`・`cause`・`errors`・独自に追加したプロパティを含むオブジェクトへ展開する

## `child()` と動的 `bindings` でリクエストコンテキストを付与する

HTTP サーバーやバッチ処理では、1 つのリクエストに紐づく `requestId` やコンポーネント名を、その処理中のすべてのログへ自動で含めたい場面があります。`node:logger` では次の 2 つの仕組みを組み合わせて対応します。

- `logger.child(bindings[, options])`：親ロガーと同じプロバイダーを使いながら、`bindings` を追加・上書きした子ロガーを作成する
- 動的 `bindings`：`bindings` または `attributes` のトップレベルの値として関数を指定すると、ログが発行されるたびにその関数が呼び出され、戻り値がログイベントへ格納される（ネストしたオブジェクト内の関数は評価されない）

`node:async_hooks` の [`AsyncLocalStorage`](https://nodejs.org/api/async_context.html#class-asynclocalstorage) と組み合わせると、非同期処理をまたぐリクエストコンテキストをログへ自動で付与できます。

```js:child-and-als.mjs
import { AsyncLocalStorage } from "node:async_hooks";
import create, { ConsoleProvider } from "node:logger";

const requestContext = new AsyncLocalStorage();

const rootLogger = create(new ConsoleProvider({ flatten: true }), {
  name: "http",
  bindings: {
    // 関数を指定するとログ発行ごとに評価される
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

`node --experimental-logger child-and-als.mjs` で実行すると、並行して動く 2 つのリクエストにそれぞれの `requestId` と子ロガーの `component` が付与されます。

```json
{"requestId":"req-001","component":"router","path":"/users","level":30,"levelName":"info","message":"request received","name":"http","timestamp":1797646527640}
{"requestId":"req-002","component":"router","path":"/orders","level":30,"levelName":"info","message":"request received","name":"http","timestamp":1797646527641}
{"requestId":"req-001","component":"router","path":"/users","statusCode":200,"level":30,"levelName":"info","message":"request completed","name":"http","timestamp":1797646527641}
{"requestId":"req-002","component":"router","path":"/orders","statusCode":200,"level":30,"levelName":"info","message":"request completed","name":"http","timestamp":1797646527641}
```

リクエストごとに子ロガーを毎回生成しなくても、ルートロガーに `AsyncLocalStorage` を参照する動的 `bindings` を 1 度登録しておけば、配下のすべての `child()` ロガーへ自動的に引き継がれます。

## カスタムプロバイダーで OpenTelemetry へログを送信する

カスタムプロバイダーの例として、`node:logger` のログを標準出力へ出しつつ、同時に OTLP（OpenTelemetry Protocol）で OpenTelemetry Collector へ送信する構成を実装してみましょう。全体のデータフローは次のようになります。

html> nodejs-logger-otel-flow

ライブラリ想定の `order-repository.mjs` とアプリケーション本体の `app.mjs` のどちらから出力されたログも、デフォルトプロバイダーとして登録した `AggregateProvider` を経由します。そこから `ConsoleProvider` による標準出力（JSON）と、`OpenTelemetryProvider`・`OTLPLogExporter` による OpenTelemetry Collector（Loki・Grafana）への OTLP/HTTP 送信の両方へ振り分けられます。

OpenTelemetry の基本概念や、Pino と OpenTelemetry Collector・Loki・Tempo を組み合わせた構成については、[Hono のログを Pino と OpenTelemetry で計装する](/blog/instrument-hono-logs-with-opentelemetry)も参照してください。

### パッケージをインストールする

OpenTelemetry JavaScript の Logs SDK と OTLP/HTTP（JSON）エクスポーターをインストールします。`@opentelemetry/api@1.10.0` には Logs API（`logs`・`SeverityNumber`）が含まれています。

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

### `OpenTelemetryProvider` を実装する

カスタムプロバイダーは、次の 2 つのメソッドを持つオブジェクトとして実装します。

- `log(event, context)`：ログイベントを受け取って処理する必須のメソッド。ログ呼び出しの中で同期的に実行され、例外は呼び出し元へそのまま伝わる
- `isEnabled(level, context)`：そのレベルのログを処理するかを返す省略可能なメソッド。厳密に `false` を返した場合のみ、そのログはプロバイダーへ渡されない

`log()` は同期的に実行されるため、HTTP 送信のような非同期処理を行うプロバイダーは、イベントを同期的にキューへ積むかコピーしてからすぐに処理を戻す必要があります。

この仕様に沿って、`node:logger` のイベントを受け取り、OpenTelemetry Logs API の `emit()` へ橋渡しする `otel-provider.mjs` を作成します。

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

ここでの実装ポイントは次の 3 つです。

- `node:logger` の数値レベル（10〜60）を、OpenTelemetry の `SeverityNumber`（`TRACE: 1`〜`FATAL: 21`）へ範囲で変換している
- `event.bindings` と `event.attributes` を新しいオブジェクトへコピーし、`BigInt` や `Error` をシリアライズ可能な値へ変換してから `emit()` へ渡している
- `otelLogger.emit()` は後述の `BatchLogRecordProcessor` のメモリキューへ同期的に積むだけで、HTTP 送信は非同期で行われるため、前述した「`log()` は同期的に実行し、非同期処理はキューへ積む」というプロバイダーの仕様に沿っている

なお、この `OpenTelemetryProvider` は最小レベルをコンストラクタでのみ受け取ります。`ConsoleProvider` のように `level` プロパティを書き換えて実行中に変更することはできず、存在しないレベル名を渡した場合もエラーにならず `info` として扱われる点に注意してください。

:::warning
この最小実装では、文字列メッセージとトップレベルの `BigInt`・`Error` のみを対象としています。OpenTelemetry Logs SDK はネストした `BigInt`・`Error`・循環参照を含む属性を破棄し、`body` に渡したオブジェクトも自動ではディープコピーしません。これらを扱う本番用途では、`WeakSet` などを用いた再帰的な変換と `event.message` の同期コピーを追加してください。
:::

### デフォルトプロバイダーと OpenTelemetry SDK を初期化する

続いて `otel-setup.mjs` を作成し、OpenTelemetry の `LoggerProvider` と `node:logger` の `AggregateProvider` をセットアップします。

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

`AggregateProvider` は、配列で渡した複数のプロバイダーへ同じログイベントを順番に配信する組み込みプロバイダーです。ここでは `consoleProvider` と `otelProvider` を束ねることで、1 回のログ呼び出しから標準出力と OpenTelemetry 送信の両方へ出力しています。

さらに `setDefaultProvider()` でその `AggregateProvider` をデフォルトプロバイダーとして登録しています。これにより、後述する `order-repository.mjs` や `app.mjs` のようにプロバイダーを指定せずに `create()` で作成したロガーも、自動的にこの `AggregateProvider` を使用するようになります。

`OTLPLogExporter` に URL を直接渡していないため、環境変数 `OTEL_EXPORTER_OTLP_ENDPOINT`（未指定時は `http://localhost:4318`）の `/v1/logs` エンドポイントへ送信されます。`ConsoleProvider` と異なり `BatchLogRecordProcessor` はプロセス終了時に自動フラッシュされないため、バッファ内のログを送り切るための `shutdownTelemetry()` をエクスポートしています。Graceful Shutdown のためには、`try ... finally` や `SIGINT`・`SIGTERM` ハンドラから `shutdownTelemetry()` を呼び出す必要があります。

### ライブラリ側モジュールとアプリケーションを作成する

ロギングを行うモジュールとして `order-repository.mjs` を作成します。ここではプロバイダーのことをまったく意識せずに `logger.info()` を呼び出せています。

```js:order-repository.mjs
import create from "node:logger";

// プロバイダーを指定せず、node:logger のファサードだけを使う
const logger = create({ name: "order-repository" });

export async function findOrder(orderId) {
  logger.info("querying order", { "app.order.id": orderId });
  return { orderId, status: "confirmed" };
}
```

次に、これを呼び出すアプリケーション本体 `app.mjs` を作成します。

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

`order-repository.mjs` と `app.mjs` のどちらもプロバイダーを明示せず `create()` を呼び出しており、処理の最後に `await shutdownTelemetry()` で未送信のログをフラッシュしています。

### OpenTelemetry Collector を起動してログを送信する

OpenTelemetry Collector・Loki・Grafana がまとまった開発・検証用コンテナ [`grafana/otel-lgtm`](https://github.com/grafana/docker-otel-lgtm) を起動して、OTLP/HTTP（4318 番ポート）でログを受け取れる状態にします。

```bash
docker run -d --rm \
  --name otel-lgtm \
  -p 3000:3000 \
  -p 4317:4317 \
  -p 4318:4318 \
  grafana/otel-lgtm:0.29.2
```

続いて、アプリケーションを `--import ./otel-setup.mjs` 付きで実行します。

```bash
OTEL_SERVICE_NAME=orders-service \
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \
node --experimental-logger --import ./otel-setup.mjs app.mjs
```

ここで `--import ./otel-setup.mjs` を指定している理由は、`setDefaultProvider()` が「すでに作成されたロガーのプロバイダーを変更しない」仕様だからです。`--import` を付けずに `node --experimental-logger app.mjs` を実行すると、ES Modules の読み込み順序により `order-repository.mjs` が `otel-setup.mjs` より先に評価されてしまいます。`--import` で先に初期化モジュールを読み込むことで、すべての依存モジュールがロガーを作る前にデフォルトプロバイダーを確定できます。

`--import ./otel-setup.mjs` 付きで実行すると、標準出力には `order-repository` と `orders-app` の 3 件がすべてフラットな JSON で出力されます。

```json
{"app.order.id":"ord-1001","level":30,"levelName":"info","message":"querying order","name":"order-repository","timestamp":1797646655535}
{"deployment.environment.name":"development","app.order.id":"ord-1001","app.order.status":"confirmed","level":30,"levelName":"info","message":"order processed","name":"orders-app","timestamp":1797646655537}
{"deployment.environment.name":"development","app.sku":"SKU-42","app.stock":3,"level":40,"levelName":"warn","message":"inventory running low","name":"orders-app","timestamp":1797646655537}
```

同時に、`OTLPLogExporter` から `/v1/logs` へ次のような OTLP JSON ペイロードが送信されます。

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

### Grafana で受信したログを確認する

`grafana/otel-lgtm` を起動した状態で送信したログは、ブラウザで `http://localhost:3000/explore` を開き、データソースに Loki を選択して `{service_name="orders-service"}` を実行すると確認できます。ここでは 3 件のログ一覧と、展開したログの Structured metadata（`scope_name`、`severity_text`、`app_order_id` など）に注目します。

![Grafana Explore の Loki パネルに表示された node:logger の構造化ログ](https://images.ctfassets.net/in6v9lxmm5c8/3ISMRGqMn1HwMfZj7RIMyz/b5c6ad87fd138963c00a1ec5fd2062cc/nodejs-structured-logger-1.png)

## `diagnostics_channel` によるログの観測とコンテキスト注入

カスタムプロバイダーを実装する方法のほかに、`node:diagnostics_channel` を使ってログを観測する方法もあります。[`node:diagnostics_channel`](https://nodejs.org/api/diagnostics_channel.html) は、監視ツールや計装ライブラリ向けに提供されている軽量なイベント通知（Pub/Sub）の仕組みです。`node:logger` では、有効なログイベントがプロバイダーへ渡されるタイミングで [`TracingChannel`](https://nodejs.org/api/diagnostics_channel.html#class-tracingchannel)（チャネル名 `nodejs:logger:log`）へイベントが発行されます。

- `tracing:nodejs:logger:log:start`：プロバイダーの `log()` 呼び出し直前に発火
- `tracing:nodejs:logger:log:end`：`log()` の完了または例外送出後に発火
- `tracing:nodejs:logger:log:error`：`log()` が例外を投げたときに `end` より前に発火

`start` リスナーにはプロバイダーへ実際に渡される `event` オブジェクトが届きます。チャネルに購読者が存在する場合、`event.attributes` は常に変更可能な新しいオブジェクトとして用意されるため、APM エージェントや計装ライブラリはアプリケーション側のプロバイダー設定を一切変更せずに `traceId` などの相関情報を注入できます。

`AsyncLocalStorage` に保持した `traceId` を `start` リスナーで注入する例を示します。

```js:diagnostics-channel.mjs
import { AsyncLocalStorage } from "node:async_hooks";
import { tracingChannel } from "node:diagnostics_channel";
import create, { ConsoleProvider } from "node:logger";

const traceStore = new AsyncLocalStorage();

// アプリケーション側のプロバイダー設定を変えずに traceId を注入する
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

実行すると、`info` ログに `traceId` が注入された状態で出力されます。

```json
{"amount":1500,"traceId":"4bf92f3577b34da6a3ce929d0e0e4736","level":30,"levelName":"info","message":"payment authorized","name":"checkout","timestamp":1797646527713}
```

:::info
PR `#65840` の初期案では `DiagnosticsProvider` を明示的に設定する方式が提案されていました。しかし Collaborator Summit での議論で、`diagnostics_channel` はアプリケーション側のオプトイン設定なしに購読だけで使えることに価値があるという指摘があり、現在の組み込み `TracingChannel` 方式へ変更されました。なお、`event.bindings` は複数イベント間で共有・freeze されている場合があるため、書き換える際は直接変更せず新しいオブジェクトで差し替えて `end` で復元する設計が公式ドキュメントで推奨されています。
:::

## まとめ

- `node:logger` は Node.js v28 nightly に追加された実験的モジュール（`--experimental-logger`、Stability 1.0）であり、ログイベントを組み立てるロガーと、フィルタリングや出力を担うプロバイダーを分離する構造化ロギングファサードを提供する
- 組み込みプロバイダーは `stdout` / `stderr` へ出力する `ConsoleProvider`、プロセス内イベントを発火する `EventProvider`、複数プロバイダーへ配信する `AggregateProvider` の 3 つに絞られており、ファイル出力や外部サービス送信はカスタムプロバイダーで拡張する
- `ConsoleProvider` は `flatten: true` でトップレベルへ属性を展開でき、デフォルトシリアライザが `BigInt`、`Error`、循環参照を変換する
- `child()` と動的 `bindings` に `AsyncLocalStorage` を組み合わせることで、非同期処理をまたぐリクエストコンテキストを各ログへ自動付与できる
- `setDefaultProvider()` は既存のロガーのプロバイダーを変更しないため、ES Modules 環境で依存モジュールのログまでまとめて OpenTelemetry へ送信するには `--import` で先にデフォルトプロバイダーを初期化する必要がある
- `tracingChannel("nodejs:logger:log")` を購読すると、アプリケーション側のプロバイダー設定を変えずに APM や計装ライブラリからログイベントの観測と属性注入を行える

## 参考

- [Logger | Node.js v28.0.0-nightly Documentation](https://nodejs.org/download/nightly/v28.0.0-nightly202612154ad989044d/docs/api/logger.html)
- [nodejs/logger](https://github.com/nodejs/logger)
- [nodejs/node#49296 - Structured log package in node core](https://github.com/nodejs/node/issues/49296)
- [nodejs/node#60468 - lib: added logger api to node core](https://github.com/nodejs/node/pull/60468)
- [nodejs/node#65840 - lib: implement node:logger](https://github.com/nodejs/node/pull/65840)
- [nodejs/node#68194 - deps: add logger module](https://github.com/nodejs/node/pull/68194)
- [nodejs/logger#5 - Complete npm publishing pipeline for releases](https://github.com/nodejs/logger/issues/5)
- [OpenTelemetry Logs](https://opentelemetry.io/docs/concepts/signals/logs/)
- [grafana/docker-otel-lgtm](https://github.com/grafana/docker-otel-lgtm)
