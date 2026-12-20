// Observe the active player only. YouTube changes video without recreating the document.
let player;
const adState = ".ad-showing, .ad-interrupting";
const skipButtons = [
  "button.ytp-skip-ad-button", "button.ytp-ad-skip-button-modern",
  "button.ytp-ad-skip-button", ".ytp-ad-skip-button-container button"
].join(",");
let clicked;
function trySkip() {
  if (!player?.isConnected || !player.matches(adState)) {
    clicked = undefined;
    return;
  }
  for (const button of player.querySelectorAll(skipButtons)) {
    if (button.disabled || button.getAttribute("aria-disabled") === "true" ||
        !button.checkVisibility({visibilityProperty:true, opacityProperty:true}) ||
        !button.getClientRects().length) continue;
    if (clicked !== button) {
      clicked = button;
      button.click();
    }
    return;
  }
  clicked = undefined;
}
const state = new MutationObserver(trySkip);
function bind() {
  const next = document.getElementById("movie_player");
  if (next !== player) {
    state.disconnect();
    clicked = undefined;
    player = next;
    if (player) state.observe(player, {attributes:true, attributeFilter:["class"]});
  }
  trySkip();
}
document.addEventListener("yt-navigate-finish", bind);
document.addEventListener("yt-player-updated", bind);
document.addEventListener("playing", bind, true);
document.addEventListener("timeupdate", event => {
  if (player?.contains(event.target) && player.matches(adState)) trySkip();
}, true);
bind();
