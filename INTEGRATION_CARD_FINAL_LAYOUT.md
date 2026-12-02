# IntegrationCard Layout Refinement - Final Version

## Summary of Changes

Restructured the IntegrationCard component to match the new layout specification with status pill and action button in a bottom row.

---

## New Card Structure

```
┌─────────────────────────────────────────┐
│ [Icon 40px] | Name (bold)         [⋯]  │  Main Row (Pressable)
│             | Description 2 lines       │
│             | Last synced: ... (italic) │
│                                         │
│         [● Connected] [Sync now]       │  Bottom Row (indented, auto width)
└─────────────────────────────────────────┘
```

### Main Row
- **Layout**: `flexDirection: row; alignItems: flex-start; gap: 12px`
- **Icon**: 40px circle, `flexShrink: 0`, light gray background
- **Text block**: `flex: 1; minWidth: 0` (uses full remaining width)
  - Name: 13.5px bold
  - Description: 13px gray, max 2 lines with `numberOfLines={2}`
  - Last synced: 12px italic gray (only when connected)
- **Menu button**: `position: absolute; top: 16px; right: 16px`
  - 44x44 touch target
  - Only visible when status is "connected"
  - Opens menu (Disconnect / Sync now / Permissions)

### Bottom Row
- **Layout**: `flexDirection: row; alignItems: center; gap: 8px; flexWrap: wrap`
- **Indentation**: `marginLeft: 52px` (40px icon + 12px gap aligns with text)
- **Spacing**: `marginTop: 12px` from main row
- **Status Pill**:
  - Non-interactive display component
  - Connected: Green with dot → "Connected"
  - Error: Amber with alert icon → "Needs attention"
  - Disconnected: Gray → "Not connected"
  - Coming Soon: Gray → "Soon"
- **Action Button** (sibling to pill, only for disconnected/error):
  - Auto width, min-height 44px, horizontal padding 16px
  - Disconnected: White outline → "Connect"
  - Error: Amber fill → "Reconnect"
  - Connected/Coming Soon: Hidden

---

## Key Layout Properties

| Element | Property | Value |
|---------|----------|-------|
| Card | `position` | relative (default for bottom row indent) |
| Card | `flex` | 1 (equal heights in grid) |
| Main row | `flex-direction` | row |
| Main row | `align-items` | flex-start |
| Main row | `gap` | 12px |
| Icon | `flex-shrink` | 0 (never squeeze) |
| Text | `flex` | 1 (expand to fill) |
| Text | `min-width` | 0 (enable wrapping) |
| Menu button | `position` | absolute |
| Menu button | `top` / `right` | 16px |
| Bottom row | `flex-direction` | row |
| Bottom row | `align-items` | center |
| Bottom row | `gap` | 8px |
| Bottom row | `flex-wrap` | wrap |
| Bottom row | `margin-left` | 52px (indent) |
| Bottom row | `margin-top` | 12px |
| Buttons/Pills | `width` | auto (never full width) |
| Buttons/Pills | `min-height` | 44px |
| Buttons/Pills | `padding-horizontal` | 16px |

---

## State Behaviors

### Connected Card
```
┌──────────────────────────────────────┐
│ [Icon] | Google Calendar        [⋯]  │
│        | Sync interview dates &      │
│        | get reminders for each     │
│        | Last synced: 5 min ago     │
│                                     │
│    [● Connected] [Sync now]        │
└──────────────────────────────────────┘
```
- Status pill shows "Connected" with green dot
- Menu button visible (top-right)
- No action button
- Tap main row → opens sheet
- Tap "⋯" → opens menu (Disconnect / Sync now / Permissions)

### Disconnected Card
```
┌──────────────────────────────────────┐
│ [Icon] | Gmail                       │
│        | Detect recruiter emails    │
│        | and auto-update your       │
│        | pipeline stage.            │
│                                     │
│    [Not connected] [Connect]       │
└──────────────────────────────────────┘
```
- Status pill shows "Not connected" in gray
- No menu button
- Action button: "Connect" (white outline)
- Tap main row → opens sheet
- Tap "Connect" → calls `onConnect()`, status changes to connected

### Error Card
```
┌──────────────────────────────────────┐
│ [Icon] | Google Drive                │
│        | Import your CV and export  │
│        | tailored versions.         │
│                                     │
│    [⚠ Needs attention] [Reconnect]│
└──────────────────────────────────────┘
```
- Status pill shows "Needs attention" with alert icon in amber
- No menu button
- Action button: "Reconnect" (amber fill)
- Tap main row → opens sheet (reconnect interface)
- Tap "Reconnect" → calls `onConnect()`, status changes to connected

### Coming Soon Card
```
┌──────────────────────────────────────┐
│ [Icon] | LinkedIn                    │
│        | Sync your profile and      │
│        | discover curated...        │
│        | (card dimmed ~0.55 opacity)│
│                                     │
│    [Soon]                          │
└──────────────────────────────────────┘
```
- Status pill shows "Soon" in gray
- No menu button
- No action button
- Card is dimmed (opacity 0.55)
- Not interactive (cannot tap)

### Loading State
```
┌──────────────────────────────────────┐
│ [Icon] | Gmail                       │
│        | Detect recruiter emails... │
│                                     │
│    [Not connected] [Connect ✓]     │  (spinner visible)
└──────────────────────────────────────┘
```
- Action button shows spinner during connect/reconnect
- Button disabled with reduced opacity
- Appropriate `accessibilityState={{ busy: true }}`

---

## Responsive Behavior

| Breakpoint | Layout | Notes |
|---|---|---|
| Mobile <640px | 1 column | Bottom row wraps on small screens |
| Tablet 640-768px | 1-2 columns | Transitions smoothly |
| Desktop ≥768px | 2 columns | Equal heights, ample space |

- **All widths**: No horizontal scroll (320px - 1920px)
- **Description wrapping**: Max 2 lines, full remaining width
- **Touch targets**: All 44px minimum (menu button, action buttons)
- **Bottom row indent**: Consistent 52px (40px icon + 12px gap) at all widths

---

## Accessibility

- Root: `accessibilityRole="group"` with descriptive label
- Main row: Pressable with "Open [App] details" label
- Menu button: "Integration options menu" label (only visible when connected)
- Action button: "Connect integration" or "Reconnect integration" label
- Status pill: Non-interactive, included in group label
- Loading states: `accessibilityState={{ busy: true }}`
- Focus rings: Visible on web with 2px outline, 2px offset

---

## Code Quality

✅ **No nested button errors** – Root is View, all interactive elements are sibling Pressables
✅ **TypeScript strict** – All types properly defined, no console warnings
✅ **API-ready** – Async/Promise-based functions ready for backend integration
✅ **Responsive** – Works seamlessly 320px to 1920px without horizontal scroll
✅ **All states working** – Loading, disconnected, connected, error, coming soon

---

## Files Changed

1. **`src/components/molecules/IntegrationCard.tsx`** – Complete layout restructure:
   - Moved menu button to absolute top-right positioning
   - Moved status pill + action button to new bottom row
   - Added 52px left indent to bottom row
   - Cleaned up style sheet (removed top/middle rows)
   - Maintained all interactivity and accessibility

---

## Visual Comparison

### Before
```
Top:    [Status] [Menu]
Middle: [Icon] [Name/Desc]
Bottom: [Connect button]
```

### After
```
Main:   [Icon] [Name/Desc] + [Menu] (top-right)
Bottom: [Status] [Connect] (indented)
```

The new layout is more compact, better uses the available space, and aligns status/action controls logically at the bottom.
