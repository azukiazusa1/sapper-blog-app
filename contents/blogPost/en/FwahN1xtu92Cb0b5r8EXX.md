---
id: FwahN1xtu92Cb0b5r8EXX
title: "Trying Redux Waypoint, the Full-Stack React Framework from the Redux Team"
slug: "try-redux-waypoint"
about: "Redux Waypoint is a Vite-based full-stack React framework from the Redux team. Using a small reading list app, this article tries out v0.10.0: loaders, actions, automatic revalidation, streaming, Managed Components, and select."
createdAt: "2026-12-26T14:29+09:00"
updatedAt: "2026-12-26T14:29+09:00"
tags: ["React"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/6se63XJ1hUoLiSXnwCiaio/c7c0b215c3683fda37694d39b17a806d/hiroshima-okonomiyaki_24200-768x591.png"
  title: "広島風お好み焼きのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "In Redux Waypoint, how do you return invalid input to a form from a route's `actions`, and what happens by default when an action succeeds?"
      answers:
        - text: "Return the validation error with `response({ issues }, { status: 422 })`. When the action succeeds, the `loader`s of the current route and its parent layouts are revalidated automatically"
          correct: true
          explanation: "As the article explains, a validation response with `issues` is type-checked as HTTP `422`, and by default a successful action reruns the `loader`s of the current route and its parent layouts together."
        - text: "Return the validation error with `response({ issues }, { status: 400 })`. After the action succeeds, the component has to trigger a reload manually"
          correct: false
          explanation: "The status of a validation response is `422`, and revalidation after a successful action runs automatically by default."
        - text: "Return the input error by `throw`ing an exception in the handler. When the action succeeds, only the `loader` of that route itself is rerun"
          correct: false
          explanation: "Invalid input is returned with `response({ issues }, { status: 422 })`, not an exception, and revalidation after success also includes the `loader`s of parent layouts."
        - text: "Specifying `preserve` automatically produces an HTTP `422` response. When the action succeeds, every slice in the Redux store is reset to its initial value"
          correct: false
          explanation: "`preserve` keeps the submitted values in the form when validation fails. Top-level slices updated in the browser are not overwritten until the next navigation."
    - question: "What happens when a route's `loader` returns a pending Promise without `await`ing it?"
      answers:
        - text: "The Promise is passed as is to the component's `data` prop, so the component must call `use()` before rendering"
          correct: false
          explanation: "Even when you return a pending Promise, the fields of `data` passed to the component are inferred and supplied as resolved values, such as arrays."
        - text: "If you export `Pending` from the same module, the parts that are ready, such as the layout, render first, and the rest is swapped in through React Flight once the Promise resolves"
          correct: true
          explanation: "As the article explains, when a `loader` returns a pending Promise, `Pending` appears first as the Suspense fallback. When the Promise resolves, streaming over React Flight replaces it with the actual content."
        - text: "The `loader` automatically starts running in the browser, and server-side rendering is disabled"
          correct: false
          explanation: "The `loader` still runs on the server, and the Vite plugin keeps it out of the browser bundle."
        - text: "To switch to waiting for the data before returning, you also have to rewrite the component's type annotations and JSX"
          correct: false
          explanation: "Even if you add `async` and `await` to the `loader` so that it waits before returning, the type and value of `data` stay the same. The component does not need to care how the data is fetched."

published: true
---
!> As of December 2026, Redux Waypoint is still in development ahead of its `v1.0` release (`v0.10.0`). The API and type generation may change in future releases, so check the [official documentation](https://waypoint.reduxjs.org/) for the latest information. It also requires Node.js 24.x (24.20.0 or later) or 26.0.0 or later (25.x is not supported).

[Redux Waypoint](https://waypoint.reduxjs.org/), announced by the Redux team on December 21, 2026, is a full-stack React framework that brings together routing, server-side data fetching and updates, streaming rendering with React Server Components (RSC), and a Redux store.

This article introduces the design and main features of Redux Waypoint `v0.10.0` by building and running a minimal reading list app.

## What is Redux Waypoint?

Redux Waypoint began as `redux-router`, a small library for keeping the URL and a Redux store in sync. According to the [announcement post (Introducing Redux Waypoint)](https://waypoint.reduxjs.org/blog/introducing-redux-waypoint), the starting point was a question: when someone clicks a link to `/products/123`, the router already knows what data is needed, so why wait for a component to mount before fetching it? Pursuing a way to handle both link clicks and direct server requests with the same code eventually turned it into a full-stack framework that covers SSR and hydration.

Its main features are as follows.

- Routing that supports both config-based and file-based styles, along with nested layouts
- Route modules that keep server-side `loader`, `actions`, and `middleware` next to the UI component, with a Vite plugin (`@reduxjs/waypoint-vite`) that keeps the server code out of the browser bundle
- React Server Components that you define with just the `.server.tsx` extension, and streaming rendering that progressively delivers pending Promises using React Flight, React's serialization format for streaming
- Managed Components, which let any component define its own `loader`, `Pending`, `ErrorBoundary`, and `select`
- A design that creates a new Redux store for each server request, hands it over to the browser, and lets you gradually add Redux Toolkit or [RTK Query](https://redux-toolkit.js.org/rtk-query/overview) (the data fetching and caching tool built into Redux Toolkit)

Redux is the foundation of the framework, but if all you need is navigation and fetching or updating server data, you can get started without writing any Redux code.

## Creating a project and its basic structure

You can create a Redux Waypoint `v0.10.0` project with `@reduxjs/create-waypoint`.

The following commands create a project from the minimal template, install its dependencies, and start the development server.

```bash
npx @reduxjs/create-waypoint@0.10.0 my-waypoint-app -y
cd my-waypoint-app
npm run dev
```

Once the development server is running, open the URL shown in the terminal (usually `http://localhost:5173/`). With the initial template unchanged, you will see "Hello, Waypoint!" as shown below.

![The initial screen at http://localhost:5173/ after starting the development server (Hello, Waypoint!)](https://images.ctfassets.net/in6v9lxmm5c8/1n7ZtgV1ObztyAxyz3CPoz/b8443f852c388cfe8ef239cdabd61109/try-redux-waypoint-1.png)

The minimal template already includes `@reduxjs/toolkit` and `react-redux`, so you do not need to install any additional packages for the Redux store integration covered later.

The generated project has the following files.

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

In `vite.config.ts`, you register the `waypoint()` plugin from `@reduxjs/waypoint-vite`. It configures `@vitejs/plugin-rsc` internally and takes care of both separating server code from browser code and generating types.

```ts:vite.config.ts
import { waypoint } from '@reduxjs/waypoint-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [waypoint()],
})
```

Routes are defined in `routes.ts` at the project root. If there is no `routes.ts` (or `routes.js`), Waypoint switches to [file-based routing](https://waypoint.reduxjs.org/docs/guides/file-based-routing/), which derives URLs from the structure of the `routes/` directory. This article uses config-based routing because it makes the structure explicit. The following definition covers all four routes created in this article.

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

Wrapping child routes in `layout()` lets multiple pages share a common layout. Types used in each route, such as `Route.Props` and `Route.LoaderArgs`, are generated in `waypoint.d.ts` when you start the development server or run `npx waypoint typegen`.

The examples that follow use `books.server.ts`, which keeps books and reviews in memory on the server. Files with the `.server.ts` suffix are treated as server-only modules, and importing one directly from client-side rendering code causes a build error.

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
    { id: 'r1', author: 'Alice', comment: 'A classic that is well paced and easy to read.', spoiler: false },
    { id: 'r2', author: 'Bob', comment: 'Bard slaying Smaug near the end really stuck with me.', spoiler: true },
  ],
  '2': [
    { id: 'r3', author: 'Carol', comment: 'The way words of magic work is carefully depicted.', spoiler: false },
    { id: 'r4', author: 'Dave', comment: 'The reveal that the shadow is Ged himself is superb.', spoiler: true },
  ],
  '3': [
    { id: 'r5', author: 'Eve', comment: 'The scale of the desert ecology and political drama is overwhelming.', spoiler: false },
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

In addition to functions that immediately list books, add a book, or update its read status, this module defines asynchronous functions with an artificial delay (`getBookReviews` and `getRecommendations`) so that we can observe streaming and pending states.

## Fetching and updating data with a route's `loader` and `actions`

When you export a `loader` function from a route module, it runs on the server when the URL matches the route, and its return value is passed to the component's `data` prop. To change data on the server, export an `actions` object and pass the action functions you receive through the component's `actions` prop to `<Form>` or [`useAction`](https://waypoint.reduxjs.org/docs/guides/actions/).

First, create a layout that shows the number of unread books in a header shared by all pages.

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

Next, create `routes/home.tsx`, which lists the books, toggles their read status, and adds new ones.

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
          { issues: [{ message: 'Please enter a title and an author.' }] },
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
        return response({ issues: [{ message: 'Book not found.' }] }, { status: 422 })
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
            <span>{book.read ? '[Read]' : '[Unread]'}</span>
            <Form action={actions.toggleRead}>
              <input type="hidden" name="id" value={book.id} />
              <button type="submit">{book.read ? 'Mark as unread' : 'Mark as read'}</button>
            </Form>
          </li>
        ))}
      </ul>

      <h2>Add a book</h2>
      <Form action={actions.add}>
        {(result) => {
          const titleField = result?.field('title')
          const authorField = result?.field('author')
          return (
            <div>
              <label>
                Title: <input name="title" defaultValue={titleField?.value ?? ''} />
              </label>
              <label>
                Author: <input name="author" defaultValue={authorField?.value ?? ''} />
              </label>
              <button type="submit">Add</button>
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

Here is what this code does.

- To return an input error from the `handler` of `action()`, combine three things, `response()`, an `issues` array, and `status: 422`, as in `response({ issues: [...] }, { status: 422 })`. If any one of them is missing, the result is not treated as a validation error (`result.status === 'invalid'`)
- With `preserve: ['title', 'author']`, the submitted values are returned in `result?.field('title')?.value` when validation fails, so the form can keep what the user entered
- `<Form action={actions.toggleRead}>` automatically sets the POST destination and embeds a hidden field that identifies which action to call, so you do not need to specify the `method` attribute. It also works as a native form before JavaScript has loaded
- When an action succeeds, [automatic revalidation](https://waypoint.reduxjs.org/docs/guides/revalidation/) runs by default, and the `loader`s of the current route and the parent layout (`routes/layout.tsx`) are rerun together. Managed Components, covered later, are also revalidated if they are visible on the page

Trying it out, you can confirm the following behavior.

1. The initial page shows three books and `Unread: 2` in the header
2. Clicking "Add" with the fields empty shows "Please enter a title and an author."
3. Clicking "Mark as read" for `The Hobbit` changes the row to `[Read]`, and the parent layout automatically updates to `Unread: 1` at the same time
4. Adding `Foundation` makes it appear in the list, and the header goes back to `Unread: 2`

!v(https://videos.ctfassets.net/in6v9lxmm5c8/4xaJ3HtAlmvtMjmS4jhrxK/de4a0ffaad8ba43ba4a744d867e5cb55/try-redux-waypoint-2.mp4 760x600)

Looking through `dist/client/` after a build, I also confirmed that none of the server data or functions in `books.server.ts` were included in the browser bundle.

## `loader`s that return Promises and streaming rendering

If you use `await` in a route's `loader`, the response is not sent until all the data has been fetched. If the `loader` instead returns a pending Promise as a field of an object without `await`ing it, Waypoint renders the parts that are ready, such as the layout, first and [streams](https://waypoint.reduxjs.org/docs/guides/streaming/) only the slow data through React Flight.

:::info
React Flight is the streaming protocol underlying React Server Components (RSC). It can send things that ordinary JSON cannot represent, such as pending Promises and rendered JSX, from the server to the browser in chunks. In Redux Waypoint, you can take advantage of it just by returning a Promise from a regular `loader`, without writing a Server Component yourself.
:::

In `routes/recommendations.tsx`, we return `getRecommendations()` without `await`ing it, and export `Pending` for the waiting state and `ErrorBoundary` for failures from the same file.

```tsx:routes/recommendations.tsx {4,7-9}
import { getRecommendations } from '../books.server'

export function loader() {
  return { recommendations: getRecommendations() }
}

export function Pending() {
  return <p role="status">Loading recommendations...</p>
}

export function ErrorBoundary() {
  return <p role="alert">Failed to load recommendations.</p>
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

Although the `loader` returns a Promise, `data.recommendations` in the component is inferred as the resolved array type. `Pending` is shown as the Suspense fallback while waiting, and it is replaced by `Recommendations` once the Promise resolves.

If you do not export `Pending`, no Suspense boundary is created for that route. If a parent route has a boundary, the wait propagates to its fallback. If no parent has one either, a direct visit waits for the data before rendering any of the page, and a client-side navigation keeps the previous page on screen until the data resolves.

The following video shows what happens when you click the `Recommendations` link in the header to go to `/recommendations`. The header stays in place while the `Pending` view appears first, and then the list replaces it when the data arrives.

!v(https://videos.ctfassets.net/in6v9lxmm5c8/DFRpPQwXTtzmlQp4vh2xt/aade43090e61530b8cadd1a4e59ef831/try-redux-waypoint-3.mp4 760x232)

After about 800 ms, "Loading recommendations..." was replaced by two recommended books. Even if you add `async` / `await` to the `loader` so that it waits before returning, the type and value of `data.recommendations` stay the same, so the component does not need to care how the `loader` fetches its data.

## Fetching data per component with Managed Components

A route-level `loader` is well suited to loading data tied to a URL ahead of time. But sometimes you need to fetch data without navigating, for example when you want to load reviews from the server only after a button on the detail page is clicked, or when you want a widget used across several pages to fetch its own data.

[Managed Components](https://waypoint.reduxjs.org/docs/guides/components/) in Redux Waypoint let any component define its own server-side `loader`, `Pending`, `ErrorBoundary`, and `select`. The parent just passes ordinary props, and when the component is rendered on the page, Waypoint runs only that component's `loader` on the server.

By default, when a `.tsx` file under `components/` in the project root exports any of `loader`, `select`, `Pending`, or `ErrorBoundary`, the Vite plugin recognizes it as a Managed Component and generates a `Component` namespace in `waypoint.d.ts`. To keep TypeScript from asking the parent's JSX to pass `data` or `loaderData`, set `"jsxImportSource": "@reduxjs/waypoint"` in `tsconfig.json`. Also add `components`, as well as `store.ts` and `preferences.ts`, which we will create later, to `include` so that they are type-checked.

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

First, create the Managed Component `components/BookReviews.tsx`, which takes a `bookId` and fetches its reviews.

```tsx:components/BookReviews.tsx {3,7,15,19}
import { getBookReviews } from '../books.server'

export type Inputs = {
  bookId: string
}

export async function loader({ props }: Component.LoaderArgs) {
  if (typeof props?.bookId !== 'string' || !/^\d+$/.test(props.bookId)) {
    throw new Error('Invalid book ID')
  }
  const reviews = await getBookReviews(props.bookId)
  return { reviews }
}

export function Pending({ bookId }: Component.PendingProps) {
  return <p role="status">Loading reviews for book #{bookId}...</p>
}

export function ErrorBoundary({ error, retry }: Component.ErrorBoundaryProps) {
  return (
    <div role="alert">
      <p>Failed to load reviews: {error.message}</p>
      {retry && (
        <button type="button" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  )
}

export default function BookReviews({ data }: Component.Props) {
  return (
    <div>
      <h2>Reader reviews</h2>
      <ul>
        {data.reviews.map((review) => (
          <li key={review.id}>
            <strong>{review.author}</strong>: {review.comment}
            {review.spoiler && ' [Spoiler]'}
          </li>
        ))}
      </ul>
    </div>
  )
}
```

Keep the following points in mind when creating a Managed Component.

- Export the props received from the parent as a type named `Inputs`. The values are sent to the server as JSON, so they are limited to serializable values such as strings, numbers, booleans, and plain objects (to pass JSX, define `children` separately)
- A browser can call a component's `loader` directly, so do not rely on TypeScript's type checking alone. Validate the input and check access permissions inside the `loader`
- If the `loader` throws an exception on the server, the details are shown on the server side. The browser's `ErrorBoundary` receives a safe, predefined message from Waypoint (such as `Unable to load this component.`) as `error.message`

Next, render `<BookReviews>` conditionally from the book detail page, `routes/book.tsx`. For a book ID that does not exist, return `response({ book: null }, { status: 404 })`.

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
        <h1>Book not found</h1>
        <Link to="/">Back to list</Link>
      </section>
    )
  }

  return (
    <section>
      <p>
        <Link to="/">← Back to list</Link>
      </p>
      <h1>{data.book.title}</h1>
      <p>Author: {data.book.author}</p>
      <p>Status: {data.book.read ? 'Read' : 'Unread'}</p>

      <button type="button" onClick={() => setShowReviews((prev) => !prev)}>
        {showReviews ? 'Hide reviews' : 'Load reviews'}
      </button>

      {showReviews && <BookReviews bookId={data.book.id} />}
    </section>
  )
}
```

When you open `/books/1` in the browser, no request for reviews is made at first. I confirmed that clicking the "Load reviews" button sends a request to the server for the `BookReviews` `loader` alone, with the URL staying at `/books/1`, and that the reviews are rendered after the `Pending` view. Visiting `/books/999` directly returns "Book not found" with an HTTP `404` status.

## Integrating with the Redux store and combining state with `select`

We have not written a single line of Redux code so far, but Waypoint has actually been setting up a Redux store internally all along. A new store is created for each server request and a snapshot of it is handed over to the browser, where the same store is kept across client-side navigations.

If you add your own client state here, you can combine the result of a server-side `loader` with the state of the Redux store in a `select` function. As an example, let's manage a "hide reviews containing spoilers" setting in a Redux Toolkit slice and have it carry over to whichever book page you visit. Note that reloading the page recreates the store and resets the setting to its initial value. If you want the setting to survive a reload, the [official guide](https://waypoint.reduxjs.org/docs/guides/redux/) suggests using a cookie.

First, define a slice in `preferences.ts` that toggles whether spoilers are shown.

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

Next, register this reducer with [`defineStore`](https://waypoint.reduxjs.org/docs/guides/redux/) in `store.ts` at the project root. The Vite plugin automatically detects `store.ts` (or `store.js`) at the root.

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

Then create `components/SpoilerFilter.tsx`, which toggles the setting with the usual `useSelector` and `useDispatch` from React Redux. This file does not export a `loader` or `select`, so it is treated as an ordinary client component.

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
      Hide spoilers
    </label>
  )
}
```

Place `SpoilerFilter` on the book detail page, `routes/book.tsx`.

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
        <h1>Book not found</h1>
        <Link to="/">Back to list</Link>
      </section>
    )
  }

  return (
    <section>
      <p>
        <Link to="/">← Back to list</Link>
      </p>
      <h1>{data.book.title}</h1>
      <p>Author: {data.book.author}</p>
      <p>Status: {data.book.read ? 'Read' : 'Unread'}</p>

      <div>
        <button type="button" onClick={() => setShowReviews((prev) => !prev)}>
          {showReviews ? 'Hide reviews' : 'Load reviews'}
        </button>
        <SpoilerFilter />
      </div>

      {showReviews && <BookReviews bookId={data.book.id} />}
    </section>
  )
}
```

Finally, add a `select` function to the `components/BookReviews.tsx` we created earlier. `select` receives the Redux store's `state` as its first argument and `{ loaderData, props }` as its second, and its return value becomes the component's `data` prop.

```tsx:components/BookReviews.tsx {2,16-24,47-49}
import { getBookReviews } from '../books.server'
import type { AppState } from '../store'

export type Inputs = {
  bookId: string
}

export async function loader({ props }: Component.LoaderArgs) {
  if (typeof props?.bookId !== 'string' || !/^\d+$/.test(props.bookId)) {
    throw new Error('Invalid book ID')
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
  return <p role="status">Loading reviews for book #{bookId}...</p>
}

export function ErrorBoundary({ error, retry }: Component.ErrorBoundaryProps) {
  return (
    <div role="alert">
      <p>Failed to load reviews: {error.message}</p>
      {retry && (
        <button type="button" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  )
}

export default function BookReviews({ data }: Component.Props) {
  return (
    <div>
      <h2>Reader reviews</h2>
      {data.hiddenCount > 0 && (
        <p>Hidden reviews containing spoilers: {data.hiddenCount}</p>
      )}
      <ul>
        {data.reviews.map((review) => (
          <li key={review.id}>
            <strong>{review.author}</strong>: {review.comment}
            {review.spoiler && ' [Spoiler]'}
          </li>
        ))}
      </ul>
    </div>
  )
}
```

With this setup, all the reviews fetched from the server remain in `loaderData.reviews`, while `select` reads `hideSpoilers` from the Redux store and computes the `data` to display.

:::warning
`loaderData` itself is sent to the browser, so use `select` for UI concerns such as display filters. Always exclude data the user is not allowed to see, as well as confidential fields, in the server-side `loader`.
:::

In addition, top-level slices of the Redux store that have been updated in the browser are not overwritten by streaming or revalidation until the next navigation commits. For this reason, the [official guide](https://waypoint.reduxjs.org/docs/guides/redux/) recommends keeping slices that hold UI settings separate from data that is updated by server revalidation. If you want several components to share a cache of the same server resource, you can use the [RTK Query integration](https://waypoint.reduxjs.org/docs/guides/rtk-query/) to prefetch a query in a server-side `loader` and then use the cached result directly from a `useQuery` hook in the browser.

<details>
<summary>Why do UI settings and server data need separate slices?</summary>

In Waypoint, a server-side `loader` can also update a slice with `store.dispatch()`. However, the server creates the store from its initial state for every request. If the browser's store were unconditionally overwritten on every stream or revalidation, UI state the user had just changed, such as a checkbox, would revert to its initial value.

To prevent this, Waypoint protects the whole of any top-level slice that has been updated even once in the browser, and does not apply updates from the server to it until the next navigation commits. Because protection works per top-level slice rather than per property, putting UI settings and server data in the same slice, as below, causes a problem.

```ts
// Avoid this: UI settings and server data live in the same top-level slice
type AppSliceState = {
  hideSpoilers: boolean // UI setting updated by user interaction in the browser
  books: Book[] // List updated by dispatching from a loader on the server
}
```

With this structure, once the user toggles `hideSpoilers` even once, the entire slice becomes protected. As a result, even if a book is added on the same page and revalidation runs, the new `books` from the server are also blocked and never show up.

You can avoid this conflict either by treating server data as the return value of a `loader` (`loaderData`) instead of putting it in a slice, as this sample does, or by separating the UI settings slice (`preferences`) and the server data slice at the top level. RTK Query's API slice, unlike ordinary slices, is merged individually per cache entry, so it is also safe for server data shared between components.

</details>

## React Server Components with `.server.tsx`

For pages and components that you want to render entirely on the server, use [React Server Components](https://waypoint.reduxjs.org/docs/guides/react-server-components/) by giving the file a `.server.tsx` extension. Note that a client-side `.tsx` file cannot import a `.server.tsx` file directly, so you need to either receive it through `children`, as in a layout, or compose `.server.tsx` files with each other.

First, create `components/Disclosure.tsx`, a regular client component that holds its own open/closed state.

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

Next, use `Disclosure` from `routes/about.server.tsx`, which computes and renders the total number of books and the read/unread breakdown on the server.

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
      <p>Registered books: {books.length}</p>
      <Disclosure label="Show breakdown">
        <p>
          Read: {readCount} / Unread: {unreadCount}
        </p>
      </Disclosure>
    </section>
  )
}
```

Opening `/about` renders the number of registered books computed on the server, and clicking the "Show breakdown" button expanded the read and unread counts without any additional server request. The `About` component itself runs only on the server, while only the state management and toggling in `Disclosure` run in the browser.

## Summary

- Redux Waypoint is a Vite-based full-stack React framework that grew out of `redux-router` and integrates routing, server data fetching and updates, RSC, and a Redux store
- You can keep `loader` and `actions` together in a route module, and when an action submitted with `<Form>` succeeds, the `loader`s of the current route and its parent layouts are revalidated automatically
- Returning a pending Promise from a `loader` and exporting `Pending` and `ErrorBoundary` enables progressive streaming rendering through React Flight
- Managed Components let you run a server-side `loader` for an individual component without navigating, and `select` lets you combine server data with Redux store state without additional requests
- You can define React Server Components with `.server.tsx`, and combine them with interactive UI from regular `.tsx` components without adding `"use client"`

## References

- [Redux Waypoint official site](https://waypoint.reduxjs.org/)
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
