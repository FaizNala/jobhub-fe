# IntegrationCard Layout Refinement - Summary

## Changes Made

### 1. **Fixed Nested Button Error** ✅
- **Problem**: Root was a `Pressable` containing nested `Pressable` elements (button inside button)
- **Solution**: 
  - Root changed from `Pressable` to plain `View` with `accessibilityRole="group"`
  - Only the main row (icon + text) is now a `Pressable` for opening the sheet
  - Status pill is now a non-interactive `View`
  - Menu button and action buttons are sibling `Pressable` elements, not nested
  - **Result**: No more "nested button" console warnings

### 2. **New Card Structure: Stacked Zones** ✅

```
┌─────────────────────────────────┐
│ [Status Pill]           [Menu ...]│  Top Row (12px margin-bottom)
├─────────────────────────────────┤
│ [Icon 40px] | Name              │  Main Row (Pressable)
│             | Description 2 lines│
│             | Last synced: ...   │
├─────────────────────────────────┤
│           [Connect Button]      │  Action Row (only disconnected/error)
└─────────────────────────────────┘
```

**Layout Details**:
- **Top Row**:
  - `flex-direction: row; justify-content: space-between; align-items: center`
  - Left: Status pill (connected, error, disconnected, or coming soon)
  - Right: "..." menu button (only when connected, 44x44 touch target)
  - `margin-bottom: 12px` for vertical rhythm

- **Main Row** (Pressable):
  - Icon: 40px circle, `flexShrink: 0`
  - Text block: `flex: 1; min-width: 0` for full remaining width
  - Description now uses max 2 lines with `numberOfLines={2}`
  - Text no longer squeezed on mobile (360px+)
  - Last synced shows only when connected

- **Action Row** (Pressable):
  - Only shown for `disconnected` or `error` status
  - Connected and coming-soon cards have no action row
  - `marginTop: auto` to align button to card bottom
  - Mobile: full width, min-height 44px
  - Desktop: auto width, right-aligned
  - Disconnect button: amber (`#FEF3C7` bg, `#FCD34D` border)
  - Connect button: white outline (`#FFFFFF` bg, `#E2E6DC` border)

### 3. **Updated StatusPill Component** ✅

Simplified to be **non-interactive** display-only:
- Removed all `Pressable` and button logic
- Removed `onMenuPress` and `isLoading` props
- Now just renders the pill with appropriate colors:
  - **Connected**: Green (#DCFCE7) with animated dot
  - **Error**: Amber (#FEF3C7) with alert icon → "Needs attention" text
  - **Disconnected**: Gray (#F3F4F6) → "Not connected" text
  - **Coming Soon**: Gray (#F3F4F6) → "Soon" text
- Added `isMenuContext` prop (unused for now, ready for future sheet context)

### 4. **Card Styling Updates**

| Property | Old | New | Reason |
|---|---|---|---|
| Root element | `Pressable` | `View` | Eliminate nested button error |
| `flex-direction` | `row` (all items horizontal) | `column` (stacked zones) | Support status at top |
| `minHeight` | 74px | Auto (flex: 1) | Cards now grow equally in grid |
| `gap` | 12px (between items) | 12px (between zones) | Consistent spacing |
| Card padding | 16px | 16px | Unchanged |
| Icon | None | `flexShrink: 0` | Prevent icon squashing |
| Text block | None | `minWidth: 0` | Full width text wrapping |
| Description `lineHeight` | 16px | 18px | Better readability on mobile |
| Description `fontSize` | 12px | 13px | Improved legibility |
| Coming soon opacity | 0.6 | 0.55 | More clearly dimmed |

### 5. **Responsive Behavior** ✅

**Mobile (<640px)**:
- 1 column layout
- Description wraps naturally (max 2 lines)
- Action button full width
- No horizontal scroll

**Desktop (≥768px)**:
- 2 column grid with equal heights
- Text doesn't wrap (ample space)
- Action button aligned right
- Menu button always visible for connected cards

**All widths (320px - 1920px)**:
- No horizontal scroll
- 44px minimum touch targets
- Proper accessibility labels

### 6. **Interaction Flow** ✅

**Disconnected Card**:
1. Tap main row → Opens sheet
2. Tap "Connect" button → Calls `onConnect()`
3. Status changes to connected

**Connected Card**:
1. Tap main row → Opens sheet
2. Tap "..." menu → Opens context menu (Disconnect / Sync / Permissions)
3. Tap menu option → Appropriate action

**Error Card**:
1. Tap main row → Opens sheet (reconnect interface)
2. Tap "Reconnect" button → Calls `onConnect()`
3. Status changes to connected

**Coming Soon Card**:
- Non-interactive (opacity 0.55)
- Cannot tap main row
- Cannot tap menu

### 7. **Profile Screen Integration Update** ✅

Updated card rendering to pass `onConnect` prop:
```typescript
<IntegrationCard
  integration={integration}
  onPress={() => selectIntegration(integration)}
  onMenuPress={() => setIntegrationMenuOpen(integration.id)}
  onConnect={
    integration.status === 'disconnected' ||
    integration.status === 'error'
      ? () => connect(integration.id)
      : undefined
  }
  isLoading={...}
/>
```

## Verification Checklist

✅ **No Console Errors**:
- Nested button warning eliminated
- All TypeScript types compile
- No prop type mismatches

✅ **Status Pill Position**:
- Clearly visible at top of card
- Left-aligned
- Menu button (when connected) on right
- Visible on all widths (320px - 1920px)

✅ **Description Readability**:
- Mobile (360px): Wraps nicely, full width
- Tablet (768px): Full space, 1-2 lines
- Desktop (1200px): Ample space
- Max 2 lines enforced with `numberOfLines={2}`

✅ **Button Nesting**:
- Root is plain `View` (not Pressable)
- Main row is Pressable (opens sheet)
- Menu button is sibling Pressable
- Action button is sibling Pressable
- No nested interactive elements

✅ **Responsive Layout**:
- 1 column mobile, 2 column desktop
- Equal heights in grid (flex: 1)
- Action button respects margin-top: auto
- No horizontal scroll at any width

✅ **All States Work**:
- Loading: Skeleton cards render
- Disconnected: Connect button shown
- Connected: Menu button shown, no action row
- Error: Reconnect button shown
- Coming Soon: Dimmed, non-interactive

✅ **Accessibility**:
- Card group label
- Main row button label
- Menu button label
- Action button labels
- Focus rings visible on web
- Loading states communicated

## Files Changed

1. **`src/components/molecules/IntegrationCard.tsx`** – Complete restructure to stacked zone layout
2. **`src/components/molecules/StatusPill.tsx`** – Simplified to non-interactive display-only component
3. **`src/app/profile.tsx`** – Added `onConnect` prop to IntegrationCard render
