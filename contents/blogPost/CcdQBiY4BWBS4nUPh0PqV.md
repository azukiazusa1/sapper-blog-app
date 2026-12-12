---
id: CcdQBiY4BWBS4nUPh0PqV
title: "Go 製 Web フレームワーク Laravel Go を試してみた"
slug: "try-laravel-go"
about: "Laravel Go は、Go 標準の net/http とプレーンな構造体の上に Laravel のフルスタック規約を統合した公式の Go 製 Web フレームワークです。この記事では、SQLite と Inertia.js を使ったタスク管理の CRUD と機能テストを実装して試した様子を紹介します。"
createdAt: "2026-12-12T14:37+09:00"
updatedAt: "2026-12-12T14:37+09:00"
tags: ["Go", "Laravel"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/1TvPVTCQB5DpNqZC3un24g/2d5ad415521b9e32082dda4a78a8a9c2/shibakariki_15813.png"
  title: "芝刈り機のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "Laravel Go のバリデーション定義で `validation.For(f, rule.Field(&f.Title, ...))` のように構造体フィールドのポインタを渡す設計の利点として、記事で説明されているものはどれですか？"
      answers:
        - text: "リクエストボディとクエリ文字列のパラメータを 1 つの構造体へまとめてバインドできる"
          correct: false
          explanation: "記事では、リクエストボディ（`r.Validate[T]()` や `r.Bind[T]()`）とクエリ文字列（`r.Query[T]()`）は別のメソッドでバインドする設計と説明されています。"
        - text: "フィールド名を書き間違えた場合に Go のコンパイルエラーとしてビルド時に検出できる"
          correct: true
          explanation: "記事で確認したとおり、`&f.Title` のように構造体フィールドのポインタで指定するため、`&f.Tilte` のような誤記は `go build` 時点でコンパイルエラーになります。"
        - text: "モデル構造体へ直接バインドしてすべてのカラムを自動的に書き込める"
          correct: false
          explanation: "記事では、マスアサインメントを防ぐためモデル構造体へ直接 `Validate` せず、専用の入力構造体から許可フィールドだけを明示的にコピーする運用が説明されています。"
        - text: "データベースへ問い合わせて対応するカラムの存在をコンパイル時に検証できる"
          correct: false
          explanation: "ポインタ参照でコンパイル時に検証されるのは Go の入力構造体のフィールド名であり、データベーススキーマへの問い合わせではありません。"
    - question: "Laravel Go のマイグレーションの仕組みと運用ルールとして、記事で説明されている正しいものはどれですか？"
      answers:
        - text: "`database/migrations/migrations.go` の `All` スライスへ明示登録してバイナリへ同梱するフォワードオンリー設計で、変更を取り消す際は新しいマイグレーションを追加する"
          correct: true
          explanation: "記事のとおり、Go は実行時にディレクトリから関数を自動探索できないため `All` へ登録し、ロールバックではなく新しいマイグレーションで変更を進めます。"
        - text: "実行時に `database/migrations/` 配下の `.go` ファイルを自動検出する"
          correct: false
          explanation: "自動探索はできないため、`laravel make:migration` が `database/migrations/migrations.go` の `All` スライスへ自動で追記する仕組みになっています。"
        - text: "各マイグレーションに `up` と `down` の関数を記述し、本番での取り消しにはロールバックコマンドを使う"
          correct: false
          explanation: "Laravel Go のマイグレーションはフォワードオンリー設計であり、`down` 関数やロールバックコマンドは用意されていません。"
        - text: "マイグレーションは実行バイナリに含まれないため、本番サーバーへソースコード一式を配置してから実行する"
          correct: false
          explanation: "マイグレーションは Go の関数として実行バイナリへ組み込まれるため、本番サーバーにソースコードを置かずに実行できます。"

published: true
---

2026 年 12 月 2 日、前日に公開された [Laravel Rust](/blog/try-laravel-rust) に続いて、Laravel チームから Go 製の公式フルスタック Web フレームワークである [Laravel Go](https://laravel.com/blog/introducing-laravel-for-go) のパブリックベータが公開されました。PHP 版や Rust 版の構文をそのまま持ち込むのではなく、Go 標準の `net/http` とプレーンな構造体を土台に、Laravel の規約と開発体験を再設計している点が特徴です。

この記事では Laravel Go でタスク管理の CRUD と機能テストを実装し、試してみた要素を紹介します。

!> Laravel Go は 2026 年 12 月 12 日時点でパブリックベータ（`v0.3.0`）です。API へ破壊的変更が入る可能性があります。

## Laravel Go とは

Laravel Go は、ルーティングやミドルウェア、ORM、マイグレーション、キュー、永続ワークフロー（Durable Workflows）、Inertia.js、テストヘルパーを標準で備えた Go 製フルスタックフレームワークです。

Go の流儀に従いサードパーティの HTTP フレームワークを使わず、Go 標準の `net/http` パッケージと goroutine を採用しています。また PHP 版のようなサービスコンテナは持たず、アプリ設定や認証ユーザー、DB トランザクションは `context.Context` で明示的に受け渡し、共有クライアントなどの依存は起動時の `services/services.go` に通常の構造体として組み立てる設計です。

:::info
開発者の Taylor Otwell 氏は[発表記事](https://laravel.com/blog/introducing-laravel-for-go)で、AI コーディングエージェントが大量のコードを書く時代に向けた高速で型安全なコンパイル言語として Rust と Go の 2 つを選んだと説明しています。[Laravel Rust](/blog/try-laravel-rust) がマクロやトレイトによる厳格なコンパイル時チェックと最高性能を優先するのに対し、Laravel Go はマクロによる構文の「マジック」を少し手放す代わりに、速いコンパイル時間や、人間にもエージェントにも素直な Go 構文のバランスを狙っています。また、TypeScript とは異なり Go には Inertia + React / Vue とシームレスに組み合わせて使える定番のフルスタックフレームワークがまだなかった点も開発動機として挙げられています。
:::

PHP 版や Rust 版の Laravel と比べたときの Laravel Go ならではの設計上の特徴は次のとおりです。

- 型付きリクエスト入力とポインタ参照バリデーション: リクエストボディは `r.Validate[T]()` や `r.Bind[T]()`、クエリ文字列は `r.Query[T]()` で専用の Go 構造体へバインドする。ルール定義では `rule.Field(&f.Title, ...)` のようにフィールドのポインタを渡すため、フィールド名の誤りはコンパイルエラーになる
- プレーンな Go 構造体のモデルと N+1 クエリ防止: 通常の Go 構造体を `model.Query[T]()` のジェネリックビルダーで扱う。カラム名はクエリ構築時に構造体フィールドと照合され、カラム名を誤るとクエリ構築時にパニックするため、テストでその処理を通しておけば SQL の実行前に気づける。リレーションの暗黙の遅延読み込みはなく、`With` による事前読み込みを必須とする
- フォワードオンリーマイグレーションのバイナリ同梱: `database/migrations/` の Go 関数が実行バイナリへ組み込まれるため、本番サーバーにソースコードを置かずにマイグレーションを実行できる。Go は実行時にディレクトリ内の関数を自動探索できないため、`database/migrations/migrations.go` の `All` スライスへ明示的に登録する設計になっている
- PHP 版との暗号化フォーマット互換: 同じ `APP_KEY` と暗号方式（`APP_CIPHER`）を共有すれば、文字列・JSON の暗号化ペイロードや暗号化・署名付き Cookie、署名付き URL のフォーマットを PHP 版と互換に保てる。既存の PHP 版アプリと並走させて段階的に移行したり、負荷の高い一部エンドポイントだけを Go へ切り出したりする際も、Cookie や署名付き URL をそのまま相互に扱える

## プロジェクトの作成と起動

ここからは実際にプロジェクトを作成して動かします。前提として Go 1.27 以降、Node.js（22.18 以降の LTS 版）、Git が必要です。

### Laravel CLI のインストール

まず Laravel CLI をインストールします。[公式のインストールガイド](https://laravel.com/go/docs/installation)に従い、macOS / Linux では以下のコマンドを実行します。すでに古いバージョン（`0.3.0` など `--go` 未対応版）を入れている場合も、同じコマンドで最新版へ更新できます。

```bash
curl -fsSL https://laravel.com/install.sh | sh
```

Windows（PowerShell）の場合は以下を実行します。

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://laravel.com/install.ps1 | iex"
```

バイナリは `~/.laravel/bin/laravel` に配置されます。新しいターミナルを開き、`laravel --version` でインストールされたバージョンを確認してください。

```bash
laravel --version
Laravel CLI 0.5.3
```

### アプリケーションの生成

`laravel new` に `--go` オプションを付けてプロジェクトを作成します。オプションを省略すると、PHP・Rust・Go のどれを使うか対話形式で尋ねられます。

```bash
laravel new task-app --go
cd task-app
```

このコマンドはひな形のダウンロード、`.env` の作成と `APP_KEY` の自動生成、`npm install`、初回の Go ビルドまでをまとめて実行します。なお、生成される `go.mod` のモジュール名はプロジェクト名にかかわらず常に `app` になる規約のため、アプリケーション内パッケージの import パスは `app/models` のように `app/` から始まります。

### SQLite への切り替えと初期マイグレーション

新規作成されたプロジェクトのデフォルトデータベースは PostgreSQL です。今回は手元で DB サーバーを立てずに検証するため、SQLite に切り替えます。Laravel Go の SQLite ドライバ（`go.laravel.com/db/sqlite`）はピュア Go 実装の `modernc.org/sqlite` を使っており、C コンパイラ（cgo）なしで動作します。

まず、`bootstrap/app.go` で `go.laravel.com/db/postgres` を `go.laravel.com/db/sqlite` に、`Drivers` スライスの `postgres.Driver` を `sqlite.Driver` に変更します。

```go:bootstrap/app.go {8,42}
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/commands"
	"app/database/migrations"
	"app/database/schema"
	"app/database/seeders"
	"app/jobs"
	"app/listeners"
	"app/models"
	"app/resources"
	"app/routes"
	"app/services"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:      routes.Web,
			API:      routes.API,
			Channels: routes.Channels,
			Health:   "/up",
		},
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Web.Append(auth.Session[models.User]{})

			m.Web.Append(inertia.Middleware{
				Share:     share,
				ErrorPage: "Error",
			})
		},
		Views: resources.Views,

		Drivers:    []db.Driver{sqlite.Driver},
		Migrations: migrations.All,
		Schema:     schema.Dumps,
		Seeders:    seeders.All,

		Commands:  commands.All,
		Schedule:  commands.Schedule,
		Listeners: listeners.All,
		Jobs:      jobs.All,

		Services: laravel.BuildServices(services.New),
	}
}

func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":   config.From(r).App.Name,
		"status": r.Session().Get("status"),
	}, nil
}
```

初期状態の `go.sum` には PostgreSQL ドライバの依存しか含まれていないため、`go mod tidy` で SQLite ドライバの依存を取得します。

```bash
go mod tidy
```

続いて、`.env` の `DATABASE_URL` を SQLite のファイルパスへ書き換えます。Laravel は初回接続時に自動で SQLite ファイルを作成し、外部キー制約も自動で有効にします。

```dotenv:.env
DATABASE_URL=sqlite:storage/database.sqlite
```

設定を保存したら初期マイグレーションを実行します（`laravel` CLI の代わりに `go run . migrate` でも同じコマンドを実行できます）。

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

`laravel dev` を実行すると、Go の HTTP サーバー、キューワーカー、フロントエンドの [Vite+](/blog/try-vite-plus)（`vp dev`）が並列で立ち上がります。

```bash
laravel dev
```

起動後にブラウザで `http://127.0.0.1:8000` へアクセスすると、Laravel Go の Welcome ページが表示されます。

![Laravel Go v0.3.0 の Welcome ページ](https://images.ctfassets.net/in6v9lxmm5c8/6n3xa8WEKK3FdBG6hjEuZb/6914523628e16704343d405c25e32412/try-laravel-go-1.png)

内部では Go 側のライブリロードに `air`（`.air.toml`）が使われており、`.go` ファイルや `.env` を編集すると自動リビルドとサーバー再起動が走り、ブラウザ側も最新状態へ再読み込みされます。

## 生成されたディレクトリ構成

生成直後の主なディレクトリとファイルは次の構成になっています。

```text
task-app/
├── .agents/skills/          # AI コーディングエージェント向けスキル
├── .air.toml                # Go サーバーのライブリロード設定
├── AGENTS.md
├── CLAUDE.md
├── bootstrap/
│   └── app.go               # ルート・ミドルウェア・DB ドライバ・サービスの登録
├── commands/                # コンソールコマンドとスケジュール定義
├── database/
│   ├── factories/           # モデルファクトリ
│   ├── migrations/          # Go で記述されたマイグレーションと migrations.go
│   └── seeders/
├── events/                  # イベント定義
├── go.mod
├── handlers/                # PHP 版の Controller に相当するハンドラパッケージ
├── jobs/                    # キュー実行されるジョブ
├── listeners/               # イベントリスナー
├── main.go                  # アプリケーションエントリーポイント
├── models/                  # モデル構造体とポリシー
├── resources/
│   ├── css/app.css
│   ├── js/
│   │   ├── app.tsx          # Inertia.js v3 クライアント初期化
│   │   └── pages/           # Inertia ページコンポーネント（React + TypeScript）
│   └── views/app.html
├── routes/                  # web.go / api.go / channels.go
├── services/                # 起動時に構築する共有サービス
├── tests/
│   ├── feature/             # HTTP 機能テスト（*_test.go）
│   └── tests.go             # テスト用クライアント構築（RefreshDatabase など）
├── package.json
└── vite.config.ts
```

PHP 版の Laravel に触れたことがあれば、`database/migrations/`、`handlers/`、`models/`、`resources/js/pages/`、`routes/web.go` の役割は馴染み深い構成でしょう。一方でルートやミドルウェア、DB ドライバなどの初期設定を 1 か所にまとめる `bootstrap/app.go` や、共有サービスを明示的に組み立てる `services/services.go` など、随所で Go の標準的なパッケージ分割と設計思想に沿った構造になっています。

## タスク管理機能を作ってみる

ここからはタスクの一覧表示・新規作成・完了状態の切り替え・削除ができる最小の CRUD 機能を段階的に実装します。

### 1. マイグレーションを作成する

まず `laravel make:migration` で `tasks` テーブル用の[マイグレーション](https://laravel.com/go/docs/migrations)ファイルを生成します。

```bash
laravel make:migration create_tasks_table
```

`database/migrations/<タイムスタンプ>_create_tasks_table.go` が生成され、テーブル名 `"tasks"` と `ID`・`Timestamps` があらかじめ書き込まれた状態になります。ここに `title` と `completed` カラムを追加します。

```go:database/migrations/2026_12_12_054140_create_tasks_table.go {12-13}
package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createTasksTable(ctx context.Context) error {
	return schema.Create(ctx, "tasks", func(table *schema.Blueprint) {
		table.ID()
		table.String("title")
		table.Boolean("completed").Default(false)
		table.Timestamps()
	})
}
```

同時に、`make:migration` は `database/migrations/migrations.go` の `All` スライス末尾へ新しいマイグレーションを自動で追記します。

```go:database/migrations/migrations.go {9}
package migrations

import "go.laravel.com/db"

var All = []db.Migration{
	{Name: "0001_01_01_000000_create_users_table", Run: createUsersTable},
	{Name: "0001_01_01_000001_create_cache_table", Run: createCacheTable},
	{Name: "0001_01_01_000002_create_jobs_table", Run: createJobsTable},
	{Name: "2026_12_12_054140_create_tasks_table", Run: createTasksTable},
}
```

Go は実行時にディレクトリから関数を自動探索できないため、このように `All` へ明示登録して `bootstrap/app.go` へ渡す設計になっています。また、Laravel Go のマイグレーションも [Laravel Rust](/blog/try-laravel-rust) と同じフォワードオンリー設計で `down` 関数やロールバックコマンドはありません。適用済みのスキーマを変更・取り消ししたい場合は新しいマイグレーションを追加し、ローカル開発中の作り直しには `laravel migrate:fresh` を使います。

### 2. モデルとファクトリを定義する

次に `models/task.go` を作成し、`Task` [モデル](https://laravel.com/go/docs/models)を定義します。

```go:models/task.go
package models

import "time"

type Task struct {
	ID        int64     `json:"id"`
	Title     string    `json:"title"`
	Completed bool      `json:"completed" db:",default"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

モデルは基底型の埋め込みやコード生成を必要としないプレーンな Go 構造体です。構造体名 `Task` からテーブル名 `tasks`、フィールド名からスネークケースのカラム名が規約で決まります。

`Completed` に付けた `db:",default"` タグは、DB 側にデフォルト値があるカラムを明示する指定です。`db:",default"` を付けておくと、フィールドがゼロ値のときは INSERT 句から省かれて DB 側のデフォルト値が適用され、保存結果が構造体へ書き戻されます。

続いて、テストデータの生成に使うファクトリを `database/factories/task.go` に作成します（`v0.3.0` 時点では `make:factory` コマンドがないため、ファイルを手動で作成します）。

```go:database/factories/task.go
package factories

import (
	"go.laravel.com/factory"

	"app/models"
)

var Task = factory.New(func(fake *factory.Faker) models.Task {
	return models.Task{
		Title: fake.Sentence(),
	}
})

func Completed(_ *factory.Faker, task *models.Task) {
	task.Completed = true
}
```

`factory.New` にデフォルト値を返す関数を渡すと `*factory.Factory[models.Task]` が得られます。`Completed` のような状態変更用の関数（ステート）も通常の Go 関数として定義でき、`factories.Task.State(factories.Completed)` の形で組み合わせて使えます。

### 3. 型付きバリデーションとハンドラを実装する

続いて、リクエストを受け取って処理するハンドラと[バリデーション](https://laravel.com/go/docs/validation)を `handlers/tasks/tasks.go` に作成します。Laravel Go ではリソースごとに `handlers/<リソース名>/` パッケージを作り、`Index`・`Store`・`Update`・`Destroy` のような関数を並べる規約です。

```go:handlers/tasks/tasks.go {18-22,36,51}
package tasks

import (
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StoreTask struct {
	Title string `json:"title"`
}

func (f *StoreTask) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(120)),
	)
}

// タスク一覧を id の降順で取得して画面を返す
func Index(r *web.Request) *web.Response {
	tasks, err := model.Query[models.Task]().OrderByDesc("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Tasks/Index", inertia.Props{"tasks": tasks})
}

// 入力を検証して新しいタスクを作成し、一覧へリダイレクトする
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreTask]()
	if err != nil {
		return web.Fail(err)
	}

	task := models.Task{Title: form.Title}
	if err := model.Create(r, &task); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("tasks.index")
}

// 指定したタスクの完了状態を切り替えて一覧へリダイレクトする
func Update(r *web.Request) *web.Response {
	task, err := model.FromRoute[models.Task](r, "task")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &task, db.Values{"completed": !task.Completed}); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("tasks.index")
}

// 指定したタスクを削除して一覧へリダイレクトする
func Destroy(r *web.Request) *web.Response {
	task, err := model.FromRoute[models.Task](r, "task")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &task); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("tasks.index")
}
```

ここが Laravel Go の設計思想を最も実感できる部分です。各箇所の役割を整理します。

- `StoreTask` と `Rules()` メソッド: 入力を受け取る構造体とバリデーションルールを定義する。`validation.For(f, rule.Field(&f.Title, ...))` のようにフィールドのポインタでルールを紐付けるため、文字列キーによる指定ミスが起きない
- `r.Validate[StoreTask]()`: `*web.Request` のジェネリックメソッドとして定義されており、リクエストボディを `StoreTask` へバインドして型チェックとバリデーションを実行する。失敗したエラーをそのまま `web.Fail(err)` へ渡せば、Web / Inertia フォームならセッションへエラーを入れて元の画面へリダイレクトし、API リクエストなら 422 JSON を返す
- `models.Task{Title: form.Title}` と `model.Create(r, &task)`: 専用の入力構造体から許可フィールドだけを明示的にコピーして保存する。Laravel Rust の `fills = Task` や PHP 版の `$fillable` と同じく、意図しないカラムへのマスアサインメントを防ぐ設計になっている
- `model.Query[models.Task]().OrderByDesc("id").Get(r)`: `*web.Request` が `context.Context` を実装しているため、`Get(r)` や `model.Create(r, &task)` へそのまま渡せる。該当レコードが 0 件でも `nil` ではなく空スライスが返る
- `model.FromRoute[models.Task](r, "task")`: URL の `{task}` パラメータをモデルの `ID` 型へ変換して対象レコードを取得する。存在しない ID や数値に変換できない値が来た場合は `*db.NotFoundError` が返り、`web.Fail(err)` がそのまま 404 レスポンスへ変換する
- `web.RedirectRoute("tasks.index")`: ルート名を指定してリダイレクトレスポンスを生成する

:::warning
このサンプルでは認可チェックを省いています。本番環境では、認証ミドルウェアに加えて、フォーム構造体に `Authorize(r *web.Request) error` メソッドを実装するか、ハンドラ内でポリシーによる所有者チェックを組み込んでください。
:::

型安全とガードレールの働きを確かめるため、2 つのタイポがどう検出されるかも見ておきます。

まず `Rules()` 内の `&f.Title` を `&f.Tilte` と書き間違えて `go build .` を実行すると、フィールド参照が Go のコンパイル時点で即座に弾かれます。確認できたら `&f.Title` へ戻しておきましょう。

```text
# app/handlers/tasks
handlers/tasks/tasks.go:20:17: f.Tilte undefined (type *StoreTask has no field or method Tilte)
```

一方、`Index` 内の `OrderByDesc("id")` のようなクエリビルダーのカラム名指定は文字列ですが、Laravel Go はクエリ構築時にモデルの構造体フィールドと照合します。`OrderByDesc("ids")` へ書き換えてテストを実行すると、SQL がデータベースへ届く前に有効なカラム一覧付きのパニックで停止します。

```text
panic: model: Task has no column "ids": its columns are id, title, completed, created_at, updated_at
```

マクロで全カラムをコンパイル時定数にする [Laravel Rust](/blog/try-laravel-rust) とは異なり、「構造体ポインタで表現できるバリデーションはコンパイル時チェック、文字列で書くクエリカラムはクエリ構築時の即座なパニック（テストで通しておけば検出できる）」と Go の言語機能に合わせた現実的な線引きになっていることがわかります。

### 4. ルーティングを登録してマイグレーションを実行する

`routes/web.go` に `/tasks` の 4 つの[ルート](https://laravel.com/go/docs/routing)とルート名を追加します。

```go:routes/web.go {10,17-20}
package routes

import (
	"net/http"

	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/tasks"
	"app/handlers/welcome"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", welcome.Show)

	route.Get("/tasks", tasks.Index).Name("tasks.index")
	route.Post("/tasks", tasks.Store).Name("tasks.store")
	route.Patch("/tasks/{task}", tasks.Update).Name("tasks.update")
	route.Delete("/tasks/{task}", tasks.Destroy).Name("tasks.destroy")

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
```

Laravel Go はアプリケーション起動時（およびテスト構築時）にルートの競合やルート名の重複を検証するため、同じルート名や衝突するパターンを登録すると起動前にエラーで止まります。

ここでマイグレーションを実行し、ルート一覧を確認します。

```bash
laravel migrate
laravel route:list
```

`laravel migrate` で `create_tasks_table` が適用され、`laravel route:list` で登録した 4 つのルートとルート名が確認できます。

```text
Method        URI                       Name            Handler
GET|HEAD      /up                                       health check
GET|HEAD      /                                         welcome.Show
GET|HEAD      /tasks                    tasks.index     tasks.Index
POST          /tasks                    tasks.store     tasks.Store
PATCH         /tasks/{task}             tasks.update    tasks.Update
DELETE        /tasks/{task}             tasks.destroy   tasks.Destroy
GET|HEAD      /api/version                              routes.version
POST          /broadcasting/auth                        routing.(*Channels).Authorize
...
```

### 5. Inertia.js + React で画面を作る

最後に `inertia.Render("Tasks/Index", inertia.Props{"tasks": tasks})` に対応する React ページコンポーネントを [Inertia ガイド](https://laravel.com/go/docs/inertia)の規約どおり `resources/js/pages/Tasks/Index.tsx` に作成します。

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

`@inertiajs/react` v3 の `<Form>` コンポーネントを使うと、CSRF トークンの送信、送信中の `processing` 状態管理、Go 側バリデーションエラーの `errors` への反映、成功時の入力欄リセットが自動で連携します。JSON API を別途設計しなくても、Go の `Index` ハンドラが返した `tasks` スライスがそのまま React の props として渡されます。

TypeScript の型チェックは以下のコマンドで確認します。

```bash
npm run types:check
```

## 動作確認とテスト

実装したタスク管理アプリを実際に動かして確認してみましょう。

`laravel dev` でサーバーを起動し、ブラウザで `http://127.0.0.1:8000/tasks` を開いて次の操作を試します。

1. 入力欄が空のまま「Add」ボタンを押すと、Go 側の `rule.Required` が発火し、入力欄の下に `The title field is required.` と表示される
2. タスクを追加すると一覧の先頭へ反映され、入力欄が自動でクリアされる
3. タスクのタイトルをクリックすると `PATCH /tasks/{task}` が送信され、`[x]` と取り消し線が付いた完了状態へ切り替わる
4. 不要なタスクの「Delete」を押すと `DELETE /tasks/{task}` で削除され一覧から消える
5. ブラウザをリロードすると、SQLite に永続化された残りのタスクがそのまま表示される

![Inertia.js と React で描画したタスク管理画面の実行結果](https://images.ctfassets.net/in6v9lxmm5c8/w6Vl3zIlJWBEikNXTtFPL/7de4ec0610824ac21a852a926435b9c2/try-laravel-go-2.png)

### `go test` で機能テストを書く

続いて、`tests/feature/tasks_test.go` に HTTP レベルの[機能テスト](https://laravel.com/go/docs/testing)を追加します。Laravel Go のテストは標準の `testing.T` を使う通常の Go テストとして書けます。

ひな形の `tests/tests.go` では `laraveltest.RefreshDatabase` が有効になっており、SQLite を使っている場合は `tests.New(t)` を呼ぶたびにクライアントごとの独立したインメモリ SQLite データベースが構築され、全マイグレーションが自動適用されます。

まずは登録済みのタスクが一覧画面へ渡されることを確かめるテストを `tests/feature/tasks_test.go` に作成します。import には、この後に追記するテストで使うパッケージもまとめて含めています。このブロックだけを書いた時点で実行すると、`"fmt" imported and not used` のようなコンパイルエラーになる点に注意してください。

```go:tests/feature/tasks_test.go
package feature_test

import (
	"fmt"
	"net/url"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestTasksIndexRendersExistingTasks(t *testing.T) {
	client := tests.New(t)
	task := client.Create(factories.Task, func(task *models.Task) {
		task.Title = "Write Laravel Go post"
	})

	client.Get("/tasks").
		AssertOK().
		AssertInertia("Tasks/Index").
		AssertProp("tasks.0.id", task.ID).
		AssertProp("tasks.0.title", "Write Laravel Go post").
		AssertProp("tasks.0.completed", false)
}
```

`client.Create` に `factories.Task` と上書き用のコールバック関数を渡してテスト用レコードを作成し、`client.Get("/tasks")` でリクエストを送っています。レスポンスに対して `AssertOK()` で HTTP 200 を、`AssertInertia("Tasks/Index")` と `AssertProp(...)` でコンポーネント名と `tasks` props の中身を検証しています。

次に、フォーム送信でタスクが新規作成されることを検証するテストを追記します。

```go:tests/feature/tasks_test.go
func TestUsersCanCreateATask(t *testing.T) {
	client := tests.New(t)

	client.Post("/tasks", url.Values{"title": {"Try Laravel Go"}}).
		AssertRedirect("/tasks")

	client.AssertDatabaseHas("tasks", db.Values{
		"title":     "Try Laravel Go",
		"completed": false,
	})
}
```

`client.Post` へ標準ライブラリの `url.Values` を渡してフォーム入力を送信しています。Laravel Go の CSRF ミドルウェアは、ブラウザが付与する `Sec-Fetch-Site: same-origin` ヘッダーか、CSRF トークン（`_token` フィールドや `X-XSRF-TOKEN` ヘッダー）のどちらかがあればリクエストを通します。ブラウザ上の `<Form>` はトークンも送信しますが、テストクライアントはブラウザと同様に `Sec-Fetch-Site: same-origin` ヘッダーを自動で付与するため、トークンを用意しなくても CSRF ミドルウェアをそのまま通した状態でテストできます。作成後に `/tasks` へリダイレクトされること（`AssertRedirect`）と、`tasks` テーブルに期待どおりのレコードが保存されたこと（`AssertDatabaseHas`）を確かめています。

続いて、空のタイトルを送信したときにバリデーションで弾かれることを検証するテストを追記します。

```go:tests/feature/tasks_test.go
func TestCreatingATaskRequiresATitle(t *testing.T) {
	client := tests.New(t)

	client.Post("/tasks", url.Values{"title": {""}}).
		AssertInvalid("title")

	client.AssertDatabaseCount("tasks", 0)
}
```

空文字の `title` を送信し、`AssertInvalid("title")` で `title` フィールドのバリデーションエラーが返ることと、`AssertDatabaseCount("tasks", 0)` で DB にレコードが増えていないことを確認します。

最後に、既存タスクの完了状態の切り替えと削除を一連で検証するテストを追記します。

```go:tests/feature/tasks_test.go
func TestUsersCanToggleAndDeleteATask(t *testing.T) {
	client := tests.New(t)
	task := client.Create(factories.Task)

	client.Patch(fmt.Sprintf("/tasks/%d", task.ID), nil).
		AssertRedirect("/tasks")

	updated, err := model.Find[models.Task](client.Context(), task.ID)
	if err != nil {
		t.Fatal(err)
	}
	if !updated.Completed {
		t.Error("expected task to be completed")
	}

	client.Delete(fmt.Sprintf("/tasks/%d", task.ID)).
		AssertRedirect("/tasks")

	client.AssertModelMissing(&task)
}
```

`client.Patch` の後に `model.Find[models.Task](client.Context(), task.ID)` で再取得し、`Completed` が `true` に変わったことを確認しています。`client.Context()` を渡すことで、テストクライアントと同じトランザクション・インメモリ DB を参照できます。続けて `client.Delete` で削除リクエストを送り、`AssertModelMissing(&task)` でレコードが消えたことを検証します。

`go test -count=1 -v ./tests/feature` でテストを実行できます。

```bash
go test -count=1 -v ./tests/feature
```

```text
=== RUN   TestTheAPIReportsLaravelsVersion
--- PASS: TestTheAPIReportsLaravelsVersion (0.01s)
=== RUN   TestTasksIndexRendersExistingTasks
--- PASS: TestTasksIndexRendersExistingTasks (0.00s)
=== RUN   TestUsersCanCreateATask
--- PASS: TestUsersCanCreateATask (0.00s)
=== RUN   TestCreatingATaskRequiresATitle
--- PASS: TestCreatingATaskRequiresATitle (0.00s)
=== RUN   TestUsersCanToggleAndDeleteATask
--- PASS: TestUsersCanToggleAndDeleteATask (0.00s)
=== RUN   TestTheWelcomePageRenders
--- PASS: TestTheWelcomePageRenders (0.00s)
PASS
ok  	app/tests/feature	0.386s
```

### 本番向けにビルドする

本番向けにビルドするときは、まず `npm run build` でフロントエンドのアセットをビルドします。

```bash
npm run build
```

Vite+（`vp build`）が実行され、`public/build/` 配下にマニフェストとページごとの JS・CSS チャンク（今回作成した `Tasks/Index.tsx` に対応する `Index-*.js` を含む）が出力されます。

```text
> build
> vp build

✓ 634 modules transformed.
public/build/manifest.json                          1.70 kB │ gzip:   0.39 kB
public/build/assets/app-CuA0VMEP.css              100.36 kB │ gzip:  19.78 kB
public/build/assets/jsx-runtime-BZi9cxqW.js         0.43 kB │ gzip:   0.30 kB
public/build/assets/Error-CNqFv-Dn.js               0.51 kB │ gzip:   0.30 kB
public/build/assets/rolldown-runtime-WkwZ5CU-.js    0.59 kB │ gzip:   0.36 kB
public/build/assets/Index-DjMom0iW.js               2.00 kB │ gzip:   0.84 kB
public/build/assets/Welcome-DalkLtjY.js            14.81 kB │ gzip:   5.67 kB
public/build/assets/app-CctRcyNs.js               358.78 kB │ gzip: 111.83 kB

✓ built in 1.76s
```

続いて `go build -o app .` で Go のアプリケーション本体を単一バイナリへコンパイルします。

```bash
go build -o app .
```

今回の最小構成では、Go のアプリケーションコード、埋め込み済みのビュー（`resources/views/`）、マイグレーションを含んだバイナリ `app`（49 MB）が生成されました。本番環境へ配置する成果物は次の構成になります。

```text
.
├── app                 # 実行バイナリ（49 MB、ビュー・マイグレーションを同梱）
├── .env                # APP_ENV=production / APP_DEBUG=false などの本番設定
├── public/
│   ├── favicon.ico
│   └── build/          # npm run build で生成されたマニフェストと JS・CSS
└── storage/            # セッション・ログ・ローカルファイル保存先
```

サーバー上ではソースコードを配置せず、このバイナリから `./app migrate --force` でマイグレーションを実行し、`./app` でサーバーを起動します。

## まとめ

- Laravel Go は Go 標準の `net/http` と goroutine を直接土台にした公式フルスタックフレームワークで、ルーティング、型付きバリデーション、ORM、フォワードオンリーマイグレーション、Inertia.js、機能テストを標準で備える
- マクロによる強いコンパイル時制約を前面に出す Laravel Rust と異なり、プレーンな Go 構造体、`context.Context`、`services/services.go` での共有サービスの明示的な構築など Go の設計哲学に沿いつつ、速いビルドと Laravel の開発体験を両立している
- バリデーションルールは `validation.For` と `rule.Field(&f.Title, ...)` で構造体フィールドのポインタを指定するため、フィールド名の誤記をコンパイル時に検出でき、モデルのカラム名誤記もクエリ構築時にパニックするため、テストでその処理を通しておけば気づける
- マイグレーションは `database/migrations/migrations.go` の `All` スライスへ明示登録して実行バイナリへ同梱するフォワードオンリー設計で、ロールバックではなく新しいマイグレーションで変更を進める
- SQLite ドライバはピュア Go 実装のため C コンパイラなしでローカル検証でき、テストでは `laraveltest.RefreshDatabase` によりクライアントごとのインメモリ DB 上で標準の `go test` を高速に実行できる

## 参考

- [Introducing Laravel Go - Laravel Blog](https://laravel.com/blog/introducing-laravel-for-go)
- [Laravel Rust Benchmark - Laravel Blog](https://laravel.com/blog/laravel-rust-benchmark)
- [Installation | Laravel Go](https://laravel.com/go/docs/installation)
- [laravel/go-framework - GitHub](https://github.com/laravel/go-framework)
- [laravel/go - GitHub](https://github.com/laravel/go)
