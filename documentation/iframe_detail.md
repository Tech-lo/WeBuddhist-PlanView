# 🌐 Embed the Plan Viewer in Your Website

Easily display a Webuddhist plan directly on your site using an `<iframe>`. Below are clear, customizable examples and explanations.

---

## ✨ Quick Start: Example iframe

```html
<iframe
  src="https://practice.webuddhist.com/b42c9270-8bc9-4a98-b375-924a948ab18e?date=2026-05-10&source=itcc.com"
  width="100%"
  height="700"
  style="display:block; width:100%; border:1px solid #eee; border-radius:12px;"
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
  src="https://practice.webuddhist.com/REPLACE_PLAN_ID?source=yourdomain.com"
  width="800"
  height="600"
  style="display:block; width:100%; border:1px solid #eee; border-radius:12px;"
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
  `https://practice.webuddhist.com`

- **Responsive Sizing**  
  Use `width="100%"` for responsive layouts, or set fixed pixel values for precise widths.

- **Permissions**  
  Keep `allow="web-share; clipboard-write"` to enable in-app sharing and copy features.

---

## 🧱 A gap down one side (WordPress, Elementor, Squarespace…)

A strip of blank space beside the frame — usually noticed on the left, because
text inside is left-aligned and the left edge is the one you can see — comes
from one of three places. They are separate, and a page can have all three.

**1. The frame is an inline element.** An `<iframe>` is inline by default, so
any newline or indentation before it in your HTML block is rendered as a text
space: a 4–8px gap on the left, and a few px below. This is the one that is
hard to find, because no element has any padding — the gap is a space
character. Fix it on the frame itself:

```html
style="display:block; width:100%;"
```

**2. Your page builder's own padding.** This is not in the embed, it is in the
builder, which is why it cannot be found by editing the iframe:

- **Elementor, flexbox containers** — Site Settings → Layout → **Container
  Padding** (ships at 10px). Per container: select it → Advanced → Padding → 0.
- **Elementor, older sections/columns** — the column gap puts 10px on
  `.elementor-element-populated`. Set the section's **Columns Gap** to "No Gap",
  or the column's Advanced → Padding to 0.
- **Boxed content width** — Elementor's default is a centered 1140px. For
  edge-to-edge, set the container/section to **Full Width** *and* its content
  width to Full Width; otherwise the gap is on both sides by design.
- **The theme** — Hello Elementor and most others pad `.site-main`.

To tell which: right-click the gap → Inspect. Whichever element lights up with
the padding is the one to change; a class beginning `elementor-`, `e-con` or
`site-` means the fix belongs in WordPress, not here.

**3. The page's own margins, inside the frame.** The plan view keeps 20px of
breathing room at each side (32px from 640px wide up) so text is not jammed
against the frame border. That one is inside the embed and is meant to be
there — if it has to go, ask us rather than fighting it with CSS, since
`!important` from the parent page cannot reach inside a frame.

A belt-and-braces block for Elementor's **Custom CSS** (give the widget the
CSS class `wb-embed`):

```css
.wb-embed,
.wb-embed .elementor-widget-container { padding: 0 !important; margin: 0 !important; }
.wb-embed iframe { display: block; width: 100%; border: 0; }
```

---

## 📺 Embedding an Event

An event page is a live stream with its requests beside it, so it is embedded a
little differently from a plan.

```html
<iframe
  src="https://practice.webuddhist.com/event/REPLACE_EVENT_ID?source=yourdomain.com"
  title="Live event"
  width="100%"
  style="display:block; width:100%; height:100vh; max-height:1040px; border:0;"
  allow="autoplay; encrypted-media; fullscreen; picture-in-picture; web-share; clipboard-write"
  referrerpolicy="no-referrer-when-downgrade"
  allowfullscreen
></iframe>
```

Every attribute above matters — the page loses a feature for each one left
out. They are listed under "Other attributes" below.

### ⚠️ The frame must not be taller than the visitor's screen

The event view is a self-contained app: the video stays pinned at the top, the
content scrolls inside the frame, and on a phone the tabs sit in a bar along the
bottom of the frame. The frame is its screen — so the frame has to fit on the
real screen.

`height: 100vh` does that: one screenful, whatever device it is. The
`max-height` then keeps it from becoming absurdly tall on a big monitor.

| Do                                                   | Don't                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------ |
| `height: 100vh; max-height: 1040px`                  | A flat `height: 1040px` — three screenfuls on a phone        |
| `width: 100%` so it fits your column                 | Auto-resizing the frame to its content (iframe-resizer)      |

**What goes wrong otherwise.** A flat `height: 1040px` on a phone with an 800px
screen makes the app 1040px tall inside a window only 800px of which can be
seen. The tab bar is at the app's bottom edge — 240px below the bottom of the
screen — so a visitor has to scroll your page past the whole embed before the
tabs come into view, and the paritta, about and posts panes look unreachable.
The content is cut off the same way.

### Other attributes that matter here

Each of these is a browser **permission policy**: a feature is refused inside a
frame unless the page doing the embedding hands it over. Nothing the embedded
page does can grant them to itself.

| Attribute | What it is for | Left out |
| --------- | -------------- | -------- |
| `allow="autoplay; encrypted-media"` | The stream starts on its own, muted. | The player waits for a tap. |
| `allow="fullscreen"` + `allowfullscreen` | The landscape/full-screen control on the video. | The control does nothing. |
| `allow="web-share"` | The share button opens the phone's own share sheet. | It falls back to copying, then to showing the link to copy by hand. |
| `allow="clipboard-write"` | That fallback copy. | An older copy path is tried, then the link is shown. |
| `allow="picture-in-picture"` | Popping the stream out while scrolling. | No pop-out. |
| `referrerpolicy="no-referrer-when-downgrade"` | The share button shares **your** page, not the bare frame — with this it can share the exact URL. | It can only offer your site's root. |

### Optional query parameters

- **`source`** — your root domain, as above.
- **`lang`** — opens the page in that language, e.g. `bo`, `zh`, `hi`. A viewer
  who picks a stream in another language switches the page with it.

---

Enjoy bringing seamless plan viewing to your users! 🚀