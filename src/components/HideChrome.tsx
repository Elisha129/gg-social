/**
 * Full-screen moments: render <HideChrome /> anywhere on a page (or in a route layout) to hide
 * the header and the dock. Works through CSS (html:has([data-fullscreen]) [data-chrome]),
 * so it is server-rendered with no flash. Overlays can instead put `data-fullscreen` on their root.
 */
export function HideChrome() {
  return <span data-fullscreen hidden />;
}
