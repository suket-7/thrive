import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Keyboard, Platform, StatusBar, TextInput, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, type StyleProp, type ViewStyle } from "react-native";

/** Room left between the box being typed in and the keyboard. */
const GAP = 24;
/** Android measures screens from below the status bar but reports the keyboard from the very top. Pop-ups
 * (modals) already measure from the top. */
const TOP = Platform.OS === "android" ? StatusBar.currentHeight ?? 0 : 0;

/**
 * Keeps its contents above the keyboard, on Android as well as iPhone. It measures how much of itself the
 * keyboard covers and pads by exactly that, so headers and tab bars need no offsets, and nothing moves twice on
 * a phone that already shrinks the window. `onCovered` is told where the keyboard starts.
 */
export function KeyboardSpace({ children, style, onCovered, inModal }: { children: ReactNode; style?: StyleProp<ViewStyle>; onCovered?: (keyboardTop: number) => void; inModal?: boolean }) {
  const above = inModal ? 0 : TOP;
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const [pad, setPad] = useState(0);
  const top = useRef<number | null>(null);

  const fit = useCallback((keyboardTop: number) => {
    box.current?.measureInWindow((_x: number, y: number, _w: number, height: number) => {
      setPad(Math.max(0, above + y + height - keyboardTop));
      // Once the padding is on screen, the focused box can be scrolled into the space that's left.
      setTimeout(() => onCovered?.(keyboardTop), 80);
    });
  }, [onCovered, above]);

  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", (e) => { top.current = e.endCoordinates.screenY; fit(top.current); });
    const hidden = Keyboard.addListener("keyboardDidHide", () => { top.current = null; setPad(0); });
    return () => { shown.remove(); hidden.remove(); };
  }, [fit]);

  return (
    // onFocus also fires when moving to another box while the keyboard is already up.
    <View ref={box} collapsable={false} style={[style, { paddingBottom: pad }]}
      // Some screens are also shrunk by Android itself, after the keyboard appears: measure again so they move only once.
      onLayout={() => { if (top.current != null) fit(top.current); }}
      onFocus={() => { if (top.current != null) setTimeout(() => onCovered?.(top.current!), 80); }}>
      {children}
    </View>
  );
}

/** For a ScrollView inside KeyboardSpace: scrolls the focused box up if the keyboard is over it. */
export function useRevealInput(scroll: RefObject<ScrollViewInstance | null>, inModal = false) {
  const above = inModal ? 0 : TOP;
  const offset = useRef(0);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => { offset.current = e.nativeEvent.contentOffset.y; }, []);
  const reveal = useCallback((keyboardTop: number) => {
    TextInput.State.currentlyFocusedInput()?.measureInWindow((_x, y, _w, height) => {
      const hidden = above + y + height + GAP - keyboardTop;
      if (hidden > 0) scroll.current?.scrollTo({ y: offset.current + hidden, animated: true });
    });
  }, [scroll, above]);
  return { onScroll, reveal };
}
