---
id: 3Y2tQOsGmp9akXIFvqicn
title: "Rust 製 Web フレームワーク Laravel Rust を試してみた"
slug: "try-laravel-rust"
about: "Laravel Rust は、Axum と Tokio 上に Laravel の規約とコンパイル時チェックを統合した公式の Rust 製 Web フレームワークです。この記事では、タスク管理の CRUD を実装して試してみた様子を紹介します。"
createdAt: "2026-12-02T17:03+09:00"
updatedAt: "2026-12-02T17:03+09:00"
tags: ["Rust", "Laravel"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/6G3n5IVcOwZxMerD5oV4Np/0e4050f42eef64cbcc42706378a7b127/kanikama_16495-768x591.png"
  title: "カニカマのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "Laravel Rust で `#[laravel::input]` を付けた入力構造体に `#[validate(anyone)]` などの認可ルールを書かずに `Valid<T>` で受け取った場合、どうなりますか？"
      answers:
        - text: "実行時に 403 Forbidden が返る"
          correct: false
          explanation: "Laravel Rust では認可ルールの書き忘れを実行時エラーではなく、ビルド段階で防ぐ設計になっています。"
        - text: "`ValidatesRequest` 未実装のコンパイルエラーになり、ビルドが通らない"
          correct: true
          explanation: "記事で確認したとおり、誰が送信できる入力か宣言しないと `ValidatesRequest` が実装されず、`doesn't say who may submit it` というコンパイルエラーになります。"
        - text: "認証済みユーザーのみ許可するデフォルト設定が自動適用される"
          correct: false
          explanation: "暗黙のデフォルト認可は適用されず、`anyone` や `authenticated`、カスタム `authorize` を明示する必要があります。"
        - text: "認可チェックがスキップされ、誰でも送信できる状態になる"
          correct: false
          explanation: "誰でも送信を許可したい場合でも、`#[validate(anyone)]` を明示的に記述しなければコンパイルが通りません。"
    - question: "`#[laravel::input(fills = Task)]` を付けた構造体と `create!(Task { ..input })` を組み合わせる目的として、正しいものはどれですか？"
      answers:
        - text: "入力構造体に宣言したフィールドだけをモデルへ書き込み、リクエストに混ざった余分なフィールドを無視するため"
          correct: true
          explanation: "`fills = Task` により書き込み可能なカラムが型レベルで制限されるため、PHP 版の `$fillable` や `$guarded` の設定漏れによるマスアサインメントを防げます。"
        - text: "リクエストボディを JSON 形式に自動変換し、Inertia.js の props としてクライアントへ返却するため"
          correct: false
          explanation: "Inertia.js へ props を渡すのは `inertia::render` と `props!` マクロの役割であり、`fills = Task` はモデルへの書き込みフィールドを制限します。"
        - text: "モデルに定義されたすべてのカラムをリクエストから一括で上書きできるようにするため"
          correct: false
          explanation: "逆に、入力構造体に明示的に宣言されたフィールド以外の書き込みを防ぐ仕組みです。"
        - text: "リレーションを遅延読み込み（Lazy Loading）で自動取得できるようにするため"
          correct: false
          explanation: "Laravel Rust では N+1 クエリを防ぐために暗黙の遅延読み込みを行わず、`with` による事前読み込みを必須としています。"

published: true
---

Rust で Web アプリケーションを構築する場合、これまでは Axum や Actix Web といった HTTP フレームワークをベースに ORM やルーティングを個別のクレートから選んで組み合わせるのが一般的でした。PHP の Laravel のように最初から一式が揃っていて規約に沿って書けるフルスタックな選択肢は限られていたのです。

2026 年 12 月 1 日、Laravel チームから Rust 製の公式フルスタック Web フレームワークである [Laravel Rust](https://laravel.com/blog/introducing-laravel-for-rust) のパブリックベータが公開されました。PHP 版の単純な移植ではなく、Axum と Tokio を土台に Laravel の規約と Rust のコンパイル時チェックを統合した設計になっています。

この記事では Laravel Rust を使ったタスク管理 CRUD を実際に動かして確かめます。

!> Laravel Rust は 2026 年 12 月 2 日時点でパブリックベータ（`0.1.x`）です。1.0 リリース前に API や設定形式へ破壊的変更が入る可能性があります。

## Laravel Rust とは

Laravel Rust はルーティングやミドルウェア、ORM といった Laravel のフルスタックの理念を標準で備えた Rust 製フルスタックフレームワークです。

土台には HTTP レイヤーの Axum と非同期ランタイムの Tokio が採用されており、HTTP ハンドラ、DB クエリ、Redis、キュー、S3、WebSockets まで非同期で動作します。ローカルディスク I/O のようなブロッキング処理は Tokio のブロッキングスレッドプールへ退避されるため、1 つの遅い処理が他のリクエストを止めにくい構造です。

:::info
開発者の Taylor Otwell 氏は[コミュニティ宛の書簡](https://laravel.com/blog/a-letter-to-the-laravel-community)で、AI コーディングエージェントが大量のコードを書く時代では「人間が手書きしやすい動的言語の書きやすさ」以上に、厳格なコンパイラによる検証、強いガードレール、一貫した規約が重要になるという問題意識を挙げています。また、Laravel PHP もメンテナンスモードには入らず並行して開発を継続すると明言しています。
:::

PHP 版 Laravel と比較して、実行時チェックや規約に頼っていた領域がコンパイル時チェックへ移行している点が大きな特徴です。

- ルート URL 生成: `route!(tasks::update, &task)` や `redirect!(index)` のようにハンドラ関数からマクロで URL を生成し、ルート変更時のパス不整合をコンパイル時に検出する
- 入力バリデーションと認可: `#[laravel::input]` を付けた構造体では認可ルールの宣言が必須で、未指定のままではビルドが通らない。`fills = Model` で許可カラムを型レベルで限定するため、PHP 版の `$fillable` や `$guarded` の設定漏れによるマスアサインメントが起きない
- モデルと N+1 クエリ防止: カラム名・演算子・値の型をコンパイル時に検証し、リレーションの暗黙の遅延読み込みを行わず `with` での事前読み込みを必須とする
- マイグレーションのバイナリ同梱: `database/migrations/` の Rust ファイルが実行バイナリに組み込まれるため、本番サーバーへソースコードを配置せずにマイグレーションを実行できる

:::note
Laravel Cloud 上での[公式ベンチマーク](https://laravel.com/blog/laravel-rust-benchmark)では、エラーなしで捌けた最大スループットが Laravel Rust で 1,774 RPS、Laravel PHP で 97 RPS（約 18 倍）と報告されています。50 RPS の定常負荷時（5 分間計測）における最大 CPU 使用率も 4.2% と 52.4% の差が出ています。一方、トレードオフとしてクラウド上のコールドビルド時間の中央値は Laravel Rust が 3 分 1 秒（PHP 版は 27 秒）と長めです。ローカル開発のインクリメンタルビルドは、小規模な検証アプリに 1 エンドポイントを追加する変更で M4 Pro 環境の中央値 1.1 秒と報告されています（規模が大きいアプリでは長くなる旨も注記されています）。
:::

## プロジェクトの作成と起動

ここからは実際にプロジェクトを作成して動かします。前提として Rust 1.99 以降、Node.js、Git が必要です。

### Laravel CLI のインストール

まずは新しい Laravel CLI をインストールします。[公式のインストールガイド](https://laravel.com/rust/docs/installation)に従い、macOS / Linux では以下のコマンドを実行します。

```bash
curl -fsSL https://laravel.com/install.sh | sh
```

Windows（PowerShell）の場合は以下を実行します。

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://laravel.com/install.ps1 | iex"
```

バイナリは `~/.laravel/bin/laravel` に配置されます。新しいターミナルを開いて `laravel --version` を実行してインストールが成功していることを確認してください。

```bash
laravel --version
Laravel CLI 0.3.0
```

### アプリケーションの生成

`laravel new` に `--rust` オプションを付けてプロジェクトを作成します。オプションを省略すると、PHP と Rust のどちらを使うか対話形式で尋ねられます。

```bash
laravel new task-app --rust
cd task-app
```

このコマンドはひな形のダウンロード、`.env` の作成と `APP_KEY` の自動生成、`npm install`、初回の Rust ビルドまでをまとめて実行します。

### SQLite への切り替えと初期マイグレーション

新規作成されたプロジェクトのデフォルトのデータベースは PostgreSQL です。手元で追加の DB サーバーを立てずに検証するため、今回は SQLite に切り替えます。

まず、`Cargo.toml` の `laravel-rust` の features にある `database-postgres` を `database-sqlite` に変更します。

```toml:Cargo.toml {13}
[package]
name = "task-app"
version = "0.1.0"
edition = "2024"
rust-version = "1.99"
publish = false

# Keep `app` as the library name when renaming the package.
[lib]
name = "app"

[dependencies]
laravel-rust = { version = "0.1", features = ["database-sqlite", "redis", "sqs"] }
mimalloc = "0.1"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
thiserror = "2"
tokio = { version = "1", features = ["fs", "io-util", "macros"] }
tracing = "0.1"

# Line tables keep panic and backtrace locations while making builds faster and binaries smaller.
[profile.dev]
debug = "line-tables-only"

[profile.dev.package."*"]
debug = false
```

`[lib]` セクションの `name = "app"` はプロジェクト名を変えても維持する規約になっており、テストコードからアプリケーション内部を参照する際は `app::*` を使います。また、標準のメモリアロケータの代わりに `mimalloc` が組み込まれており、末尾の `[profile.dev]` ではビルド時間とバイナリサイズを抑える設定が入っています。

続いて、`.env` 内にある `DB_CONNECTION` と `DATABASE_URL` の 2 行を SQLite 用に書き換えます。

```dotenv:.env {1-2}
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

末尾の `?mode=rwc` を付けておくと、初回接続時に SQLite ファイルが自動で作成されます。設定を保存したら初期マイグレーションを実行します。

```bash
laravel migrate
```

以下の出力が表示され、`users`・`sessions`・`cache`・`jobs` などの初期テーブルが作成されます。

```text
Migrating `0001_01_01_000000_create_users_table`...
Migrating `0001_01_01_000001_create_cache_table`...
Migrating `0001_01_01_000002_create_jobs_table`...
3 migrations ran.
```

### 開発サーバーの起動確認

`laravel dev` を実行すると、Rust の HTTP サーバー、キューワーカー、フロントエンドの [Vite+](/blog/try-vite-plus)（`vp dev`）が同時に立ち上がります。

```bash
laravel dev
```

起動後、`http://127.0.0.1:8000` にアクセスすると Laravel Rust の Welcome ページが表示されます。Rust コードや `.env` を編集すると `nodemon` 経由で自動リビルドとサーバー再起動が走り、ブラウザ側も `laravel:restarted` イベントを受けて自動で最新状態へリロードされます。

## 生成されたディレクトリ構成

生成直後の主なディレクトリとファイルは次の構成になっています。

```text
task-app/
├── .agents/skills/          # AI コーディングエージェント向けスキル
├── .cargo/config.toml       # 共有ビルドディレクトリの設定
├── AGENTS.md
├── CLAUDE.md
├── Cargo.toml
├── build.rs                 # マイグレーション変更検知用のビルドスクリプト
├── database/
│   ├── migrations/          # Rust で記述されたマイグレーション
│   └── seeders/
├── resources/
│   ├── css/app.css          # Tailwind CSS v4 エントリーポイント
│   ├── js/
│   │   ├── app.tsx          # Inertia.js v3 クライアント初期化
│   │   └── pages/           # Inertia ページコンポーネント（React + TypeScript）
│   └── views/app.html       # MiniJinja ルート HTML テンプレート
├── src/
│   ├── app.rs               # ルーティング・認証・ミドルウェアの登録
│   ├── config/              # 設定構造体
│   ├── console/             # コンソールコマンド
│   ├── http/
│   │   ├── handlers/        # PHP 版の Controller に相当するハンドラ
│   │   └── middleware/
│   ├── models/              # モデル・ファクトリ・ポリシー
│   ├── routes/              # web.rs / api.rs / channels.rs
│   └── testing.rs           # テスト用アプリ設定（refresh_database など）
├── tests/                   # 機能テスト（#[laravel::test]）
├── package.json
└── vite.config.ts
```

PHP 版 Laravel を触ったことがあるなら、`database/migrations/`、`resources/js/pages/`、`src/routes/web.rs`、`src/models/` といったディレクトリ構成が何を意味するかはすぐに理解できるでしょう。

## タスク管理機能を作ってみる

ここからはタスクの一覧表示・新規作成・完了状態の切り替え・削除ができる最小の CRUD 機能を段階的に実装します。

### 1. マイグレーションを作成する

まず `laravel make:migration` で `tasks` テーブル用のマイグレーションファイルを生成します。

```bash
laravel make:migration create_tasks_table
```

`database/migrations/<タイムスタンプ>_create_tasks_table.rs` が生成され、テーブル名 `"tasks"` と `id`・`timestamps` があらかじめ書き込まれた状態になります。ここに `title` と `completed` カラムを追加します。

```rust:database/migrations/2026_12_02_075418_create_tasks_table.rs {7-8}
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("tasks", |table| {
            table.id();
            table.string("title");
            table.boolean("completed").default(false);
            table.timestamps();
        })
        .await
}
```

PHP 版のマイグレーションと異なり、Laravel Rust のマイグレーションはフォワードオンリー設計で `down` 関数やロールバックコマンドがありません。スキーマ変更を取り消す場合は新しいマイグレーションを追加し、ローカル開発中の作り直しには `laravel migrate:fresh` を使います。また引数に `&mut AnyTransaction<'_>` を受け取ることで、SQLite や PostgreSQL ではトランザクション内で実行されます。

:::info
[公式のマイグレーションドキュメント](https://laravel.com/rust/docs/migrations)では、フォワードオンリー設計を採用する理由として「本番環境でスキーマ変更をロールバックすると、テーブルやカラムの削除に伴って本番データを失うリスクが高いこと」を挙げています。そのため、適用済みの変更を取り消したい場合も、過去のマイグレーションを巻き戻すのではなく、変更を打ち消す新しいマイグレーションを追加して前へ進める運用を前提としています。
:::

### 2. モデルとファクトリを定義する

次に `src/models/task.rs` を作成し、`Task` モデルとテストデータ生成用の `TaskFactory` を定義します。

```rust:src/models/task.rs
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

#[model]
pub struct Task {
    pub id: i64,
    pub title: String,
    #[default]
    pub completed: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[factory(Task)]
pub struct TaskFactory;

impl TaskFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Task> {
        create!(Task {
            title: fake.sentence(),
        })
    }

    pub fn completed(self) -> Self {
        self.state(|task, _| task.completed(true))
    }
}
```

この定義で押さえておきたい仕組みは次のとおりです。

- `#[model]` マクロが `Clone`、`Debug`、`Serialize` と型付きカラム定数（`Task::id` や `Task::completed` など）を自動生成する
- `#[default]` を付けた `completed` フィールドは、DB 側のデフォルト値を使うため `create!(Task { title: ... })` の呼び出し時に省略できる
- Rust では 1 ファイル 1 クラスの制約がないため、モデル・ポリシー・ファクトリを同じ `src/models/task.rs` にまとめて置く規約になっている

作成したモデルを他のモジュールから `crate::models::Task` として参照できるよう、`src/models/mod.rs` から再エクスポートします。

```rust:src/models/mod.rs {1,4}
mod task;
mod user;

pub use task::{Task, TaskFactory};
pub use user::{User, UserFactory};
```

### 3. 型付きバリデーションとハンドラを実装する

続いて、リクエストを受け取って処理するハンドラを `src/http/handlers/tasks.rs` に作成します。Laravel Rust では PHP 版の Controller に相当する処理を `src/http/handlers/` 配下の非同期関数として書きます。

```rust:src/http/handlers/tasks.rs {7-12,20-24,26-33}
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::Task;

#[laravel::input(fills = Task)]
#[validate(anyone)]
pub struct StoreTask {
    #[validate(required, max_length(120))]
    pub title: String,
}

pub async fn index() -> laravel::Result<Page> {
    let tasks = Task::query().order_by(Task::id.desc()).get().await?;

    Ok(inertia::render("Tasks/Index", props! { tasks }))
}

pub async fn store(Valid(input): Valid<StoreTask>) -> laravel::Result<Redirect> {
    create!(Task { ..input }).await?;

    Ok(redirect!(index))
}

pub async fn update(mut task: Task) -> laravel::Result<Redirect> {
    update!(task {
        completed: !task.completed,
    })
    .await?;

    Ok(redirect!(index))
}

pub async fn destroy(task: Task) -> laravel::Result<Redirect> {
    task.delete().await?;

    Ok(redirect!(index))
}
```

ここが Laravel Rust の書き心地を最も実感できる部分です。各箇所の役割を整理します。

- `#[laravel::input(fills = Task)]` と `StoreTask`: PHP 版の `FormRequest` に相当する。`Valid(input): Valid<StoreTask>` をハンドラの末尾引数に置くと、リクエストボディのパース、認可チェック、バリデーションがハンドラ実行前に自動で行われる。また `fills = Task` を指定しているため、`create!(Task { ..input })` は `StoreTask` に宣言された `title` だけを書き込み、リクエストに余分なフィールドが混ざっていても無視される
- `Task::query().order_by(Task::id.desc())`: カラム名を文字列ではなく型付き定数 `Task::id` で指定する。存在しないカラム名を書くとコンパイルエラーになる
- `mut task: Task` / `task: Task`: PHP 版と同じルートモデルバインディングで、URL の `{task}` から対象レコードを自動取得し、存在しなければ 404 を返す
- `redirect!(index)`: ルートパスを文字列で書かず、ハンドラ関数 `index` を直接参照してリダイレクト先を生成する

:::warning
このサンプルでは `StoreTask` に `#[validate(anyone)]` を指定し、`update` と `destroy` でも認可チェックを省いています。本番環境では、認証ミドルウェアに加えて `#[validate(authenticated)]` や `#[policy]` を使った所有者チェックを必ず組み込んでください。
:::

試しに `StoreTask` から 8 行目の `#[validate(anyone)]` を外して `cargo check` を実行すると、以下のコンパイルエラーが発生します。

```text
error[E0277]: `StoreTask` doesn't say who may submit it
    --> src/http/handlers/tasks.rs:19:34
     |
  19 | ... store(Valid(input): Valid<StoreTask>) -> laravel::Result<Redirect> {
     |                         ^^^^^^^^^^^^^^^^ `StoreTask` doesn't implement `ValidatesRequest`
     |
     = note: implement `ValidatesRequest` for `StoreTask` with `async fn authorize(request: &Request) -> laravel::Result<bool>`, or add `#[validate(authorize(PostPolicy::update))]` to check a policy, or `#[validate(authenticated)]` to let any logged-in user submit it, or `#[validate(anyone)]` to let anyone submit it
```

「誰が送信できる入力か宣言されていない」と明確なメッセージと修正候補まで表示されるため、認可の書き忘れを本番前に止められます。確認できたら `#[validate(anyone)]` を戻しておきましょう。

ハンドラモジュールを `src/http/handlers/mod.rs` に登録します。

```rust:src/http/handlers/mod.rs {1}
pub mod tasks;
pub mod welcome;
```

### 4. ルーティングを登録してマイグレーションを実行する

`src/routes/web.rs` に `/tasks` の 4 つのルートを追加します。

```rust:src/routes/web.rs {3,8-11}
use laravel::prelude::*;

use crate::http::handlers::{tasks, welcome};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);

    route.get("/tasks", tasks::index);
    route.post("/tasks", tasks::store);
    route.patch("/tasks/{task}", tasks::update);
    route.delete("/tasks/{task}", tasks::destroy);

    route.fallback(async || laravel::abort(404));
}
```

ここでマイグレーションを実行し、ルート一覧を確認します。

```bash
laravel migrate
laravel route:list
```

`laravel migrate` で `create_tasks_table` が適用され、`laravel route:list` で登録した 4 つのルートが確認できます。

```text
Method         URI                 Handler
GET|HEAD       /                   welcome::show
GET|HEAD       /tasks              tasks::index
POST           /tasks              tasks::store
PATCH          /tasks/{task}       tasks::update
DELETE         /tasks/{task}       tasks::destroy
GET|HEAD       /api/version        Closure
POST           /broadcasting/auth  laravel::channels::Channels
GET|POST|HEAD  /_workflow/resume   laravel::url::accept
ANY            /{fallback}         Closure
```

### 5. Inertia.js + React で画面を作る

最後に `inertia::render("Tasks/Index", props! { tasks })` に対応する React ページコンポーネントを `resources/js/pages/Tasks/Index.tsx` に作成します。

```tsx:resources/js/pages/Tasks/Index.tsx
import { Form, Head } from '@inertiajs/react';

type Task = {
    id: number;
    title: string;
    completed: boolean;
};

type Props = {
    tasks: Task[];
};

export default function Index({ tasks }: Props) {
    return (
        <>
            <Head title="Tasks" />
            <main className="mx-auto max-w-xl px-4 py-10">
                <h1 className="text-2xl font-bold text-neutral-900">Tasks</h1>

                <Form action="/tasks" method="post" resetOnSuccess className="mt-6">
                    {({ errors, processing }) => (
                        <div>
                            <div className="flex gap-2">
                                <label htmlFor="task-title" className="sr-only">
                                    Task title
                                </label>
                                <input
                                    id="task-title"
                                    type="text"
                                    name="title"
                                    placeholder="Add a new task"
                                    aria-invalid={Boolean(errors.title)}
                                    aria-describedby={errors.title ? 'task-title-error' : undefined}
                                    className="flex-1 rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
                                />
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                                >
                                    Add
                                </button>
                            </div>
                            {errors.title && (
                                <p id="task-title-error" className="mt-2 text-sm text-red-600">
                                    {errors.title}
                                </p>
                            )}
                        </div>
                    )}
                </Form>

                <ul className="mt-6 divide-y divide-neutral-200 border-t border-b border-neutral-200">
                    {tasks.map((task) => (
                        <li
                            key={task.id}
                            className="flex items-center justify-between gap-3 py-3"
                        >
                            <Form action={`/tasks/${task.id}`} method="patch">
                                <button
                                    type="submit"
                                    aria-pressed={task.completed}
                                    className={`text-left text-sm ${
                                        task.completed
                                            ? 'text-neutral-400 line-through'
                                            : 'text-neutral-900'
                                    }`}
                                >
                                    <span aria-hidden="true">
                                        {task.completed ? '[x] ' : '[ ] '}
                                    </span>
                                    {task.title}
                                </button>
                            </Form>

                            <Form action={`/tasks/${task.id}`} method="delete">
                                <button
                                    type="submit"
                                    aria-label={`Delete ${task.title}`}
                                    className="text-xs text-red-600 hover:underline"
                                >
                                    Delete
                                </button>
                            </Form>
                        </li>
                    ))}
                </ul>
            </main>
        </>
    );
}
```

`@inertiajs/react` v3 の `<Form>` コンポーネントを使うと、CSRF トークンの付与、送信中の `processing` 状態管理、サーバー側バリデーションエラーの `errors` への反映、成功時の入力欄リセットが自動で連携します。

Props の `tasks` は Rust 側の `index` ハンドラで取得した SQLite のタスク一覧がそのまま渡されます。

TypeScript の型チェックは以下のコマンドで確認します。

```bash
npm run types:check
```

## 動作確認とテスト

実装したタスク管理アプリを実際に動かして確認してみましょう。

`laravel dev` を起動し、ブラウザで `http://127.0.0.1:8000/tasks` を開くと、タスク一覧画面が表示されます。

![Inertia.js と React で描画したタスク管理画面の実行結果](https://images.ctfassets.net/in6v9lxmm5c8/YcKCiAaSW6yYqyti7OsCP/f144bc409102311364509dd974abe9b1/try-laravel-rust-1.png)

以下の操作を試してみて動作することを確認してみましょう。

1. 入力欄が空のまま「Add」ボタンを押すと、Rust 側の `#[validate(required, max_length(120))]` が発火し、入力欄の下に `The title field is required.` と表示される
2. タスクを追加すると一覧へ反映され、入力欄が自動でクリアされる
3. タスクのタイトルをクリックすると、`PATCH /tasks/{task}` が送信され、`[x]` と取り消し線が付いた完了状態へ切り替わる
4. 不要なタスクの「Delete」を押すと、`DELETE /tasks/{task}` で削除され一覧から消える
5. ブラウザをリロードすると、SQLite に永続化された残りの 2 件（未完了 1 件、完了 1 件）がそのまま表示される

!v(https://videos.ctfassets.net/in6v9lxmm5c8/55Cc9pdVpCc6OBPWDSKZYm/131d0b79d8c5bdf274fb3bac1aa22bd6/try-laravel-rust-2.mp4 808x392)

### `#[laravel::test]` で機能テストを書く

続いて、`tests/tasks.rs` に HTTP レベルの機能テストを追加します。`#[laravel::test]` を付けた非同期関数で `app: Application` を受け取ると、外部サーバーを起動せずにインメモリでテスト用のアプリケーションが立ち上がります。ひな形の `src/testing.rs` では `.refresh_database()` が有効になっているため、各テストは独立したトランザクション上で実行され、終了時に自動ロールバックされます。

まずは、登録済みのタスクが一覧画面へ渡されることを確かめるテストを `tests/tasks.rs` に作成します。

```rust:tests/tasks.rs
use app::http::handlers::tasks;
use app::models::Task;
use laravel::testing::prelude::*;

#[laravel::test]
async fn tasks_index_renders_existing_tasks(app: Application) -> laravel::Result<()> {
    let task = Task::factory()
        .state(|t, _| t.title("Write Laravel Rust post"))
        .create()
        .await?;

    app.get(route!(tasks::index)?)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Tasks/Index")
        .has("tasks")
        .equals("tasks.0.id", task.id)
        .equals("tasks.0.title", "Write Laravel Rust post")
        .equals("tasks.0.completed", false);

    Ok(())
}
```

`Task::factory()` でテスト用レコードを 1 件作成したうえで、`app.get(...)` を使って `GET /tasks` を送信しています。`app.get` は PHP 版 Laravel の `$this->get()` に相当するメソッドで、ルーティングやミドルウェアを通してリクエストを直接実行します。URL の指定に `route!(tasks::index)?` を使うことでテスト側でもパスのハードコードを避け、レスポンスに対して `assert_ok()` で HTTP 200 を、`assert_inertia()` のチェーンでコンポーネント名（`Tasks/Index`）と `tasks` props の中身を検証しています。

次に、フォーム送信でタスクが新規作成されることを検証するテストを `tests/tasks.rs` に追記します。

```rust:tests/tasks.rs
#[laravel::test]
async fn users_can_create_a_task(app: Application) -> laravel::Result<()> {
    app.post(route!(tasks::store)?)
        .form([("title", "Try Laravel Rust")])
        .await
        .assert_redirect_to(route!(tasks::index)?);

    app.assert_database_has(
        "tasks",
        json!({
            "title": "Try Laravel Rust",
            "completed": false,
        }),
    )
    .await;

    Ok(())
}
```

`app.post(...)` に `.form(...)` をチェインすると、フォーム入力としてリクエストボディを送信できます。作成後に一覧画面へリダイレクトされること（`assert_redirect_to`）と、`tasks` テーブルに期待どおりのレコードが保存されたこと（`assert_database_has`）を確かめています。

続いて、空のタイトルを送信したときにバリデーションで弾かれることを検証するテストを追記します。

```rust:tests/tasks.rs
#[laravel::test]
async fn creating_a_task_requires_a_title(app: Application) -> laravel::Result<()> {
    app.post(route!(tasks::store)?)
        .form([("title", "")])
        .await
        .assert_invalid(&["title"]);

    app.assert_database_count("tasks", 0).await;

    Ok(())
}
```

空文字の `title` を送信し、`assert_invalid(&["title"])` で `title` フィールドのバリデーションエラーが返ることと、`assert_database_count("tasks", 0)` で DB にレコードが増えていないことを確認します。

最後に、既存タスクの完了状態の切り替えと削除を一連で検証するテストを追記します。

```rust:tests/tasks.rs
#[laravel::test]
async fn users_can_toggle_and_delete_a_task(app: Application) -> laravel::Result<()> {
    let task = Task::factory().create().await?;

    app.patch(route!(tasks::update, &task)?)
        .await
        .assert_redirect_to(route!(tasks::index)?);

    let updated = Task::find_or_fail(task.id).await?;
    assert!(updated.completed);

    app.delete(route!(tasks::destroy, &task)?)
        .await
        .assert_redirect_to(route!(tasks::index)?);

    app.assert_model_missing(&task).await;

    Ok(())
}
```

ファクトリで作成したタスクを `route!(tasks::update, &task)?` へ渡して `app.patch` を送り、`Task::find_or_fail` で再取得したレコードの `completed` が `true` に変わったことを確認しています。続けて `app.delete` で削除リクエストを送り、`assert_model_missing(&task)` で DB からレコードが消えたことを検証します。

`cargo test` を実行すると、既存のテスト 2 件と合わせて全 6 件がパスしました。

```bash
cargo test
```

```text
     Running tests/api.rs
running 1 test
test the_api_reports_laravels_version ... ok
test result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.04s

     Running tests/tasks.rs
running 4 tests
test creating_a_task_requires_a_title ... ok
test users_can_create_a_task ... ok
test users_can_toggle_and_delete_a_task ... ok
test tasks_index_renders_existing_tasks ... ok
test result: ok. 4 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.04s

     Running tests/welcome.rs
running 1 test
test the_welcome_page_renders ... ok
test result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.06s
```

## まとめ

- Laravel Rust は Axum と Tokio の上に Laravel のフルスタック規約を再設計した公式フレームワークで、ルーティング、型付きバリデーション、ORM、マイグレーション、Inertia.js、テストヘルパーを標準で備える
- PHP 版では実行時や規約に委ねていた安全性をコンパイル時チェックへ引き上げている
- マイグレーションはフォワードオンリー設計で、ロールバックはなく、変更を取り消す場合は新しいマイグレーションを追加する
- モデルのカラム名・型・演算子はコンパイル時に検証される
- ハンドラ関数の引数に `Valid(input): Valid<StoreTask>` を置くと、リクエストボディのパース、認可チェック、バリデーションが自動で行われる
- Inertia.js v3 + React + TypeScript で SPA を構築でき、`@inertiajs/react` の `<Form>` コンポーネントを使うと CSRF トークン付与、送信中の状態管理、バリデーションエラーの反映、成功時の入力欄リセットが自動で連携する
- `#[laravel::test]` を付けた非同期関数で `app: Application` を受け取ると、外部サーバーを起動せずにインメモリでテスト用のアプリケーションが立ち上がり、HTTP レベルの機能テストを高速に実行できる

## 参考

- [Introducing Laravel Rust - Laravel Blog](https://laravel.com/blog/introducing-laravel-for-rust)
- [A Letter to the Laravel Community - Laravel Blog](https://laravel.com/blog/a-letter-to-the-laravel-community)
- [Laravel Rust Benchmark - Laravel Blog](https://laravel.com/blog/laravel-rust-benchmark)
- [Laravel Rust Documentation](https://laravel.com/rust/docs)
- [Installation | Laravel Rust](https://laravel.com/rust/docs/installation)
- [laravel/rust-framework - GitHub](https://github.com/laravel/rust-framework)
- [laravel/rust - GitHub](https://github.com/laravel/rust)
