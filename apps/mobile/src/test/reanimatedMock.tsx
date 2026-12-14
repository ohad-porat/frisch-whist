import { type ComponentType, useState } from "react";
import { View, type ViewProps } from "react-native";

/**
 * Reanimated for component tests (A-17): only what the app uses, with every
 * animation finished at once. Reanimated's own Jest support expects its
 * repository's setup; the app's tests check what the table shows and what a
 * tap does, not how it moves.
 */

/** Builders such as `FadeIn.duration(200).delay(70)`: every call chains. */
function builder(): unknown {
  const chain: object = new Proxy(() => chain, {
    get: () => () => chain,
    apply: () => chain,
  });
  return chain;
}

export const FadeIn = builder();
export const FadeInDown = builder();
export const FadeInUp = builder();
export const FadeOut = builder();
export const LinearTransition = builder();

export class Keyframe {
  duration(): this {
    return this;
  }
}

const identity = (value: number) => value;
export const Easing = {
  linear: identity,
  cubic: identity,
  out: () => identity,
  in: () => identity,
  inOut: () => identity,
  bezier: () => identity,
};

export interface SharedValue<T> {
  value: T;
  get(): T;
  set(value: T): void;
}

export function useSharedValue<T>(initial: T): SharedValue<T> {
  const [shared] = useState(() => {
    const value: SharedValue<T> = {
      value: initial,
      get: () => value.value,
      set: (next: T) => {
        value.value = next;
      },
    };
    return value;
  });
  return shared;
}

// Gesture Handler calls these even with Reanimated off for its gestures (as
// it is in tests); they only wire native events, which Jest has none of.
export const useEvent = (): undefined => undefined;
export const useHandler = () => ({ doDependenciesDiffer: false, context: {} });
export const useComposedEventHandler = (): undefined => undefined;
export const setGestureState = (): void => undefined;

/** Gesture Handler asks this when it reads gesture settings. */
export const isSharedValue = (value: unknown): boolean =>
  typeof value === "object" && value !== null && "get" in value && "set" in value;

export const withTiming = <T,>(target: T): T => target;
export const withDelay = <T,>(_delay: number, animation: T): T => animation;
export const useAnimatedStyle = <T,>(updater: () => T): T => updater();
export const useReducedMotion = (): boolean => false;

interface AnimatedViewProps extends ViewProps {
  readonly entering?: unknown;
  readonly exiting?: unknown;
  readonly layout?: unknown;
}

/** `Animated.View`: a plain view; layout animation props are dropped. */
function AnimatedView({
  entering: _entering,
  exiting: _exiting,
  layout: _layout,
  ...props
}: AnimatedViewProps) {
  return <View {...props} />;
}

/** Gesture Handler wraps its own components with this at import time. */
function createAnimatedComponent<P extends object>(Component: ComponentType<P>): ComponentType<P> {
  return Component;
}

const Animated = { View: AnimatedView, createAnimatedComponent };
export default Animated;
