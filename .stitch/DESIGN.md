# Design System: Content Studio (admin)

The private studio where one owner manages a portfolio site: content, media, messages, users, audit logs and system health. It keeps the public site's design language (cool neutrals, one rose accent) and is denser and calmer. Every value below is a token in `apps/admin/src/styles/tokens.css` over `packages/ui/style.css`. Light and dark are both required.

## 1. Atmosphere

Quiet, precise, instrument-like. Flat panels separated by hairline borders, almost no shadow, generous but compact spacing. One rose accent appears only where something needs action or marks the current place. The tone is a calm workshop, not a marketing page. No gradients on panels, no glow, and no decorative illustration except the one line drawing on the sign in screen (see Auth layout).

## 2. Color

| Role | Light | Dark | Use |
|---|---|---|---|
| Page background | #F7F8F9 | #090A0C | App canvas |
| Panel surface | #FFFFFF | #111317 | Cards, tables, dialogs, fields (dark) |
| Strong surface | #EFF1F4 | #16191E | Hover rows, chips, sidebar active item |
| Text | #0E1013 | #F1F3F5 | Primary text |
| Muted text | #656D76 | #8B939E | Labels, hints, captions |
| Hairline border | rgba(0,0,0,.08) | rgba(255,255,255,.08) | Panels, dividers |
| Control border | #878C95 | #62666E | Inputs and outline buttons only (meets 3:1) |
| Accent (rose) | #E11D48, ink #BE123C | #FF3366, ink #FF4D7A | Primary action, current nav item, focus ring |
| Accent soft | rgba(225,29,72,.10) | rgba(255,51,102,.14) | Tinted attention fill |
| Success ink | #166534 | #4ADE80 | Published, healthy, read |
| Warning ink | #92400E | #FBBF24 | Draft, degraded, needs a look |
| Danger ink | #B91C1C | #F87171 | Errors, delete |

Status uses ink text on a soft tint of the same hue, never a solid fill. The primary button is solid rose with white text. Everything else is neutral.

## 3. Typography

Plus Jakarta Sans for everything, including numbers (tabular figures in tables and code). Steps: caption 12/16, small 13/18, body 14/20, subheading 16/22, title 20/26, headline 28/34. Nothing under 12px. Headings weight 600, tracking -0.01em, line height 1.25. Eyebrow labels are 12px uppercase with 0.08em tracking in muted text.

## 4. Shape and depth

Radius uses two steps only: `rounded-md` (6px) for inputs, buttons, badges and other small controls, and `rounded-lg` (8px) for panels, cards, dialogs, menus and the logo tile. Nothing is rounder than `rounded-lg`, so there is no 12px step. Control heights 32, 36, 40px (sign-in fields and buttons 40). Table rows 40px. Panels are flat with a hairline border. One overlay shadow only, for dialogs, menus and popovers: `0 12px 32px -12px rgba(14,16,19,.25)` light, `0 16px 40px -12px rgba(0,0,0,.7)` dark.

## 5. Layout

Fixed left sidebar (240px, collapsible to icons) and a top bar; page content scrolls inside the main area, max width 1280px, gutter 16px on phones and 24px from 768px. Phone layouts are single column for dashboard, messages and quick edits; wide tables scroll inside their own container, never the page.

### Auth layout (sign in)

Two equal columns that fill the viewport height, from 960px up, modelled on the GPMI factory ERP sign in. The brand panel on the left (panel surface, hairline border on the inner edge) is one large thin line illustration that fills its upper part and rests on a ground line, then a hairline divider, then a text block: name, tagline, one muted description. This is the only place the admin uses an illustration: strokes are 1px neutral lines with a few strokes in the rose accent, no fills, no gradient, no glow, no people, no text inside the drawing. The form column sits on the page background (darker than the panel in dark mode, as in the factory ERP) with the logo tile and product name at the top of the form, then the heading, then a form at most 384px wide. Under 960px the brand panel is hidden and the form column is the whole page. The product name is "Folio Desk". The illustration fills most of the panel (about 90% of its width), and under the divider the text block carries the name, the tagline, one muted description and three short points that match real admin features: pages and projects, media and resume, messages and site health. The logo is the owner's own artwork (`packages/ui/src/assets/logo.png`, a script wordmark on a pink wash), shown on a white `rounded-lg` tile in both themes; Stitch draws a placeholder tile at the same size.

## 6. Components

- **Buttons:** solid rose (primary), outline with control border (secondary), ghost (quiet), destructive in danger ink. Icon buttons need a visible label or tooltip.
- **Fields:** label above, 14px text, control border, field fill is the panel surface in dark. Errors appear under the field in danger ink with an icon, never color alone.
- **Tables:** transparent, hairline row dividers, sticky header, sortable columns marked with an arrow, row hover on strong surface, actions in the last column.
- **Badges:** 12px, ink text on soft tint, with a text label.
- **Dialogs:** 12px radius, overlay shadow, title, body, footer with right-aligned actions, focus trapped.
- **Focus:** a 2px rose ink outline with 3px offset, shown for keyboard use only. A click or tap never draws a ring or outline, on any control including text fields.
- **Toasts:** bottom right, announced to screen readers, dismissible by keyboard, never covering a blocking error.

## 7. Rules for generated screens

1. Layout, content and structure only. Colors, fonts and radius come from this file.
2. Use only the real fields and actions given in the prompt. No invented data, metrics or features.
3. Design every state asked for as its own screen: loading skeleton, empty, error with retry, populated, validation errors, confirmation, no permission.
4. WCAG 2.2 AA: text 4.5:1, control borders and focus 3:1, state never by color alone.
5. Provide light and dark of each approved screen.
