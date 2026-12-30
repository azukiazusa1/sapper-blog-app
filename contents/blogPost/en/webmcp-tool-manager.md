---
id: lXo-HoSG--Bo1MSxAXaqa
title: "Migrating to WebMCP's ToolManager and Its Split into Three Interfaces"
slug: "webmcp-tool-manager"
about: "In December 2026, WebMCP split document.modelContext into three interfaces: window.toolManager, ToolSource, and Tool. This article explains what changed from document.modelContext to window.toolManager and why it was redesigned."
createdAt: "2026-12-30T15:16+09:00"
updatedAt: "2026-12-30T15:16+09:00"
tags: ["WebMCP", "Web API"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/7s4dSqXmdYiOLRE5hF2wwh/3b367b3505741172627649690e4125e7/roast-chicken_16160-768x591.png"
  title: "roast-chicken 16160-768x591"
audio: null
selfAssessment:
  quizzes:
    - question: "What happens when you register a tool via `window.toolManager.registerTool()` without `naturalLanguageProperties`?"
      answers:
        - text: "It is exposed to the browser's built-in agent, with parameter descriptions generated automatically from the function name"
          correct: false
          explanation: "Tools registered without `naturalLanguageProperties` are not exposed to the browser's built-in agent, and no descriptions or schemas are generated automatically."
        - text: "It is not exposed to the browser's built-in agent, and is registered as a Web-to-Web tool that can pass structured-cloneable values"
          correct: true
          explanation: "Omitting `naturalLanguageProperties` registers a Web-to-Web tool rather than a model-facing one, accepting a structured-cloneable `object` as input and returning any structured-cloneable value such as `Date`, `Map`, or `Blob` with types preserved."
        - text: "Registration is rejected with a `TypeError` because `description` and `outputSchema` are missing"
          correct: false
          explanation: "`description`, `inputSchema`, and `outputSchema` are required only when `naturalLanguageProperties` is provided. Omitting `naturalLanguageProperties` altogether registers a Web-to-Web tool."
        - text: "Registration succeeds, but the tool cannot be discovered via `ToolSource` and can only be invoked via `execute()` within the same page"
          correct: false
          explanation: "Web-to-Web tools can be discovered and executed via `ToolSource` from same-origin documents and origins allowed through `exposedToOrigins`."
published: true
---
[WebMCP](https://webmachinelearning.github.io/webmcp/) is a JavaScript API that lets web applications expose their functionality as structured tools callable directly by AI agents and other pages. For an introduction to WebMCP basics and usage examples, see my earlier posts ([Exposing Web Applications as Tools with WebMCP](https://azukiazusa.dev/blog/webmcp-for-web-applications) and [Driving a WebMCP TODO App from Codex in ChatGPT Desktop](https://azukiazusa.dev/blog/chatgpt-desktop-codex-webmcp-todo-app)).

After evolving from the initial `navigator.modelContext` proposal to `document.modelContext` in Chrome's Origin Trial, WebMCP underwent a major specification overhaul in December 2026. Tool registration moved to `window.toolManager` (`ToolManager`), and the registration, discovery, and execution responsibilities previously bundled in `ModelContext` were split across three separate interfaces.

This article explains what changed from `document.modelContext` to `window.toolManager` and why the API was redesigned this way.

:::warning
WebMCP is an experimental proposal under development in the W3C Web Machine Learning Community Group, and its API surface may still change. This article reflects the latest draft specification as of late December 2026, so the examples will not work as-is in the current Chrome 149 / Edge 150 Origin Trial implementation (`document.modelContext`). In addition, `window.toolManager`, `ToolSource`, `Tool`, and `ToolExecutionError` are only available in a Secure Context (HTTPS or `localhost`).
:::

## From document.modelContext to Three Interfaces

Previously, `document.modelContext` placed tool registration (`registerTool()`), listing (`getTools()`), execution (`executeTool()`), and events (`toolchange`, `toolactivated`, and `toolcancel`) all on a single object.

Through a series of specification updates in December 2026 ([PR #416](https://github.com/webmachinelearning/webmcp/pull/416), [PR #420](https://github.com/webmachinelearning/webmcp/pull/420), and [PR #435](https://github.com/webmachinelearning/webmcp/pull/435)), the `ModelContext` interface was removed and separated by role into three interfaces:

- `window.toolManager`: Provides `registerTool()` to register tools on the current document and `waitForToolsUntil()` to notify the browser's built-in agent when asynchronous initialization finishes
- `ToolSource`: Retrieves the tools exposed by a target `WindowProxy` (such as `iframe.contentWindow` or `window.parent`) via `.tools` and monitors additions or removals through the `change` event
- `Tool`: A handle bound 1-to-1 to a specific discovered tool registration, with `tool.execute()` to invoke it

For developers, this cleanly separates tool providers from tool consumers and makes it possible to safely invoke ordinary functions across a parent page and iframes without writing natural-language descriptions for AI agents.

html> webmcp-tool-manager-architecture

A page providing tools registers functions and metadata through `window.toolManager.registerTool()`. Callers such as a parent page, an iframe, or an in-page agent use `ToolSource` to receive the list of available tools and change notifications, then call `execute()` on a `Tool` handle to run the provider's `execute()` callback and receive a result or error. By contrast, a browser's built-in agent does not run JavaScript on the page; it retrieves and executes tools that define `naturalLanguageProperties` through browser-internal mechanisms.

### Key Differences from the Previous API

First, here is how a TODO-creation tool was registered with the previous `document.modelContext.registerTool()` API.

```js
const controller = new AbortController();

await document.modelContext.registerTool(
  {
    name: "add-todo",
    title: "Add TODO",
    description: "Adds a new TODO item to the end of the list.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Title of the TODO item to add" },
      },
      required: ["title"],
    },
    annotations: { readOnlyHint: false },
    execute: async ({ title }) => addTodo(title),
  },
  { signal: controller.signal },
);
```

With the new `window.toolManager.registerTool()`, the same registration is rewritten as follows.

```js {3, 5, 15, 23, 26}
const controller = new AbortController();

await window.toolManager.registerTool({
  name: "add-todo",
  naturalLanguageProperties: {
    title: "Add TODO",
    description: "Adds a new TODO item to the end of the list.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Title of the TODO item to add" },
      },
      required: ["title"],
    },
    outputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        title: { type: "string" },
      },
      required: ["id", "title"],
    },
    annotations: { effectHint: "modifies" },
  },
  execute: async ({ title }) => addTodo(title),
  signal: controller.signal,
});
```

Beyond renaming the entry point, this migration introduces several specification changes:

- Changed registration API and consolidated arguments: `document.modelContext.registerTool(tool, options)` became `window.toolManager.registerTool(tool)`, merging options that used to be in the second argument—such as `signal` and origin access controls—into the `ToolManagerTool` object
- Introduction of `naturalLanguageProperties` and required `outputSchema`: `title`, `description`, `inputSchema`, `outputSchema`, and `annotations` are grouped under `naturalLanguageProperties`, and `outputSchema` is now required
- Overhauled `annotations`: Boolean flags like `readOnlyHint` were replaced with three enum properties—`effectHint` (`"none"` / `"modifies"` / `"consequential"` / `"unknown"`), `outputTrustHint` (`"trusted"` / `"untrusted"` / `"unknown"`), and `audienceHint` (`"user"` / `"developer"` / `"unknown"`)
- Removal of `toolactivated` and `toolcancel` events: `toolactivated` and `toolcancel` were dropped from the specification, and `ToolManager` no longer inherits from `EventTarget`

## Why It Changed to ToolManager

Moving from `document.modelContext` to `window.toolManager` was not merely a property rename. It started with [Issue #236](https://github.com/webmachinelearning/webmcp/issues/236), filed by Mozilla's Jake Archibald in August 2026.

That issue proposed repositioning WebMCP not as an LLM-only feature, but as a general-purpose mechanism for calling functions across windows, iframes, and workers. Today, calling typed functions across windows or iframes requires building request IDs, error propagation, and cancellation on top of `postMessage()`, or adopting an external library like [Comlink](https://github.com/googlechromelabs/comlink) to hide that boilerplate. The idea was to generalize WebMCP's underlying function-calling foundation first and layer AI-facing natural-language metadata (descriptions and JSON Schemas) on top, so web applications that do not involve AI can benefit from the same primitive.

Following this feedback, [PR #375](https://github.com/webmachinelearning/webmcp/pull/375) refined the generic tool-calling design, resulting in a two-layer model that handles two kinds of tools on the same infrastructure:

| Aspect | Web-to-Web Tools | AI-Facing Tools (Web-to-Model) |
| --- | --- | --- |
| Registration | Omit `naturalLanguageProperties` | Provide `naturalLanguageProperties` |
| Input and output types | Input: [Structured-cloneable](https://html.spec.whatwg.org/C#serializable-objects) `object` (defaults to `{}`); Output: any structured-cloneable value (`Blob`, `Map`, `Date`, etc.) | Input: JSON-serializable `object` (defaults to `{}`); Output: any JSON value |
| Returning `undefined` | Returned as `undefined` | Converted to `null` |
| Exposed to browser's built-in agent | No | Yes |
| Accessible via `ToolSource` | Same-origin documents and origins listed in `exposedToOrigins` | Same-origin documents and origins listed in `exposedToOrigins` |

This redesign directly drove the interface split as well:

- Why `Window` instead of `Document`: Cross-origin pages cannot access another window's `document`, making tool discovery on `document.modelContext` unworkable for cross-window communication ([Issue #237](https://github.com/webmachinelearning/webmcp/issues/237)). Registration therefore moved to `window.toolManager`, while discovery was split out into `new ToolSource(windowProxy)`, which accepts any `WindowProxy`
- Why `ToolSource` is an `EventTarget`: According to the [WebMCP Explainer](https://github.com/webmachinelearning/webmcp/blob/main/README.md#4-other-tool-discovery-shapes), adding `Window#getTools()` directly would cause returned objects in same-origin calls to live in the target's Realm (each window's JavaScript execution environment). A callback-based `ToolObserver` also diverged from W3C TAG guidance for the common case of observing a single target, leading to `ToolSource`, which exposes `.tools` and `change` events in the caller's Realm
- Why `toolactivated` and `toolcancel` were removed: Discussion in [Issue #126](https://github.com/webmachinelearning/webmcp/issues/126) concluded that concrete v1 use cases were not yet settled and overlapped with another proposal, so they were deferred from the specification

This two-layer pivot also influenced other browser vendors' positions. On December 16, 2026, Mozilla updated [Standards Position #1412](https://github.com/mozilla/standards-positions/issues/1412) to `position: positive`—retaining prompt-injection concerns around natural-language metadata for agents, while valuing the generic tool-calling primitive. Meanwhile, WebKit's [Standards Position #670](https://github.com/WebKit/standards-positions/issues/670) remains `position: oppose` as of June 2026.

## Using the New API

Let's walk through the five core pieces of the updated specification with minimal code examples:

- `window.toolManager.registerTool()` and `waitForToolsUntil()`
- Web-to-Web tools without `naturalLanguageProperties`
- Discovery and invocation with `ToolSource` and `Tool#execute()`
- Distinguishing errors with `ToolExecutionError`
- Cross-origin access and `tool-composition`

### Registering Tools with window.toolManager.registerTool()

Here is an example that registers an AI-facing tool along with an `AbortController` for unregistration. It exposes an `addTodo` function that updates the `todos` array and reflects the change in the DOM.

```js
const todos = [];
const listEl = document.querySelector("#todo-list");

function addTodo(title) {
  // The current spec does not auto-validate inputSchema, so validate types in code too
  if (typeof title !== "string" || !title.trim()) {
    throw new RangeError("title must be a non-empty string");
  }
  const trimmed = title.trim();
  const todo = { id: crypto.randomUUID(), title: trimmed, createdAt: new Date() };
  todos.push(todo);
  const li = document.createElement("li");
  li.textContent = todo.title;
  listEl.append(li);
  return todo;
}

const addTodoController = new AbortController();

async function registerInitialTools() {
  await window.toolManager.registerTool({
    name: "add-todo",
    naturalLanguageProperties: {
      title: "Add TODO",
      description: "Adds a new TODO item to the end of the list.",
      inputSchema: {
        type: "object",
        properties: {
          title: { type: "string", description: "Title of the TODO item to add" },
        },
        required: ["title"],
      },
      outputSchema: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
        },
        required: ["id", "title"],
      },
      annotations: { effectHint: "modifies" },
    },
    execute({ title }) {
      const todo = addTodo(title);
      return { id: todo.id, title: todo.title };
    },
    signal: addTodoController.signal,
  });
}

window.toolManager.waitForToolsUntil(registerInitialTools());

// Unregister the tool when it is no longer needed
// addTodoController.abort();
```

`window.toolManager.registerTool()` takes a single `ToolManagerTool` object and returns a `Promise<undefined>` that resolves once the registration is recorded. Key specification details include:

- When `naturalLanguageProperties` is provided, `description`, `inputSchema`, and `outputSchema` are all required; omitting any of them rejects the promise with a `TypeError`. Passing an empty string for `description` rejects with an `InvalidStateError`, and a schema that cannot be serialized as a JSON object rejects with a `TypeError`
- When `annotations` is provided, any omitted field defaults to `"unknown"` so agents can distinguish an unspecified hint from an explicit no-side-effects declaration. If `annotations` itself is omitted, `Tool#annotations` is `null` when inspected
- Unregistration is performed by calling `abort()` on the `AbortController` whose `signal` was passed at registration time, rather than via an `unregisterTool()` method. In-flight calls are not cancelled by unregistering (use the `signal` passed to `tool.execute()`, covered below, to cancel an active call)
- If your app registers tools asynchronously on startup—for example after fetching user permissions—pass the initialization promise to `window.toolManager.waitForToolsUntil(promise)` so the browser's built-in agent waits (up to a browser-defined timeout) before querying the initial tool list

### Web-to-Web Tools Without naturalLanguageProperties

For functions meant to be called only by other pages such as an iframe or parent window, omit `naturalLanguageProperties`:

```js
await window.toolManager.registerTool({
  name: "export-todos",
  execute({ since }) {
    const matched = todos.filter((todo) => todo.createdAt >= since);
    return {
      exportedAt: new Date(),
      byId: new Map(matched.map((todo) => [todo.id, todo.title])),
    };
  },
});
```

Tools without `naturalLanguageProperties` are never exposed to the browser's built-in agent. Instead of JSON serialization, their input objects and return values are passed using structured cloning, preserving types such as `Date`, `Map`, `Blob`, and `ArrayBuffer`. Furthermore, if `execute` returns `undefined`, an AI-facing tool converts it to `null` for JSON compatibility, whereas a Web-to-Web tool preserves `undefined`.

### Discovering and Executing Tools with ToolSource and Tool#execute()

To discover and invoke tools exposed by an iframe, parent page, or the same page within the same tab, use `new ToolSource(windowProxy, options)`. Note that under the current specification, `Tool#execute()` is scoped to the frame tree within the same tab (the same traversable navigable); invoking tools across separate tabs or popups rejects with `InvalidStateError` (tracked in [Issue #227](https://github.com/webmachinelearning/webmcp/issues/227)).

```js
const stopTracking = new AbortController();
const source = new ToolSource(window, { signal: stopTracking.signal });

source.addEventListener("change", async () => {
  const addTodoTool = source.tools.find((tool) => tool.name === "add-todo");
  if (!addTodoTool) return;

  const callController = new AbortController();
  const added = await addTodoTool.execute(
    { title: "Buy milk" },
    { signal: callController.signal },
  );
  console.log("Added:", added);
});
```

Because `change` fires every time the tool list updates, when invoking a side-effecting tool only once you should combine `{ once: true }` or a guard flag, or read the latest `source.tools` from a user event handler such as a button click.

`ToolSource` tracks the target `WindowProxy`'s browsing context with the following behavior:

- `source.tools` starts as an empty array and receives its initial snapshot asynchronously in a task; `change` fires if at least one visible tool exists (and does not fire when zero tools are visible). The array is a `FrozenArray<Tool>` sorted ascending by `name`
- Because it tracks the browsing context rather than a single `Document`, observation continues across navigations and BFCache restores
- Calling `abort()` on the `AbortController` associated with `options.signal` stops tracking and empties `source.tools`
- Inspecting a Web-to-Web tool via its `Tool` handle yields `""` for `title` and `description`, and `null` for `inputSchema`, `outputSchema`, and `annotations`
- Aborting the `signal` passed to `tool.execute(inputObject, { signal })` rejects `execute()` with `signal.reason` (`AbortError` for a no-argument `abort()`) and aborts the cancellation `AbortSignal` that is always passed as the second argument to the provider's `execute(inputObject, { signal })` callback

Each `Tool` handle is bound to one specific registration instance rather than a tool name. If a tool is unregistered with `abort()` and re-registered under the same name, calling `execute()` on the stale `Tool` handle rejects with `NotFoundError` instead of accidentally running the new registration.

### Distinguishing Errors with ToolExecutionError

When `tool.execute()` rejects, callers need to distinguish application errors thrown by the tool implementation from platform errors raised by the browser (such as an unregistered tool or cancellation). The revised specification introduces [`ToolExecutionError`](https://webmachinelearning.github.io/webmcp/#tool-execution-error-interface) for this purpose.

```js
try {
  await addTodoTool.execute({ title: "   " });
} catch (err) {
  if (err instanceof ToolExecutionError) {
    // Error thrown by the tool's execute() callback; err.cause holds the original error
    console.log("Tool error:", err.message, err.cause);
  } else {
    // Platform error from the browser, such as NotFoundError or AbortError
    console.error("Platform error:", err.name, err.message);
  }
}
```

`ToolExecutionError` is a subclass of `DOMException`, but scripts cannot construct it directly with `new ToolExecutionError()`. Only rejections originating from a tool's `execute()` callback are wrapped in `ToolExecutionError`, with a structured clone of the original rejection reason stored in `err.cause`. To prevent leaking script URLs across origins, the `stack` property is stripped even when `err.cause` is an `Error` instance. If a tool rejects with a value that cannot be structured-cloned (such as a function), `err.cause` is `undefined`.

### Cross-Origin Access and tool-composition

Sharing tools across origins requires opt-in from both the provider and the consumer:

- Web-to-Web access control: The provider lists allowed origins in `exposedToOrigins` inside `registerTool()`, and the consumer lists trusted origins in `fromOrigins` inside `new ToolSource(windowProxy, { fromOrigins: [...] })`. Both default to an empty array (same-origin only)
- Exposing cross-origin iframe tools to the browser's built-in agent: The previous `tools` Permissions Policy that gated all WebMCP APIs has been removed (any Secure Context document, including cross-origin iframes, can use the APIs). Instead, the embedder delegates `<iframe allow="tool-composition">`, and the embedded document lists all cross-origin ancestor origins—or `["*"]` alone to allow any ancestor—in `composedUnderAncestorOrigins` inside `registerTool()`

## Summary

- In December 2026, WebMCP removed `document.modelContext` and split it into three interfaces: `window.toolManager` for registration, `ToolSource` for discovery and observation, and `Tool` for execution; the `toolactivated` and `toolcancel` events were also removed from the specification
- Prompted by feedback from Mozilla, WebMCP was redesigned from an AI-agent-only API into a two-layer architecture built on a generic cross-window/iframe function-calling foundation (Web-to-Web)
- `registerTool()` now takes a single `ToolManagerTool` object: providing `naturalLanguageProperties` requires `description`, `inputSchema`, and `outputSchema` for AI-facing tools, while omitting `naturalLanguageProperties` registers a structured-cloneable Web-to-Web tool
- `ToolExecutionError` lets callers reliably distinguish exceptions thrown by a tool itself from browser-generated platform errors

## References

- [WebMCP Draft Community Group Report](https://webmachinelearning.github.io/webmcp/)
- [webmachinelearning/webmcp — README (Explainer)](https://github.com/webmachinelearning/webmcp/blob/main/README.md)
- [webmachinelearning/webmcp — Browser and Agent Implementation Status](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md)
- [Issue #236: Reposition feature as a generic communication tool?](https://github.com/webmachinelearning/webmcp/issues/236)
- [PR #416: Introduce `ToolManager`, and move tool registration to it](https://github.com/webmachinelearning/webmcp/pull/416)
- [PR #420: Move `ModelContext#executeTool()` to `Tool.execute()`](https://github.com/webmachinelearning/webmcp/pull/420)
- [PR #423: Introduce `ToolExecutionError` non-constructible interface for userland errors](https://github.com/webmachinelearning/webmcp/pull/423)
- [PR #424: Make non-nLP tools support serializable/transport inputs and outputs](https://github.com/webmachinelearning/webmcp/pull/424)
- [PR #433: Replace the `tools` permissions policy with `tool-composition`](https://github.com/webmachinelearning/webmcp/pull/433)
- [PR #435: Replace `ModelContext#getTools()` with `ToolSource`](https://github.com/webmachinelearning/webmcp/pull/435)
- [PR #438: Remove `toolactivated` and `toolcancel` events](https://github.com/webmachinelearning/webmcp/pull/438)
- [PR #439: Rename: settle on `exposedToOrigins` and `composedUnderAncestorOrigins`](https://github.com/webmachinelearning/webmcp/pull/439)
- [PR #445: Merge `ToolManagerRegisterToolOptions` into `ToolManagerTool`](https://github.com/webmachinelearning/webmcp/pull/445)
- [Issue #430: Implementation experience: what 303 live sites register](https://github.com/webmachinelearning/webmcp/issues/430)
- [Mozilla Standards Positions #1412: WebMCP](https://github.com/mozilla/standards-positions/issues/1412)
- [WebKit Standards Positions #670: WebMCP](https://github.com/WebKit/standards-positions/issues/670)
