# 🌐 Embed the Plan Viewer in Your Website

Easily display a Webuddhist plan directly on your site using an `<iframe>`. Below are clear, customizable examples and explanations.

---

## ✨ Quick Start: Example iframe

```html
<iframe
  src="https://plan.webuddhist.com/b42c9270-8bc9-4a98-b375-924a948ab18e?date=2026-05-10&source=itcc.com"
  width="100%"
  height="700"
  style="border:1px solid #eee; border-radius:12px;"
  allow="web-share; clipboard-write"
></iframe>
```

---

## 🔧 Customizing Your Embed

| Parameter      | Description                                                                                           | Example Value                |
| -------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------- |
| **plan ID**    | Replace `b42c9270-8bc9-4a98-b375-924a948ab18e` with your actual plan's ID.                            | `123e4567-e89b-12d3-a456-426614174000` |
| **source**     | Set to the domain or identifier of your website.                                                      | `yourdomain.com`             |
| **date**       | (optional) ISO format: `YYYY-MM-DD` to preselect a date.                                              | `2026-05-10`                 |
| **width**/**height** | Control the iframe size to fit your layout. Use `%`, `px`, or fixed numbers.                   | `width="800"` `height="600"` |
| **allow**      | Always include:<br/>`allow="web-share; clipboard-write"`<br/>for sharing and clipboard support.      |                              |

---

## 🎯 Full Example (for your site):

```html
<iframe
  src="https://plan.webuddhist.com/REPLACE_PLAN_ID?source=yourdomain.com"
  width="800"
  height="600"
  style="border:1px solid #eee; border-radius:12px;"
  allow="web-share; clipboard-write"
></iframe>
```

> 💡 **Tip:**  
> Customize `width`, `height`, and even add CSS in the `style` attribute for a polished look.

---

## ⚠️ Important Notes

- **source parameter**  
  Always set the `source` query parameter to your root domain (e.g., `yourdomain.com`).

- **Content Security Policy**  
  Ensure your website's CSP allows embedding from:  
  `https://plan.webuddhist.com`

- **Responsive Sizing**  
  Use `width="100%"` for responsive layouts, or set fixed pixel values for precise widths.

- **Permissions**  
  Keep `allow="web-share; clipboard-write"` to enable in-app sharing and copy features.

---

## 📺 Embedding an Event

An event page is a live stream with its requests beside it, so it is embedded a
little differently from a plan.

```html
<iframe
  src="https://plan.webuddhist.com/event/REPLACE_EVENT_ID?source=yourdomain.com&lang=en"
  width="100%"
  height="700"
  style="border:1px solid #eee; border-radius:12px;"
  allow="autoplay; encrypted-media; web-share; clipboard-write; picture-in-picture; fullscreen"
  referrerpolicy="no-referrer-when-downgrade"
  allowfullscreen
></iframe>
```

### ⚠️ Give it a fixed height — do not resize it to its content

The event view is a self-contained app: the video stays pinned at the top, the
content scrolls inside the frame, and on a phone the tabs sit in a bar along the
bottom of the frame. For that to work the frame needs a height of its own, the
way an app has a screen.

| Do                                                      | Don't                                                       |
| ------------------------------------------------------- | ----------------------------------------------------------- |
| `height="700"`, or `height: 85vh` in your own CSS       | Auto-resizing the frame to fit its content (iframe-resizer) |
| `width="100%"` so it fits your column                   | A height taller than the visitor's screen                   |

A frame taller than the screen pushes the bottom tab bar below the fold, and
your visitors have to scroll your whole page to reach it. Anything from roughly
600px to the height of the viewport works well; `85vh` is a good default.

### Other attributes that matter here

- **`allow="autoplay; encrypted-media"`** — the stream starts on its own, muted.
  Without these the player waits for a tap.
- **`allow="fullscreen"` and `allowfullscreen`** — lets a viewer open the stream
  full screen.
- **`referrerpolicy="no-referrer-when-downgrade"`** — the event page's share
  button shares *your* page, not the bare frame. With this it can share the
  exact URL; without it, only your site's root.
- **`lang`** — (optional) opens the page in that language, e.g. `bo`, `zh`,
  `hi`. A viewer who picks a stream in another language switches the page with
  it.

---

Enjoy bringing seamless plan viewing to your users! 🚀