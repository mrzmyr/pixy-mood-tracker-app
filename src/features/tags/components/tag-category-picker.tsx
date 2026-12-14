import { Platform, View } from "react-native";
import MenuList from "@/components/menu-list";
import MenuListItem from "@/components/menu-list-item";
import RadioMark from "@/components/radio-mark";
import useColors from "@/hooks/use-colors";
import useHaptics from "@/hooks/use-haptics";
import { t } from "@/lib/translation";
import { hasTagCategories } from "../tag-categories";
import { useTagsState } from "../tags-provider";
import type { TagCategory } from "../tags-provider";
import { Label } from "@/components/typography";
import { SPACE } from "@/constants/space";

const IS_ANDROID = Platform.OS === "android";

/**
 * Category choice in the tag forms: one radio row per category, in category
 * order, with the platform radio mark from {@link RadioMark}. Renders
 * nothing while General is the only category.
 */
const TagCategoryPicker = ({
  value,
  onChange,
}: {
  value: TagCategory["id"];
  onChange: (categoryId: TagCategory["id"]) => void;
}) => {
  const colors = useColors();
  const haptics = useHaptics();
  const { categories } = useTagsState();

  if (!hasTagCategories(categories)) {
    return null;
  }

  return (
    <View>
      <Label
        size={13}
        strong
        nativeID="tag-category-label"
        style={{
          color: colors.textSecondary,
          paddingBottom: 8,
          paddingLeft: IS_ANDROID ? 0 : SPACE.lg,
        }}
      >
        {t("tag_category")}
      </Label>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabelledBy="tag-category-label"
      >
        <MenuList>
          {categories.map((category) => {
            const checked = category.id === value;
            const select = () => {
              void haptics.selection();
              onChange(category.id);
            };
            const mark = <RadioMark selected={checked} onSelect={select} />;
            return (
              <MenuListItem
                key={category.id}
                testID={`tag-category-option-${category.id}`}
                title={category.title}
                checked={checked}
                onPress={select}
                // Material lists lead with the radio; iOS trails the mark.
                iconLeft={IS_ANDROID ? mark : null}
                iconRight={IS_ANDROID ? null : mark}
              />
            );
          })}
        </MenuList>
      </View>
    </View>
  );
};

export default TagCategoryPicker;
