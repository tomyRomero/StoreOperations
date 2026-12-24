let pressed: string | null = null;

// A ref for a button that an update replaces under whoever pressed it: a saved form starts again from what was saved,
// and Archive becomes Restore. The button of the same name that takes its place, at that very moment, gets the focus.
export const keepFocus = (name: string) => (button: HTMLButtonElement) => {
  if (pressed === name) button.focus({ preventScroll: true });
  return () => {
    if (document.activeElement !== button) return;
    pressed = name;
    setTimeout(() => (pressed = null));
  };
};
