import { LinearGradient } from "expo-linear-gradient";
import { Text, View } from "react-native";
import type { TextStyle, ViewStyle } from "react-native";
import { getAvatarUri, getInitials } from "@/features/people";
import { getPhotoFile } from "@/features/photos";
import type { LogPhoto } from "@/types";
import { FrameImage } from "../frame-image";
import { STORY_CARD_RADIUS, STORY_MAX_FONT_SCALE } from "../theme";
import {
  CARD_FOOTER,
  CARD_GAP,
  CARD_HEADER,
  CARD_PADDING,
  useCardEnv,
  useRadius,
} from "./env";

/** App icon on every card. */
const LOGO = require("../../../../../assets/images/icon.png");

type TextRole = "eyebrow" | "title" | "display" | "huge" | "label" | "body";

const ROLE: Record<TextRole, TextStyle> = {
  eyebrow: { fontSize: 12, lineHeight: 16, letterSpacing: 1 },
  title: { fontSize: 26, lineHeight: 32 },
  display: { fontSize: 44, lineHeight: 50 },
  huge: { fontSize: 112, lineHeight: 118 },
  label: { fontSize: 14, lineHeight: 18 },
  body: { fontSize: 16, lineHeight: 22 },
};

/** Text in the card style. Title, display, and huge use the display font. */
export const CardText = ({
  kind,
  tone = "text",
  children,
  numberOfLines,
  style,
}: {
  kind: TextRole;
  tone?: "text" | "muted" | "accent";
  children: React.ReactNode;
  numberOfLines?: number;
  style?: TextStyle;
}) => {
  const { look } = useCardEnv();
  const isDisplay = kind === "title" || kind === "display" || kind === "huge";
  const { isUpper, ...display } = look.display;
  return (
    <Text
      maxFontSizeMultiplier={STORY_MAX_FONT_SCALE}
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={numberOfLines !== undefined}
      minimumFontScale={0.6}
      style={[
        ROLE[kind],
        isDisplay ? display : look.body,
        kind === "eyebrow" && { textTransform: "uppercase", fontWeight: "600" },
        isDisplay && isUpper && { textTransform: "uppercase" },
        { color: look[tone] },
        style,
      ]}
    >
      {children}
    </Text>
  );
};

/** App icon and name at the bottom of every card. */
const Brand = () => {
  const { look } = useCardEnv();
  return (
    <View
      style={{
        height: CARD_FOOTER,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
      }}
    >
      <FrameImage
        source={LOGO}
        size={20}
        radius={5}
        background={look.surface}
      />
      <CardText kind="label" style={{ fontWeight: "600" }}>
        Pixy App
      </CardText>
    </View>
  );
};

/**
 * Card in the current style: eyebrow and title on top, `children` in the
 * body, the app at the bottom. A fixed 4:5 size, so every card and style
 * shares one frame.
 */
export const CardFrame = ({
  eyebrow,
  title,
  children,
  bodyStyle,
}: {
  eyebrow: string;
  title?: string;
  children: React.ReactNode;
  bodyStyle?: ViewStyle;
}) => {
  const { look, size } = useCardEnv();
  const [first, second, ...rest] = look.background;
  return (
    <View
      style={{
        width: size.width,
        height: size.height,
        borderRadius: STORY_CARD_RADIUS,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: look.border,
        backgroundColor: first,
        overflow: "hidden",
      }}
    >
      {second !== undefined && (
        <LinearGradient
          colors={[first, second, ...rest]}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />
      )}
      <View style={{ flex: 1, padding: CARD_PADDING, gap: CARD_GAP }}>
        <View style={{ height: CARD_HEADER, justifyContent: "flex-end" }}>
          <CardText kind="eyebrow" tone="muted" numberOfLines={1}>
            {eyebrow}
          </CardText>
          {title !== undefined && (
            <CardText kind="title" numberOfLines={1}>
              {title}
            </CardText>
          )}
        </View>
        <View
          style={[
            {
              flex: 1,
              justifyContent: "center",
              overflow: "hidden",
            },
            bodyStyle,
          ]}
        >
          {children}
        </View>
        <Brand />
      </View>
    </View>
  );
};

/** Photo of an entry in the card style. Holds a share capture until loaded. */
export const CardPhoto = ({
  photo,
  width,
  height = width,
  radius,
}: {
  photo: LogPhoto;
  width: number;
  height?: number;
  /** Default: the style's roundness. */
  radius?: number;
}) => {
  const { look } = useCardEnv();
  const toRadius = useRadius();
  return (
    <FrameImage
      uri={getPhotoFile(photo).uri}
      size={width}
      height={height}
      radius={radius ?? toRadius(Math.min(width, height) * 0.5)}
      background={look.surface}
    />
  );
};

/** Square in a mood color, or the empty surface. */
export const CardPixel = ({
  size,
  color,
  style,
}: {
  size: number;
  color?: string;
  style?: ViewStyle;
}) => {
  const { look } = useCardEnv();
  const toRadius = useRadius();
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: Math.max(2, toRadius(size)),
          borderCurve: "continuous",
          backgroundColor: color ?? look.surface,
        },
        style,
      ]}
    />
  );
};

/** Round avatar of a person, else initials. */
export const CardAvatar = ({
  personId,
  size,
}: {
  personId: string;
  size: number;
}) => {
  const { look, ctx } = useCardEnv();
  const person = ctx.people.get(personId);
  if (person?.avatar) {
    return (
      <FrameImage
        uri={getAvatarUri(person.avatar)}
        size={size}
        radius={size / 2}
        background={look.surface}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: look.surface,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        allowFontScaling={false}
        style={[
          look.body,
          {
            fontSize: Math.round(size * 0.36),
            fontWeight: "700",
            color: look.text,
          },
        ]}
      >
        {getInitials(person?.name ?? "")}
      </Text>
    </View>
  );
};

/** Pill on the surface: a tag, an emotion, or a person. */
export const CardChip = ({
  label,
  dot,
  scale = 1,
  trailing,
}: {
  label: string;
  /** Tag color. */
  dot?: string;
  /** Bigger for more days, in tag and emotion clouds. */
  scale?: number;
  trailing?: string;
}) => {
  const { look } = useCardEnv();
  const toRadius = useRadius();
  const height = Math.round(34 * scale);
  return (
    <View
      style={{
        height,
        paddingHorizontal: Math.round(12 * scale),
        borderRadius: Math.max(4, toRadius(height * 2)),
        backgroundColor: look.surface,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        maxWidth: "100%",
      }}
    >
      {dot !== undefined && (
        <View
          style={{
            width: 8 * scale,
            height: 8 * scale,
            borderRadius: 8 * scale,
            backgroundColor: dot,
          }}
        />
      )}
      <Text
        maxFontSizeMultiplier={STORY_MAX_FONT_SCALE}
        numberOfLines={1}
        style={[
          look.body,
          {
            fontSize: Math.round(15 * scale),
            fontWeight: "600",
            color: look.text,
            flexShrink: 1,
          },
        ]}
      >
        {label}
      </Text>
      {trailing !== undefined && (
        <Text
          maxFontSizeMultiplier={STORY_MAX_FONT_SCALE}
          style={[
            look.body,
            { fontSize: Math.round(13 * scale), color: look.muted },
          ]}
        >
          {trailing}
        </Text>
      )}
    </View>
  );
};

/** Horizontal bar from 0 to 1 on the surface track. */
export const CardBar = ({
  share,
  color,
  height = 12,
}: {
  share: number;
  color: string;
  height?: number;
}) => {
  const { look } = useCardEnv();
  const toRadius = useRadius();
  const radius = Math.max(2, toRadius(height * 2));
  return (
    <View
      style={{
        height,
        borderRadius: radius,
        backgroundColor: look.surface,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height,
          width: `${Math.max(0.04, Math.min(1, share)) * 100}%`,
          borderRadius: radius,
          backgroundColor: color,
        }}
      />
    </View>
  );
};

/** Row of a label left and a value right. */
export const CardRow = ({
  label,
  value,
  leading,
}: {
  label: string;
  value: string;
  leading?: React.ReactNode;
}) => (
  <View
    style={{
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    }}
  >
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        flexShrink: 1,
      }}
    >
      {leading}
      <CardText kind="body" numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </CardText>
    </View>
    <CardText kind="body" tone="muted">
      {value}
    </CardText>
  </View>
);
