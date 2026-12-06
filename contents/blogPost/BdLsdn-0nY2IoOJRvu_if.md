---
id: BdLsdn-0nY2IoOJRvu_if
title: "pnpm 12.26 の aqua: プロトコルで gh や jq を devDependencies として管理する"
slug: "pnpm-aqua-protocol-dev-dependencies"
about: "pnpm 12.26.0 で追加された aqua: プロトコルを使うと、 gh や jq といった CLI ツールを devDependencies と pnpm-lock.yaml に統合できます。この記事では仕組みと手順を整理して紹介します。"
createdAt: "2026-12-06T11:27+09:00"
updatedAt: "2026-12-06T11:27+09:00"
tags: ["pnpm", "aqua"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/r1QOPFOQDiyFWd9EwojuC/ecad1c26fd0c990d9a41fa71eb8233b1/food_aqua-patsa_9785-768x542.png"
  title: "アクアパッツァのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "`pnpm add` で `aqua:` プロトコルのツールを追加するときの依存グループに関する挙動と理由として正しいものはどれですか？"
      answers:
        - text: "`-D` を省略すると `dependencies` に入り、`--save-dev` を付けたときだけ `devDependencies` に記録される"
          correct: false
          explanation: "`aqua:` ツールは `-D` を省略しても自動的に `devDependencies` へ追加されます。`dependencies` には配置できません。"
        - text: "`-D` を省略しても `devDependencies` に追加され、`--save-prod` などで他のグループへ入れようとするとエラーになる"
          correct: true
          explanation: "公開パッケージの `dependencies` などは `aqua:` を解釈できない npm や Yarn からも読み込まれるため、`devDependencies` 専用に制限されており、`--save-prod` 等は `ERR_PNPM_TOOL_OUTSIDE_DEV_DEPENDENCIES` で拒否されます。"
        - text: "`optionalDependencies` であれば追加でき、他パッケージマネージャーの環境では自動的に無視される"
          correct: false
          explanation: "`dependencies`、`optionalDependencies`、`peerDependencies` のいずれもインストール時にエラーになります。"
        - text: "`pnpm-workspace.yaml` の専用セクションに記録されるため、`package.json` には追加されない"
          correct: false
          explanation: "`aqua:` ツールは通常の依存関係として `package.json` の `devDependencies` に書き込まれます。"
    - question: "`pnpm add aqua:cli/cli` のようにエイリアスを省略して追加した場合、`package.json` の依存名と `node_modules/.bin` にリンクされるコマンド名の組み合わせとして正しいものはどれですか？"
      answers:
        - text: "依存名は `cli/cli` になり、コマンド名も `cli/cli` になる"
          correct: false
          explanation: "エイリアスを省略した場合は `<name>` の末尾セグメントが使われるため、`cli/cli` ではなく `cli` になります。"
        - text: "依存名は `cli` になり、コマンド名も依存名と同じ `cli` になる"
          correct: false
          explanation: "`node_modules/.bin` にリンクされるコマンド名はエイリアスではなく aqua registry の定義に従うため、`cli` にはなりません。"
        - text: "依存名は `cli` になり、コマンド名は aqua registry の定義どおり `gh` になる"
          correct: true
          explanation: "エイリアスを省略すると末尾セグメントの `cli` が依存名になりますが、実行コマンド名は aqua registry の定義に従って `gh` になります。"
        - text: "依存名もコマンド名も自動的に `gh` に変換されるため、`gh@` の指定は不要になる"
          correct: false
          explanation: "依存名を `gh` に揃えたい場合は `gh@aqua:cli/cli` のようにエイリアスを明示する必要があります。"
    - question: "`supportedArchitectures` の設定項目のうち、`aqua:` ツールに指定したプラットフォーム向けのアセットが存在しない場合に依存解決をエラーにするものはどれですか？"
      answers:
        - text: "`resolve`"
          correct: false
          explanation: "`resolve` は `pnpm-lock.yaml` に記録するプラットフォームの範囲を限定する設定です。"
        - text: "`fetch`"
          correct: false
          explanation: "`fetch` はローカル環境へダウンロードする対象を選ぶ設定で、デフォルト値は `[current]` です。"
        - text: "`current`"
          correct: false
          explanation: "`current` は `fetch` などで現在の実行環境を指す値であり、必須プラットフォームを検証するキーではありません。"
        - text: "`required`"
          correct: true
          explanation: "`required` に列挙したプラットフォーム向けのアセットが `aqua:` ツールに欠けている場合、依存解決の時点でエラーになります。"

published: false
---
Node.js やフロントエンドのプロジェクトでも、開発スクリプトや CI の中で `gh` や `jq`、ripgrep のような npm パッケージではない CLI ツールを使う場面はよくあります。しかし、これらのツールはローカルでは Homebrew や mise などの別ツールで入れ、CI では専用の GitHub Action やシェルスクリプトで別途インストールするといった二重管理になりがちです。

JavaScript のパッケージマネージャーである [pnpm](https://pnpm.io/) は、2026 年 12 月 2 日にリリースされた [pnpm 12.26.0](https://github.com/pnpm/pnpm/releases/tag/v12.26.0) で [`aqua:` プロトコル](https://pnpm.io/package-sources#tools-from-their-publishers) を追加しました。この機能を使うと、開発元が公開しているバイナリやアーカイブから CLI ツールを取得し、`package.json` の `devDependencies` と `pnpm-lock.yaml` で他の依存パッケージと同じように管理できます。

この記事では pnpm 12.26.0 を使って `gh` と `jq` を `devDependencies` へ追加し、どのように実行・管理するかを整理して紹介します。

## `aqua:` プロトコルとは

`aqua:` プロトコルは、[aqua](https://aquaproj.github.io/) プロジェクトが保守する [aqua registry（`aquaproj/aqua-registry`）](https://github.com/aquaproj/aqua-registry) の定義をもとに、CLI ツールを開発元のリリースから直接ダウンロードしてインストールする仕組みです。aqua registry は「どの GitHub リポジトリのリリースに、どの OS・CPU 向けのアーカイブやバイナリがあり、どのファイルが実行コマンドなのか」をツールごとの YAML ファイルで定義しています。

たとえば `gh` の定義（[`pkgs/cli/cli/registry.yaml`](https://github.com/aquaproj/aqua-registry/blob/main/pkgs/cli/cli/registry.yaml)）は次のような内容になっています。

```yaml:pkgs/cli/cli/registry.yaml
packages:
  - type: github_release
    repo_owner: cli
    repo_name: cli
    files:
      - name: gh
        src: gh_{{trimV .Version}}_{{.OS}}_{{.Arch}}/bin/gh
    version_constraint: "false"
    version_overrides:
      # 旧バージョン向けの定義や checksum などのフィールドは省略
      - version_constraint: "true"
        asset: gh_{{trimV .Version}}_{{.OS}}_{{.Arch}}.{{.Format}}
        format: zip
        overrides:
          - goos: linux
            format: tar.gz
          - goos: windows
            files:
              - name: gh
                src: bin/gh.exe
        replacements:
          darwin: macOS
```

この YAML では、次のルールが定義されています。

- `type`・`repo_owner`・`repo_name`: 取得元の GitHub リポジトリと配布元（GitHub Releases）を指定する
- `asset`・`format`・`replacements`: バージョン・OS・CPU からアセット名のテンプレート（例: `gh_2.106.0_macOS_arm64.zip`）を組み立て、`darwin` のようにリリース側の表記が異なる OS 名を `macOS` へ読み替える
- `overrides`: OS ごとの差分を上書きする。ここでは Linux の形式を `tar.gz` に、Windows の実行ファイルパスを `bin/gh.exe` に切り替えている
- `files`: アーカイブ内のどのファイルをどのコマンド名（`gh`）としてリンクするかを定義する

pnpm はこの定義を参照してリリース元から実行ファイルを取得するため、npm 上のラッパーパッケージを経由せずにツールをプロジェクトへ組み込めます。`package.json` には次の形式で記述します。

```json:package.json
{
  "devDependencies": {
    "gh": "aqua:cli/cli@^2.106.0",
    "jq": "aqua:jqlang/jq@^1.8.2"
  }
}
```

エントリの形式は `"<alias>": "aqua:<name>@<selector>"` です。各要素の役割は次のとおりです。

- `<name>`: aqua registry 上のツール名（多くは `<owner>/<repository>` の形式）
- `<selector>`: SemVer のバージョン範囲、固定バージョン、またはリリースタグ（省略時は最新の安定版が選ばれる）
- `<alias>`: `package.json` 上の依存関係名（`pnpm add` で省略すると `<name>` の末尾セグメントが使われる）

`aqua:` プロトコルで追加するツールは `devDependencies` にのみ配置できます。`dependencies`、`optionalDependencies`、`peerDependencies`、あるいは依存パッケージ側の `package.json` に記述するとインストール時にエラーになります。公開パッケージのこれら 3 つのフィールドは `aqua:` を解釈できない npm や Yarn などからも読み込まれるため、プロジェクト自身の開発依存に限定する設計になっています。

## `gh` と `jq` を `devDependencies` に追加する

空のプロジェクトを用意したうえで、`pnpm add` を使って `gh` と `jq` を追加します。`aqua:` ツールは開発依存として扱われるため、`-D`（`--save-dev`）を省略しても自動的に `devDependencies` へ書き込まれます。

```bash
pnpm add gh@aqua:cli/cli aqua:jqlang/jq
```

`gh` だけ `gh@` とエイリアスを明示しています。エイリアスを省略すると `<name>` の末尾セグメントが依存名になるため、`aqua:jqlang/jq` は `jq` として登録される一方、`aqua:cli/cli` は `cli` として登録されてしまうためです。

:::warning
`pnpm add` や `pnpm update` のようにロックファイルを更新する操作では、GitHub のリリース API へアクセスします。未認証の場合は 1 時間あたり 60 リクエストの上限があり、上限を超えると `ERR_PNPM_GITHUB_API_RATE_LIMIT` でエラーになります。ロックファイルからのインストール時には GitHub API へ問い合わせず、`pnpm-lock.yaml` に記録された URL から直接ダウンロードするため CI 環境では認証なしでも問題ありません。
:::

上記のコマンドを pnpm 12.26.0 で実行すると、次のようにダウンロードとインストールが完了しました。

```text
Progress: resolved 2, reused 0, downloaded 2, added 1
Packages: +2 (100% downloaded)
↓↓

devDependencies:
+ gh <- cli 2.106.0
+ jq 1.8.2

Done in 4.5s using pnpm v12.26.0
```

`+ gh <- cli 2.106.0` という表示は、`cli/cli` の末尾セグメントである `cli` を `gh` というエイリアスで登録したことを示しています。コマンド実行後の `package.json` は次のとおりです。

```json:package.json {5-6}
{
  "name": "pnpm-aqua-protocol-dev-dependencies",
  "private": true,
  "devDependencies": {
    "gh": "aqua:cli/cli@^2.106.0",
    "jq": "aqua:jqlang/jq@^1.8.2"
  }
}
```

`--save-prod` を付けて `dependencies` へ追加しようとすると、次のように `ERR_PNPM_TOOL_OUTSIDE_DEV_DEPENDENCIES` で拒否されます。

```bash
pnpm add --save-prod aqua:jqlang/jq
```

```text
Error: ERR_PNPM_TOOL_OUTSIDE_DEV_DEPENDENCIES

  × adding a new package
  ╰─▶ jq is an aqua tool, which can only be a development dependency
  help: Add it without --save-prod, --save-optional or --save-peer. A package's consumers would install any other group, and npm and Yarn do not know the aqua: protocol.
```

`--save-optional` や `--save-peer` を指定した場合も同じエラーになります。

## `pnpm-lock.yaml` と `node_modules/.bin` の挙動を確認する

`pnpm add` や `pnpm update` で `aqua:` ツールを解決するとき、pnpm は aqua registry の定義と GitHub API（リリース情報）を参照して、OS・CPU ごとのアーカイブやバイナリのダウンロード URL、展開形式、実行ファイルのパス、SHA-256 チェックサムを確定し、`pnpm-lock.yaml` の `importers`・`packages`・`snapshots` へ書き出します。これにより、異なる OS の開発環境や CI でも改ざんのない同一バイナリを再現でき、さらにロックファイルからのインストール時には aqua registry や GitHub API へ問い合わせ直さずに済みます。

実際に生成された `pnpm-lock.yaml` の要部を見てみましょう。

```yaml:pnpm-lock.yaml {5-10,14,19,22,32,35,45,50,53}
importers:

  .:
    devDependencies:
      gh:
        specifier: aqua:cli/cli@^2.106.0
        version: cli@aqua:cli/cli@2.106.0
      jq:
        specifier: aqua:jqlang/jq@^1.8.2
        version: aqua:jqlang/jq@1.8.2

packages:

  cli@aqua:cli/cli@2.106.0:
    resolution:
      type: variations
      variants:
        - resolution:
            archive: tarball
            bin:
              gh: bin/gh
            integrity: sha256-pHZEn6liVBPFSjc07e1i6eSA5J9CH/COfzs4ecBZoDM=
            type: binary
            url: https://github.com/cli/cli/releases/download/v2.106.0/gh_2.106.0_linux_amd64.tar.gz
          targets:
            - cpu: x64
              os: linux
            - cpu: x64
              os: linux
              libc: musl
        - resolution:
            archive: zip
            bin:
              gh: gh_2.106.0_macOS_arm64/bin/gh
            integrity: sha256-IrK3I9+8abYCKxsIYE/1HA21qotndLTO0aR7hBOpldY=
            type: binary
            url: https://github.com/cli/cli/releases/download/v2.106.0/gh_2.106.0_macOS_arm64.zip
          targets:
            - cpu: arm64
              os: darwin
        # linux/arm64、darwin/x64、win32/x64、win32/arm64 の各 variant が続く
    version: 2.106.0
    hasBin: true

  jq@aqua:jqlang/jq@1.8.2:
    resolution:
      type: variations
      variants:
        - resolution:
            archive: file
            bin:
              jq: jq
            integrity: sha256-LXU0C6V6S0tMhwiiHC3I6VikiqqLuhOyf3f25MDsoH4=
            type: binary
            url: https://github.com/jqlang/jq/releases/download/jq-1.8.2/jq-macos-arm64
          targets:
            - cpu: arm64
              os: darwin
        # linux/x64、linux/arm64、darwin/x64、win32/x64・arm64 の各 variant が続く
    version: 1.8.2
    hasBin: true
```

このロックファイルには次のような特徴があります。

- `cli@aqua:cli/cli@2.106.0` や `jq@aqua:jqlang/jq@1.8.2` のように、パッケージ名の位置にはレジストリ名の末尾セグメントを置き、バージョンの位置を `aqua:<registry name>@<version>` で修飾している。pnpm はパッケージ名をディレクトリ名として使い、npm のパッケージ名規則で検証するため、`cli/cli` のようにスラッシュを含むレジストリ名はパッケージ名に置けない。そこで git 依存の URL と同じように、レジストリ名をバージョン側に持たせている。キーはエイリアスに依存しないため、同じツールを別エイリアスで参照してもエントリを共有でき、npm パッケージのキーと取り違えることもない
- `gh` は Linux 向けが `archive: tarball`、macOS と Windows 向けが `archive: zip` として記録され、アーカイブ内の `bin/gh` や `gh_2.106.0_macOS_arm64/bin/gh` がコマンド `gh` に紐付けられている。一方、`jq` は圧縮アーカイブではなく単体バイナリで配布されるため、`archive: file` として記録される
- 各プラットフォームのダウンロード URL ごとに `integrity: sha256-...` が固定される。macOS 上で `pnpm add` を実行しても Linux や Windows 向けの URL とチェックサムがまとめて記録されるため、そのまま別の OS や CI 環境でインストールできる

ロックファイルからインストールする `pnpm install --frozen-lockfile` では解決ステップがスキップされ、aqua registry や GitHub API へ通信しません。キャッシュがない初回環境ではロックファイルに記載された URL からバイナリ本体だけをダウンロードしてハッシュを検証し、pnpm のストアにキャッシュがあればオフラインのまま復元できます。実際に `package.json` と `pnpm-lock.yaml` だけを別ディレクトリへコピーし、`--offline` を付けて再インストールしたところ、ストアのキャッシュから 126ms で完了しました。

```bash
pnpm install --frozen-lockfile --offline
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Progress: resolved 2, reused 2, downloaded 0, added 0
Packages: +2 (100% reused)
++

Done in 126ms using pnpm v12.26.0
```

インストール後の `node_modules/.bin` を確認すると、仮想ストア配下のバイナリを呼び出す実行ファイルとして `gh` と `jq` の両方が配置されています。

```bash
ls -la node_modules/.bin
```

```text
-rwxr-xr-x@ 1 user  staff  3844 Dec  6 11:28 gh
-rwxr-xr-x@ 1 user  staff  3780 Dec  6 11:28 jq
```

### 対象プラットフォームを `supportedArchitectures` で制御する

デフォルトではツールが配布しているすべての OS・CPU が `pnpm-lock.yaml` へ記録されます。しかし、チーム開発や CI では次の 2 つの問題が起きることがあります。

- GitHub API がダイジェストを返さないアセットでは、pnpm がロック対象の各 OS 向けファイルをダウンロードしてハッシュを計算する。プロジェクトで使わない OS まで含まれていると、不要なバイナリの取得に時間や通信量がかかる
- ある OS 向けのバイナリを配布していないツールを別の OS 上で `pnpm add` すると、追加時点では成功してしまい、後から非対応 OS のメンバーや CI が `pnpm install --frozen-lockfile` を実行したときに初めてエラーになる

pnpm 12.26.0 では [`supportedArchitectures`](https://pnpm.io/settings/dependency-resolution#lockfile-coverage-and-local-downloads) を `resolve`、`fetch`、`required` の 3 つのリストに分けて指定できるようになり、これらの課題に対処できます。

```yaml:pnpm-workspace.yaml
supportedArchitectures:
  resolve: [darwin-arm64, linux-x64, win32-x64]
  fetch: [current]
  required: [darwin-arm64, linux-x64]
```

各キーの役割は次のとおりです。

- `resolve`: `pnpm-lock.yaml` に記録するプラットフォームの範囲を限定し、不要な OS 向けのハッシュ計算やロックを避ける
- `fetch`: ローカル環境へダウンロードする対象を選ぶ（デフォルト値は `[current]`）
- `required`: チームや CI で必須のプラットフォームを指定する。列挙したプラットフォーム向けのアセットが `aqua:` ツールに存在しない場合、`pnpm add` などの依存解決の時点でエラーにする

実際に `resolve` から現在の実行環境を外してみると、以下のようなエラーになりました。

```bash
Error: ERR_PNPM_UNSUPPORTED_PLATFORM
  ╰─▶ supportedArchitectures.fetch target current (darwin-arm64) is outside supportedArchitectures.resolve
```

## `pnpm exec` や `scripts` からツールを実行する

`node_modules/.bin` にリンクされたツールは、通常の npm パッケージの CLI と同じく `pnpm exec` や `package.json` の `scripts` から呼び出せます。

まず `package.json` に `gh` と `jq` を実行するスクリプトを追加します。

```json:package.json {4-7}
{
  "name": "pnpm-aqua-protocol-dev-dependencies",
  "private": true,
  "scripts": {
    "gh:version": "gh --version",
    "jq:name": "jq -r .name package.json"
  },
  "devDependencies": {
    "gh": "aqua:cli/cli@^2.106.0",
    "jq": "aqua:jqlang/jq@^1.8.2"
  }
}
```

それぞれのスクリプトと `pnpm exec` を実行すると、ローカルに Homebrew などで `gh` や `jq` が入っているかどうかにかかわらず `devDependencies` で固定したバージョンが起動します。

```bash
pnpm run gh:version
```

```text
$ gh --version
gh version 2.106.0 (2026-11-25)
https://github.com/cli/cli/releases/tag/v2.106.0
```

```bash
pnpm run jq:name
```

```text
$ jq -r .name package.json
pnpm-aqua-protocol-dev-dependencies
```

```bash
pnpm exec jq --version
```

```text
jq-1.8.2
```

通常の依存パッケージと同様に、`pnpm outdated` や `pnpm update`、`pnpm remove`、`pnpm why` もそのまま利用できます。

### `pnx` で依存関係に追加せず一時実行する

プロジェクトの `package.json` には入れず、その場限りでツールを実行したい場合は `pnx` を使えます。

```bash
pnx aqua:jqlang/jq --version
```

```text
Packages: +1 (100% reused)
+

devDependencies:
+ jq 1.8.2
jq-1.8.2

Done in 1.3s using pnpm v12.26.0
```

すでに pnpm のコンテンツアドレス可能ストアに同じバージョンがキャッシュされていれば、再ダウンロードせずに再利用されます。

## まとめ

- pnpm 12.26.0 の `aqua:` プロトコルを使うと、aqua registry に登録された `gh` や `jq` などの CLI ツールを開発元のリリースから取得し、`devDependencies` として管理できる
- `pnpm add gh@aqua:cli/cli aqua:jqlang/jq` は `-D` を省略しても `devDependencies` へ追加され、`--save-prod` や `dependencies` への記述は `ERR_PNPM_TOOL_OUTSIDE_DEV_DEPENDENCIES` でエラーになる
- `pnpm-lock.yaml` には各 OS・CPU 向けのダウンロード URL と SHA-256 チェックサムが `variations` として記録され、`--frozen-lockfile` のインストール時は GitHub API や aqua registry へ通信しない
- インストールしたツールは `node_modules/.bin` にリンクされるため、`pnpm exec` や `package.json` の `scripts` から通常の npm ツールと同様に実行でき、一時実行には `pnx` を使える
- ロック対象や必須プラットフォームの制御には `supportedArchitectures` の `resolve`・`fetch`・`required` を活用できる

## 参考

- [Supported package sources - Tools from their publishers | pnpm](https://pnpm.io/package-sources#tools-from-their-publishers)
- [Dependency resolution settings - supportedArchitectures | pnpm](https://pnpm.io/settings/dependency-resolution#lockfile-coverage-and-local-downloads)
- [Release pnpm 12.26 (v12.26.0) · pnpm/pnpm](https://github.com/pnpm/pnpm/releases/tag/v12.26.0)
- [PR #18587: feat: install command-line tools from their publishers' releases · pnpm/pnpm](https://github.com/pnpm/pnpm/pull/18587)
- [PR #18593: feat: configure platforms for resolution and fetching · pnpm/pnpm](https://github.com/pnpm/pnpm/pull/18593)
- [aquaproj/aqua-registry](https://github.com/aquaproj/aqua-registry)
