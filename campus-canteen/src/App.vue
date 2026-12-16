<script>
export default {}
</script>

<style>
page {
  --accent-ink: #963522;
  --ease-ui: cubic-bezier(.23, 1, .32, 1);
  min-height: 100%;
  background: #f8f5ee;
  color: #25251f;
  font-family: -apple-system, BlinkMacSystemFont, "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif;
  font-size: 14px;
  line-height: 1.5;
}
view, text, button, input, textarea, image {
  box-sizing: border-box;
}
button {
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: inherit;
}
button::after { border: none; }
button[disabled] { opacity: .48; }
/* #ifdef H5 */
html, body, uni-app, uni-page, uni-page-wrapper, uni-page-body {
  scrollbar-width: none;
}
html::-webkit-scrollbar:vertical, body::-webkit-scrollbar:vertical,
uni-app::-webkit-scrollbar:vertical, uni-page::-webkit-scrollbar:vertical,
uni-page-wrapper::-webkit-scrollbar:vertical, uni-page-body::-webkit-scrollbar:vertical {
  width: 0;
}
html::view-transition-old(root), html::view-transition-new(root) {
  animation: none;
  mix-blend-mode: normal;
}
html::view-transition { pointer-events: none; }
html:has(.profile-overlay, .detail-overlay) { overflow: hidden; }
html:has(.entry-page[data-mode="dark"], .home[data-mode="dark"], .detail-page[data-mode="dark"]) { color-scheme: dark; }
uni-view, uni-text, uni-button, uni-input, uni-textarea, uni-image {
  box-sizing: border-box;
}
uni-button[class] {
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: inherit;
}
uni-button[class]::after { border: none; }
uni-button[class][disabled] { opacity: .48; }
uni-button[tabindex]:focus-visible {
  outline: 2px solid var(--accent-ink);
  outline-offset: 2px;
}
/* #endif */
.food-sage { --food-bg: var(--food-sage); }
.food-sky { --food-bg: var(--food-sky); }
.food-gold { --food-bg: var(--food-gold); }
.food-coral { --food-bg: var(--food-coral); }
.brand-icon { position: relative; width: 35px; height: 35px; border-radius: 12px 12px 12px 5px; background: var(--accent-ink); color: var(--surface); }
.brand-bowl { position: absolute; top: 17px; left: 7px; width: 21px; height: 9px; border-radius: 2px 2px 13px 13px; background: currentColor; }
.brand-bowl::before, .brand-bowl::after { position: absolute; content: ''; background: currentColor; }
.brand-bowl::before { width: 2px; height: 7px; top: -10px; left: 10px; border-radius: 2px; transform: skew(-20deg); box-shadow: -5px 2px currentColor, 5px 1px currentColor; }
.brand-bowl::after { width: 9px; height: 2px; bottom: -2px; left: 6px; border-radius: 2px; }
.press-feedback { transition: transform 130ms var(--ease-ui); }
.home[data-mode="dark"], .detail-page[data-mode="dark"] { --ripple-color: #000; }
.press-feedback:active { transform: scale(.97); }
.photo-placeholder.photo-placeholder {
  display: grid;
  place-items: center;
  background: var(--image-bg);
  color: var(--muted);
  font-size: 11px;
  font-weight: 600;
}
@media (prefers-reduced-motion: reduce) {
  .press-feedback { transition: none; }
  .press-feedback:active { transform: none; }
}
button:focus-visible, input:focus-visible, textarea:focus-visible {
  outline: 2px solid var(--accent-ink);
  outline-offset: 2px;
}
.page-shell {
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 20px 42px;
}
@media (min-width: 700px) {
  .page-shell { padding: 0 28px 54px; }
}
@media (max-width: 365px) {
  .page-shell { padding-right: 14px; padding-left: 14px; }
}
</style>
