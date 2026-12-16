---
id: l11FZy4RRcD2zd_mob0nc
title: "Adaptive Dark Mode: Safari Automatically Darkens Sites That Don't Support Dark Mode"
slug: "safari-adaptive-dark-mode"
about: "Safari 27.3 introduced Adaptive Dark Mode, which automatically renders light websites that lack dark mode support in a dark color scheme. This article explains how it works, tests it in Safari 27.4, and outlines how websites should respond."
createdAt: "2026-12-16T19:30+09:00"
updatedAt: "2026-12-16T19:30+09:00"
tags: ["CSS", "", "Safari"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/b4IMkjEn87HMu0RTDkMSb/d2c6cac037981e77598316c453e58f0f/satellite_jinkoueisei_6110-768x574.png"
  title: "人工衛星のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "On a light website without dark styles, which declaration correctly prevents Safari's Adaptive Dark Mode from transforming the page?"
      answers:
        - text: "Specify `<meta name=\"color-scheme\" content=\"light\">`"
          correct: false
          explanation: "Declaring `light` alone, without `only`, merely states that the page supports a light color scheme. It does not forbid the UA from auto-adjusting colors, and in the article's tests the page was still darkened."
        - text: "Specify `<meta name=\"color-scheme\" content=\"light only\">` or `:root { color-scheme: light only; }`"
          correct: true
          explanation: "Adding the `only` keyword opts the page out of the automatic transformation. It is supported from Safari 27.3 beta 2 onward, including the stable release of Safari 27.3."
        - text: "Add only `<meta name=\"color-scheme\" content=\"light dark\">` without writing any dark CSS"
          correct: false
          explanation: "Declaring `light dark` without dark styles makes the browser darken the default background, so dark text blends into it and becomes unreadable."
        - text: "Check `matchMedia(\"(prefers-color-scheme: dark)\")` in JavaScript and override styles after the page loads"
          correct: false
          explanation: "`prefers-color-scheme: dark` only tells you whether the OS is in dark mode. A site cannot detect whether Adaptive Dark Mode is on or off."
    - question: "Which of the following matches the article's test results for how Adaptive Dark Mode in Safari 27.4 treats individual elements on a light site?"
      answers:
        - text: "A chart drawn into a `<canvas>` element has its background and label text automatically inverted to dark colors"
          correct: false
          explanation: "`<canvas>` content is excluded from the transformation because it is hard to predict. In the article's tests it kept its white background and black labels."
        - text: "A JPEG logo with a white background and `mix-blend-mode: multiply` blends into the dark background and looks transparent"
          correct: false
          explanation: "`mix-blend-mode` is turned off because it can produce unintended results when combined with the transformed colors. The logo appeared as a white square, just like a plain white-background JPEG."
        - text: "A black logo in a transparent PNG is automatically inverted to white, while an SVG loaded with `<img>` is not transformed"
          correct: false
          explanation: "The tests showed the opposite. The black transparent PNG logo was not inverted and became hard to see against the dark background, while both inline SVG and SVG loaded with `<img>` were transformed to lighter colors."
        - text: "A light beige color swatch turns dark olive, but setting `color-scheme: light only` on that element keeps the original color"
          correct: true
          explanation: "As the tests showed, the light beige swatch is darkened, but setting `color-scheme: light only` on the element preserves the original beige."
published: true
---
b> color-scheme

Even if your OS appearance is set to dark mode, whether a website appears in dark mode depends on whether that site supports it. If you're a dark mode fan, you've probably been dazzled by a bright site that suddenly popped up while browsing the web. According to Chrome's usage statistics, about [40%](https://chromestatus.com/metrics/feature/timeline/popularity/3580) of page loads come from users in dark mode, yet only about [10%](https://chromestatus.com/metrics/feature/timeline/popularity/3707) of pages support dark mode.

[Safari 27.3](https://webkit.org/blog/18661/webkit-features-for-safari-27-3/), officially released on December 14, 2026, introduced [Adaptive Dark Mode](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/) to provide a consistent dark mode experience across the web. When a user turns it on, Safari renders light sites that don't support dark mode in a dark color scheme.

From a site author's perspective, your site's appearance can change without you doing anything, so you need to understand under what conditions it applies and how each element is transformed.

This article explains how Adaptive Dark Mode works and checks how pages actually look in Safari 27.4. Then, based on WebKit's recommendations, it summarizes how websites should respond.

## What is Adaptive Dark Mode?

Adaptive Dark Mode is a feature that makes Safari automatically render light pages that don't support dark mode in a dark color scheme. When you open a light site with the system appearance set to dark, Safari shows a banner at the top saying "Try Adaptive Dark Mode on all websites."

Clicking "Try Adaptive Dark Mode…" on the right side of the banner opens an introductory dialog.

![The introductory dialog shown after opening a light page in Safari 27.4 and choosing "Try Adaptive Dark Mode…"](https://images.ctfassets.net/in6v9lxmm5c8/56nIekSdEEWyoza3W0Ckyb/529c7cd18f4e233a75f03715e8348f9f/safari-adaptive-dark-mode-1.jpg)

Choosing "Try" in the dialog applies a preview, and choosing "Keep On" in the banner enables Adaptive Dark Mode. You can toggle it and configure per-site settings under "Safari" > "Settings" > "Websites" > "Adaptive Dark Mode" on macOS, and from the page menu or the Safari section of the Settings app on iOS and iPadOS.

![The "Settings" > "Websites" > "Adaptive Dark Mode" settings screen in Safari for macOS](https://images.ctfassets.net/in6v9lxmm5c8/1GEPpsoCoK9UAJqwdZOLHk/9814fec169ec12d560173f26bb64373e/safari-adaptive-dark-mode-2.png)

On macOS, the settings screen lets you turn it on or off for each currently open website, and you can set the overall behavior with "When visiting other websites" at the bottom of the screen.

The [official WebKit blog](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/) describes how the transformation works as follows:

- It uses a color matrix that inverts luminance while preserving hue, turning light backgrounds dark and dark text light
- Text colors are adjusted so that their contrast ratio against the background meets [WCAG's 4.5:1](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html)
- Light CSS gradients are also transformed to dark
- Most images are left as they are. SVG images are inspected and their colors are transformed when needed, while for bitmap images Safari analyzes the pixel histogram and inverts only simple black-and-white logos
- `mask` and `mix-blend-mode` can produce unintended results when combined with the transformed colors, so they are turned off in some cases
- `<canvas>` content is not transformed because it is hard to predict

The transformation is not done by rewriting CSS stylesheets; it is applied at paint time inside WebKit's rendering engine. As a result, the site's JavaScript cannot read the transformed colors.

## When it applies and where it stands in the specs

Adaptive Dark Mode does not transform every page uniformly. According to the official WebKit blog, it decides whether to apply in the following order:

1. Pages that declare dark mode support with `<meta name="color-scheme" content="light dark">` in HTML or `color-scheme: light dark` in CSS are left unchanged
2. For pages without such a declaration, it analyzes the colors on the page and estimates whether it is predominantly light or dark
3. Pages made of light text on a dark background are left unchanged
4. Only light pages are transformed to dark

[`color-scheme`](https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme) is a CSS property that tells the browser which color schemes a page or element supports, and it can also be used as the value of a `<meta>` element's `name` attribute. When you specify `light dark`, the browser darkens form controls, scrollbars, and the default page background to match the user's preference. Adaptive Dark Mode treats this declaration as a signal that the site provides its own dark mode.

The behavior of a browser automatically overriding a page's color scheme is also defined in the standard [CSS Color Adjustment Module Level 1](https://drafts.csswg.org/css-color-adjust-1/#color-scheme-override). The spec states that when the user agent (UA) overrides a page's color scheme, it must auto-adjust colors, for example by inverting their brightness, and that the specific adjustments are UA-defined and may differ between UAs.

The keyword for refusing this automatic override is `only`. Chrome on Android's [Auto Dark Theme](https://developer.chrome.com/blog/auto-dark-theme), an earlier implementation, also uses the same `only` keyword as its opt-out mechanism.

:::note
The spec's syntax is `[ light | dark ]+ && only?`, so `only` can go either before or after the other keywords.
:::

```html
<meta name="color-scheme" content="light only">
```

```css
:root {
  color-scheme: light only;
}
```

:::info
The status of the `only` keyword is still under discussion in standardization. In April 2026, Tab Atkins filed a proposal in the CSSWG to drop the `only` keyword and the concept of an "overriding preference" from the spec ([w3c/csswg-drafts#13855](https://github.com/w3c/csswg-drafts/issues/13855)). How to protect pages that are dark by design from automatic darkening is also being discussed in [w3c/csswg-drafts#13486](https://github.com/w3c/csswg-drafts/issues/13486). Both remain unresolved as of December 2026.
:::

## Trying out various cases

From here on, I prepared test pages based on a fictional bakery site with varying conditions, and checked case by case how they behave in Safari 27.4 with Adaptive Dark Mode enabled.

### 1. Element-by-element changes on a light site (no declaration)

First, let's see how each element changes on a typical light site that doesn't declare `color-scheme`. The following image compares the original light rendering (left) with the result after Adaptive Dark Mode is applied (right).

![The top of the light site. Left: the original light rendering. Right: after Adaptive Dark Mode is applied](https://images.ctfassets.net/in6v9lxmm5c8/69ycEUqzEZZrXnhtn8m9D4/0e6ad83e31bd3c6c0d2450ef24131b2a/safari-adaptive-dark-mode-3.png)

I observed the following differences for each element:

- Background, text, and buttons: The white background turned dark gray, and dark text turned a light, near-white color. The orange button (`#e8590c`) kept its hue and maintained contrast with its white text
- CSS gradient: The pale warm gradient in the hero area (`#fff7ed` to `#ffedd5`) was transformed into a dark brownish gradient that kept its orange-leaning hue
- Landscape photo and text over the image: The sunset photo itself was not transformed, and the white caption overlaid on the image stayed as it was
- Black logo in the header (transparent PNG): The black transparent PNG logo in the top left was not inverted and blended into the dark header background, making it almost unreadable
- Product image with a white background (non-transparent JPEG): The bread image (a JPEG with a white background) in the card at the bottom was left as is, so it stands out as a white square inside the dark card

Sites that use a black transparent PNG logo as is risk having the logo blend into the background, so this deserves particular attention.

Next, let's compare the tiled background image, SVG icons, logos with white backgrounds, and color swatches placed in the middle of the page, with the original light rendering (left) and the result after it is applied (right).

![Comparison of a tiled background, SVG icons, logos with white backgrounds and mix-blend-mode, and color swatches. Left: the original light rendering. Right: after Adaptive Dark Mode is applied](https://images.ctfassets.net/in6v9lxmm5c8/1DEC869SGJcFQGLMmtCKIC/0cf67f71f3a566efe0ccd5d9aee22635/safari-adaptive-dark-mode-4.png)

Here, too, I found several behaviors worth noting:

- Tiled background image: In the "News" box, where a dotted tile image is laid with `background: url(...)`, the background image stayed a light cream color. On the other hand, perhaps because Safari recognizes how light that background is, the text inside the box stayed black instead of being inverted to white, so the text itself remained readable. However, that area looks like it floats as a bright patch on an otherwise dark page
- SVG icons: Both the inline SVG on the left and the external SVG loaded with an `<img>` tag on the right were transformed to light colors and were clearly visible against the dark background
- Logos with white backgrounds: Of the two "Partner stores" logos, the left is a regular JPEG with a white background, and the right is the same JPEG with `mix-blend-mode: multiply`, which is commonly used to blend away a white background. After the transformation, both appeared as the same white squares. This shows that Safari intentionally turns off `mix-blend-mode`
- Color swatches: Of the four "Eco bag colors," navy, black, and red stayed close to their original colors, but the "Beige (`#f5f5dc`)" on the far left was transformed into a dark olive color. Because a swatch meant to represent a light color ends up looking like a different color, this can lead to serious misunderstandings in places like product color selection on e-commerce sites

Finally, let's check a bar chart drawn with a `<canvas>` element and native form controls at the bottom of the page.

![The canvas element and native form controls after Adaptive Dark Mode is applied](https://images.ctfassets.net/in6v9lxmm5c8/0zwprDtfDpSma0R0C9Ekg/ee79de187d838a72159db54c04e91ddb/safari-adaptive-dark-mode-5.png)

The `<canvas>` bar chart was not transformed at all and kept its white background and black labels. Meanwhile, native form controls in the newsletter section at the bottom, such as `<input type="email">`, `<select>`, and `<input type="checkbox">`, automatically switched to a dark appearance.

### 2. A site that is dark by design (no `color-scheme` declaration)

Let's display a page that is dark by design, uses `#0f172a` for the background and `#e2e8f0` for text, and doesn't declare `color-scheme`.

![A page that is dark by design, displayed in Safari 27.4 with Adaptive Dark Mode enabled](https://images.ctfassets.net/in6v9lxmm5c8/6WUTMf0hnA5b8UPKZTFxPd/28e4e8c708474b23bf3db6f30beb924f/safari-adaptive-dark-mode-6.png)

The colors were not changed at all, and the intended navy dark design and white logo were preserved as is. This is because the page's color analysis judged it to be "already dark."

### 3. Sites that declare `color-scheme`

If you want to prevent the automatic transformation for the whole page, specify `<meta name="color-scheme" content="light only">` in HTML or declare `:root { color-scheme: light only; }` in CSS.

![A light page that declares color-scheme: light only, displayed in Safari 27.4 with Adaptive Dark Mode enabled. The original light rendering is preserved](https://images.ctfassets.net/in6v9lxmm5c8/4CoTLEFisj61DQlk74Q5Uo/7b6f4401edab5f674519c2853f98257b/safari-adaptive-dark-mode-7.png)

Whether declared in HTML or CSS, Adaptive Dark Mode did not transform anything, and the original light rendering was preserved. Note that declaring `light` alone without `only` does not prevent the automatic transformation, and the page is darkened.

On the other hand, if you assume that "writing `color-scheme: light dark` will stop the automatic transformation" and declare only `<meta name="color-scheme" content="light dark">` without providing dark styles, the layout can break like this:

![The result of declaring color-scheme: light dark without dark styles. Dark text blends into the UA's default dark background](https://images.ctfassets.net/in6v9lxmm5c8/1XJZM1zCbPuBT7BdiNTVqn/3736ce3c84248254c6e4872eacebe298/safari-adaptive-dark-mode-8.png)

Adaptive Dark Mode does not kick in, but instead the browser switches the page's default background color (`Canvas`) to a near-black color. As a result, in areas without an explicit background color, the dark heading text ("Today's picks") blended into the black background and became almost unreadable. Meanwhile, parts with a fixed background color, such as the hero and cards, stayed white, producing an awkward mix of black and white. Don't specify `light dark` as an opt-out on a site that doesn't provide dark styles.

CSS `color-scheme` works not only for the whole page but also on individual elements. For example, if you leave the page as a whole undeclared, specify `color-scheme: light dark` and `light-dark()` on the "Member page" box, and specify `color-scheme: light only` on the "Tote bag colors" swatches below it, you can control just those elements individually, as shown below.

```css
.own-dark {
  color-scheme: light dark;
  background: light-dark(#ffffff, #1e1b4b);
  color: light-dark(#1f2937, #e0e7ff);
  border: 1px solid light-dark(#e5e7eb, #4338ca);
}

.keep-light {
  color-scheme: light only;
}
```

![The result of specifying color-scheme per element. The member page uses its own dark colors, and the tote bag color swatches keep their original beige](https://images.ctfassets.net/in6v9lxmm5c8/43C6HRntFyzodDaowbfWP1/5a87c861b6195df84af19601d442084c/safari-adaptive-dark-mode-9.png)

Even though the whole page is darkened by Adaptive Dark Mode, you can see that the "Tote bag colors" swatches with `color-scheme: light only` keep their original beige (`#f5f5dc`), unlike the "Eco bag colors" without it.

## Can a site detect that it's being applied?

The [official WebKit blog](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/) explicitly states that, to protect user privacy (as an anti-fingerprinting measure), it is designed so that sites cannot detect when Adaptive Dark Mode has been applied.

Let's verify this by running the following JavaScript on a page whose background has actually been darkened by Adaptive Dark Mode.

```js
console.log({
  bodyBg: getComputedStyle(document.body).backgroundColor,
  bodyColor: getComputedStyle(document.body).color,
  htmlColorScheme: getComputedStyle(document.documentElement).colorScheme,
  prefersDark: matchMedia("(prefers-color-scheme: dark)").matches,
});
```

Running it in Safari 27.4 shows that `getComputedStyle` returns the original values written by the author (a white background and dark gray text), as shown below.

```json
{
  "bodyBg": "rgb(255, 255, 255)",
  "bodyColor": "rgb(31, 41, 55)",
  "htmlColorScheme": "normal",
  "prefersDark": true
}
```

Even though the background appears dark on screen, `getComputedStyle` still returns the values from before the transformation, and the root element's `color-scheme` remains `normal`. `prefersDark` is `true`, but that only indicates that the OS appearance is set to dark mode and has nothing to do with whether Adaptive Dark Mode is applied. Therefore, you cannot detect whether it is applied in JavaScript and switch styles accordingly.

## How should websites respond?

Based on the test results so far and WebKit's guidelines, the response a website should take can be organized into four patterns depending on its current implementation.

| Current state of the site | Likely problems | Recommended response |
| --- | --- | --- |
| Has its own dark mode (follows the OS) | Without a `color-scheme` declaration, the UA's default UI looks inconsistent, and the page flashes white on first paint | Declare `<meta name="color-scheme" content="light dark">` and CSS `color-scheme: light dark` from the initial render |
| Has a manual theme switcher (light / dark choice) | Even when the user chooses light, Adaptive Dark Mode forcibly darkens the page | Switch `color-scheme` to match the selected theme (`light only` when light is selected, `dark` when dark is selected) |
| Doesn't support dark mode, but is fine with the automatic transformation | Black transparent PNG logos blend into the background and become unreadable; images with white backgrounds, tiled backgrounds, `<canvas>`, and color swatches stand out or change color | Convert logos and icons to SVG, and replace backgrounds with transparency or CSS. Add `color-scheme: light only` only to elements that must not change color, such as color swatches |
| Wants to stay light for branding or color accuracy reasons | The page is unintentionally transformed into a dark color scheme | Opt out with `<meta name="color-scheme" content="light only">` or `:root { color-scheme: light only; }` |

Let's look at the concrete implementation points for each.

### 1. Sites with their own dark mode

If you've already implemented dark mode with `@media (prefers-color-scheme: dark)` or `light-dark()`, explicitly declare `color-scheme: light dark` in the HTML `<head>` and on `:root` in CSS.

```html
<head>
  <meta name="color-scheme" content="light dark">
</head>
```

```css
:root {
  color-scheme: light dark;
}
```

The official WebKit blog recommends declaring `color-scheme` from the initial render in the HTML `<head>` or on `:root` / `body` in CSS, rather than injecting it later with JavaScript. This lets the browser determine the correct color scheme on the first render and avoids unnecessary repaints and flickering.

### 2. Sites with a manual theme switcher (light / dark / system)

If your site has a theme switcher, tie the root element's `color-scheme` to the theme state so that Adaptive Dark Mode doesn't step in when the user explicitly chooses "light" while the OS is in dark mode.

```css
/* System-following mode */
:root[data-theme="system"] {
  color-scheme: light dark;
}

/* When the user explicitly selects light */
:root[data-theme="light"] {
  color-scheme: light only;
}

/* When the user explicitly selects dark */
:root[data-theme="dark"] {
  color-scheme: dark;
}
```

By setting `light only` only when light is selected, even Safari users with the OS in dark mode and Adaptive Dark Mode enabled can switch back to the light rendering with the site's toggle, as intended.

### 3. Sites without dark mode support that leave it to Adaptive Dark Mode

Even if you have no plans to build your own dark mode for now and accept Adaptive Dark Mode's transformation as is, checking the following points will greatly reduce visual breakage.

- Replace bitmap logos and icons with SVG: In these tests, the black transparent PNG logo was not inverted and became hard to see against the background, while both inline SVG and `<img src="...svg">` were automatically transformed to lighter colors
- Stop relying on `mix-blend-mode` to blend away white backgrounds: `mix-blend-mode: multiply` is turned off under Adaptive Dark Mode, so use transparent PNGs or SVGs instead
- Opt out only the elements that need accurate colors, such as color swatches: Instead of changing the whole page, specify `color-scheme: light only` only on the target elements

Also, if you want to give only some important sections of a page their own dark colors, you can support them partially by combining `color-scheme: light dark` and `light-dark()` on those elements.

### 4. Sites that want to keep the whole page in light mode

If you want to avoid the automatic transformation for design requirements or color management reasons, specify `<meta name="color-scheme" content="light only">` or `:root { color-scheme: light only; }`.

```html
<head>
  <meta name="color-scheme" content="light only">
</head>
```

## Summary

- Adaptive Dark Mode, officially introduced in Safari 27.3, automatically transforms light pages that don't declare dark mode support into a dark color scheme at paint time in WebKit. It is off by default and works only when the user enables it
- When deciding whether to apply, it first checks for a `color-scheme: light dark` declaration. If there is none, it estimates the overall lightness of the page and transforms only light pages
- In tests with Safari 27.4, backgrounds, text, gradients, SVG, and native form controls were transformed naturally, while I observed reduced visibility of black transparent PNG logos, images with white backgrounds and `<canvas>` staying bright, `mix-blend-mode: multiply` being turned off, and colors changing that shouldn't
- For privacy reasons, `getComputedStyle` and `matchMedia` in JavaScript cannot detect whether Adaptive Dark Mode is applied, so you can't branch on it in scripts after the fact
- Sites with their own dark mode should declare `color-scheme: light dark` from the initial render, and sites with a manual theme switcher should set `color-scheme: light only` when light is selected
- On sites without dark mode support, you can prevent unintended breakage by converting logos to SVG, making background images transparent, and applying `color-scheme: light only` partially to elements such as color swatches, or by specifying `light only` for the whole page

## References

- [Introducing Adaptive Dark Mode | WebKit](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/)
- [WebKit Features for Safari 27.3 | WebKit](https://webkit.org/blog/18661/webkit-features-for-safari-27-3/)
- [CSS Color Adjustment Module Level 1](https://drafts.csswg.org/css-color-adjust-1/)
- [HTML Living Standard - Meta extensions (`color-scheme`)](https://html.spec.whatwg.org/multipage/semantics.html#meta-color-scheme)
- [[css-color-adjust-1] Drop the `only` keyword and the concept of "overriding preference"? · Issue #13855 · w3c/csswg-drafts](https://github.com/w3c/csswg-drafts/issues/13855)
- [[css-color-adjust] Opt-out mechanism from auto dark/forced dark for dark-by-design pages in `<meta name="color-scheme">` · Issue #13486 · w3c/csswg-drafts](https://github.com/w3c/csswg-drafts/issues/13486)
- [Auto Dark Theme | Chrome for Developers](https://developer.chrome.com/blog/auto-dark-theme)
- [color-scheme - CSS | MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme)
