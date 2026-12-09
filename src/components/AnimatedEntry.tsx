/**
 * AnimatedEntry — fade + slide-up entrance.
 *
 * Uses `useRef` so the animation only fires once per mount, not on every
 * re-render. The old implementation called setValue(0) inside useEffect which
 * reset the animation on every dependency change, causing the "pop-in" after
 * the screen transition finished. Now the values are initialised at 0 and the
 * animation runs exactly once after mount.
 */
import React, { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, ViewStyle } from 'react-native';

interface AnimatedEntryProps {
  children: ReactNode;
  delay?: number;
  style?: ViewStyle;
  className?: string;
}

const AnimatedEntry: React.FC<AnimatedEntryProps> = ({
  children,
  delay = 0,
  style,
  className,
}) => {
  const opacity   = useRef(new Animated.Value(0)).current;
  const translate = useRef(new Animated.Value(0)).current;
  const ran       = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 280,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translate, {
        toValue: 1,
        duration: 320,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View
      className={className}
      style={[
        style,
        {
          opacity,
          transform: [
            {
              translateY: translate.interpolate({
                inputRange: [0, 1],
                outputRange: [12, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

export default AnimatedEntry;
