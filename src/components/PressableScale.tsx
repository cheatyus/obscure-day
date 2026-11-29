import React from 'react';
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  scaleDown?: number;
  dimOnDisabled?: boolean;
  children: React.ReactNode;
}

export function PressableScale({
  style,
  containerStyle,
  scaleDown = 0.97,
  dimOnDisabled = true,
  disabled,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);
  const reduced = useReducedMotion();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  const flat = StyleSheet.flatten(style) ?? {};
  const outerLayoutStyle: ViewStyle = {
    ...(flat.flex !== undefined ? { flex: flat.flex } : null),
    ...(flat.flexGrow !== undefined ? { flexGrow: flat.flexGrow } : null),
    ...(flat.flexShrink !== undefined ? { flexShrink: flat.flexShrink } : null),
    ...(flat.flexBasis !== undefined ? { flexBasis: flat.flexBasis } : null),
    ...(flat.width !== undefined ? { width: flat.width } : null),
    ...(flat.alignSelf !== undefined ? { alignSelf: flat.alignSelf } : null),
  };

  return (
    <Pressable
      disabled={disabled}
      hitSlop={8}
      pressRetentionOffset={16}
      style={[outerLayoutStyle, containerStyle]}
      onPressIn={(e) => {
        if (!disabled && !reduced) {
          scale.set(withTiming(scaleDown, { duration: 110, easing: EASE_OUT }));
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduced) {
          scale.set(withTiming(1, { duration: 140, easing: EASE_OUT }));
        }
        onPressOut?.(e);
      }}
      {...rest}>
      <Animated.View
        style={[
          animatedStyle,
          disabled && dimOnDisabled ? styles.disabled : null,
          style,
        ]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  disabled: {
    opacity: 0.5,
  },
});
