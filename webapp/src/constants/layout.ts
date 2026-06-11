/** Height of the bottom navigation bar (px, excluding safe-area-inset-bottom) */
export const NAV_HEIGHT = 55;

/** Height of a fixed action button bar (px) */
export const BUTTON_BAR_HEIGHT = 80;

/** Total bottom padding needed so scrollable content clears both nav + button bar */
export const PAGE_BOTTOM_PADDING = NAV_HEIGHT + BUTTON_BAR_HEIGHT + 16; // 151px

/** CSS value for positioning a fixed bar just above the bottom nav */
export const ABOVE_NAV = `calc(${NAV_HEIGHT}px + env(safe-area-inset-bottom))`;
