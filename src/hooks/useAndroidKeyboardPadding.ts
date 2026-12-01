import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, type LayoutChangeEvent, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Computes exact bottom padding on Android when `edgeToEdgeEnabled=true` prevents
 * `windowSoftInputMode="adjustResize"` from shrinking the window automatically,
 * while avoiding double-padding on older Android versions where resize still occurs.
 */
export function useAndroidKeyboardPadding(tabBarHeight = 0) {
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [imeHeight, setImeHeight] = useState(0);
  const [layoutHeight, setLayoutHeight] = useState(0);
  const closedFullHeightRef = useRef(0);
  const keyboardVisibleRef = useRef(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardVisibleRef.current = true;
      setKeyboardVisible(true);
      setImeHeight(event.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      keyboardVisibleRef.current = false;
      setKeyboardVisible(false);
      setImeHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const onContainerLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (Platform.OS !== 'android') return;
      const height = event.nativeEvent.layout.height;
      setLayoutHeight(height);
      if (!keyboardVisible && !keyboardVisibleRef.current && height > 0) {
        closedFullHeightRef.current = height + tabBarHeight;
      }
    },
    [keyboardVisible, tabBarHeight],
  );

  if (Platform.OS !== 'android' || !keyboardVisible || imeHeight <= 0) {
    return { androidBottomPadding: 0, onContainerLayout, keyboardVisible };
  }

  const rawImeTotal = imeHeight + insets.bottom;
  const closedFull = closedFullHeightRef.current;
  const systemShrunk =
    closedFull > 0 && layoutHeight > 0 ? Math.max(0, closedFull - layoutHeight) : 0;
  const androidBottomPadding = Math.max(0, rawImeTotal - systemShrunk);

  return { androidBottomPadding, onContainerLayout, keyboardVisible };
}
