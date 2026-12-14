import { RNHostView } from "@expo/ui";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import {
  SettingsForm,
  SettingsRow,
  SettingsSection,
  SettingsSwitch,
} from "@/components/settings-form";
import {
  CreateTagAction,
  TagCategoryList,
  TagLimitNotice,
  TagList,
  hasTagCategories,
  useCanCreateTag,
  useTagsState,
} from "@/features/tags";
import { SFIcon } from "@/components/sf-icon";
import { ScrollEdge } from "@/components/scroll-edge";
import { TagCategories } from "@/features/tags/routes";
import type { Tag, TagListSection } from "@/features/tags";
import useColors from "@/hooks/use-colors";

import MenuList from "@/components/menu-list";
import MenuListItem from "@/components/menu-list-item";
import { t } from "@/lib/translation";
import sortBy from "lodash/sortBy";
import Archive from "lucide-react-native/icons/archive";
import Folder from "lucide-react-native/icons/folder";
import { Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StepSwitch } from "../../components/step-switch";
import { useStepEnabled } from "../../use-step-enabled";

const IS_IOS = Platform.OS === "ios";

const TagScrollView = IS_IOS ? View : ScrollView;

/** iOS: native "Track Tags" row, like the Check-in list. */
const TrackTagsSwitch = () => {
  const { enabled, setEnabled } = useStepEnabled("tags");
  return (
    <SettingsSwitch
      label={t("step_track_tags")}
      value={enabled}
      onValueChange={setEnabled}
      testID="step-tags-enabled"
    />
  );
};

/**
 * Active tags grouped by category, with a native header search bar. Own
 * component so the query resets when the tags step turns off.
 *
 * iOS: the search bar hides until the list is pulled down, and Create Tag
 * is a plus button in the bar. Android and web keep the bottom button.
 */
const SearchableTagList = () => {
  const router = useRouter();
  const colors = useColors();
  const { tags, categories } = useTagsState();
  const [query, setQuery] = useState("");
  const canCreate = useCanCreateTag(tags);
  const showsCategories = hasTagCategories(categories);

  const sections: TagListSection[] = [
    {
      key: "step",
      children: <TrackTagsSwitch />,
      footer: canCreate ? undefined : (
        <RNHostView matchContents={{ vertical: true }}>
          <View collapsable={false}>
            <TagLimitNotice tags={tags} />
          </View>
        </RNHostView>
      ),
    },
    {
      key: "links",
      children: (
        <>
          {showsCategories && (
            <SettingsRow
              testID="tag-categories-link"
              title={t("tag_categories")}
              kind="navigation"
              icon={
                <SFIcon
                  name="folder"
                  color={colors.text}
                  fallback={<Folder size={20} color={colors.text} />}
                />
              }
              onPress={() => router.push("/settings/steps/tags/categories")}
            />
          )}
          <SettingsRow
            title={t("archive_tag")}
            kind="navigation"
            icon={
              <SFIcon
                name="archivebox"
                color={colors.text}
                fallback={<Archive size={20} color={colors.text} />}
              />
            }
            onPress={() => router.push("/settings/steps/tags/archive")}
          />
        </>
      ),
    },
  ];

  return (
    <>
      <ScrollEdge style={{ flex: 1 }}>
        <TagCategoryList
          query={query}
          hasBottomBar={!IS_IOS}
          sections={IS_IOS ? sections : undefined}
          header={
            <>
              <StepSwitch step="tags" />
              <View
                style={{
                  marginTop: 16,
                  marginHorizontal: 16,
                }}
              >
                <MenuList>
                  {showsCategories && (
                    <MenuListItem
                      testID="tag-categories-link"
                      title={t("tag_categories")}
                      iconLeft={
                        <SFIcon
                          name="folder"
                          color={colors.text}
                          fallback={<Folder size={20} color={colors.text} />}
                        />
                      }
                      isLink
                      onPress={() => {
                        router.push("/settings/steps/tags/categories");
                      }}
                    />
                  )}
                  <MenuListItem
                    title={t("archive_tag")}
                    iconLeft={
                      <SFIcon
                        name="archivebox"
                        color={colors.text}
                        fallback={<Archive size={20} color={colors.text} />}
                      />
                    }
                    isLink
                    onPress={() => {
                      router.push("/settings/steps/tags/archive");
                    }}
                  />
                </MenuList>
              </View>
            </>
          }
        />
      </ScrollEdge>
      {/* Header items after the list: iOS tracks the first subview for the
          search bar, so the list must come first. */}
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: t("log_tags_search"),
            autoCapitalize: "none",
            // Hidden until the list is pulled down, like iOS Settings.
            hideWhenScrolling: true,
            // Filters in place; results stay tappable while typing.
            obscureBackground: false,
            placement: "stacked",
            tintColor: colors.tint,
            textColor: colors.text,
            hintTextColor: colors.textSecondary,
            headerIconColor: colors.text,
            onChangeText: (event) => setQuery(event.nativeEvent.text),
            onCancelButtonPress: () => setQuery(""),
            onClose: () => setQuery(""),
          },
        }}
      />
      {IS_IOS ? (
        // Title doubles as label: expo-router drops `accessibilityLabel` on
        // iOS bar items. With an icon, iOS shows only the icon.
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button
            icon="plus"
            accessibilityLabel={t("create_tag")}
            variant="prominent"
            tintColor={colors.primaryButtonBackground}
            disabled={!canCreate}
            onPress={() => router.push("/tags/create")}
          >
            {t("create_tag")}
          </Stack.Toolbar.Button>
        </Stack.Toolbar>
      ) : (
        <CreateTagAction tags={tags} />
      )}
    </>
  );
};

/**
 * Settings > Check-in > Tags: the step switch, links to categories and
 * archived tags, then active tags grouped by category while the step is on.
 * Archived tags still count toward `MAX_TAGS`; the bottom bar shows a notice
 * instead of the create button at the cap.
 */
export const SettingsTags = () => {
  const colors = useColors();
  const { enabled } = useStepEnabled("tags");

  // No wrapper view: the list must be the screen's first child, else iOS
  // does not collapse the search bar on scroll.
  return enabled ? (
    <SearchableTagList />
  ) : (
    <>
      {IS_IOS ? (
        <SettingsForm>
          <SettingsSection>
            <TrackTagsSwitch />
          </SettingsSection>
        </SettingsForm>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          style={{ flex: 1, backgroundColor: colors.background }}
        >
          <StepSwitch step="tags" />
        </ScrollView>
      )}
      <Stack.Screen options={{ headerSearchBarOptions: undefined }} />
    </>
  );
};

/** Settings > Check-in > Tags > Categories: pushed page, not a sheet. */
export const SettingsTagCategories = () => <TagCategories variant="page" />;

/** Archived tags, sorted by title; rows open the tag editor to unarchive. */
export const SettingsTagsArchive = () => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tags } = useTagsState();

  const _tags = sortBy(
    tags.filter((tag: Tag) => tag.isArchived),
    "title"
  );

  return (
    <View
      style={{ flex: 1, backgroundColor: colors.background }}
      testID="tags-archive"
    >
      <TagScrollView style={{ flex: 1 }}>
        <TagList tags={_tags} emptyMessage={t("tags_archive_empty")} />
        {Platform.OS !== "ios" && (
          <View style={{ height: insets.bottom + 56 }} />
        )}
      </TagScrollView>
    </View>
  );
};
