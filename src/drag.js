// Moving a row of a list up or down: with the mouse at once, on a touch screen after holding it.
export const HOLD = 400; // ms
const EDGE = 18; // px from the edge of a list where it starts to scroll

const scrollerOf = (el) => {
  for (let e = el; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
  return null;
};

// `ignore` = what a drag cannot start on. onDrop() runs when the row is in another place.
export function attachDrag(item, ignore, onDrop, onCancel) {
  let start = null, dragging = false, y = 0, hold = null, timer = null, before = null;
  // The others move around the dragged row. It is never taken out of the page, which would end the touch.
  const place = () => {
    const middle = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
    while (item.nextElementSibling && middle(item.nextElementSibling) < y) item.before(item.nextElementSibling);
    while (item.previousElementSibling && middle(item.previousElementSibling) > y) item.after(item.previousElementSibling);
  };
  const begin = () => {
    dragging = true;
    before = [...item.parentElement.children];
    item.addClass("is-dragging");
    // A text that took the focus as the button went down is left: a drag is no edit (UX-15).
    const typing = item.ownerDocument.activeElement;
    if (typing !== item && item.contains(typing)) typing.blur();
    window.getSelection?.()?.removeAllRanges();
    try { item.setPointerCapture?.(start.id); } catch { /* the pointer is gone already */ }
    const scroller = scrollerOf(item.parentElement);
    timer = scroller && window.setInterval(() => {
      const r = scroller.getBoundingClientRect();
      const by = y < r.top + EDGE ? -3 : y > r.bottom - EDGE ? 3 : 0;
      if (by) { scroller.scrollTop += by; place(); }
    }, 16);
  };
  const end = (dropped) => {
    window.clearTimeout(hold);
    window.clearInterval(timer);
    start = null;
    if (!dragging) return;
    dragging = false;
    item.removeClass("is-dragging");
    // The click that ends a drag must not put the caret into the text.
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
    item.addEventListener("click", stop, true);
    window.setTimeout(() => item.removeEventListener("click", stop, true), 0);
    if (dropped && [...item.parentElement.children].some((el, i) => el !== before[i])) onDrop();
    else onCancel();
  };
  item.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || e.target.closest(ignore)) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    y = e.clientY;
    if (e.pointerType === "touch") hold = window.setTimeout(() => start && begin(), HOLD);
  });
  item.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = Math.abs(e.clientX - start.x), dy = Math.abs(e.clientY - start.y);
    if (!dragging) {
      if (e.pointerType === "touch") { if (dx > 8 || dy > 8) { window.clearTimeout(hold); start = null; } return; } // a scroll or a swipe
      if (dy < 6 || dy < dx) return;
      begin();
    }
    e.stopImmediatePropagation(); // not a swipe as well
    y = e.clientY;
    place();
  });
  item.addEventListener("pointerup", () => end(true));
  item.addEventListener("pointercancel", () => end(false));
  item.addEventListener("lostpointercapture", () => end(true)); // the button may have been released elsewhere
  item.addEventListener("touchmove", (e) => { if (dragging) e.preventDefault(); }, { passive: false });
  item.addEventListener("contextmenu", (e) => { if (dragging) e.preventDefault(); });
}
