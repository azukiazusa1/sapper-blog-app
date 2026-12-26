---
id: FwahN1xtu92Cb0b5r8EXX
title: "Redux チームによるフルスタック React フレームワーク Redux Waypoint を試してみた"
slug: "try-redux-waypoint"
about: "Redux Waypoint は Redux チームが開発した Vite ベースのフルスタック React フレームワークです。この記事では Redux Waypoint v0.10.0 の設計と主要な機能を最小の読書リストアプリで試します。"
createdAt: "2026-12-26T14:29+09:00"
updatedAt: "2026-12-26T14:29+09:00"
tags: ["React"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/6se63XJ1hUoLiSXnwCiaio/c7c0b215c3683fda37694d39b17a806d/hiroshima-okonomiyaki_24200-768x591.png"
  title: "広島風お好み焼きのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "Redux Waypoint のルート `actions` で入力不備をフォームへ返す方法と、アクション成功時のデフォルトの挙動として正しいものはどれですか？"
      answers:
        - text: "`response({ issues }, { status: 422 })` でバリデーションエラーを返し、アクション成功時は現在のルートと親レイアウトの `loader` が自動で再検証される"
          correct: true
          explanation: "記事のとおり、`issues` を持つバリデーション応答は HTTP `422` として型チェックされ、アクションが成功するとデフォルトで現在のルートと親レイアウトの `loader` がまとめて再実行されます。"
        - text: "`response({ issues }, { status: 400 })` でバリデーションエラーを返し、アクション成功後はコンポーネント側で手動リロードを呼び出す必要がある"
          correct: false
          explanation: "バリデーション応答のステータスは `422` であり、アクション成功時の再検証はデフォルトで自動実行されます。"
        - text: "ハンドラ内で例外を `throw` して入力エラーを返し、アクション成功時は対象ルート自身の `loader` だけが再実行される"
          correct: false
          explanation: "入力不備は例外ではなく `response({ issues }, { status: 422 })` で返し、成功時の再検証には親レイアウトの `loader` も含まれます。"
        - text: "`preserve` を指定すると自動で HTTP `422` 応答になり、アクション成功時は Redux ストアの全 slice が初期値へリセットされる"
          correct: false
          explanation: "`preserve` はバリデーション失敗時に入力値をフォームへ保持するための指定であり、ブラウザ側で更新したトップレベルの slice は次の画面遷移まで上書きされません。"
    - question: "ルートの `loader` で `await` せずに未解決の Promise を返した場合の挙動として、正しいものはどれですか？"
      answers:
        - text: "コンポーネントの `data` prop には Promise がそのまま渡るため、描画前にコンポーネント内で `use()` を呼び出す必要がある"
          correct: false
          explanation: "未解決の Promise を返しても、コンポーネントへ渡される `data` 側のフィールドは解決済みの配列などの値として推論・供給されます。"
        - text: "同じモジュールから `Pending` を export しておくと、レイアウトなど準備できた部分を先に描画し、解決後に React Flight 経由で差し替えられる"
          correct: true
          explanation: "記事で解説したとおり、`loader` が未解決の Promise を返すと `Pending` が Suspense のフォールバックとして先に表示され、Promise 解決時に React Flight によるストリーミングで本体の描画へ切り替わります。"
        - text: "`loader` は自動的にブラウザ側で実行されるようになり、サーバーサイドレンダリングは無効化される"
          correct: false
          explanation: "`loader` は引き続きサーバー側で実行され、Vite プラグインによってブラウザバンドルから分離されます。"
        - text: "完了を待ってから返す方式へ切り替えたい場合は、コンポーネント側の型注釈と JSX も書き換える必要がある"
          correct: false
          explanation: "`loader` に `async` と `await` を付けて完了を待ってから返す方式へ切り替えても `data` の型と値は変わらず、コンポーネント側は取得方式を気にする必要がありません。"

published: true
---
!> 2026 年 12 月現在、Redux Waypoint は `v1.0` リリース前の開発段階（`v0.10.0`）です。今後のリリースで API や型生成の仕様が変わる可能性があるため、最新情報は[公式ドキュメント](https://waypoint.reduxjs.org/)を確認してください。また、動作要件として Node.js 24.x 系（24.20.0 以上）または 26.0.0 以上（25.x は対象外）が必要です。

2026 年 12 月 21 日に Redux チームが発表した [Redux Waypoint](https://waypoint.reduxjs.org/) は、ルーティング、サーバーサイドのデータ取得・更新、React Server Components（RSC）によるストリーミング描画、そして Redux ストアを 1 つに統合したフルスタック React フレームワークです。

この記事では、Redux Waypoint `v0.10.0` の設計思想と主要な機能を、最小の読書リストアプリを動かしながら紹介します。

## Redux Waypoint とは

Redux Waypoint は、もともとは URL と Redux ストアを同期する小さなライブラリ `redux-router` から始まりました。[発表ブログ（Introducing Redux Waypoint）](https://waypoint.reduxjs.org/blog/introducing-redux-waypoint)では、「`/products/123` へのリンクをクリックした時点でどのデータが必要かルーターは知っているのに、なぜコンポーネントのマウントを待ってから取得するのか」という問いが出発点だったと説明されています。クリック遷移とサーバーへのアクセスの両方を同じコードで扱う仕組みを突き詰めた結果、SSR とハイドレーションまで含むフルスタックフレームワークへ発展しました。

主な特徴は次のとおりです。

- 設定ベースとファイルベースの両方に対応したルーティングとネストレイアウト
- ルートモジュールにサーバー実行の `loader`・`actions`・`middleware` と UI コンポーネントを同居させ、Vite プラグイン（`@reduxjs/waypoint-vite`）がサーバーコードをブラウザバンドルから分離する構成
- `.server.tsx` の拡張子だけで定義できる React Server Components と、未解決の Promise を React のストリーミング向けシリアライズ形式（React Flight）で段階的に配信するストリーミング描画
- 任意のコンポーネントに独自の `loader`・`Pending`・`ErrorBoundary`・`select` を定義できる Managed Components
- サーバーリクエストごとに新しい Redux ストアを生成してブラウザへ引き継ぎ、段階的に Redux Toolkit や [RTK Query](https://redux-toolkit.js.org/rtk-query/overview)（Redux Toolkit 組み込みのデータフェッチ・キャッシュ管理ツール）を追加できる設計

フレームワークの土台には Redux がありますが、画面遷移やサーバーデータの取得・更新だけなら Redux のコードを書かずに使い始められます。

## プロジェクトの作成と基本構成

Redux Waypoint `v0.10.0` のプロジェクトは `@reduxjs/create-waypoint` を使って作成できます。

以下のコマンドで最小テンプレートのプロジェクトを作成し、依存関係をインストールして開発サーバーを起動します。

```bash
npx @reduxjs/create-waypoint@0.10.0 my-waypoint-app -y
cd my-waypoint-app
npm run dev
```

開発サーバーを起動した後、ターミナルに表示された URL（通常は `http://localhost:5173/`）を開きます。初期テンプレートのまま起動すると、次のように「Hello, Waypoint!」と表示されます。

![開発サーバーを起動して http://localhost:5173/ を開いた初期画面（Hello, Waypoint!）](https://images.ctfassets.net/in6v9lxmm5c8/1n7ZtgV1ObztyAxyz3CPoz/b8443f852c388cfe8ef239cdabd61109/try-redux-waypoint-1.png)

最小テンプレートには `@reduxjs/toolkit` と `react-redux` も最初から含まれているため、後述する Redux ストア連携のために追加パッケージをインストールする必要はありません。

生成される初期ファイル構成は次のとおりです。

```text
my-waypoint-app/
├── package.json
├── routes.ts
├── routes/
│   └── home.tsx
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
└── waypoint.d.ts
```

`vite.config.ts` では `@reduxjs/waypoint-vite` の `waypoint()` プラグインを登録します。内部で `@vitejs/plugin-rsc` を構成し、サーバーコードとブラウザコードの分離や型生成をまとめて担います。

```ts:vite.config.ts
import { waypoint } from '@reduxjs/waypoint-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [waypoint()],
})
```

ルーティングはプロジェクトルートの `routes.ts` で定義します。`routes.ts`（または `routes.js`）を置かない場合は、`routes/` ディレクトリの構造から URL を自動認識する[ファイルベースルーティング](https://waypoint.reduxjs.org/docs/guides/file-based-routing/)へ切り替わります。この記事では構成を明示できる設定ベースルーティングを使います。以下は記事全体で作成する 4 つのルートをまとめた定義です。

```ts:routes.ts
import { defineRoutes, index, layout, route } from '@reduxjs/waypoint'

export const routes = defineRoutes([
  layout('./routes/layout.tsx', [
    index('./routes/home.tsx'),
    route('books/:id', './routes/book.tsx'),
    route('recommendations', './routes/recommendations.tsx'),
    route('about', './routes/about.server.tsx'),
  ]),
])
```

`layout()` で子ルートを囲むと、複数ページで共通のレイアウトを共有できます。各ルートで使う `Route.Props` や `Route.LoaderArgs` といった型は、開発サーバー起動時や `npx waypoint typegen` の実行時に `waypoint.d.ts` へ自動生成されます。

以降の例では、書籍とレビューをサーバー側のメモリ上に保持する `books.server.ts` を用意します。`.server.ts` のサフィックスを付けたファイルはサーバー専用モジュールとして扱われ、クライアント側の描画コードから直接 import するとビルドエラーになります。

```ts:books.server.ts
export interface Book {
  id: string
  title: string
  author: string
  read: boolean
}

export interface Review {
  id: string
  author: string
  comment: string
  spoiler: boolean
}

const books: Book[] = [
  { id: '1', title: 'The Hobbit', author: 'J.R.R. Tolkien', read: false },
  { id: '2', title: 'A Wizard of Earthsea', author: 'Ursula K. Le Guin', read: true },
  { id: '3', title: 'Dune', author: 'Frank Herbert', read: false },
]

const reviewsByBookId: Record<string, Review[]> = {
  '1': [
    { id: 'r1', author: 'Alice', comment: '冒険のテンポがよく読みやすい名作です。', spoiler: false },
    { id: 'r2', author: 'Bob', comment: '終盤でスマウグがバルドに倒される展開が印象的でした。', spoiler: true },
  ],
  '2': [
    { id: 'r3', author: 'Carol', comment: '魔法の言葉の仕組みが丁寧に描かれています。', spoiler: false },
    { id: 'r4', author: 'Dave', comment: '影の正体がゲド自身だったと判明する場面が秀逸です。', spoiler: true },
  ],
  '3': [
    { id: 'r5', author: 'Eve', comment: '砂漠の生態系と政治劇のスケールに圧倒されます。', spoiler: false },
  ],
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function listBooks(): Book[] {
  return structuredClone(books)
}

export function getBook(id: string): Book | undefined {
  const book = books.find((b) => b.id === id)
  return book ? structuredClone(book) : undefined
}

export function addBook(title: string, author: string): Book {
  const nextId = String(books.length + 1)
  const created: Book = { id: nextId, title, author, read: false }
  books.push(created)
  return structuredClone(created)
}

export function toggleBookRead(id: string): Book | undefined {
  const book = books.find((b) => b.id === id)
  if (!book) return undefined
  book.read = !book.read
  return structuredClone(book)
}

export async function getBookReviews(bookId: string, delayMs = 600): Promise<Review[]> {
  await sleep(delayMs)
  return structuredClone(reviewsByBookId[bookId] ?? [])
}

export async function getRecommendations(delayMs = 800): Promise<Pick<Book, 'id' | 'title' | 'author'>[]> {
  await sleep(delayMs)
  return [
    { id: '101', title: 'The Left Hand of Darkness', author: 'Ursula K. Le Guin' },
    { id: '102', title: 'Neuromancer', author: 'William Gibson' },
  ]
}
```

このモジュールでは、書籍の一覧取得・追加・既読更新を即座に返す関数に加え、ストリーミングや待機状態の動作を確認するために遅延を入れた非同期関数（`getBookReviews`・`getRecommendations`）を定義しています。

## ルートの `loader` と `actions` でデータを取得・更新する

ルートモジュールから `loader` 関数を export すると、URL がそのルートに一致した際にサーバー側で実行され、戻り値がコンポーネントの `data` prop へ渡されます。サーバー側のデータを変更したい場合は `actions` オブジェクトを export し、コンポーネントの `actions` prop として渡されるアクション関数を `<Form>` や [`useAction`](https://waypoint.reduxjs.org/docs/guides/actions/) へ渡します。

まず、全ページ共通のヘッダーで未読冊数を表示するレイアウトを作成します。

```tsx:routes/layout.tsx
import { Link } from '@reduxjs/waypoint'
import { listBooks } from '../books.server'

export function loader() {
  const unreadCount = listBooks().filter((book) => !book.read).length
  return { unreadCount }
}

export default function Layout({ data, children }: Route.Props) {
  return (
    <div>
      <header>
        <nav>
          <Link to="/">Books</Link>
          <Link to="/recommendations">Recommendations</Link>
          <Link to="/about">About (RSC)</Link>
        </nav>
        <span>Unread: {data.unreadCount}</span>
      </header>
      <main>{children}</main>
    </div>
  )
}
```

続いて、書籍の一覧表示・既読ステータスの切り替え・新規追加を実装した `routes/home.tsx` を作成します。

```tsx:routes/home.tsx {8-10,15-18,47-50,56-59}
import { action, Form, Link, response } from '@reduxjs/waypoint'
import { addBook, listBooks, toggleBookRead } from '../books.server'

export function loader() {
  return { books: listBooks() }
}

export const actions = {
  add: action({
    preserve: ['title', 'author'],
    handler(input: { title: string; author: string }) {
      const title = typeof input?.title === 'string' ? input.title.trim() : ''
      const author = typeof input?.author === 'string' ? input.author.trim() : ''
      if (!title || !author) {
        return response(
          { issues: [{ message: 'タイトルと著者名を入力してください。' }] },
          { status: 422 },
        )
      }
      return { book: addBook(title, author) }
    },
  }),
  toggleRead: action({
    handler(input: { id: string }) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const updated = toggleBookRead(id)
      if (!updated) {
        return response({ issues: [{ message: '書籍が見つかりません。' }] }, { status: 422 })
      }
      return { book: updated }
    },
  }),
}

export default function Home({ data, actions }: Route.Props) {
  return (
    <section>
      <h1>Reading List</h1>
      <ul>
        {data.books.map((book) => (
          <li key={book.id}>
            <Link to="/books/:id" params={{ id: book.id }}>
              {book.title}
            </Link>
            <span>({book.author})</span>
            <span>{book.read ? '[既読]' : '[未読]'}</span>
            <Form action={actions.toggleRead}>
              <input type="hidden" name="id" value={book.id} />
              <button type="submit">{book.read ? '未読に戻す' : '既読にする'}</button>
            </Form>
          </li>
        ))}
      </ul>

      <h2>書籍を追加</h2>
      <Form action={actions.add}>
        {(result) => {
          const titleField = result?.field('title')
          const authorField = result?.field('author')
          return (
            <div>
              <label>
                タイトル: <input name="title" defaultValue={titleField?.value ?? ''} />
              </label>
              <label>
                著者: <input name="author" defaultValue={authorField?.value ?? ''} />
              </label>
              <button type="submit">追加</button>
              {result?.status === 'invalid' && (
                <p role="alert">{result.issues[0]?.message}</p>
              )}
            </div>
          )
        }}
      </Form>
    </section>
  )
}
```

このコードの説明は以下のとおりです。

- `action()` の `handler` 内で入力エラーを返すときは、`response()`・`issues` 配列・`status: 422` の 3 つを組み合わせて `response({ issues: [...] }, { status: 422 })` とする。どれか 1 つでも欠けるとバリデーションエラー（`result.status === 'invalid'`）にならない
- `preserve: ['title', 'author']` を指定すると、バリデーションに失敗した際、送信済みの入力値が `result?.field('title')?.value` で返り、フォームの入力内容を保持できる
- `<Form action={actions.toggleRead}>` は POST の送信先と、どのアクションを呼び出すかを示す hidden フィールドを自動で埋め込むため、`method` 属性を指定する必要がない。また JavaScript の読み込み前でもネイティブフォームとして動作する
- アクションが成功すると、デフォルトで[自動再検証（Revalidation）](https://waypoint.reduxjs.org/docs/guides/revalidation/)が走り、現在のルートと親レイアウト（`routes/layout.tsx`）の `loader` がまとめて再実行される。後述する Managed Components も、画面に表示されているものは再検証の対象に含まれる

実際に試してみると、以下の挙動が確認できます。

1. 初期表示で 3 冊の書籍とヘッダーの `Unread: 2` が表示される
2. 入力欄が空のまま「追加」を押すと「タイトルと著者名を入力してください。」が表示される
3. `The Hobbit` の「既読にする」を押すと行表示が `[既読]` になると同時に親レイアウトの `Unread: 1` も自動で更新される
4. 新たに `Foundation` を追加すると一覧へ反映され、ヘッダーも `Unread: 2` へ戻る

!v(https://videos.ctfassets.net/in6v9lxmm5c8/4xaJ3HtAlmvtMjmS4jhrxK/de4a0ffaad8ba43ba4a744d867e5cb55/try-redux-waypoint-2.mp4 760x600)

ビルド後の `dist/client/` 配下を見ても、`books.server.ts` に書いたサーバーデータや関数はブラウザバンドルへ一切含まれていないことを確認できました。

## Promise を返す `loader` とストリーミング描画

ルートの `loader` で `await` を使うと、すべてのデータ取得が完了するまでレスポンスの送信を待つようになります。`await` せずに `loader` が未解決の Promise をオブジェクトのフィールドとしてそのまま返すと、Waypoint はレイアウトなどの準備できた部分を先に描画し、遅いデータだけ React Flight 経由で[ストリーミング配信](https://waypoint.reduxjs.org/docs/guides/streaming/)します。

:::info
React Flight は、React Server Components（RSC）の土台となるストリーミング通信プロトコルです。通常の JSON では扱えない未解決の Promise や JSX の描画結果をチャンク単位でサーバーからブラウザへ順番に送れます。Redux Waypoint では、開発者が Server Component を書かなくても、通常の `loader` から Promise を返すことでこの仕組みを利用できます。
:::

`routes/recommendations.tsx` では、`getRecommendations()` を `await` せずに返し、待機中の `Pending` と失敗時の `ErrorBoundary` を同じファイルから export します。

```tsx:routes/recommendations.tsx {4,7-9}
import { getRecommendations } from '../books.server'

export function loader() {
  return { recommendations: getRecommendations() }
}

export function Pending() {
  return <p role="status">おすすめ書籍を読み込み中...</p>
}

export function ErrorBoundary() {
  return <p role="alert">おすすめ書籍の取得に失敗しました。</p>
}

export default function Recommendations({ data }: Route.Props) {
  return (
    <section>
      <h1>Recommendations</h1>
      <ul>
        {data.recommendations.map((book) => (
          <li key={book.id}>
            {book.title} ({book.author})
          </li>
        ))}
      </ul>
    </section>
  )
}
```

`loader` は Promise を返していますが、コンポーネント側の `data.recommendations` は解決済みの配列型として推論されます。待機中は `Pending` が Suspense のフォールバックとして表示され、Promise が解決した時点で `Recommendations` に切り替わります。

なお、`Pending` を export しない場合はそのルート専用の Suspense 境界が作られません。親ルートに境界があればそのフォールバックへ待機が伝播し、親にも境界がなければ、直接アクセス時は解決までページ全体の描画を待ち、クライアント遷移時は遷移前の画面を表示したまま解決を待ちます。

ヘッダーの `Recommendations` リンクをクリックして `/recommendations` へ遷移したときの様子が次の動画です。ヘッダーを保ったまま `Pending` の待機表示が先に現れ、データ到着後に一覧へ切り替わる流れを確認できます。

!v(https://videos.ctfassets.net/in6v9lxmm5c8/DFRpPQwXTtzmlQp4vh2xt/aade43090e61530b8cadd1a4e59ef831/try-redux-waypoint-3.mp4 760x232)

約 800ms 後に「おすすめ書籍を読み込み中...」から 2 冊のおすすめ書籍へ差し替わりました。`loader` に `async` / `await` を付けて完了を待ってから返す方式へ切り替えても、`data.recommendations` の型と値は変わらないため、コンポーネント側は `loader` の取得方式を気にする必要がないのが特徴です。

## Managed Components でコンポーネント単位にデータを取得する

ルート単位の `loader` は URL に紐づくデータの先読みに適しています。しかし、「詳細ページのボタンを押したときだけレビュー一覧をサーバーから取得したい」「複数のページで使い回すウィジェットに独自のデータ取得を持たせたい」といったケースでは、ページ遷移を伴わない取得が必要になります。

Redux Waypoint の [Managed Components](https://waypoint.reduxjs.org/docs/guides/components/) は、任意のコンポーネントに独自のサーバー `loader`・`Pending`・`ErrorBoundary`・`select` を定義できる機能です。親からは通常の props を渡せば、画面上に描画されたタイミングで Waypoint がそのコンポーネントの `loader` のみをサーバー上で実行します。

デフォルトでは、プロジェクトルートの `components/` 配下にある `.tsx` ファイルで `loader`・`select`・`Pending`・`ErrorBoundary` のいずれかを export すると、Vite プラグインが Managed Component として認識し、`waypoint.d.ts` に `Component` 名前空間を生成します。親コンポーネントの JSX 側で `data` や `loaderData` の受け渡しを求められないようにするため、`tsconfig.json` に `"jsxImportSource": "@reduxjs/waypoint"` を指定します。あわせて `components` や後続で追加する `store.ts`・`preferences.ts` を `include` に加えて型チェック対象に含めます。

```json:tsconfig.json {3-6}
{
  "extends": "@reduxjs/waypoint/tsconfig.json",
  "compilerOptions": {
    "jsxImportSource": "@reduxjs/waypoint"
  },
  "include": ["routes", "components", "store.ts", "preferences.ts", "waypoint.d.ts"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

まず、`bookId` を受け取ってレビューを取得する Managed Component `components/BookReviews.tsx` を作成します。

```tsx:components/BookReviews.tsx {3,7,15,19}
import { getBookReviews } from '../books.server'

export type Inputs = {
  bookId: string
}

export async function loader({ props }: Component.LoaderArgs) {
  if (typeof props?.bookId !== 'string' || !/^\d+$/.test(props.bookId)) {
    throw new Error('不正な書籍 ID です')
  }
  const reviews = await getBookReviews(props.bookId)
  return { reviews }
}

export function Pending({ bookId }: Component.PendingProps) {
  return <p role="status">書籍 #{bookId} のレビューを取得中...</p>
}

export function ErrorBoundary({ error, retry }: Component.ErrorBoundaryProps) {
  return (
    <div role="alert">
      <p>レビューの取得に失敗しました: {error.message}</p>
      {retry && (
        <button type="button" onClick={retry}>
          再試行
        </button>
      )}
    </div>
  )
}

export default function BookReviews({ data }: Component.Props) {
  return (
    <div>
      <h2>読者レビュー</h2>
      <ul>
        {data.reviews.map((review) => (
          <li key={review.id}>
            <strong>{review.author}</strong>: {review.comment}
            {review.spoiler && ' [ネタバレ注意]'}
          </li>
        ))}
      </ul>
    </div>
  )
}
```

Managed Component の作成時には次の点に注意が必要です。

- 親から受け取る props は `Inputs` 型として export する。値はサーバーへ JSON として送られるため、文字列・数値・真偽値・プレーンオブジェクトなどシリアライズ可能な値に限られる（JSX を渡したい場合は `children` として別定義する）
- ブラウザから直接コンポーネントの `loader` を呼び出せるため、TypeScript の型チェックだけに頼らず `loader` 内で入力値を検証し、アクセス権を確認する
- `loader` がサーバー側で例外を投げた場合、例外の詳細はサーバー側に表示される。ブラウザの `ErrorBoundary` には Waypoint が用意する安全な定型メッセージ（`Unable to load this component.` など）が `error.message` として渡される

続いて、書籍詳細ページ `routes/book.tsx` から条件付きで `<BookReviews>` を描画します。存在しない書籍 ID には `response({ book: null }, { status: 404 })` を返します。

```tsx:routes/book.tsx {9,39}
import { useState } from 'react'
import { Link, response } from '@reduxjs/waypoint'
import { getBook } from '../books.server'
import BookReviews from '../components/BookReviews'

export function loader({ params }: Route.LoaderArgs) {
  const book = params.id ? getBook(params.id) : undefined
  if (!book) {
    return response({ book: null }, { status: 404 })
  }
  return { book }
}

export default function BookDetail({ data }: Route.Props) {
  const [showReviews, setShowReviews] = useState(false)

  if (!data.book) {
    return (
      <section>
        <h1>書籍が見つかりません</h1>
        <Link to="/">一覧へ戻る</Link>
      </section>
    )
  }

  return (
    <section>
      <p>
        <Link to="/">← 一覧へ戻る</Link>
      </p>
      <h1>{data.book.title}</h1>
      <p>著者: {data.book.author}</p>
      <p>ステータス: {data.book.read ? '既読' : '未読'}</p>

      <button type="button" onClick={() => setShowReviews((prev) => !prev)}>
        {showReviews ? 'レビューを閉じる' : 'レビューを読み込む'}
      </button>

      {showReviews && <BookReviews bookId={data.book.id} />}
    </section>
  )
}
```

ブラウザで `/books/1` を開くと、初期状態ではレビューの通信は発生しません。「レビューを読み込む」ボタンをクリックした瞬間に、URL は `/books/1` のまま変わらずに `BookReviews` の `loader` だけがサーバーへリクエストされ、`Pending` の待機表示を経てレビュー一覧が描画されることを確認できました。また、`/books/999` へ直接アクセスすると HTTP ステータス `404` とともに「書籍が見つかりません」が返されます。

## Redux ストアとの統合と `select` による状態の合成

ここまでは Redux のコードを 1 行も書いていませんが、実際には Waypoint が内部で Redux ストアを常に構成しています。サーバーリクエストごとに新しいストアが作られてブラウザへスナップショットが引き継がれ、ブラウザ上ではクライアント遷移をまたいで同じストアが維持されます。

ここにアプリケーション独自のクライアント状態を追加すると、サーバーから取得した `loader` の結果と Redux ストアの状態を `select` 関数で合成できます。例として、「ネタバレを含むレビューを隠す」設定を Redux Toolkit の slice で管理し、どの書籍ページへ移動しても設定が引き継がれるようにしてみます。なお、ページを再読み込みするとストアは作り直され、設定は初期値に戻ります。再読み込み後も設定を残したい場合の方法として、[公式ガイド](https://waypoint.reduxjs.org/docs/guides/redux/)では Cookie の利用が案内されています。

まず、`preferences.ts` にネタバレ表示の切り替えを担う slice を定義します。

```ts:preferences.ts
import { createSlice } from '@reduxjs/toolkit'

export const preferences = createSlice({
  name: 'preferences',
  initialState: { hideSpoilers: false },
  reducers: {
    toggleHideSpoilers(state) {
      state.hideSpoilers = !state.hideSpoilers
    },
  },
})

export const { toggleHideSpoilers } = preferences.actions
```

続いて、プロジェクトルートの `store.ts` で [`defineStore`](https://waypoint.reduxjs.org/docs/guides/redux/) にこの reducer を登録します。Vite プラグインはルートの `store.ts`（または `store.js`）を自動で検出します。

```ts:store.ts
import { defineStore } from '@reduxjs/waypoint'
import { preferences } from './preferences'

const createStore = defineStore({
  reducer: { preferences: preferences.reducer },
})

export default createStore
export type AppStore = ReturnType<typeof createStore>
export type AppState = ReturnType<AppStore['getState']>
```

次に、通常の React Redux の `useSelector` と `useDispatch` を使って設定を切り替える `components/SpoilerFilter.tsx` を作成します。このファイルは `loader` や `select` を export していないため、普通のクライアントコンポーネントとして扱われます。

```tsx:components/SpoilerFilter.tsx
import { useDispatch, useSelector } from 'react-redux'
import { toggleHideSpoilers } from '../preferences'
import type { AppState } from '../store'

export default function SpoilerFilter() {
  const dispatch = useDispatch()
  const hideSpoilers = useSelector((state: AppState) => state.preferences.hideSpoilers)

  return (
    <label>
      <input
        type="checkbox"
        checked={hideSpoilers}
        onChange={() => dispatch(toggleHideSpoilers())}
      />
      ネタバレを隠す
    </label>
  )
}
```

作成した `SpoilerFilter` を書籍詳細ページ `routes/book.tsx` に配置します。

```tsx:routes/book.tsx {5,40}
import { useState } from 'react'
import { Link, response } from '@reduxjs/waypoint'
import { getBook } from '../books.server'
import BookReviews from '../components/BookReviews'
import SpoilerFilter from '../components/SpoilerFilter'

export function loader({ params }: Route.LoaderArgs) {
  const book = params.id ? getBook(params.id) : undefined
  if (!book) {
    return response({ book: null }, { status: 404 })
  }
  return { book }
}

export default function BookDetail({ data }: Route.Props) {
  const [showReviews, setShowReviews] = useState(false)

  if (!data.book) {
    return (
      <section>
        <h1>書籍が見つかりません</h1>
        <Link to="/">一覧へ戻る</Link>
      </section>
    )
  }

  return (
    <section>
      <p>
        <Link to="/">← 一覧へ戻る</Link>
      </p>
      <h1>{data.book.title}</h1>
      <p>著者: {data.book.author}</p>
      <p>ステータス: {data.book.read ? '既読' : '未読'}</p>

      <div>
        <button type="button" onClick={() => setShowReviews((prev) => !prev)}>
          {showReviews ? 'レビューを閉じる' : 'レビューを読み込む'}
        </button>
        <SpoilerFilter />
      </div>

      {showReviews && <BookReviews bookId={data.book.id} />}
    </section>
  )
}
```

最後に、先ほどの `components/BookReviews.tsx` へ `select` 関数を追加します。`select` は第 1 引数に Redux ストアの `state`、第 2 引数に `{ loaderData, props }` を受け取り、戻り値がコンポーネントの `data` prop になります。

```tsx:components/BookReviews.tsx {2,16-24,47-49}
import { getBookReviews } from '../books.server'
import type { AppState } from '../store'

export type Inputs = {
  bookId: string
}

export async function loader({ props }: Component.LoaderArgs) {
  if (typeof props?.bookId !== 'string' || !/^\d+$/.test(props.bookId)) {
    throw new Error('不正な書籍 ID です')
  }
  const reviews = await getBookReviews(props.bookId)
  return { reviews }
}

export function select(state: AppState, { loaderData }: Component.SelectArgs) {
  const reviews = state.preferences.hideSpoilers
    ? loaderData.reviews.filter((review) => !review.spoiler)
    : loaderData.reviews
  return {
    reviews,
    hiddenCount: loaderData.reviews.length - reviews.length,
  }
}

export function Pending({ bookId }: Component.PendingProps) {
  return <p role="status">書籍 #{bookId} のレビューを取得中...</p>
}

export function ErrorBoundary({ error, retry }: Component.ErrorBoundaryProps) {
  return (
    <div role="alert">
      <p>レビューの取得に失敗しました: {error.message}</p>
      {retry && (
        <button type="button" onClick={retry}>
          再試行
        </button>
      )}
    </div>
  )
}

export default function BookReviews({ data }: Component.Props) {
  return (
    <div>
      <h2>読者レビュー</h2>
      {data.hiddenCount > 0 && (
        <p>ネタバレを含むレビュー {data.hiddenCount} 件を非表示にしています</p>
      )}
      <ul>
        {data.reviews.map((review) => (
          <li key={review.id}>
            <strong>{review.author}</strong>: {review.comment}
            {review.spoiler && ' [ネタバレ注意]'}
          </li>
        ))}
      </ul>
    </div>
  )
}
```

この仕組みでは、サーバーから取得した全件のレビューが `loaderData.reviews` に保持されたまま、`select` が Redux ストアの `hideSpoilers` を参照して表示用の `data` を計算します。

:::warning
`loaderData` 自体はブラウザへ転送されるため、`select` は表示フィルタのような UI 加工に使い、閲覧権限のないデータや秘匿フィールドの除外は必ずサーバー側の `loader` で行います。
:::

また、Redux ストアのうちブラウザ側で更新したトップレベルの slice は、次の画面遷移が確定するまでストリーミングや再検証で上書きされない仕組みになっています。そのため、UI の設定値を持つ slice とサーバー側の再検証で更新するデータは分けて管理することが[公式ガイド](https://waypoint.reduxjs.org/docs/guides/redux/)で推奨されています。複数コンポーネント間で同じサーバーリソースのキャッシュを共有したい場合は、[RTK Query の統合機能](https://waypoint.reduxjs.org/docs/guides/rtk-query/)を使ってサーバー側の `loader` でクエリを先読みし、ブラウザ側の `useQuery` フックからキャッシュ結果をそのまま利用できます。

<details>
<summary>なぜ UI 設定の slice とサーバーデータの slice を分ける必要があるのか</summary>

Waypoint ではサーバー側の `loader` からも `store.dispatch()` で slice を更新できます。ただし、サーバーはリクエストごとに初期状態からストアを生成するため、ストリーミングや再検証のたびにブラウザ側のストアを無条件に上書きすると、ユーザーが操作したばかりの UI 状態（チェックボックスなど）が初期値へ巻き戻ってしまいます。

これを防ぐため、Waypoint はブラウザ側で 1 度でも更新されたトップレベルの slice を丸ごと保護し、次の画面遷移が確定するまでサーバーからの更新を適用しません。保護の単位がプロパティ単位ではなくトップレベル slice 単位であるため、次のように UI 設定とサーバーデータを同じ slice へ同居させると問題が起きます。

```ts
// 避けたい構成: UI 設定とサーバーデータが同じトップレベル slice に同居している
type AppSliceState = {
  hideSpoilers: boolean // ブラウザ操作で更新する UI 設定
  books: Book[] // サーバーの loader が dispatch して更新する一覧
}
```

この構成でユーザーが `hideSpoilers` を 1 回でも切り替えると、その slice 全体が保護対象になります。結果として、同じページ上で書籍を追加して再検証が走っても、サーバーから届いた新しい `books` まで保護に弾かれて反映されなくなります。

今回のサンプルのようにサーバーデータを slice へ入れず `loader` の戻り値（`loaderData`）として扱うか、UI 設定用の slice（`preferences`）とサーバーデータ用の slice をトップレベルで分けておけばこの衝突を避けられます。また、RTK Query の API slice は通常の slice と異なりキャッシュエントリ単位で個別にマージされるため、複数コンポーネント間で共有するサーバーデータにも安全に使えます。

</details>

## `.server.tsx` による React Server Components

サーバー上だけで描画を完結させたいページやコンポーネントには、拡張子を `.server.tsx` にした [React Server Components](https://waypoint.reduxjs.org/docs/guides/react-server-components/) を使います。なお、クライアント側の `.tsx` から `.server.tsx` を直接 import できないため、レイアウトの `children` 経由で受け取るか `.server.tsx` 同士で組み合わせる必要があります。

まず、開閉状態を持つ通常のクライアントコンポーネント `components/Disclosure.tsx` を作成します。

```tsx:components/Disclosure.tsx
import { useState, type ReactNode } from 'react'

export default function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((prev) => !prev)}>
        {label}
      </button>
      {open && <div>{children}</div>}
    </div>
  )
}
```

続いて、サーバー上で書籍総数と既読・未読の内訳を集計して描画する `routes/about.server.tsx` から `Disclosure` を呼び出します。

```tsx:routes/about.server.tsx
import { listBooks } from '../books.server'
import Disclosure from '../components/Disclosure'

export default async function About() {
  const books = listBooks()
  const readCount = books.filter((book) => book.read).length
  const unreadCount = books.length - readCount

  return (
    <section>
      <h1>About (React Server Component)</h1>
      <p>登録書籍数: {books.length} 冊</p>
      <Disclosure label="内訳を表示">
        <p>
          既読: {readCount} 冊 / 未読: {unreadCount} 冊
        </p>
      </Disclosure>
    </section>
  )
}
```

`/about` を開くとサーバー上で集計された登録書籍数が描画され、「内訳を表示」ボタンをクリックすると追加のサーバー通信なしに既読・未読の冊数が展開されました。`About` コンポーネント自身はサーバー上だけで実行され、`Disclosure` の状態管理と開閉だけがブラウザで動作します。

## まとめ

- Redux Waypoint は `redux-router` から発展した Vite ベースのフルスタック React フレームワークで、ルーティング、サーバーデータ取得・更新、RSC、Redux ストアを統合している
- ルートモジュールに `loader` と `actions` を同居させられ、`<Form>` でのアクション成功時には現在のルートと親レイアウトの `loader` が自動で再検証される
- `loader` から未解決の Promise を返して `Pending` と `ErrorBoundary` を export すると、React Flight により段階的にストリーミング描画される
- Managed Components により、ページ遷移なしで個別コンポーネント単位のサーバー `loader` を実行でき、さらに `select` でサーバーデータと Redux ストアの状態を追加通信なしに合成できる
- `.server.tsx` で React Server Components を定義でき、通常の `.tsx` コンポーネントには `"use client"` を付けずにインタラクティブな UI を組み合わせられる

## 参考

- [Redux Waypoint 公式サイト](https://waypoint.reduxjs.org/)
- [Introducing Redux Waypoint - Redux Waypoint Blog](https://waypoint.reduxjs.org/blog/introducing-redux-waypoint)
- [reduxjs/redux-waypoint - GitHub](https://github.com/reduxjs/redux-waypoint)
- [Redux Waypoint 0.10.0 Release Notes](https://github.com/reduxjs/redux-waypoint/releases/tag/v0.10.0)
- [File-Based Routing - Redux Waypoint Docs](https://waypoint.reduxjs.org/docs/guides/file-based-routing/)
- [Actions - Redux Waypoint Docs](https://waypoint.reduxjs.org/docs/guides/actions/)
- [Revalidation - Redux Waypoint Docs](https://waypoint.reduxjs.org/docs/guides/revalidation/)
- [Streaming and Suspense - Redux Waypoint Docs](https://waypoint.reduxjs.org/docs/guides/streaming/)
- [Managed Components - Redux Waypoint Docs](https://waypoint.reduxjs.org/docs/guides/components/)
- [Adding Redux to an Application - Redux Waypoint Docs](https://waypoint.reduxjs.org/docs/guides/redux/)
- [React Server Components - Redux Waypoint Docs](https://waypoint.reduxjs.org/docs/guides/react-server-components/)
