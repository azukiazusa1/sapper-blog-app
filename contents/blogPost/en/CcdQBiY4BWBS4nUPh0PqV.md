---
id: CcdQBiY4BWBS4nUPh0PqV
title: "Trying Out Laravel Go, a Go Web Framework"
slug: "try-laravel-go"
about: "Laravel Go is the official Go web framework that brings Laravel's full-stack conventions to Go's standard net/http and plain structs. In this article, we try it out by building a task CRUD app with SQLite and Inertia.js, plus feature tests."
createdAt: "2026-12-12T14:37+09:00"
updatedAt: "2026-12-12T14:37+09:00"
tags: ["Go", "Laravel"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/1TvPVTCQB5DpNqZC3un24g/2d5ad415521b9e32082dda4a78a8a9c2/shibakariki_15813.png"
  title: "芝刈り機のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "In Laravel Go, validation rules pass pointers to struct fields, as in `validation.For(f, rule.Field(&f.Title, ...))`. According to the article, what is the benefit of this design?"
      answers:
        - text: "It binds request body and query string parameters into a single struct"
          correct: false
          explanation: "The article explains that the request body (`r.Validate[T]()` or `r.Bind[T]()`) and the query string (`r.Query[T]()`) are bound by separate methods."
        - text: "A misspelled field name is caught at build time as a Go compile error"
          correct: true
          explanation: "As shown in the article, rules reference struct fields through pointers such as `&f.Title`, so a typo like `&f.Tilte` becomes a compile error at `go build` time."
        - text: "It binds directly to the model struct and writes every column automatically"
          correct: false
          explanation: "The article explains that, to prevent mass assignment, you don't `Validate` directly into the model struct. Instead, you explicitly copy only the allowed fields from a dedicated input struct."
        - text: "It queries the database to verify at compile time that the matching columns exist"
          correct: false
          explanation: "What the compiler checks through pointer references is the field names of the Go input struct, not the database schema."
    - question: "Which of the following correctly describes how Laravel Go migrations work and how they are meant to be used, according to the article?"
      answers:
        - text: "Migrations are explicitly registered in the `All` slice in `database/migrations/migrations.go` and bundled into the binary. The design is forward-only, so you undo a change by adding a new migration"
          correct: true
          explanation: "As the article explains, Go can't discover functions in a directory at runtime, so migrations are registered in `All`, and changes move forward with new migrations instead of rollbacks."
        - text: "`.go` files under `database/migrations/` are detected automatically at runtime"
          correct: false
          explanation: "Automatic discovery isn't possible, so `laravel make:migration` appends the new migration to the `All` slice in `database/migrations/migrations.go` for you."
        - text: "Each migration defines `up` and `down` functions, and you undo changes in production with a rollback command"
          correct: false
          explanation: "Laravel Go migrations are forward-only. There is no `down` function and no rollback command."
        - text: "Migrations aren't included in the executable, so you deploy the full source code to the production server before running them"
          correct: false
          explanation: "Migrations are compiled into the executable as Go functions, so you can run them without putting the source code on the production server."

published: true
---

On December 2, 2026, one day after [Laravel Rust](/blog/try-laravel-rust) was released, the Laravel team published a public beta of [Laravel Go](https://laravel.com/blog/introducing-laravel-for-go), an official full-stack web framework written in Go. Rather than carrying over the syntax of the PHP or Rust versions as-is, it redesigns Laravel's conventions and developer experience on top of Go's standard `net/http` and plain structs.

In this article, I build a task management CRUD app with feature tests in Laravel Go and walk through the parts I tried.

!> As of December 12, 2026, Laravel Go is in public beta (`v0.3.0`). Its API may still change in breaking ways.

## What Is Laravel Go?

Laravel Go is a full-stack Go framework that ships with routing, middleware, an ORM, migrations, queues, Durable Workflows, Inertia.js, and testing helpers out of the box.

In keeping with Go's idioms, it doesn't use a third-party HTTP framework and is built directly on Go's standard `net/http` package and goroutines. It also has no service container like the PHP version. App configuration, the authenticated user, and DB transactions are passed explicitly through `context.Context`, while dependencies such as shared clients are assembled as ordinary structs in `services/services.go` at startup.

:::info
In the [announcement post](https://laravel.com/blog/introducing-laravel-for-go), Taylor Otwell explains that he chose Rust and Go as fast, type-safe compiled languages for an era in which AI coding agents write large amounts of code. While [Laravel Rust](/blog/try-laravel-rust) prioritizes strict compile-time checks through macros and traits along with top performance, Laravel Go gives up a little of the macro-driven syntactic "magic" in exchange for a balance of fast compile times and plain Go syntax that is easy for both humans and agents to work with. He also cites as a motivation that, unlike TypeScript, Go didn't yet have a go-to full-stack framework that works seamlessly with Inertia + React / Vue.
:::

Compared with the PHP and Rust versions of Laravel, these are the design features unique to Laravel Go:

- Typed request input and pointer-based validation: the request body is bound to a dedicated Go struct with `r.Validate[T]()` or `r.Bind[T]()`, and the query string with `r.Query[T]()`. Rules take pointers to fields, as in `rule.Field(&f.Title, ...)`, so a wrong field name is a compile error
- Plain Go struct models and N+1 query prevention: ordinary Go structs are handled through the generic `model.Query[T]()` builder. Column names are checked against the struct fields when a query is built, and a wrong column name panics at that point, so if your tests exercise that code path, you'll notice before any SQL runs. There is no implicit lazy loading of relations; eager loading with `With` is required
- Forward-only migrations bundled into the binary: the Go functions in `database/migrations/` are compiled into the executable, so you can run migrations without putting the source code on the production server. Because Go can't discover functions in a directory at runtime, migrations are explicitly registered in the `All` slice in `database/migrations/migrations.go`
- Encryption format compatibility with the PHP version: by sharing the same `APP_KEY` and cipher (`APP_CIPHER`), you can keep the formats of encrypted string and JSON payloads, encrypted and signed cookies, and signed URLs compatible with the PHP version. Even when running alongside an existing PHP app for a gradual migration or moving only high-traffic endpoints to Go, both apps can share cookies and signed URLs as-is

## Creating and Running a Project

From here, let's create a project and get it running. You'll need Go 1.27 or later, Node.js (an LTS release, 22.18 or later), and Git.

### Installing the Laravel CLI

First, install the Laravel CLI. Following the [official installation guide](https://laravel.com/go/docs/installation), run the following command on macOS / Linux. If you already have an older version installed (such as `0.3.0`, which doesn't support `--go`), the same command updates it to the latest version.

```bash
curl -fsSL https://laravel.com/install.sh | sh
```

On Windows (PowerShell), run the following:

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://laravel.com/install.ps1 | iex"
```

The binary is installed at `~/.laravel/bin/laravel`. Open a new terminal and check the installed version with `laravel --version`.

```bash
laravel --version
Laravel CLI 0.5.3
```

### Generating the Application

Create a project by passing the `--go` option to `laravel new`. If you omit the option, you'll be asked interactively whether to use PHP, Rust, or Go.

```bash
laravel new task-app --go
cd task-app
```

This command downloads the skeleton, creates `.env` and generates `APP_KEY`, runs `npm install`, and performs the first Go build. Note that, by convention, the module name in the generated `go.mod` is always `app` regardless of the project name, so import paths for the application's own packages start with `app/`, as in `app/models`.

### Switching to SQLite and Running the Initial Migrations

A newly created project uses PostgreSQL as its default database. To try things out locally without running a database server, we'll switch to SQLite. Laravel Go's SQLite driver (`go.laravel.com/db/sqlite`) uses `modernc.org/sqlite`, a pure Go implementation, so it works without a C compiler (cgo).

First, in `bootstrap/app.go`, change the import of `go.laravel.com/db/postgres` to `go.laravel.com/db/sqlite`, and change `postgres.Driver` in the `Drivers` slice to `sqlite.Driver`.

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

The initial `go.sum` only contains the dependencies for the PostgreSQL driver, so run `go mod tidy` to fetch the dependencies for the SQLite driver.

```bash
go mod tidy
```

Next, change `DATABASE_URL` in `.env` to the SQLite file path. Laravel Go automatically creates the SQLite file on the first connection and enables foreign key constraints.

```dotenv:.env
DATABASE_URL=sqlite:storage/database.sqlite
```

After saving the settings, run the initial migrations. (You can also run the same command with `go run . migrate` instead of the `laravel` CLI.)

```bash
laravel migrate
```

You'll see the following output, and the initial tables such as `users`, `sessions`, `cache`, and `jobs` are created.

```text
Migrating `0001_01_01_000000_create_users_table`...
Migrating `0001_01_01_000001_create_cache_table`...
Migrating `0001_01_01_000002_create_jobs_table`...
3 migrations ran.
```

### Starting the Development Server

Running `laravel dev` starts the Go HTTP server, a queue worker, and the frontend [Vite+](/blog/try-vite-plus) (`vp dev`) in parallel.

```bash
laravel dev
```

Once it's running, open `http://127.0.0.1:8000` in your browser to see the Laravel Go welcome page.

![The Laravel Go v0.3.0 welcome page](https://images.ctfassets.net/in6v9lxmm5c8/6n3xa8WEKK3FdBG6hjEuZb/6914523628e16704343d405c25e32412/try-laravel-go-1.png)

Under the hood, `air` (`.air.toml`) handles live reloading on the Go side. Editing a `.go` file or `.env` triggers an automatic rebuild and server restart, and the browser reloads to the latest state as well.

## The Generated Directory Structure

Right after generation, the main directories and files look like this:

```text
task-app/
├── .agents/skills/          # Skills for AI coding agents
├── .air.toml                # Live reload config for the Go server
├── AGENTS.md
├── CLAUDE.md
├── bootstrap/
│   └── app.go               # Registers routes, middleware, DB drivers, and services
├── commands/                # Console commands and schedule definitions
├── database/
│   ├── factories/           # Model factories
│   ├── migrations/          # Migrations written in Go, plus migrations.go
│   └── seeders/
├── events/                  # Event definitions
├── go.mod
├── handlers/                # Handler packages, the PHP version's controllers
├── jobs/                    # Queued jobs
├── listeners/               # Event listeners
├── main.go                  # Application entry point
├── models/                  # Model structs and policies
├── resources/
│   ├── css/app.css
│   ├── js/
│   │   ├── app.tsx          # Inertia.js v3 client setup
│   │   └── pages/           # Inertia page components (React + TypeScript)
│   └── views/app.html
├── routes/                  # web.go / api.go / channels.go
├── services/                # Shared services built at startup
├── tests/
│   ├── feature/             # HTTP feature tests (*_test.go)
│   └── tests.go             # Test client setup (RefreshDatabase, etc.)
├── package.json
└── vite.config.ts
```

If you've used the PHP version of Laravel, the roles of `database/migrations/`, `handlers/`, `models/`, `resources/js/pages/`, and `routes/web.go` will feel familiar. On the other hand, the structure follows Go's standard package layout and design philosophy throughout, with `bootstrap/app.go` gathering initial settings such as routes, middleware, and DB drivers in one place, and `services/services.go` explicitly assembling shared services.

## Building a Task Manager

Next, we'll implement a minimal CRUD feature step by step: listing tasks, creating them, toggling their completion state, and deleting them.

### 1. Create a Migration

First, generate a [migration](https://laravel.com/go/docs/migrations) file for the `tasks` table with `laravel make:migration`.

```bash
laravel make:migration create_tasks_table
```

This generates `database/migrations/<timestamp>_create_tasks_table.go`, prefilled with the table name `"tasks"` along with `ID` and `Timestamps`. Add the `title` and `completed` columns to it.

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

At the same time, `make:migration` automatically appends the new migration to the end of the `All` slice in `database/migrations/migrations.go`.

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

Since Go can't discover functions in a directory at runtime, migrations are registered explicitly in `All` like this and passed to `bootstrap/app.go`. Like [Laravel Rust](/blog/try-laravel-rust), Laravel Go migrations are forward-only, with no `down` function or rollback command. To change or undo a schema that has already been applied, add a new migration. To rebuild the database during local development, use `laravel migrate:fresh`.

### 2. Define the Model and Factory

Next, create `models/task.go` and define the `Task` [model](https://laravel.com/go/docs/models).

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

A model is a plain Go struct that requires no embedded base type or code generation. By convention, the struct name `Task` maps to the table name `tasks`, and field names map to snake_case column names.

The `db:",default"` tag on `Completed` marks a column that has a default value on the database side. With `db:",default"`, a zero-value field is left out of the INSERT statement so that the database default applies, and the saved result is written back to the struct.

Next, create a factory for generating test data in `database/factories/task.go`. (As of `v0.3.0`, there is no `make:factory` command, so create the file by hand.)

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

Passing a function that returns default values to `factory.New` gives you a `*factory.Factory[models.Task]`. State functions such as `Completed` can also be defined as ordinary Go functions and combined as `factories.Task.State(factories.Completed)`.

### 3. Implement Typed Validation and Handlers

Now create the handlers that receive and process requests, along with [validation](https://laravel.com/go/docs/validation), in `handlers/tasks/tasks.go`. The Laravel Go convention is to create a `handlers/<resource>/` package for each resource and line up functions such as `Index`, `Store`, `Update`, and `Destroy`.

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

// Fetches tasks in descending id order and renders the page
func Index(r *web.Request) *web.Response {
	tasks, err := model.Query[models.Task]().OrderByDesc("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Tasks/Index", inertia.Props{"tasks": tasks})
}

// Validates the input, creates a task, and redirects to the list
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

// Toggles the task's completion state and redirects to the list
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

// Deletes the task and redirects to the list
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

This is where Laravel Go's design philosophy comes through most clearly. Let's go over what each part does.

- `StoreTask` and the `Rules()` method: define the struct that receives input and its validation rules. Rules are tied to fields through pointers, as in `validation.For(f, rule.Field(&f.Title, ...))`, so you can't get a string key wrong
- `r.Validate[StoreTask]()`: defined as a generic method on `*web.Request`, it binds the request body to `StoreTask` and runs type checks and validation. If you pass the resulting error straight to `web.Fail(err)`, a web / Inertia form gets the errors flashed to the session and is redirected back to the previous page, while an API request receives a 422 JSON response
- `models.Task{Title: form.Title}` and `model.Create(r, &task)`: explicitly copy only the allowed fields from the dedicated input struct and save them. Like Laravel Rust's `fills = Task` and the PHP version's `$fillable`, this design prevents mass assignment to unintended columns
- `model.Query[models.Task]().OrderByDesc("id").Get(r)`: since `*web.Request` implements `context.Context`, you can pass it directly to `Get(r)` or `model.Create(r, &task)`. When no records match, you get an empty slice rather than `nil`
- `model.FromRoute[models.Task](r, "task")`: converts the `{task}` URL parameter to the model's `ID` type and fetches the matching record. If the ID doesn't exist or the value can't be converted to a number, it returns `*db.NotFoundError`, which `web.Fail(err)` turns into a 404 response as-is
- `web.RedirectRoute("tasks.index")`: builds a redirect response from a route name

:::warning
This sample omits authorization checks. In production, in addition to authentication middleware, implement an `Authorize(r *web.Request) error` method on the form struct, or add an ownership check with a policy inside the handler.
:::

To see type safety and the guardrails in action, let's also look at how two kinds of typos are caught.

First, if you misspell `&f.Title` in `Rules()` as `&f.Tilte` and run `go build .`, the field reference is rejected immediately at compile time. Once you've confirmed this, change it back to `&f.Title`.

```text
# app/handlers/tasks
handlers/tasks/tasks.go:20:17: f.Tilte undefined (type *StoreTask has no field or method Tilte)
```

On the other hand, column names in the query builder, such as `OrderByDesc("id")` in `Index`, are strings, but Laravel Go checks them against the model's struct fields when the query is built. If you change it to `OrderByDesc("ids")` and run the tests, execution stops with a panic that lists the valid columns, before the SQL ever reaches the database.

```text
panic: model: Task has no column "ids": its columns are id, title, completed, created_at, updated_at
```

Unlike [Laravel Rust](/blog/try-laravel-rust), which turns every column into a compile-time constant with macros, Laravel Go draws a pragmatic line that fits Go's language features: "validation, which can be expressed with struct pointers, is checked at compile time; query columns, which are written as strings, panic immediately when the query is built (and are caught if your tests exercise that path)."

### 4. Register Routes and Run the Migration

Add four [routes](https://laravel.com/go/docs/routing) for `/tasks`, along with route names, to `routes/web.go`.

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

Laravel Go validates route conflicts and duplicate route names when the application starts (and when tests build the app), so registering the same route name or conflicting patterns stops with an error before startup.

Now run the migration and check the list of routes.

```bash
laravel migrate
laravel route:list
```

`laravel migrate` applies `create_tasks_table`, and `laravel route:list` shows the four routes and route names you registered.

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

### 5. Build the UI with Inertia.js + React

Finally, create the React page component that corresponds to `inertia.Render("Tasks/Index", inertia.Props{"tasks": tasks})` at `resources/js/pages/Tasks/Index.tsx`, following the conventions in the [Inertia guide](https://laravel.com/go/docs/inertia).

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

With the `<Form>` component from `@inertiajs/react` v3, sending the CSRF token, tracking the `processing` state while submitting, surfacing Go-side validation errors in `errors`, and resetting the input on success all work together automatically. Without designing a separate JSON API, the `tasks` slice returned by the Go `Index` handler is passed straight to React as props.

Check TypeScript types with the following command:

```bash
npm run types:check
```

## Trying It Out and Testing

Let's run the task manager we built and see how it behaves.

Start the server with `laravel dev`, open `http://127.0.0.1:8000/tasks` in your browser, and try the following:

1. Click the "Add" button with an empty input, and Go's `rule.Required` kicks in, showing `The title field is required.` below the input
2. Add a task, and it appears at the top of the list while the input is cleared automatically
3. Click a task's title, and a `PATCH /tasks/{task}` request is sent, switching it to the completed state with `[x]` and a strikethrough
4. Click "Delete" on a task you no longer need, and it is deleted via `DELETE /tasks/{task}` and disappears from the list
5. Reload the browser, and the remaining tasks persisted in SQLite are still displayed

![The task manager rendered with Inertia.js and React](https://images.ctfassets.net/in6v9lxmm5c8/w6Vl3zIlJWBEikNXTtFPL/7de4ec0610824ac21a852a926435b9c2/try-laravel-go-2.png)

### Writing Feature Tests with `go test`

Next, add HTTP-level [feature tests](https://laravel.com/go/docs/testing) to `tests/feature/tasks_test.go`. Laravel Go tests are written as ordinary Go tests using the standard `testing.T`.

The skeleton's `tests/tests.go` enables `laraveltest.RefreshDatabase`. When you use SQLite, every call to `tests.New(t)` builds an independent in-memory SQLite database for that client and applies all migrations automatically.

Start with a test in `tests/feature/tasks_test.go` that checks that existing tasks are passed to the list page. The imports also include packages used by the tests we'll add afterward. Note that if you run the tests with only this block written, you'll get a compile error such as `"fmt" imported and not used`.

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

The test creates a record with `client.Create`, passing `factories.Task` and a callback that overrides fields, and then sends a request with `client.Get("/tasks")`. On the response, `AssertOK()` checks for HTTP 200, and `AssertInertia("Tasks/Index")` and `AssertProp(...)` verify the component name and the contents of the `tasks` prop.

Next, add a test that verifies a task is created by submitting the form.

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

The form input is sent by passing the standard library's `url.Values` to `client.Post`. Laravel Go's CSRF middleware lets a request through if it has either the `Sec-Fetch-Site: same-origin` header that browsers send or a CSRF token (the `_token` field or the `X-XSRF-TOKEN` header). The `<Form>` in the browser sends the token too, but the test client automatically adds the `Sec-Fetch-Site: same-origin` header just like a browser, so you can test with the CSRF middleware in place without preparing a token. The test checks that the response redirects to `/tasks` (`AssertRedirect`) and that the expected record was saved in the `tasks` table (`AssertDatabaseHas`).

Then add a test that verifies an empty title is rejected by validation.

```go:tests/feature/tasks_test.go
func TestCreatingATaskRequiresATitle(t *testing.T) {
	client := tests.New(t)

	client.Post("/tasks", url.Values{"title": {""}}).
		AssertInvalid("title")

	client.AssertDatabaseCount("tasks", 0)
}
```

It sends an empty `title` and checks that `AssertInvalid("title")` finds a validation error for the `title` field and that `AssertDatabaseCount("tasks", 0)` confirms no record was added.

Finally, add a test that toggles an existing task's completion state and then deletes it.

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

After `client.Patch`, the test reloads the task with `model.Find[models.Task](client.Context(), task.ID)` and checks that `Completed` has changed to `true`. Passing `client.Context()` lets you see the same transaction and in-memory database as the test client. It then sends a delete request with `client.Delete` and verifies with `AssertModelMissing(&task)` that the record is gone.

You can run the tests with `go test -count=1 -v ./tests/feature`.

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

### Building for Production

To build for production, first build the frontend assets with `npm run build`.

```bash
npm run build
```

This runs Vite+ (`vp build`) and outputs the manifest and per-page JS and CSS chunks under `public/build/`, including `Index-*.js` for the `Tasks/Index.tsx` page we created.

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

Next, compile the Go application into a single binary with `go build -o app .`.

```bash
go build -o app .
```

For this minimal setup, this produced a 49 MB binary, `app`, containing the Go application code, the embedded views (`resources/views/`), and the migrations. The artifacts to deploy to production look like this:

```text
.
├── app                 # Executable (49 MB, with views and migrations embedded)
├── .env                # Production settings such as APP_ENV=production / APP_DEBUG=false
├── public/
│   ├── favicon.ico
│   └── build/          # Manifest, JS, and CSS generated by npm run build
└── storage/            # Sessions, logs, and local file storage
```

On the server, you don't deploy the source code. Run the migrations from this binary with `./app migrate --force`, and start the server with `./app`.

## Summary

- Laravel Go is an official full-stack framework built directly on Go's standard `net/http` and goroutines, and ships with routing, typed validation, an ORM, forward-only migrations, Inertia.js, and feature testing out of the box
- Unlike Laravel Rust, which puts strong compile-time constraints through macros front and center, Laravel Go follows Go's design philosophy with plain Go structs, `context.Context`, and shared services built explicitly in `services/services.go`, while combining fast builds with Laravel's developer experience
- Validation rules specify struct field pointers with `validation.For` and `rule.Field(&f.Title, ...)`, so misspelled field names are caught at compile time. Misspelled model column names panic when the query is built, so you'll notice them if your tests exercise that code path
- Migrations use a forward-only design: they are registered explicitly in the `All` slice in `database/migrations/migrations.go` and bundled into the executable, and changes move forward with new migrations instead of rollbacks
- The SQLite driver is pure Go, so you can try things locally without a C compiler, and with `laraveltest.RefreshDatabase`, tests run quickly with the standard `go test` on an in-memory database per client

## References

- [Introducing Laravel Go - Laravel Blog](https://laravel.com/blog/introducing-laravel-for-go)
- [Laravel Rust Benchmark - Laravel Blog](https://laravel.com/blog/laravel-rust-benchmark)
- [Installation | Laravel Go](https://laravel.com/go/docs/installation)
- [laravel/go-framework - GitHub](https://github.com/laravel/go-framework)
- [laravel/go - GitHub](https://github.com/laravel/go)
