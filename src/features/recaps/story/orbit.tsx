import { use, useEffect, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  withDelay,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { DURATION, getEasing } from "@/constants/motion";
import { ProfileAvatar, useProfile } from "@/features/profile";
import { t } from "@/lib/translation";
import { RingedAvatar } from "../components/ringed-avatar";
import { StoryHoldContext } from "./hold-context";
import { OrbitPersonMonth } from "./orbit-person";
import { SlideCard, SlideHeader, StoryText } from "./parts";
import {
  getStoryTheme,
  STORY_CARD_PADDING,
  STORY_PALETTE,
  STORY_SCREEN_PADDING,
  titleRevealEnd,
} from "./theme";
import type { StoryTheme } from "./theme";
import type { OrbitSlide } from "./types";
import { firstName, ORBIT_SIZE, placePlanets } from "./orbit-layout";
import type { Planet } from "./orbit-layout";
import type { SlideContext } from "./slides";

/** Space between avatar and name, in points. */
const NAME_GAP = 4;
/** Extra width a name may use beyond its planet, in points. */
const NAME_OVERHANG = 24;

/** One full turn of the system, in milliseconds: about 40° per slide. */
const TURN_MS = 60_000;
/** Extra turn the system eases out of when the slide opens, radians (30°). */
const SETTLE = Math.PI / 6;
/** Rings and the user's avatar fade in this long, after the title. */
const RINGS_MS = 600;
/** Time to ease out of `SETTLE`, in milliseconds. */
const SETTLE_MS = 2500;
/** One bob up and down, in milliseconds. */
const FLOAT_MS = 6000;
/** Bob height, in points. */
const FLOAT = 3;

/**
 * `turn` runs 0 to 1 once per `TURN_MS`, forever: a slow, steady spin.
 * `settle` eases from 1 to 0 after `delay`, so the people swing in
 * and slows into the spin. `float` runs 0 to 1 per bob. All hold still
 * with reduce motion on.
 */
const useOrbitMotion = (delay: number) => {
  const isReduced = useReducedMotion();
  const turn = useSharedValue(0);
  const settle = useSharedValue(isReduced ? 0 : 1);
  const float = useSharedValue(0);
  useEffect(() => {
    if (isReduced) {
      settle.set(0);
      return;
    }
    const forever = (duration: number) =>
      withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1);
    turn.set(forever(TURN_MS));
    float.set(forever(FLOAT_MS));
    settle.set(
      withDelay(
        delay,
        withTiming(0, { duration: SETTLE_MS, easing: Easing.out(Easing.cubic) })
      )
    );
  }, [isReduced, turn, settle, float, delay]);
  return { turn, settle, float };
};

interface Motion {
  turn: SharedValue<number>;
  settle: SharedValue<number>;
  float: SharedValue<number>;
}

/** Where `planet` is now, from the middle of the orbit, in points. */
const planetOffset = (planet: Planet, index: number, motion: Motion) => {
  "worklet";
  const angle =
    planet.angle +
    motion.turn.get() * 2 * Math.PI -
    motion.settle.get() * SETTLE;
  const bob = Math.sin(motion.float.get() * 2 * Math.PI + index) * FLOAT;
  return {
    x: Math.cos(angle) * planet.radius,
    y: Math.sin(angle) * planet.radius + bob,
  };
};

/** Grow and shrink of a person's month. Easing loads only on use. */
const monthTiming = () => ({
  duration: DURATION.base,
  easing: getEasing("move"),
});

/** Person whose month is open, with the index that sets their bob. */
interface Focus {
  planet: Planet;
  index: number;
}

/**
 * One person on their orbit. The whole system turns as one, so planets
 * keep their spacing; each bobs on its own beat. Avatars stay upright.
 */
const PlanetView = ({
  planet,
  index,
  center,
  motion,
  theme,
  delay,
  onPress,
}: {
  planet: Planet;
  index: number;
  center: number;
  motion: Motion;
  theme: StoryTheme;
  /** When people start to swing in, in milliseconds. */
  delay: number;
  onPress: () => void;
}) => {
  const style = useAnimatedStyle(() => {
    const { x, y } = planetOffset(planet, index, motion);
    return { transform: [{ translateX: x }, { translateY: y }] };
  });
  const width = planet.size + NAME_OVERHANG * 2;
  return (
    <Animated.View
      entering={FadeIn.delay(delay + index * 90).duration(500)}
      style={{
        position: "absolute",
        left: center - width / 2,
        top: center - planet.size / 2,
        width,
      }}
    >
      <Animated.View style={[{ alignItems: "center" }, style]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${planet.person.name}, ${t("recaps_story_people_days", { count: planet.days })}`}
          hitSlop={8}
          onPress={onPress}
          testID={`recap-story-orbit-${planet.person.id}`}
        >
          <RingedAvatar person={planet.person} size={planet.size} />
        </Pressable>
        <View style={{ position: "absolute", top: planet.size + NAME_GAP }}>
          <StoryText
            kind="label"
            theme={theme}
            tone="muted"
            numberOfLines={1}
            style={{ maxWidth: width, textAlign: "center" }}
          >
            {firstName(planet.person.name)}
          </StoryText>
        </View>
      </Animated.View>
    </Animated.View>
  );
};

/** Faint ring per orbit, so the system reads as one. */
const OrbitRings = ({
  planets,
  width,
  theme,
}: {
  planets: Planet[];
  width: number;
  theme: StoryTheme;
}) => {
  const radii = [
    ...new Set(planets.map((planet) => Math.round(planet.radius))),
  ];
  return (
    <Svg width={width} height={width} style={{ position: "absolute" }}>
      {radii.map((radius) => (
        <Circle
          key={radius}
          cx={width / 2}
          cy={width / 2}
          r={radius}
          stroke={STORY_PALETTE[theme].text}
          strokeOpacity={0.1}
          strokeWidth={1}
          fill="none"
        />
      ))}
    </Svg>
  );
};

/**
 * The user's avatar in the middle, the month's people around like planets.
 * Closer and bigger: more days connected. Says nothing about how the days
 * felt. A tap on a person grows their days in the month out of them and
 * holds the story. The next tap anywhere shrinks the month back into the
 * person, wherever their orbit took them meanwhile.
 */
export const Orbit = ({
  slide,
  ctx,
}: {
  slide: OrbitSlide;
  ctx: SlideContext;
}) => {
  const { width: screen } = useWindowDimensions();
  const profile = useProfile();
  const hold = use(StoryHoldContext);
  const isReduced = useReducedMotion();
  const [focus, setFocus] = useState<Focus | null>(null);
  const title = t("recaps_story_orbit_title");
  // Title first, then you and the rings, then people swing in.
  const ringsAt = titleRevealEnd(title);
  const peopleAt = ringsAt + RINGS_MS;
  const motion = useOrbitMotion(peopleAt);
  const theme = getStoryTheme(ctx.isDark);
  const width = screen - 2 * STORY_SCREEN_PADDING;
  const planets = placePlanets(slide, ctx.people, width);
  const self = Math.round(width * ORBIT_SIZE.self);

  // 0 shows the orbit, 1 the month. `origin` is where the month grows from
  // and shrinks back to: the person's spot and their size against the month.
  const open = useSharedValue(0);
  const origin = useSharedValue({ x: 0, y: 0, scale: 1 });
  const moveTo = (target: Focus) => {
    origin.set(
      isReduced
        ? { x: 0, y: 0, scale: 1 }
        : {
            ...planetOffset(target.planet, target.index, motion),
            scale: target.planet.size / width,
          }
    );
  };
  const close = (target: Focus) => {
    hold(null);
    moveTo(target);
    open.set(
      withTiming(0, monthTiming(), (finished) => {
        if (finished) {
          scheduleOnRN(setFocus, null);
        }
      })
    );
  };
  const show = (target: Focus) => {
    setFocus(target);
    hold(() => close(target));
    moveTo(target);
    open.set(withTiming(1, monthTiming()));
  };
  const monthStyle = useAnimatedStyle(() => {
    const progress = open.get();
    const { x, y, scale } = origin.get();
    return {
      opacity: progress,
      transform: [
        { translateX: x * (1 - progress) },
        { translateY: y * (1 - progress) },
        { scale: scale + (1 - scale) * progress },
      ],
    };
  });
  const orbitStyle = useAnimatedStyle(() => ({ opacity: 1 - open.get() }));
  return (
    <>
      <SlideHeader theme={theme} title={title} />
      <SlideCard>
        {/* Stays mounted under the month, so the spin keeps its place. */}
        <Animated.View
          style={[{ width, height: width }, orbitStyle]}
          pointerEvents={focus ? "none" : "box-none"}
          importantForAccessibility={focus ? "no-hide-descendants" : "auto"}
          accessibilityElementsHidden={focus !== null}
        >
          <Animated.View
            entering={FadeIn.delay(ringsAt).duration(RINGS_MS)}
            style={StyleSheet.absoluteFill}
          >
            <OrbitRings planets={planets} width={width} theme={theme} />
          </Animated.View>
          <Animated.View
            entering={FadeIn.delay(ringsAt).duration(RINGS_MS)}
            style={{
              position: "absolute",
              left: (width - self) / 2,
              top: (width - self) / 2,
            }}
          >
            <ProfileAvatar
              size={self}
              photoUri={profile.photoUri}
              initials={profile.initials}
            />
          </Animated.View>
          {planets.map((planet, index) => (
            <PlanetView
              key={planet.person.id}
              planet={planet}
              index={index}
              center={width / 2}
              motion={motion}
              theme={theme}
              delay={peopleAt}
              onPress={() => show({ planet, index })}
            />
          ))}
        </Animated.View>
        {focus && (
          <Animated.View
            style={[
              {
                position: "absolute",
                left: STORY_CARD_PADDING,
                top: STORY_CARD_PADDING,
              },
              monthStyle,
            ]}
          >
            <OrbitPersonMonth
              person={focus.planet.person}
              days={focus.planet.days}
              width={width}
              ctx={ctx}
              onClose={() => close(focus)}
            />
          </Animated.View>
        )}
      </SlideCard>
    </>
  );
};
