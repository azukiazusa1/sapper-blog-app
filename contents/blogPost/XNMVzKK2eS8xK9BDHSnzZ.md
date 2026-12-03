---
id: XNMVzKK2eS8xK9BDHSnzZ
title: "Next.js の Go Route Handlers（route.go）を試してみた"
slug: "nextjs-go-routes"
about: "Next.js 16.5 で実験的に導入された Go Route Handlers（route.go）は、App Router 配下に Go の net/http ベースの API エンドポイントを直接配置できる機能です。この記事では Go Route Handler を試してみた記事を紹介します。"
createdAt: "2026-12-03T10:29+09:00"
updatedAt: "2026-12-03T10:29+09:00"
tags: ["Next.js", "Go"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/7L0Xhvjqn6xTT6sWqfVX0s/43882bcb927ddb1b6a0e5c21fe241dbb/beef-tongue_24128-768x591.png"
  title: "厚切り牛タンのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "`route.go` を記述するときの規約として、記事の説明と一致するものはどれですか？"
      answers:
        - text: "パッケージ宣言は `package main` にし、`func main()` の中で `GET` や `POST` を登録する"
          correct: false
          explanation: "`route.go` で `package main` を指定するとコンパイルエラーになります。`package route` のように `main` 以外のパッケージ名にする必要があります。"
        - text: "HTTP メソッド関数は同じディレクトリ内の別 `.go` ファイルへ分けて記述しても自動でルートとして認識される"
          correct: false
          explanation: "同じディレクトリの他 `.go` ファイルへヘルパー関数を分割できますが、HTTP メソッド関数自体は `route.go` 内に直接書く必要があります。"
        - text: "パッケージ宣言は `package route` のように `main` 以外の名前にし、HTTP メソッドに対応するトップレベル関数を `route.go` 内に直接宣言する"
          correct: true
          explanation: "記事の規約で挙げているとおり、`main` 以外のパッケージ名で宣言し、`GET` や `POST` などのトップレベル関数を `func(w http.ResponseWriter, r *http.Request)` のシグネチャで `route.go` 内に書きます。"
        - text: "同じ URL パスに `route.go` と `route.ts` を並べて配置し、メソッドごとに Go と Node.js へ振り分ける"
          correct: false
          explanation: "`route.ts` と同じ規約で、1 つの URL パスに `route.go` と別の Route Handler や `page.tsx` を同時に配置できません。"
    - question: "`app/api/notes/[id]/route.go` で、動的セグメント `[id]` の取得、クエリパラメータの取得、リクエストボディのサイズ制限にそれぞれ使われている API の組み合わせはどれですか？"
      answers:
        - text: "`r.PathValue(\"id\")`、`r.URL.Query().Get(\"format\")`、`http.MaxBytesReader`"
          correct: true
          explanation: "記事の実装のとおり、動的セグメントは `r.PathValue(\"id\")`、クエリパラメータは `r.URL.Query().Get(\"format\")`、ボディ上限の設定は `http.MaxBytesReader` を使っています。"
        - text: "`r.URL.Query().Get(\"id\")`、`r.PathValue(\"format\")`、`sync.RWMutex`"
          correct: false
          explanation: "`r.PathValue` と `r.URL.Query().Get` の役割が逆であり、`sync.RWMutex` は並行リクエストから共有マップ `notes` を保護するための仕組みです。"
        - text: "`r.PathValue(\"id\")`、`json.NewDecoder`、`runtime.Version()`"
          correct: false
          explanation: "`json.NewDecoder` は JSON ボディのデコード、`runtime.Version()` は Go のランタイムバージョン取得用であり、クエリパラメータやサイズ制限には使いません。"
        - text: "`NextResponse.json`、`r.URL.Query().Get(\"format\")`、`http.Error`"
          correct: false
          explanation: "`NextResponse.json` は TypeScript の `route.ts` 側で使う API であり、`http.Error` はエラーレスポンスを返す関数です。"
    - question: "Go Route Handlers を含むプロジェクトで `next dev` と `next build` を実行したときの挙動として、記事で説明・確認されているものはどれですか？"
      answers:
        - text: "`next dev` では `route.go` を変更するたびに開発サーバーの手動再起動が必要になる"
          correct: false
          explanation: "`next dev` では Turbopack が差分を検知して変更したルートだけを再コンパイルするため、サーバーを再起動せずに更新後のレスポンスが返ります。"
        - text: "`next build` では `route.go` も静的生成（`○`）され、ISR や静的エクスポートに対応する"
          correct: false
          explanation: "Go Route Handlers は常に動的実行（`ƒ`）となり、ISR、`generateStaticParams`、静的エクスポートは非対応です。"
        - text: "`next build` では `route.go` のファイルごとに別々の Go 実行バイナリが生成される"
          correct: false
          explanation: "ルート単位で個別コンパイルされるのは `next dev` であり、`next build` ではすべての `route.go` が 1 つの共有実行バイナリへまとめられます。"
        - text: "`next dev` では変更したルートだけが自動で再コンパイルされ、`next build` ではすべての `route.go` が 1 つの Go 実行バイナリへまとめられる"
          correct: true
          explanation: "記事で確認したとおり、`next dev` はルート単位で自動再コンパイルし、`next build` は全 `route.go` を 1 つの実行バイナリへまとめて各ルートの `route.native.json` から参照します。"
published: true
---

Next.js はこれまで UI の描画からサーバーレンダリング、API エンドポイントまでを TypeScript / JavaScript と Node.js に統一する設計をとってきました。この単一言語・単一ランタイムの構成は多くのアプリケーションで開発効率が高い一方、高スループットな Webhook 受信やストリーミングプロキシ、CPU 負荷の高いデータ処理などをコンパイル言語で書きたい場合には、別のマイクロサービスと専用のビルド・デプロイパイプラインを用意する必要がありました。

2026 年 12 月 2 日に公開された [Next.js 16.5](https://nextjs.org/blog/next-16-5) では、従来の単一言語の構成を拡張する実験的機能として、App Router の規約に沿って Go で API エンドポイントを記述できる Go Route Handlers が導入されました。

https://nextjs.org/blog/native-languages-in-nextjs

この記事では、Go Route Handlers を実際に動かしてみた様子を紹介します。

!> Go Route Handlers（`experimental.goRoutes`）は 2026 年 12 月 3 日時点で実験的機能であり、本番環境での利用は推奨されていません。今後のリリースで API や設定形式が変更される可能性があります。

## Go Route Handlers とは

Go Route Handlers は、Next.js の App Router（`app/` ディレクトリ）に `route.ts` の代わりに `route.go` を配置することで、Go 標準ライブラリの `net/http` を使った API エンドポイントを定義できる機能です。React のレンダリング、Server Actions、既存の Route Handlers はそのまま Node.js 上で動作し、`route.go` で記述したエンドポイントだけがネイティブ実行バイナリへコンパイルされます。

[Native Languages in Next.js](https://nextjs.org/blog/native-languages-in-nextjs) では、このタイミングでネイティブ言語対応へ踏み切った背景として、コーディングエージェントの普及によるトレードオフの変化を挙げています。以前は別言語を導入するとチーム全体での言語の切り替えや保守コストが大きかったものの、コーディングエージェントによって Go コードの作成・テスト・保守の負担が下がり、別サービスや別パイプラインを管理するインフラ面の運用負荷が主な障壁になったと説明されています。また、Turbopack（Rust）や TypeScript 7 の Go ベース型チェックなど、Next.js 16 系で進めてきたツールチェインのネイティブ化をランタイム側へ広げる位置付けでもあります。

開発体験と本番実行の双方の制約に合う最初の対応言語として Go が選ばれた理由は、公式ブログで次の 4 点に整理されています。

- インクリメンタルビルドが速く、`next dev` の開発サイクルを妨げにくい
- 標準ライブラリの `net/http` が安定しており、開発者にもコーディングエージェントにも広く知られているため、別途 Web フレームワークを導入せずに記述できる
- 実行時依存のない静的バイナリとしてコンパイルでき、`next start` や `output: 'standalone'` へ組み込みやすい。また、Go 標準のクロスコンパイルの仕組みにより将来のリリースで異なるデプロイ先アーキテクチャへ対応しやすい
- ネットワークスタックと省メモリな実行特性が、API ルートと Next.js サーバー本体の双方に向いている

なお、ネイティブ言語対応は Go に限定する構想ではありません。公式ブログでは、まず Go を最初の対応言語として導入したうえで、今後は Rust を含む他のネイティブ言語へも広げていく方針が示されています。

:::info
公式ブログで報告された本番ワークロードのベンチマークでは、累計アクティブ CPU 時間が `route.ts` の 23.412 秒から `route.go` の 4.546 秒へ 81% 削減されています。
:::

## セットアップ

ここからは実際に Next.js 16.5 のプロジェクトを用意して Go Route Handlers を動かします。Go Route Handlers を動かすには、次の 2 つの前提を満たす必要があります（[route.go API Reference](https://nextjs.org/docs/app/api-reference/file-conventions/route-go)）。

- Go 1.24 以上を `PATH` に通すか、`TURBOPACK_GO` 環境変数で実行ファイルのパスを指定する
- バンドラとして Turbopack を使用すること

### プロジェクトの作成と設定

新しいディレクトリを作成し、Next.js `16.5.0` と React、TypeScript をインストールします。

```bash
mkdir nextjs-go-routes
cd nextjs-go-routes
npm init -y
npm install next@16.5.0 react@19.3.1 react-dom@19.3.1
npm install -D typescript @types/node @types/react @types/react-dom
```

`package.json` の `scripts` に `dev`、`build`、`start` を設定します。

```json:package.json {5-9}
{
  "name": "nextjs-go-routes",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "next": "^16.5.0",
    "react": "^19.3.1",
    "react-dom": "^19.3.1"
  },
  "devDependencies": {
    "@types/node": "^22.20.7",
    "@types/react": "^19.3.3",
    "@types/react-dom": "^19.3.0",
    "typescript": "^5.9.3"
  }
}
```

続いて `next.config.ts` を作成し、`experimental.goRoutes` を有効にします。

```ts:next.config.ts {4-6}
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    goRoutes: true,
  },
};

export default nextConfig;
```

Go 標準ライブラリだけを使う最小構成であれば、`go.mod` を作らなくてもインストール済みの Go ツールチェインのバージョンでコンパイルされます。外部パッケージや Next.js が提供する Go 用 SDK パッケージ（`next/go/proxy` など）をインポートしたい場合は、プロジェクトルートで `go mod init example.com/app` を実行して Go モジュールを用意します。なお、Next.js のビルド時は外部依存が自動ダウンロードされず、`go.sum` も更新されないため、外部パッケージは事前に `go get` などでモジュールキャッシュへ取得しておく必要があります。

## 最小の route.go を動かしてみる

まずは `GET /api/hello` に JSON を返す最小の Go Route Handler を作成します。`app/api/hello/route.go` に次のコードを配置します。

```go:app/api/hello/route.go {1,9}
package route

import (
	"encoding/json"
	"net/http"
	"runtime"
)

func GET(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"message":   "Hello from Go!",
		"goVersion": runtime.Version(),
	})
}
```

`route.go` の記述には次の規約があります。

- パッケージ宣言は `package route` のように `main` 以外のパッケージ名にする（他パッケージから `import` できるライブラリパッケージとして扱う）。`package main` を指定するとコンパイルエラーになる
- HTTP メソッドに対応するトップレベル関数（`GET`、`POST`、`PUT`、`PATCH`、`DELETE`、`HEAD`、`OPTIONS`）を `func(w http.ResponseWriter, r *http.Request)` のシグネチャで `route.go` 内に直接宣言する
- 同じディレクトリに置いた他の `.go` ファイルも同一パッケージとして一緒にコンパイルされ、ヘルパー関数を分割できる。ただし HTTP メソッド関数自体は `route.go` に書く必要がある
- `zz_next_route_*.go` は Next.js のコード生成用に予約されているため作成しない

開発サーバーを起動して動作を確かめます。

```bash
npm run dev
```

起動ログの `Experiments` に `goRoutes` が表示されていれば有効になっています。

```text
▲ Next.js 16.5.0 (Turbopack)
- Local:         http://localhost:3000
✓ Ready in 322ms
- Experiments (use with caution):
  ✓ goRoutes
```

別のターミナルから `curl` で `/api/hello` へリクエストを送ります。

```bash
curl -i http://localhost:3000/api/hello
```

以下のように `200 OK` と Go のランタイムバージョンを含む JSON が返ります。

```text
HTTP/1.1 200 OK
content-type: application/json
...

{"goVersion":"go1.27.4","message":"Hello from Go!"}
```

`route.go` は自動コンパイルにも対応しており、`next dev` の起動中にコードを変更して保存すると、Turbopack が差分を検知してそのルートだけを再コンパイルします。サーバーを再起動せずに次のリクエストから更新後のレスポンスが返ります。

### TypeScript の Route Handler との共存

同じアプリケーション内に従来の TypeScript 製 Route Handler を並べて配置し、Go と Node.js の双方が動作することも確認しておきます。`app/api/node-info/route.ts` を作成します。

```ts:app/api/node-info/route.ts
import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    runtime: "node",
    nodeVersion: process.version,
  });
}
```

`/api/hello` と `/api/node-info` の双方へリクエストを送ると、同じ開発サーバー上でそれぞれ Go と Node.js から応答が返ります。

```sh
$ curl http://localhost:3000/api/hello
{"goVersion":"go1.27.4","message":"Hello from Go!"}

$ curl http://localhost:3000/api/node-info
{"runtime":"node","nodeVersion":"v24.21.0"}
```

なお、`route.ts` と同じ規約で、1 つの URL パスに `route.go` と別の Route Handler や `page.tsx` を同時に配置できません。

## 動的ルートと POST リクエストを扱う

次に、App Router の動的セグメント（`[id]`）、クエリパラメータ、JSON リクエストボディを組み合わせたメモの保存・取得 API を作成します。`POST` で指定 ID のメモをメモリ上に保存し、`GET` でそのメモを読み出す `app/api/notes/[id]/route.go` を配置します。

```go:app/api/notes/[id]/route.go {28,39,50,53-54}
package route

import (
	"encoding/json"
	"net/http"
	"sync"
	"time"
)

type note struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	Body      string `json:"body"`
	UpdatedAt string `json:"updatedAt"`
}

type noteInput struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

var (
	mu    sync.RWMutex
	notes = map[string]note{}
)

func GET(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")

	mu.RLock()
	item, ok := notes[id]
	mu.RUnlock()

	if !ok {
		http.Error(w, "Note not found", http.StatusNotFound)
		return
	}

	if r.URL.Query().Get("format") == "text" {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Write([]byte(item.Title + "\n\n" + item.Body + "\n"))
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(item)
}

func POST(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")

	var input noteInput
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Invalid JSON body", http.StatusBadRequest)
		return
	}
	if input.Title == "" {
		http.Error(w, "Title is required", http.StatusBadRequest)
		return
	}

	item := note{
		ID:        id,
		Title:     input.Title,
		Body:      input.Body,
		UpdatedAt: time.Now().UTC().Format(time.RFC3339),
	}

	mu.Lock()
	notes[id] = item
	mu.Unlock()

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(item)
}
```

このコードのポイントは次の 4 点です。

- 動的セグメントの取得: Go 1.22 以降の標準 API である `r.PathValue("id")` で URL の `[id]` 部分を取得できる。`[...slug]` のような catch-all セグメントでは `r.PathValue("slug")` が各セグメントを `/` で連結した文字列を返すため、個々の値を `[]string` で受け取りたい場合は Next.js が生成する `ParamValues(r, "slug")` ヘルパーを使う
- クエリパラメータの取得: `r.URL.Query().Get("format")` で `?format=text` を判定し、レスポンス形式をプレーンテキストへ切り替えている
- リクエストボディのサイズ制限: `http.MaxBytesReader` で読み込むボディの上限（ここでは 1 MiB）を設定してから `json.NewDecoder` でデコードする
- 並行リクエストへの対応: Go の `net/http` はリクエストごとに goroutine で並行処理されるため、共有マップ `notes` への読み書きを `sync.RWMutex` で保護している

`curl` で `POST` による保存、`GET` による取得（JSON・プレーンテキスト）、未登録 ID への `GET`（404）の応答を順に確認します。

```sh
# POST でメモを保存（201）
$ curl -i -X POST http://localhost:3000/api/notes/meeting \
  -H "Content-Type: application/json" \
  -d '{"title":"定例メモ","body":"Next.js 16.5 の検証を進める"}'
HTTP/1.1 201 Created
content-type: application/json
...

{"id":"meeting","title":"定例メモ","body":"Next.js 16.5 の検証を進める","updatedAt":"2026-12-03T11:23:34Z"}

# GET で保存したメモを JSON として取得
$ curl http://localhost:3000/api/notes/meeting
{"id":"meeting","title":"定例メモ","body":"Next.js 16.5 の検証を進める","updatedAt":"2026-12-03T11:23:34Z"}

# クエリパラメータでプレーンテキスト形式を取得
$ curl "http://localhost:3000/api/notes/meeting?format=text"
定例メモ

Next.js 16.5 の検証を進める

# 未登録の ID（404）
$ curl -i http://localhost:3000/api/notes/unknown
HTTP/1.1 404 Not Found
content-type: text/plain; charset=utf-8
...

Note not found
```

## React ページから Go Route Handler を呼び出す

続いて、React ページから先ほど作成した `/api/notes/[id]` を呼び出す最小の画面を追加します。まず、ルートレイアウトとして `app/layout.tsx` を作成します。

```tsx:app/layout.tsx
import type { ReactNode } from "react";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
```

続いて、`/api/notes/[id]` への保存（`POST`）と取得（`GET`）を `fetch` で呼び出す `app/page.tsx` を作成します。

```tsx:app/page.tsx {24-28,48}
"use client";

import { useState, type SyntheticEvent } from "react";

type Note = {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
};

export default function HomePage() {
  const [id, setId] = useState("meeting");
  const [title, setTitle] = useState("定例メモ");
  const [body, setBody] = useState("Next.js 16.5 の検証を進める");
  const [note, setNote] = useState<Note | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    try {
      const response = await fetch(`/api/notes/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body }),
      });

      if (!response.ok) {
        setNote(null);
        setError(await response.text());
        return;
      }

      const data: Note = await response.json();
      setNote(data);
    } catch {
      setNote(null);
      setError("Failed to save note");
    }
  }

  async function handleLoad() {
    setError(null);

    try {
      const response = await fetch(`/api/notes/${encodeURIComponent(id)}`);

      if (!response.ok) {
        setNote(null);
        setError(await response.text());
        return;
      }

      const data: Note = await response.json();
      setNote(data);
    } catch {
      setNote(null);
      setError("Failed to load note");
    }
  }

  return (
    <main>
      <h1>Next.js Go Routes</h1>
      <form onSubmit={handleSave}>
        <div>
          <label>
            ID{" "}
            <input
              type="text"
              value={id}
              onChange={(e) => setId(e.target.value)}
            />
          </label>
        </div>
        <div>
          <label>
            Title{" "}
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
        </div>
        <div>
          <label>
            Body{" "}
            <input
              type="text"
              size={32}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
        </div>
        <div>
          <button type="submit">Save</button>{" "}
          <button type="button" onClick={handleLoad}>
            Load
          </button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
      {note && <pre>{JSON.stringify(note, null, 2)}</pre>}
    </main>
  );
}
```

クライアント側から見ると、呼び出し先が `route.ts` か `route.go` かを意識する必要はなく、通常どおり `/api/notes/${encodeURIComponent(id)}` へ `fetch` できます。実際に動作している様子も確認できました。

!v(https://videos.ctfassets.net/in6v9lxmm5c8/16vw0GtP2DCiiqBfNq0Vt2/f4a283b175495d8c9066f0ee7d8ceb56/nextjs-go-routes-1.mp4 520x320)

## ビルドの挙動を確認する

続いて本番ビルドを実行し、Go Route Handlers がどのようにビルド・実行されるのかを確かめます。

```bash
npm run build
```

手元での実行では、次のようにビルドが完了しました。

```text
▲ Next.js 16.5.0 (Turbopack)
- Experiments (use with caution):
  ✓ goRoutes

  Creating an optimized production build ...
✓ Compiled successfully in 5.4s
✓ Finished TypeScript in 1953ms
✓ Collecting page data using 7 workers in 477ms
✓ Generating static pages using 7 workers (4/4) in 84ms
✓ Finalizing page optimization in 12ms

Route (app)
┌ ○ /
├ ○ /_not-found
├ ƒ /api/hello
├ ƒ /api/node-info
└ ƒ /api/notes/[id]

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
```

ルート一覧を見ると、`/` が静的生成（`○`）である一方、3 つの API ルートはいずれも動的ルート（`ƒ`）として扱われています。ただし、Next.js 15 以降は `route.ts` の `GET` もデフォルトで動的に実行されるため、`/api/node-info` が `ƒ` なのは Go Route Handlers に限った挙動ではありません。違いは設定で変えられるかどうかです。`route.ts` は `export const dynamic = "force-static"` などのルートセグメント設定で静的生成へ切り替えられますが、Go Route Handlers は常に動的実行となり、ISR、`generateStaticParams`、JavaScript のルートセグメント設定（`dynamic` や `revalidate` など）、静的エクスポートは非対応です。

### 生成される単一の共有バイナリ

ビルド後の `.next/server/` 配下を確認すると、Go の実行バイナリが 1 つだけ生成されていることがわかります。

```bash
ls -lh .next/server/go-routes-*
file .next/server/go-routes-*
cat .next/server/app/api/hello/route.native.json
cat '.next/server/app/api/notes/[id]/route.native.json'
```

出力は次のとおりです。

```text
-rwxr-xr-x@ 1 user  staff   8.8M Dec  3 20:22 .next/server/go-routes-514bfff808d4ae03a0073604defbf3cc
.next/server/go-routes-514bfff808d4ae03a0073604defbf3cc: Mach-O 64-bit executable arm64
{"executable":"go-routes-514bfff808d4ae03a0073604defbf3cc","goos":"darwin","goarch":"arm64","config":{},"route":"/api/hello"}
{"executable":"go-routes-514bfff808d4ae03a0073604defbf3cc","goos":"darwin","goarch":"arm64","config":{},"route":"/api/notes/[id]"}
```

`next dev` では変更したルート単位で再コンパイルされますが、`next build` ではすべての `route.go` が 1 つの Go 実行バイナリへまとめられ、各ルートの `route.native.json` がその共有バイナリを参照する構造になっています。

`file` コマンドの結果が `Mach-O 64-bit executable arm64` となっているとおり、生成されるバイナリはビルドを実行したマシンの OS・アーキテクチャ向けです。現時点ではクロスコンパイルに対応していないため、macOS でビルドした成果物を Linux サーバーへそのままデプロイしても Go Route Handlers は動作しません。デプロイ先と同じ OS・アーキテクチャの環境（CI や Docker コンテナなど）でビルドする必要があります。

また、ビルドは CGO を無効にした状態で行われます。CGO は Go から C 言語のコードを呼び出すための仕組み（`import "C"`）で、これが無効になっているため、SQLite ドライバの `github.com/mattn/go-sqlite3` のように C ライブラリへ依存するパッケージは `route.go` から利用できません。代わりに `modernc.org/sqlite` のような純粋な Go 実装のパッケージを選ぶ必要があります。その代わり、libc などの C ライブラリに依存しない静的バイナリとなるため、実行環境に追加のライブラリをインストールせずに動作します。

### 本番サーバーでの起動確認

ビルド後に `npm run start` で本番サーバーを起動します。

```bash
npm run start
```

起動後、`/api/hello` へリクエストを送ると、コンパイルされた共有バイナリから開発時と同じ JSON が返ります。

```sh
$ curl http://localhost:3000/api/hello
{"goVersion":"go1.27.4","message":"Hello from Go!"}
```

本番環境ではコンパイル済みバイナリを実行するため、サーバーに Go ツールチェインをインストールしておく必要はありません。

:::info
[Native Languages in Next.js](https://nextjs.org/blog/native-languages-in-nextjs) では、`next start` 自体を Go で書き直し、`route.go` 宛のリクエストを Node.js を経由せず直接 Go で処理する `next start --experimental-new-server` オプションもあわせて紹介されています。
:::

## まとめ

- Next.js 16.5 で実験的に導入された Go Route Handlers は、`experimental.goRoutes: true` を有効にすることで、App Router 配下に `route.go` を置いて Go の `net/http` ベースで API エンドポイントを記述できる
- `route.go` は `package main` ではなく `package route` のように `main` 以外のパッケージ名で宣言し、`GET` や `POST` などのトップレベル関数を直接定義する
- 動的セグメントは `r.PathValue`、クエリパラメータは `r.URL.Query()` で受け取れ、同じアプリケーション内の TypeScript 製 `route.ts` や React ページと共存できる
- `next dev` では変更したルートだけが自動で再コンパイルされ、`next build` ではすべての `route.go` が 1 つの共有実行バイナリへまとめられる
- 現時点では Go 1.24 以上と Turbopack が必須であり、常に動的実行になる
- クロスコンパイルには対応しておらず、ビルドしたマシンと同じ OS・アーキテクチャ向けのバイナリが生成される
- ビルドは CGO 無効で行われるため、C ライブラリに依存する Go パッケージは利用できない

## 参考

- [Native Languages in Next.js | Next.js Blog](https://nextjs.org/blog/native-languages-in-nextjs)
- [Next.js 16.5 | Next.js Blog](https://nextjs.org/blog/next-16-5)
- [File-system conventions: route.go | Next.js Documentation](https://nextjs.org/docs/app/api-reference/file-conventions/route-go)
- [PR #101898: Go routes: compile route.go/proxy.go directories as importable packages, not package main](https://github.com/vercel/next.js/pull/101898)
- [PR #101985: Go routes: compile all route.go handlers into one binary for production builds](https://github.com/vercel/next.js/pull/101985)
- [PR #102362: Support output: 'standalone' with experimental.goRoutes](https://github.com/vercel/next.js/pull/102362)
