// On phones the sidebar is a bottom sheet over the map, as in Apple Maps. It
// rests at three heights: just the search ("peek"), half the screen, or nearly
// all of it. Drag the grabber or the header, flick, or tap the grabber to step.
// On wider screens it is the iPad's sidebar and none of this applies.
import type { Playground } from './types';

export type Detent = 'peek' | 'half' | 'full';

const PHONE = '(max-width: 760px)';

// The iPad keeps the middle of the map clear of the floating sidebar.
const SIDEBAR_PADDING = { left: 352, top: 24, right: 0, bottom: 64 };

// The strip of map always left above the sheet: the request bar and the
// Mapbox logo and attribution, which must stay visible.
const MAP_STRIP = 96;
const PEEK = 154;
const HALF = 0.48;
// The request bar and basemap switch cover the top of the map.
const MAP_TOP = 64;
// Room under a chosen place for its marker, above the sheet.
const PLACE_GAP = 36;

// Movement before a press on the header becomes a drag, so its buttons still work.
const SLOP = 6;
// How far a flick carries the sheet, in seconds of its release speed.
const FLICK_SECONDS = 0.18;
const STEP: Record<Detent, Detent> = { peek: 'half', half: 'full', full: 'peek' };

export function setUpSheet(playground: Playground) {
  const { map, one } = playground;
  const phone = matchMedia(PHONE);
  const panel = one<HTMLElement>('.panel');
  const root = panel.parentElement!;
  let detent: Detent = 'half';

  function heights(): Record<Detent, number> {
    const screen = root.clientHeight;

    return { peek: PEEK, half: Math.round(screen * HALF), full: screen - MAP_STRIP };
  }

  function setOffset(offset: number) {
    const full = heights().full;

    panel.style.transform = `translateY(${offset}px)`;
    root.style.setProperty('--sheet-visible', `${full - offset}px`);
  }

  // The map centres places in the part the sheet leaves uncovered.
  function padMap(visible: number) {
    map.setPadding({ top: MAP_TOP, left: 0, right: 0, bottom: Math.min(visible, root.clientHeight * HALF) });
  }

  function show(next: Detent) {
    if (!phone.matches) return;

    detent = next;
    const all = heights();
    panel.dataset.detent = next;
    setOffset(all.full - all[next]);
    padMap(all[next]);
  }

  function layOut() {
    if (phone.matches) {
      show(detent);
      return;
    }

    delete panel.dataset.detent;
    panel.style.removeProperty('transform');
    root.style.removeProperty('--sheet-visible');
    map.setPadding(SIDEBAR_PADDING);
  }

  // The detent nearest where a flick would carry the sheet.
  function settle(offset: number, velocity: number) {
    const all = heights();
    const landing = offset + velocity * FLICK_SECONDS;
    const nearest = (Object.keys(all) as Detent[]).reduce((best, each) =>
      Math.abs(all.full - all[each] - landing) < Math.abs(all.full - all[best] - landing) ? each : best,
    );

    show(nearest);
  }

  function startDrag(down: PointerEvent) {
    if (!phone.matches || down.button !== 0 || !down.isPrimary) return;

    const all = heights();
    const start = all.full - all[detent];
    let dragging = false;
    let last = { y: down.clientY, t: down.timeStamp };
    let velocity = 0;

    const move = (event: PointerEvent) => {
      const moved = event.clientY - down.clientY;

      if (!dragging && Math.abs(moved) < SLOP) return;
      if (!dragging) {
        dragging = true;
        panel.dataset.dragging = '';
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      }

      const elapsed = Math.max(event.timeStamp - last.t, 1);
      velocity = ((event.clientY - last.y) / elapsed) * 1000;
      last = { y: event.clientY, t: event.timeStamp };
      setOffset(Math.min(Math.max(start + moved, 0), all.full - all.peek));
    };

    const end = (event: PointerEvent) => {
      const target = event.currentTarget as HTMLElement;
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', end);
      target.removeEventListener('pointercancel', end);

      if (!dragging) return;

      delete panel.dataset.dragging;
      const moved = event.clientY - down.clientY;
      settle(Math.min(Math.max(start + moved, 0), all.full - all.peek), velocity);

      // A drag that ends on a button isn't a press of it. The click, if any,
      // comes before the next task.
      const swallow = (click: Event) => click.stopPropagation();
      target.addEventListener('click', swallow, { capture: true });
      setTimeout(() => target.removeEventListener('click', swallow, { capture: true }));
    };

    const target = down.currentTarget as HTMLElement;
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
  }

  for (const handle of playground.all<HTMLElement>('[data-sheet-drag]')) {
    handle.addEventListener('pointerdown', startDrag);
  }

  one('[data-sheet-grabber]').addEventListener('click', () => show(STEP[detent]));

  function openForField(event: FocusEvent) {
    if ((event.target as HTMLElement).matches('input, textarea, select')) show('full');
  }

  panel.addEventListener('focusin', openForField);

  // How far below the middle of the uncovered map a chosen place should sit,
  // so the card that opens above it has room. None on wider screens.
  function placeOffset(): [number, number] {
    if (!phone.matches) return [0, 0];

    const all = heights();
    const visible = Math.min(all[detent], root.clientHeight * HALF);
    const middle = (MAP_TOP + root.clientHeight - visible) / 2;

    return [0, Math.max(root.clientHeight - visible - PLACE_GAP - middle, 0)];
  }

  phone.addEventListener('change', layOut);
  new ResizeObserver(layOut).observe(root);
  layOut();

  return { show, placeOffset };
}

export type Sheet = ReturnType<typeof setUpSheet>;
