---
id: i8Vk7pHT5J3GW4C4PxIC4
title: "pnpm 12.29 の --filter で必要な直接依存だけをインストールする"
slug: "pnpm-install-filter-direct-dependencies"
about: "CI のフォーマットチェックやリンターのように 1 つのツールだけを実行したい場面でも、従来の pnpm install ではプロジェクト全体の依存関係をインストールする必要がありました。pnpm 12.29.0 で追加された --filter の直接依存セレクタを使うと、pnpm-lock.yaml から指定した直接依存だけを選んでインストールできます。この記事では構文の使い方について紹介します。"
createdAt: "2026-12-11T20:16+09:00"
updatedAt: "2026-12-11T20:16+09:00"
tags: ["pnpm"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/7KZ2A6F5Tt7UzZ5Ba88NVk/93b8414e688770d0cc46cef8d86881a3/mapo-tofu_21261-768x591.png"
  title: "麻婆豆腐のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "pnpm 12.29.0 の直接依存セレクタで、対象パッケージの `dependencies` だけをインストールしたい場合の指定として正しいものはどれですか？"
      answers:
        - text: "`pnpm install --filter \"app>eslint@10\"`"
          correct: false
          explanation: "依存名にバージョン指定を含めることはできず、`ERR_PNPM_INVALID_DEPENDENCY_SELECTOR` で構文エラーになります。"
        - text: "`pnpm install --filter \"app>:prod\"`"
          correct: true
          explanation: "`:prod` は `dependencies` に一致する疑似セレクタであり、依存グループを指定する場合は依存名を省略できます。"
        - text: "`pnpm install --filter \"!app>:dev\"`"
          correct: false
          explanation: "除外セレクタ（`!`）と直接依存セレクタは組み合わせられず、構文エラーになります。"
        - text: "`pnpm install --filter \"app>:prod\" --dry-run`"
          correct: false
          explanation: "直接依存セレクタは `--dry-run` と併用できません。"
published: true
---
CI のワークフローで Prettier のフォーマットチェックや ESLint の静的解析だけを走らせたい場面はよくあります。しかし従来の `pnpm install` では、対象のツールが 1 つであっても、そのプロジェクトの `dependencies` や `devDependencies` に並んだ依存関係をまとめてインストールする必要がありました。プロジェクトの規模が大きくなるほど、使わないパッケージやバイナリの展開コストが無視できなくなります。

2026 年 12 月 10 日にリリースされた [pnpm 12.29.0](https://github.com/pnpm/pnpm/releases/tag/v12.29.0) で、`pnpm install --filter` に[直接依存を指定できるセレクタ構文](https://pnpm.io/filtering#dependency-selectors)が追加されました。`--filter ".>eslint"` や `--filter "app>:prod"` のように書くことで、既存の `pnpm-lock.yaml` から必要な直接依存とその依存先（推移的依存）だけを選んで `node_modules` に展開できます。

この記事ではこの直接依存セレクタで何が嬉しいのかと構文のルールを整理し、ワークスペース構成のプロジェクトで pnpm 12.29.0 の挙動を確認します。

## 従来の課題と何が嬉しいのか

これまでの pnpm にも依存関係を絞り込む手段はありましたが、次のような限界がありました。

- 従来の `--filter <project>`: モノレポのプロジェクト単位でしか絞り込めず、選んだプロジェクトの依存関係はすべてインストールされる
- `--prod` / `--dev` / `--no-optional`: 依存グループ単位で絞り込めるものの、`devDependencies` に Prettier・ESLint・TypeScript・テストランナーなどが混在している場合、そのうち 1 つだけを選ぶことはできない

pnpm 12.29.0 で追加された直接依存セレクタ（`<package_selector>><dependency>`）を使うと、次の点が改善されます。

- CI ジョブごとに必要なツールだけを展開できる: フォーマットチェック専用のジョブなら `pnpm install --filter ".>prettier"` だけを実行すればよい
- モノレポでプロジェクトごとにインストール対象を出し分けられる: `app>:prod` のように特定アプリの `dependencies` だけを展開したり、通常の `--filter` と組み合わせて「共有パッケージは全依存、アプリは `dependencies` のみ」と指定したりできる

## 直接依存セレクタの基本構文

直接依存を絞り込むには、`pnpm install` の `--filter`（または `-F`）オプションで、プロジェクトセレクタの後ろに `>` と依存名または依存グループを続けます。

```bash
pnpm install --filter "<package_selector>><dependency>"
```

多くのシェルでは `>` がファイルへのリダイレクト演算子として解釈されるため、セレクタ全体を必ずクォートで囲みます。

### パッケージ名・複数指定・glob パターン

カレントディレクトリのプロジェクト（`.`）から `eslint` だけをインストールする場合は次のように指定します。

```bash
pnpm install --filter ".>eslint"
```

複数の直接依存をインストールしたい場合は、`--filter` オプションを並べて指定します。

```bash
pnpm install --filter ".>eslint" --filter ".>prettier"
```

依存名には glob パターンも使えます。たとえば `app` パッケージの `@types/` スコープ配下の型定義だけを展開する場合は次のように書きます。

```bash
pnpm install --filter "app>@types/*"
```

### 依存グループ（`:prod`・`:dev`・`:optional`）

依存名の末尾に `:prod`・`:dev`・`:optional` を付けると、それぞれ `dependencies`・`devDependencies`・`optionalDependencies` に属する直接依存だけを対象にできます。依存グループを指定するときは依存名を省略できます。

```bash
# app の dependencies のみをインストールする
pnpm install --filter "app>:prod"

# app の devDependencies のうち @types/* のみをインストールする
pnpm install --filter "app>@types/*:dev"
```

!> 直接依存セレクタを使ったインストールは、`--frozen-lockfile` と同じく `pnpm-lock.yaml` の内容だけをもとに行われます。lockfile が `package.json` と食い違っている場合や、セレクタがどの直接依存にも一致しない場合（`ERR_PNPM_NO_MATCHING_DEPENDENCY`）はエラーになります。また直接依存セレクタは `pnpm install` でのみ使え、`--no-frozen-lockfile`・`--lockfile-only`・`--dry-run`・`--filter-prod` などとは併用できません。

## 実際に動かして挙動を確認する

ここからは、ワークスペース構成の最小プロジェクトを使って pnpm 12.29.0 での挙動を確認します。

ルートに `eslint` と `prettier`、配下に `app` と `@demo/shared` の 2 パッケージを置く構成を用意します。

```yaml:pnpm-workspace.yaml
packages:
  - "packages/*"
```

ルートの `package.json` には lint とフォーマットチェック用のツールを `devDependencies` に置きます。

```json:package.json
{
  "name": "pnpm-install-filter-demo",
  "private": true,
  "scripts": {
    "lint": "eslint .",
    "format:check": "prettier --check ."
  },
  "devDependencies": {
    "eslint": "^10.16.0",
    "prettier": "^3.5.3"
  }
}
```

`packages/app/package.json` は `dependencies` に `hono` とワークスペース内の `@demo/shared`、`devDependencies` に TypeScript と型定義を持ちます。

```json:packages/app/package.json
{
  "name": "app",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "dependencies": {
    "@demo/shared": "workspace:*",
    "hono": "^4.7.4"
  },
  "devDependencies": {
    "@types/node": "^22.15.0",
    "@types/estree": "^1.0.7",
    "typescript": "^5.8.3"
  }
}
```

`packages/shared/package.json` は `dependencies` に `picocolors`、`devDependencies` に `typescript` を持ちます。

```json:packages/shared/package.json
{
  "name": "@demo/shared",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "main": "index.js",
  "dependencies": {
    "picocolors": "^1.1.1"
  },
  "devDependencies": {
    "typescript": "^5.8.3"
  }
}
```

`pnpm install --frozen-lockfile` を実行すると、ワークスペース全体で 84 パッケージが展開されました。

```bash
pnpm install --frozen-lockfile
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +84 (100% reused)
++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++

Done in 196ms using pnpm v12.29.0
```

### ルートの単一ツールだけをインストールする

同じクリーンな状態から、ルートの `prettier` だけを指定してインストールします。

```bash
pnpm install --filter ".>prettier"
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +1 (100% reused)
+

Done in 356ms using pnpm v12.29.0
```

展開されたのは `prettier` の 1 パッケージだけです。ルートの `node_modules` には `prettier` だけがリンクされ、`node_modules/.bin/prettier` を実行できます。

続いて、`node_modules` を消さずに `eslint` へ切り替えてみます。

```bash
pnpm install --filter ".>eslint"
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +78 (100% reused)
++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++

devDependencies:
+ eslint 10.16.0
- prettier 3.10.2

Done in 209ms using pnpm v12.29.0
```

`eslint` とその推移的依存（計 78 パッケージ）が展開され、セレクタに含まれなくなった `prettier 3.10.2` は `node_modules` から削除されました。このように直接依存セレクタは、対象外の依存関係を自動で削除します。両方を同時に残したい場合は `--filter ".>eslint" --filter ".>prettier"` のように並べて指定します。

### モノレポで glob や `:prod` を使う

次に、`node_modules` が空の状態から `app` の型定義パッケージだけを glob でインストールします。

```bash
pnpm install --filter "app>@types/*"
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +3 (100% reused)
+++

Done in 137ms using pnpm v12.29.0
```

`@types/estree`、`@types/node`、および `@types/node` が依存する `undici-types` の 3 パッケージだけが展開され、`packages/app/node_modules/@types` にリンクされました。

続いて、`node_modules` を空にした状態から `app` の `dependencies` だけを `:prod` でインストールしてみます。

```bash
pnpm install --filter "app>:prod"
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +1 (100% reused)
+

Done in 148ms using pnpm v12.29.0
```

ここで展開されたのは `hono` の 1 パッケージだけです。`packages/app/node_modules` には `hono` と `@demo/shared` へのシンボリックリンクが作成されますが、`@demo/shared` が依存している `picocolors` は `packages/shared/node_modules` に展開されません。

これは、`app>:prod` が対象としているプロジェクトが `app` だけだからです。`--filter` で選ばれていないワークスペース内パッケージ（ここでは `@demo/shared`）の依存関係はインストール対象にならないため、`@demo/shared` へのシンボリックリンクは作られても、その先で依存している `picocolors` までは展開されません。

ワークスペース内の依存先パッケージの `dependencies` も含めて展開したい場合は、従来のグラフ演算子 `...` を `>` の手前に付けて `app...>:prod` と指定します。

```bash
pnpm install --filter "app...>:prod"
```

```text
Scope: 2 of 3 workspace projects

✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +2 (100% reused)
++

Done in 179ms using pnpm v12.29.0
```

展開された 2 パッケージは、`app` の `hono` と `@demo/shared` の `picocolors` です。`app...` は `app` と、そのワークスペース内の依存先である `@demo/shared` の 2 プロジェクトを選びます（`Scope: 2 of 3 workspace projects`）。`>:prod` は選ばれた両方のプロジェクトに適用されるため、`@demo/shared` の `devDependencies` にある `typescript` はインストールされません。

## まとめ

- pnpm 12.29.0 で追加された `pnpm install --filter "<project>><dependency>"` を使うと、既存の `pnpm-lock.yaml` から指定した直接依存とその推移的依存だけを `node_modules` に展開できる
- 依存の指定にはパッケージ名、glob（`app>@types/*`）、依存グループ修飾子（`:prod`・`:dev`・`:optional`）を使え、`>` がシェルで解釈されないようセレクタ全体をクォートする必要がある
- モノレポでワークスペース内パッケージの依存先まで含めて `:prod` などを適用したい場合は、`app>:prod` ではなく `app...>:prod` のように `...` を `>` の手前に付ける

## 参考

- [Filtering - `--filter "<package_selector>><dependency>"` | pnpm](https://pnpm.io/filtering#dependency-selectors)
- [pnpm install - `--filter <package_selector>` | pnpm](https://pnpm.io/cli/install#--filter-package_selector)
- [Release pnpm 12.29 (v12.29.0) · pnpm/pnpm](https://github.com/pnpm/pnpm/releases/tag/v12.29.0)
- [PR #18792: feat(install): install some direct dependencies via --filter · pnpm/pnpm](https://github.com/pnpm/pnpm/pull/18792)
- [Build Settings - verifyDepsBeforeRun | pnpm](https://pnpm.io/settings/build#verifydepsbeforerun)
