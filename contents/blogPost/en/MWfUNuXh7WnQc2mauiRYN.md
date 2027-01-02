---
id: MWfUNuXh7WnQc2mauiRYN
title: "Building Application Menus Declaratively with HTML `<menuitem>`, `<menubar>`, and `<menulist>`"
slug: "html-menu-elements"
about: "HTML Menu Elements is a proposal for building application menus declaratively with six new elements. This article explains how they differ from the existing `<menu>` and the removed legacy `<menuitem>`, then covers their basic structure."
createdAt: "2027-01-02T11:37+09:00"
updatedAt: "2027-01-02T11:37+09:00"
tags: ["HTML", "accessibility"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/35BtIiyg4f0Kt1RSx2FB4o/844fd76a236db4b24059678ecd550fd0/ozouni_shouyu_15837-768x768.png"
  title: "御雑煮のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "Which statement about the basic behavior of `<submenu>` and `<menulist>` is correct?"
      answers:
        - text: "To open a submenu, you must specify `command=\"toggle-menu\"` and an ID reference via `commandfor` on the `<menuitem>`"
          correct: false
          explanation: "The current specification has moved to a nested structure based on `<submenu>`."
        - text: "For `<menulist>` to behave as a popover, you must always write the `popover=\"auto\"` attribute explicitly"
          correct: false
          explanation: "Even without a `popover` attribute, `<menulist>` behaves by default as a popover equivalent to `popover=\"auto\"`."
        - text: "`<submenu>` has `display: contents` applied by default and groups the `<menuitem>` that opens the submenu with its child `<menulist>`"
          correct: true
          explanation: "As explained in the article, `<submenu>` expresses the relationship between the invoking `<menuitem>` and the child `<menulist>` without creating an extra layout box."
        - text: "`<submenu>` represents a horizontal, top-level menu bar that is always visible on the page"
          correct: false
          explanation: "A horizontal menu bar that is always visible on the page is the role of `<menubar>`."
    - question: "Which statement correctly describes how `<menuitemradio>` handles exclusive groups and state?"
      answers:
        - text: "The exclusive group is determined by the nearest ancestor element (`<fieldset>`, `<menulist>`, or `<menubar>`); the initial state is set with the `defaultchecked` attribute, and the current state is handled through the `checked` property"
          correct: true
          explanation: "As explained in the article, `<menuitemradio>` is mutually exclusive within its nearest such ancestor. The initial value comes from the `defaultchecked` attribute, and the current state is handled through the `checked` property, which is not reflected to an HTML attribute."
        - text: "As with `<input type=\"radio\">`, `<menuitemradio>` elements that share the same `name` attribute form an exclusive group"
          correct: false
          explanation: "`<menuitemradio>` elements are grouped by their nearest ancestor element (`<fieldset>`, `<menulist>`, or `<menubar>`), not by a `name` attribute."
        - text: "Changing the value of the `checked` property is automatically reflected in the HTML `checked` attribute"
          correct: false
          explanation: "The `checked` property is not reflected to an HTML attribute. The HTML attribute for the initial value is separate: `defaultchecked`."
        - text: "Even when a `<menulist>` contains only one radio group, exclusive selection does not work unless the group is wrapped in a `<fieldset>`"
          correct: false
          explanation: "You can omit `<fieldset>` when a `<menulist>` contains only one radio group. Use `<fieldset>` when you want to separate multiple groups or add a heading with `<legend>`."

published: true
---
!> As of January 2, 2027, the HTML Menu Elements proposal has reached Stage 3 in WHATWG HTML and is under detailed review in [PR #12011](https://github.com/whatwg/html/pull/12011). It is scheduled to ship in Chrome 162, and I tested the behavior in this article with Chrome Canary 162.0.8253.0. In Chrome Canary 162, it works without enabling any flags. It is not implemented in Firefox or Safari, and the specification and finer details of its behavior may change in the future.

Menu bars with items such as "File," "Edit," and "View" in a text editor, and dropdowns that open a list of actions from a button, are UI patterns that web applications implement all the time. Making them accessible means using JavaScript and CSS to meet the requirements of the [Menu and Menubar pattern in the ARIA Authoring Practices Guide (APG)](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/), and that implementation tends to get complicated.

- Synchronizing the `menubar`, `menu`, `menuitem`, `menuitemcheckbox`, and `menuitemradio` ARIA roles with the `aria-expanded`, `aria-checked`, and `aria-haspopup` states
- Providing a single tab stop for the `Tab` key, moving between items and wrapping around with the arrow keys, and closing one level at a time with the `Escape` key
- Managing the opening and closing of submenus, closing the menu on outside clicks, and positioning popups so that they stay within the edges of the screen

To solve these problems with native HTML elements, the Open UI Community Group and WHATWG are developing the [Menu Elements proposal](https://open-ui.org/components/menu.explainer/). It introduces six elements, `<menubar>`, `<menulist>`, `<submenu>`, `<menuitem>`, `<menuitemcheckbox>`, and `<menuitemradio>`, which let you describe application menus declaratively on top of the [Popover API](https://azukiazusa.dev/blog/popover-api/) and [CSS Anchor Positioning](https://azukiazusa.dev/blog/css-anchor-positioning/).

This article first clarifies how these elements differ from the existing `<menu>` element and the removed legacy `<menuitem>`, and then introduces the basic structure of the six elements.

## Differences from the Existing `<menu>`, the Legacy `<menuitem>`, and `<select>`

HTML has long had a `<menu>` element, and HTML 5.1 also defined a `<menuitem>` element. The reasons for adding six new elements lie in their different roles and in compatibility constraints.

- The existing `<menu>` element: The specification describes it as representing a toolbar of commands, but its implicit ARIA role is `list`, and in practice it is used as another name for `<ul>` (see [Scott O'Hara's explanation](https://www.scottohara.me/blog/2021/10/21/menu.html) for details). To avoid breaking compatibility with existing sites, the decision was made to leave the behavior of `<menu>` unchanged and introduce a new set of elements
- The legacy `<menuitem>` element from HTML 5.1: There was once a specification for combining it with `<menu type="context">` to add items to the browser's right-click menu. However, implementation never progressed in browsers other than Firefox, and it was removed from the HTML Standard in 2017 ([whatwg/html#2742](https://github.com/whatwg/html/pull/2742)). The current proposal redefines the `<menuitem>` tag name as an item in an application menu within the page, rather than as an extension of the OS context menu
- The `<select>` element: A form-associated control that holds and submits the value of the selected `<option>`. Menu Elements are a mechanism for executing commands and are intentionally designed not to be form-associated

## Roles and Basic Structure of the Six Elements

The six elements introduced by the Menu Elements proposal have the following roles.

- `<menubar>`: A container for a horizontal menu bar that is always visible on the page
- `<menulist>`: A popup list of menu items opened from a button or a menu item
- `<submenu>`: A wrapper that groups the `<menuitem>` that opens a submenu with the `<menulist>` that holds its contents
- `<menuitem>`: A regular menu item that executes a command or opens a submenu
- `<menuitemcheckbox>`: A checkbox-style menu item that can be toggled on and off
- `<menuitemradio>`: A radio-button-style menu item, only one of which can be selected within the same group

### Menu Bar and Dropdown Basics

Let's start with a minimal menu bar that combines `<menubar>`, `<submenu>`, `<menuitem>`, and `<menulist>`.

```html
<menubar aria-label="Application menu">
  <submenu>
    <menuitem>File</menuitem>
    <menulist>
      <menuitem>New</menuitem>
      <menuitem>Save</menuitem>
    </menulist>
  </submenu>
  <submenu>
    <menuitem>Edit</menuitem>
    <menulist>
      <menuitem>Cut</menuitem>
      <menuitem>Copy</menuitem>
    </menulist>
  </submenu>
</menubar>
```

The following screenshot shows the result of clicking "File."

![The File menu opened from a minimal menu bar in Chrome Canary 162](https://images.ctfassets.net/in6v9lxmm5c8/56hCfJ5YXaaXemaBcwf4za/17cf88422c2d7769abd822194d243d09/html-menu-elements-1.png)

With this markup alone, the browser provides the following behavior out of the box.

- `<menubar>` displays its child items in a row
- `<submenu>` has `display: contents` applied by default, so it associates the `<menuitem>` that opens the submenu with the child `<menulist>` without creating an extra layout box
- Even without a `popover` attribute, `<menulist>` behaves by default as a popover equivalent to `popover="auto"`, and CSS Anchor Positioning places it relative to the `<menuitem>` that invoked it
- When you activate a `<menuitem>` without a submenu or a `<menuitemradio>` inside a `<menulist>`, either by clicking it or by pressing `Enter` / `Space`, a `click` event fires for keyboard operation as well as for mouse clicks, and all open menus close automatically, up to the outermost level. Activating a `<menuitemcheckbox>` leaves the menu open, so you can go on to toggle other items

:::info
Drafts up to the first half of 2026 considered a syntax that linked a menu item to a `<menulist>` by ID reference, as in `<menuitem command="toggle-menu" commandfor="file-menu">`. However, comments in [WHATWG #11729](https://github.com/whatwg/html/issues/11729) and [Open UI #1456](https://github.com/openui/open-ui/issues/1456) pointed out, in essence, that this did not fit HTML's hierarchical structure and complicated event delegation and pointer handling. Taking the conventions of existing declarative UI libraries into account as well, the proposal was changed to the current nested structure based on `<submenu>`.
:::

### Executing Commands with `<menuitem>` and Opening Menus from a `<button>`

You can handle a regular `<menuitem>` with a `click` listener on the parent `<menubar>` or on each `<menuitem>`. In addition, `<menuitem>` supports the `command` and `commandfor` attributes of the [Invoker Commands API](https://developer.mozilla.org/en-US/docs/Web/API/Invoker_Commands_API), which lets you trigger actions on other elements using only HTML attributes. This makes it possible to do things like show a `<dialog>` without JavaScript.

The following example opens a modal dialog when a menu item is clicked.

```html {5-7}
<menubar aria-label="Application menu">
  <submenu>
    <menuitem>File</menuitem>
    <menulist>
      <menuitem command="show-modal" commandfor="about-dialog">
        About This App
      </menuitem>
    </menulist>
  </submenu>
</menubar>

<dialog id="about-dialog">
  <p>This dialog is for testing HTML Menu Elements.</p>
  <button command="close" commandfor="about-dialog">Close</button>
</dialog>
```

When I clicked "About This App," the open `<menulist>` closed and the `<dialog>` was displayed as a modal.

![Chrome Canary 162 after clicking the menu item, with the File menu closed and the dialog displayed as a modal](https://images.ctfassets.net/in6v9lxmm5c8/1FJzsCitgjJsHbgNAFkTQ0/81aa8efb9d8c4cdcd0046c0f160208c0/html-menu-elements-2.png)

You can also open a `<menulist>` as a dropdown menu from a standalone `<button>`, without a `<menubar>`. In this case, specify `command="toggle-popover"` and `commandfor` on the `<button>`.

```html
<button command="toggle-popover" commandfor="actions-menu">Actions</button>

<menulist id="actions-menu">
  <menuitem>Duplicate</menuitem>
  <menuitem>Rename</menuitem>
  <hr />
  <menuitem>Delete</menuitem>
</menulist>
```

Clicking the "Actions" button displays the `<menulist>` as a dropdown directly below the button.

![A dropdown menu opened by clicking the Actions button in Chrome Canary 162](https://images.ctfassets.net/in6v9lxmm5c8/2zLFhCpGZGtqJ33qaxt2B7/baa8abc8181eddcada3c902f73a6986c/html-menu-elements-3.png)

When a `<button>` references a `<menulist>` in this way, the button implicitly receives `aria-haspopup="menu"` and an `aria-expanded` value that reflects whether the menu is open.

## Submenus, Checkable Items, and Grouping

Real application menus need multilevel submenus, separators, disabled items, and checkbox and radio items for changing settings.

### Nested Submenus, Separators, and Disabled Items

You can create submenus with two or more levels by placing another `<submenu>` inside a `<menulist>`. Use `<hr>` to separate items and the `disabled` attribute for items that cannot be executed.

```html
<menubar aria-label="Application menu">
  <submenu>
    <menuitem>File</menuitem>
    <menulist>
      <menuitem>New</menuitem>
      <submenu>
        <menuitem>Recent Files</menuitem>
        <menulist>
          <menuitem>report.md</menuitem>
          <menuitem>notes.txt</menuitem>
          <hr />
          <menuitem>Clear History</menuitem>
        </menulist>
      </submenu>
      <hr />
      <menuitem command="show-modal" commandfor="about-dialog">About This App</menuitem>
      <menuitem disabled>Print</menuitem>
    </menulist>
  </submenu>
</menubar>
```

The following screenshot shows "Recent Files" opened from "File." Note the expand icon, the side-by-side placement of the submenu, the separators, and the appearance of the disabled item.

![The File menu and the Recent Files submenu opened in Chrome Canary 162](https://images.ctfassets.net/in6v9lxmm5c8/2nzNmvrrejApqcvu3rplvP/a9f661ad23d38c75b591e9dd8cd97220/html-menu-elements-4.png)

An expand icon (`▶`) appears automatically at the right edge of "Recent Files," and the child `<menulist>` is automatically placed to its right. `<hr>` is rendered as a horizontal separator, and "Print," which has the `disabled` attribute, is grayed out.

### `<menuitemcheckbox>`, `<menuitemradio>`, and Grouping with `<fieldset>`

Use `<menuitemcheckbox>` for items that toggle a setting on and off, and `<menuitemradio>` for mutually exclusive items where only one of several options can be selected. Add the `defaultchecked` attribute to items that should be selected initially.

The exclusive group of a `<menuitemradio>` is determined by its nearest ancestor element (`<fieldset>`, `<menulist>`, or `<menubar>`), not by a `name` attribute as with `<input type="radio">`. This means you can omit `<fieldset>` if a `<menulist>` contains only one radio group. Wrap items in a `<fieldset>` when you want to separate multiple radio groups within the same `<menulist>` or add a group heading with `<legend>`.

```html
<menubar aria-label="Application menu">
  <submenu>
    <menuitem>View</menuitem>
    <menulist>
      <fieldset>
        <legend>Zoom</legend>
        <menuitemradio>75%</menuitemradio>
        <menuitemradio defaultchecked>100%</menuitemradio>
        <menuitemradio>125%</menuitemradio>
      </fieldset>
      <hr />
      <fieldset>
        <legend>Panels</legend>
        <menuitemcheckbox defaultchecked>Show Ruler</menuitemcheckbox>
        <menuitemcheckbox>Show Outline</menuitemcheckbox>
      </fieldset>
    </menulist>
  </submenu>
</menubar>
```

When you open this "View" menu, you can see the `<legend>` headings and the check marks on the items with `defaultchecked`.

![The View menu opened in Chrome Canary 162, containing radio items for zoom and checkbox items for panel visibility](https://images.ctfassets.net/in6v9lxmm5c8/2WnK4B3pu9YToVJ4rboa7J/77cf053a1341be96b8011d2fdf569faa/html-menu-elements-5.png)

The `<legend>` inside each `<fieldset>` is rendered as a group heading, and a check mark (`✓`) appears to the left of "100%" and "Show Ruler," which have `defaultchecked` specified.

### Reading State and the `checked` Event

You can get and set the current selection state of `<menuitemcheckbox>` and `<menuitemradio>` with the `checked` property in JavaScript. The `checked` property is not reflected to an HTML attribute. The HTML attribute that holds the initial value is separate: `defaultchecked` (`defaultChecked` as a DOM property).

To watch for changes in the selection state, use the `checked` event. The following code is a minimal example that receives changes to checkbox and radio items.

```js
const items = document.querySelectorAll("menuitemcheckbox, menuitemradio");

for (const item of items) {
  item.addEventListener("checked", (event) => {
    const target = event.target;
    console.log(target.textContent.trim(), target.checked);
  });
}
```

## Styling Menus with CSS

Like the `<dialog>` element, Menu Elements are designed with simple default styles that are easy to override directly with CSS, rather than an OS-specific native appearance ([Open UI Explainer](https://open-ui.org/components/menu.explainer/#how-can-users-customize-the-ui-of-these-menu-elements-with-css)). You can apply ordinary CSS properties such as `background`, `border-radius`, `padding`, and `box-shadow` directly to `<menubar>`, `<menulist>`, and each menu item.

The following pseudo-classes and pseudo-elements are available for styling states and icons.

- `:checked`: Matches a `<menuitemcheckbox>` or `<menuitemradio>` that is checked
- `:open`: Matches the invoking `<menuitem>` whose submenu is open (an open `<menulist>` itself matches `:popover-open` from the Popover API, not `:open`)
- `:disabled`: Matches menu items with the `disabled` attribute
- `::checkmark`: The check mark symbol of a `<menuitemcheckbox>` or `<menuitemradio>`
- `::expand-icon`: The expand icon of a `<menuitem>` that has a submenu

Let's look at an example that uses these selectors to style a menu bar with a dark background and its dropdown menus. First, here is the HTML to be styled.

```html
<menubar aria-label="Application menu">
  <submenu>
    <menuitem>View</menuitem>
    <menulist>
      <submenu>
        <menuitem>Theme</menuitem>
        <menulist>
          <menuitemradio defaultchecked>Light</menuitemradio>
          <menuitemradio>Dark</menuitemradio>
        </menulist>
      </submenu>
      <hr />
      <fieldset>
        <legend>Panels</legend>
        <menuitemcheckbox defaultchecked>Show Ruler</menuitemcheckbox>
        <menuitemcheckbox>Show Outline</menuitemcheckbox>
      </fieldset>
      <hr />
      <menuitem disabled>Presentation Mode</menuitem>
    </menulist>
  </submenu>
  <submenu>
    <menuitem>Edit</menuitem>
    <menulist>
      <menuitem>Undo</menuitem>
    </menulist>
  </submenu>
</menubar>
```

Next, apply CSS to this markup. It uses `:open` to highlight items whose submenu is open, `::expand-icon` to change the color of the expand icon, and `::checkmark` to use different symbols for checkbox and radio items.

```css {17, 38, 51-53, 61-63}
menubar {
  background: #1e293b;
  color: #f8fafc;
  border: none;
  border-radius: 10px;
  padding: 4px;
  gap: 4px;
}

menubar > submenu > menuitem {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 0.9rem;
}

menubar > submenu > menuitem:hover,
menubar > submenu > menuitem:open {
  background: #334155;
}

menulist {
  background: #ffffff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 6px;
  min-width: 210px;
  box-shadow: 0 10px 25px rgb(15 23 42 / 0.12);
}

menulist :is(menuitem, menuitemcheckbox, menuitemradio) {
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 0.9rem;
}

menulist :is(menuitem, menuitemcheckbox, menuitemradio):enabled:hover,
menulist menuitem:open {
  background: #eff6ff;
  color: #1d4ed8;
}

menulist menuitem:disabled {
  color: #94a3b8;
}

menuitem::expand-icon {
  color: #64748b;
}

menuitem:open::expand-icon {
  color: #1d4ed8;
}

menuitemcheckbox::checkmark,
menuitemradio::checkmark {
  color: #2563eb;
  font-weight: 700;
}

menuitemradio:checked::checkmark {
  content: "●" / "";
}

menulist legend {
  font-size: 0.75rem;
  font-weight: 600;
  color: #64748b;
  padding: 4px 10px;
}

menulist hr {
  border-color: #e2e8f0;
  margin: 4px 6px;
}
```

Confirm that the CSS is applied as shown below.

![A menu bar with CSS applied in Chrome Canary 162, showing a submenu and radio and checkbox items](https://images.ctfassets.net/in6v9lxmm5c8/5pOGlZy7uuuLMYTMqdBXSG/9e5eb3675516777418b04b4cd2c5bdcd/html-menu-elements-6.png)

## Keyboard Operation and Accessibility Behavior

When I inspected the accessibility tree for the menu elements, they were mapped as follows.

- `<menubar>`: `role="menubar"`, `orientation: horizontal`
- `<menulist>`: `role="menu"`, `orientation: vertical`. Its accessible name is assigned automatically from the label of the invoking `<menuitem>` or `<button>` (for example, "File," "Recent Files," or "Actions")
- `<menuitem>`: `role="menuitem"`. Items that open a submenu automatically receive `hasPopup: "menu"` and `expanded: true / false` according to whether the submenu is open
- `<menuitemradio>` / `<menuitemcheckbox>`: `role="menuitemradio"` / `role="menuitemcheckbox"` respectively, with `checked: "true" / "false"`
- `<fieldset>` and `<legend>`: `role="group"` with an accessible name taken from the `<legend>` text (for example, "Zoom" or "Panels")
- A standalone `<button>` that invokes a `<menulist>`: `hasPopup: "menu"` and `expanded: true / false` in addition to `role="button"`

You only need to specify `aria-label` or similar, as in the samples, when you want to label the `<menubar>` itself.

For keyboard operation, I confirmed the following behavior, which follows the APG Menubar pattern.

- Single tab stop: `<menubar>` and the `<menulist>` elements under it are combined into a single tab stop. Pressing `Tab` while an item in an open `<menulist>` had focus closed the `<menulist>` and moved focus to the next focusable element on the page
- Arrow key navigation, and focus position depending on how the menu is opened: On the `<menubar>`, `ArrowLeft` / `ArrowRight` moved between top-level items, and opening a `<menulist>` with `ArrowDown` moved focus to its first item. Pressing `ArrowLeft` / `ArrowRight` while the `<menulist>` of a top-level item was open switched to the adjacent menu, wrapping around to the other side at either end. However, pressing `ArrowRight` on an item with a submenu opened that submenu instead. In contrast, when I opened a `<menulist>` with a mouse click, focus stayed on the invoking item
- Skipping disabled items: When cycling through the items in a `<menulist>` with `ArrowDown`, "Print," which has the `disabled` attribute, was skipped
- Closing one level at a time with the `Escape` key: With two levels open ("File" → "Recent Files"), pressing `Escape` once closed only the "Recent Files" submenu and returned focus to the invoking "Recent Files" item. Pressing `Escape` again closed the "File" menu and returned focus to "File" on the `<menubar>`

## Summary

- HTML Menu Elements is a proposal for building application menus declaratively with six elements: `<menubar>`, `<menulist>`, `<submenu>`, `<menuitem>`, `<menuitemcheckbox>`, and `<menuitemradio>`. Its design differs from both the existing `<menu>` and the removed `<menuitem>` from HTML 5.1
- `<menulist>` behaves by default as if `popover="auto"` were specified, and can be invoked through a nested `<submenu>` structure or from a standalone `<button command="toggle-popover" commandfor="...">`
- `<menuitemcheckbox>` and `<menuitemradio>` use the `defaultchecked` attribute for the initial state, and the `checked` property and `checked` event for the current state. The exclusive group for radio items is determined by the nearest ancestor element (`<fieldset>`, `<menulist>`, or `<menubar>`)
- I confirmed that the `menubar`, `menu`, `menuitem`, `menuitemcheckbox`, and `menuitemradio` roles and accessible names are reflected in the accessibility tree, and that arrow key navigation, the single tab stop, and closing level by level with the `Escape` key all work

## References

- [Menu Elements (Explainer) - Open UI](https://open-ui.org/components/menu.explainer/)
- [Introduce the new menu elements by domfarolino · Pull Request #12011 · whatwg/html](https://github.com/whatwg/html/pull/12011)
- [Menu elements proposal · Issue #11729 · whatwg/html](https://github.com/whatwg/html/issues/11729)
- [Menu elements - Chrome Platform Status](https://chromestatus.com/feature/5206029088063488)
- [Menu elements proposal · Issue #1317 · mozilla/standards-positions](https://github.com/mozilla/standards-positions/issues/1317)
- [Menu elements proposal · Issue #580 · WebKit/standards-positions](https://github.com/WebKit/standards-positions/issues/580)
- [add a feature for HTML menu elements · Issue #4731 · web-platform-dx/web-features](https://github.com/web-platform-dx/web-features/issues/4731)
- [Menu and Menubar Pattern | APG | WAI | W3C](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/)
- [The HTML menu element - Scott O'Hara](https://www.scottohara.me/blog/2021/10/21/menu.html)
