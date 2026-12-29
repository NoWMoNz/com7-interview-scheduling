---
name: COM7 Interview Scheduling, Admin
description: HR's day drawn as a station line on enamel-green rail and station-tile ground, in COM7 green.
colors:
  rail-enamel: "#14271D"
  rail-ink: "#E6EFE8"
  rail-ink-muted: "#9DB3A3"
  ground-tile: "#EEF2EE"
  panel-white: "#FFFFFF"
  soft-tile: "#F3F6F3"
  soft-tile-deep: "#E6ECE7"
  ink: "#18211C"
  ink-secondary: "#55625A"
  ink-tertiary: "#66726A"
  track-green: "#58BA47"
  track-ink: "#2B7A20"
  track-wash: "#E2F3DD"
  track-dashed: "#B4C3B8"
  node-off: "#8FA397"
  mark-green: "#3E9A31"
  mark-track: "#D9ECD4"
  on-rail-green: "#9EDB8B"
  on-green-ink: "#10200F"
  brand-ink: "#22252B"
  warn-ink: "#85560A"
  warn-bg: "#FDF0D2"
  warn-node: "#E0A21B"
  bad-ink: "#B3372B"
  bad-bg: "#FBE5E1"
  bad-node: "#D9483B"
  bad-on-rail: "#FF9F94"
  idle-bg: "#E9EEEA"
typography:
  display:
    fontFamily: "Prompt, IBM Plex Sans Thai, system-ui, sans-serif"
    fontSize: "64px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0em"
  headline:
    fontFamily: "Prompt, IBM Plex Sans Thai, system-ui, sans-serif"
    fontSize: "36px"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Prompt, IBM Plex Sans Thai, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 500
    lineHeight: 1.3
  body:
    fontFamily: "IBM Plex Sans Thai, Prompt, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  label:
    fontFamily: "IBM Plex Sans Thai, Prompt, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.3
rounded:
  plate: "8px"
  field: "14px"
  row: "16px"
  panel: "24px"
  drawer: "28px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "20px"
  lg: "28px"
  xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.brand-ink}"
    textColor: "{colors.panel-white}"
    rounded: "{rounded.pill}"
    height: "46px"
    padding: "0 22px"
  button-secondary:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "46px"
    padding: "0 22px"
  button-danger:
    backgroundColor: "{colors.bad-ink}"
    textColor: "{colors.panel-white}"
    rounded: "{rounded.pill}"
    height: "46px"
  chip:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.pill}"
    height: "40px"
    padding: "0 16px"
  chip-selected:
    backgroundColor: "{colors.brand-ink}"
    textColor: "{colors.panel-white}"
  nav-item-active:
    backgroundColor: "{colors.track-green}"
    textColor: "{colors.on-green-ink}"
    rounded: "14px"
    height: "46px"
  input:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    height: "46px"
  search:
    backgroundColor: "{colors.panel-white}"
    rounded: "{rounded.pill}"
    height: "46px"
  panel:
    backgroundColor: "{colors.panel-white}"
    rounded: "{rounded.panel}"
  summary-board:
    backgroundColor: "{colors.rail-enamel}"
    textColor: "{colors.rail-ink}"
    rounded: "{rounded.panel}"
    padding: "28px 32px 26px"
  station-code-plate:
    backgroundColor: "{colors.track-wash}"
    textColor: "{colors.track-ink}"
    rounded: "{rounded.plate}"
    height: "26px"
  badge-pass:
    backgroundColor: "{colors.track-wash}"
    textColor: "{colors.track-ink}"
    rounded: "{rounded.pill}"
  badge-keep:
    backgroundColor: "{colors.warn-bg}"
    textColor: "{colors.warn-ink}"
    rounded: "{rounded.pill}"
  badge-fail:
    backgroundColor: "{colors.bad-bg}"
    textColor: "{colors.bad-ink}"
    rounded: "{rounded.pill}"
  drawer:
    backgroundColor: "{colors.panel-white}"
    rounded: "{rounded.drawer}"
    width: "480px"
---

# Design System: COM7 Interview Scheduling, Admin

This is the HR and interviewer area (`/admin`). The applicant page (`/`, `src/index.css`) is a separate surface. The admin world inherits only the COM7 brand tokens from it: green `#58BA47` (`--brand`, here `track-green`), ink `#22252B` (`--ink`, here `brand-ink`, used for primary pills and selected chips), the light-green highlight `#9EDB8B`, and the font pair Prompt (display) with IBM Plex Sans Thai (body). Everything else below is admin-only and lives under `.adm` in `src/admin/admin.css`.

## Overview

**Creative North Star: "The Station Line"**

HR's day is a line, not a grid. Anything ordered in time is drawn as stations on a track: the day's interview queue, the applicant route from sign-up to decision, the chart's day axis, and an event's date range. The look is Bangkok skytrain wayfinding rendered in COM7 colours: enamel deep-green rail, pale station-tile ground, brand-green track, white panels lifted by soft shadows, and queue codes (A02) set as rounded station-code plates.

The system is a working tool used all day at a laptop. Density is moderate and rows are generous (16px row padding, 46px controls). Pills and large round forms carry over the applicant page's family feel, reinterpreted for an operator. Every state is spelled in words as well as colour: status badges and selects carry their label, and the node shape differs per state.

**Key Characteristics:**
- One signature: the station line (track, nodes, solid behind now, dashed ahead), reused in four places.
- Two dark-green surfaces only: the rail and the summary board or route panel. Everything else is white on tile ground.
- Pill geometry for every interactive control; soft 24px panels for containers.
- Tabular numerals everywhere (`font-variant-numeric: tabular-nums` on `.adm`).
- Motion is the line drawing itself once; it respects reduced motion.

## Colors

A deep enamel green, a pale green-grey tile ground, one saturated brand green used as the line, and status colours that always pair with a word.

### Primary
- **Track Green** (#58BA47): The line itself. Track behind "now", filled done nodes, active nav pill, the day pill's "today" tag, the route track, event date tracks, toggle-on, seat bar fill, avatar on the rail. Never used as text on white.
- **Track Ink** (#2B7A20): Green as text or icon on light surfaces: queue codes, event names in meta lines, links, meet icons, caret and checkbox accent. Contrast-safe on white.
- **Track Wash** (#E2F3DD): Pale green fills for code plates, pass and done badges, hover on the Meet pill.
- **On-Rail Green** (#9EDB8B): Green text on enamel: done counts on the board, "now" tag, route end value, admin badge. This is the applicant page's `--hl`.
- **Mark Green** (#3E9A31): Chart marks only (bars, meter fills, ranked bars). Deeper than track green so it holds at least 3:1 on white. It equals the applicant page's focus colour and is also the focus outline.

### Neutral
- **Enamel Rail** (#14271D): The sidebar, the queue summary board, the route panel, tooltips, the "now" node fill and the current day bar. The only dark surface.
- **Station Tile Ground** (#EEF2EE): Page background. Login line nodes use it as their fill.
- **Panel White** (#FFFFFF): Panels, drawers, modals, fields, chips at rest.
- **Soft Tile** (#F3F6F3) and **Soft Tile Deep** (#E6ECE7): Table header fill, icon hover, segmented-control trough, "you" tag.
- **Ink** (#18211C): Primary text. **Ink Secondary** (#55625A) and **Ink Tertiary** (#66726A) are for meta and placeholders; both stay at or above 4.5:1 on white.
- **Dashed Track** (#B4C3B8) and **Node Off** (#8FA397): The track ahead of now, and the ring of a waiting node.
- **Hairline** (`rgba(20,39,29,0.10)`; `0.20` for stronger borders): The only border and divider values.

### Status
- **Warn** (#85560A on #FDF0D2; node #E0A21B): Keep-in-view decisions, notes. Also a waiting node whose time has passed and still needs marking.
- **Bad** (#B3372B on #FBE5E1; node #D9483B; on rail #FF9F94): No-show, fail, destructive actions, field errors.
- **Idle** (#55625A on #E9EEEA): Pending.

### Named Rules
**The Line Is Green Rule.** Track Green is reserved for the line and what is complete on it. Text that merely wants emphasis uses Track Ink or Ink, not Track Green.

**The Words Beside Colour Rule.** A status is never colour alone: badges carry a dot and a label, the node changes shape (ring, tick, cross, halo), and the queue select shows the state name.

**The Two Greens Rule.** Track Green (#58BA47) is for the line and fills; Mark Green (#3E9A31) is for data marks on white. Do not swap them.

## Typography

**Display Font:** Prompt (with IBM Plex Sans Thai, system-ui)
**Body Font:** IBM Plex Sans Thai (with Prompt, system-ui)

**Character:** Prompt gives numerals, titles and nav a rounded signage voice, like station boards. Plex Thai carries reading text and meta. Numerals are tabular so times and counts align in columns.

### Hierarchy
- **Display** (500, 64px, 1): The board's total count. At 60px for the route's station values; 40px (line-height 1.1) for board stat counts.
- **Headline** (500, 36px, 1.2, -0.01em): Page title (`.adm-head h1`).
- **Title** (500, 24px to 17px, 1.3): Drawer title 24px, event card title 22px, modal 21px, queue time 20px, card titles 18px, day label 17px, queue name 17px at weight 600.
- **Body** (400, 15px, 1.5): Default text on `.adm`. Secondary text is 14px; sub-lines under titles cap at 62ch.
- **Label** (500, 13px, no case change): Table headers, nav group labels, badges, meta, chart axis text (12px to 13.5px). There is no uppercase or tracked label style.

### Named Rules
**The Tabular Rule.** Numbers that are compared (times, counts, seats) are Prompt at weight 500 with tabular figures. Do not set them in the body face.

## Layout

A two-column shell: a 272px sticky rail and a fluid main column. Main padding is 40px 48px 96px; page content is capped at 1240px and centred. Page head is a flex row with the title left and the day pill or an action right, 28px below.

Spacing rhythm is 6, 12, 20, 28, 48 (gaps 6 to 12 inside controls, 18 to 20 between panels, 28 inside panel gutters, 48 page gutter). Queue rows are a five-column grid: time 96px, node 40px, person fluid, Meet link auto, status select 176px. The dashboard is a 12-column grid with 20px gaps; cards span 6, a wide card 8, and a stack 4. Events are a two-column card grid.

Responsive behaviour is a courtesy for a desktop-first tool. At 1180px the grids collapse to one column and the queue drops Meet and select under the name. At 1000px the rail becomes a horizontal top bar with a scrolling nav, tables become stacked blocks, and the route becomes a 2x2 grid with its track hidden.

## Elevation & Depth

Hybrid: tonal layering for most structure (ground, white panel, dark rail), with one soft ambient shadow lifting panels off the tile ground. Depth is soft and low in contrast; there are no hard offset shadows.

### Shadow Vocabulary
- **Panel** (`0 1px 2px rgba(20,39,29,0.05), 0 16px 36px -16px rgba(20,39,29,0.22)`): Panels, board, route panel, day pill, event and dashboard cards.
- **Drawer** (`-18px 0 44px rgba(0,0,0,0.18)`): The right-hand drawer.
- **Modal** (`0 28px 64px -12px rgba(0,0,0,0.35)`): The confirm dialog. Scrim is `rgba(14,28,20,0.5)` (drawer) or `0.55` (modal).
- **Plate** (`0 10px 26px -10px rgba(0,0,0,0.55)`): The white logo pill on the rail.
- **Tooltip** (`0 10px 24px -6px rgba(0,0,0,0.4)`): Chart tooltips on enamel.
- **Raised segment** (`0 1px 3px rgba(20,39,29,0.16)`): The selected segment in a segmented control.

### Named Rules
**The Soft Lift Rule.** Shadows are wide, low and green-tinted. A panel is lifted by one Panel shadow and never carries a border and a shadow together.

## Shapes

Round throughout, in a small set of radii: 8px code plates, 14px fields and nav buttons, 16px queue rows, 24px panels, cards and the summary board, 28px drawer (left corners only) and modal, and 999px for every button, chip, select, search, badge, segmented control and toggle. Circles for avatars (40px, 56px large), icon buttons (42px, 36px small) and nodes.

Bars have rounded ends: bars in the column chart are rounded on top (8px 8px 0 0), ranked bars on the right (0 8px 8px 0), meters and day bars fully pill.

## Components

### Buttons
- **Shape:** Pill (999px), 46px high, 22px side padding, 15px text.
- **Primary:** Brand ink `#22252B` fill, white text, Prompt face. Hover goes to black.
- **Secondary:** White fill with a 1px hairline-strong border; hover fills Soft Tile.
- **Danger:** Bad Ink fill, white text.
- **Ghost / link:** 38px, no fill, 14px Ink Secondary; hover fills Soft Tile Deep (danger variant fills Bad bg). Disabled is 0.35 to 0.4 opacity.
- **Icon:** 42px white circle with hairline border.

### Chips and segmented controls
- **Chip:** 40px white pill, hairline border, Ink Secondary; selected inverts to brand ink with white text. Counts sit inside at 0.7 opacity.
- **Segmented control:** Soft Tile Deep trough with 4px inset, 40px segments. Selected segment is white with the raised shadow; selected semantic segments fill Track Green (done, pass), Bad bg (no-show, fail) or Warn bg (keep).

### Inputs / Fields
- **Style:** 46px high, white, 1px hairline-strong border, 14px radius, 16px text. Search is a pill with a leading icon at 44px inset.
- **Focus:** Border turns Track Green with a 4px ring of `rgba(88,186,71,0.2)`. Elsewhere the focus outline is 3px Mark Green at 3px offset (On-Rail Green inside the rail).
- **Error:** Border Bad Ink; message 14px Bad Ink below.

### Navigation (the rail)
Enamel rail, white pill logo plate, grouped nav with 13px muted labels. Items are 46px, 14px radius, Prompt 16px; hover is a 7% white wash. The active item is a Track Green pill with dark green text (#10200F) and a count capsule. The user block at the bottom is a 20px-radius tinted card with a Track Green avatar and an outlined pill sign-out.

### Panels and tables
White 24px panels. Table headers are Soft Tile with 13px Ink Secondary text; rows have 14px by 20px padding, a hairline top border, and a faint green hover (#F6F9F6). Names are 600 weight and underline on hover. Avatars are one tone: a green-wash disc with a Track Ink letter, so colour never reads as a status.

### Drawers and dialogs
Right drawer 480px (580px wide), 28px on the left corners, content padding 28px 32px; sections separated by hairlines with 14px Ink Secondary headings. The confirm modal is 460px with 28px radius, title at 21px, actions right-aligned.

### Status badge
Pill, 13px, with a 7px dot in the current colour: pending (idle), pass (ok), keep (warn), fail (bad), admin (enamel with On-Rail Green).

### The Station Line (signature)
A track with nodes. The grammar is fixed:
- **Waiting:** a ring (white fill, 4px Node Off border, 22px). A waiting node whose time has passed turns warn-amber to show it still needs marking.
- **Done:** a filled Track Green disc with a dark tick.
- **No-show:** a ring in Bad node red with a cross; the name is struck through in Ink Tertiary.
- **Now:** a larger (26px) enamel-filled ring with a Track Green border and a pulsing halo; the row gets a pale green wash and a "now" capsule.
- **Track:** 4px wide, solid Track Green behind and through done and now, dashed Track Dashed ahead. The track meets the node at the first text line, not the row centre.

Reuse: in the queue it runs vertically beside the rows. On the dashboard the **applicant route** runs it horizontally across four stations (applicants, booked, interviewed, passed) on an enamel panel, 6px track, 24px hollow nodes, a larger filled end node, and count pills ("legs") sitting on the line between stations; a zero station drops to a muted ring. The **chart x-axis** is a 4px Soft Tile Deep track with a ring per day, and today is a filled enamel node with a green border. An **event card** shows its date range as a first-stop to last-stop track with hollow end nodes; a closed event turns the track dashed and grey. The login screen draws the same line across the page with nine nodes.

### Dashboard marks
Column chart: Mark Green bars (max 28px wide), today's bar in Enamel, value caps above, hover wash `rgba(88,186,71,0.1)`. Tall segmented bar: 40px, 12px segment radius, 3px gaps. Meters: 10px pill on Mark Track `#D9ECD4`. Ranked bars: 16px high with right-rounded ends. Tooltips are enamel with white text.

### Toggle
52 by 30px pill, grey-green off, Track Green on, white knob that slides 22px.

### The helper (mascot)
The applicant page's character in miniature: a 150px sticker with a white die-cut edge and a soft shadow. She floats fixed over the admin area (default bottom-right), drags anywhere inside the window (position kept in localStorage, arrow keys nudge her), leans towards the pointer, and falls asleep on a cloud after 90s idle. Click opens a summary card (24px radius, opens towards the middle of the screen): one lead item in a tinted block (enamel for "now", warn wash for "to do", soft tile for info, green wash for all clear) with a tone word and a single action, then up to three smaller items. A red count badge shows how many items need attention. Double-click tickles her. She is picture art, not drawn in code: one WebP per pose in `src/assets/mascot/`, listed in `src/components/poses.ts` and shared with the applicant page. A mood picks a pose; the art itself is never redrawn or recoloured, only moved. What she says comes from `src/admin/insights.ts`; interviewers only get items for the queue and candidates.

## Motion

The line draws once, then rests. Queue track segments scale in on Y over 0.5s, staggered 70ms per row, and nodes pop from 0.4 scale over 0.35s. The route track draws on X over 0.9s with nodes popping 120ms apart. Chart bars grow from the baseline over 0.6s. All use `cubic-bezier(0.22, 1, 0.36, 1)`. State transitions on controls are 0.2s. Under `prefers-reduced-motion: reduce` every animation is disabled and transitions drop to 0.01ms. The one looping motion is the "now" node's halo (2.2s ping).

## Do's and Don'ts

### Do:
- **Do** draw anything ordered in time as a station line with state on the node, not as a stack of cards.
- **Do** keep Enamel Rail (#14271D) as the only dark surface colour, and Station Tile Ground (#EEF2EE) behind white panels.
- **Do** use Track Green (#58BA47) for the line and completed fills, Track Ink (#2B7A20) for green text, and Mark Green (#3E9A31) for data marks.
- **Do** make every interactive control a pill (999px) and every container 24px round.
- **Do** put state in words next to colour: badge label, node shape, select value.
- **Do** keep tabular Prompt numerals for times and counts.
- **Do** keep secondary text at Ink Secondary (#55625A) or darker on white.

### Don't:
- **Don't** build the white-tiles, blue-bars SaaS dashboard: no blue, no equal-weight stat-card grids for sequential data.
- **Don't** use Track Green as text on white or as a hover colour for plain links.
- **Don't** rely on colour alone to show waiting, done, no-show or now.
- **Don't** add hard-edged or offset shadows, or stack a border and a shadow on one panel.
- **Don't** loop decorative animation. Only the "now" halo repeats; the line draws once.
- **Don't** import the applicant page's dark cards and fields (`--card`, `--field`, `--rail` greys); admin surfaces are white on tile ground.
