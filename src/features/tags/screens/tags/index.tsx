import { useRouter } from "expo-router";
import Folder from "lucide-react-native/icons/folder";
import { View } from "react-native";
import MenuList from "@/components/menu-list";
import MenuListItem from "@/components/menu-list-item";
import RouteModalHeader from "@/components/route-modal-header";
import useColors from "@/hooks/use-colors";
import { t } from "@/lib/translation";
import { CreateTagAction } from "../../components/create-tag-action";
import { TagCategoryList } from "../../components/tag-category-list";
import { hasTagCategories } from "../../tag-categories";
import { useTagsState } from "../../tags-provider";

/**
 * Tag manager modal opened from the logger's tag slide: active tags grouped
 * by category, plus a link to manage categories once there is more than
 * General. Archived tags are hidden here but still count toward `MAX_TAGS`.
 */
export const Tags = () => {
  const router = useRouter();
  const colors = useColors();
  const { tags, categories } = useTagsState();

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "flex-start",
        backgroundColor: colors.background,
      }}
    >
      <RouteModalHeader
        title={t("tags")}
        onClose={() => router.back()}
        closeTestID="tags-close"
      />
      <CreateTagAction tags={tags} />
      <TagCategoryList
        header={
          hasTagCategories(categories) ? (
            <View style={{ marginTop: 8, marginHorizontal: 16 }}>
              <MenuList>
                <MenuListItem
                  testID="tag-categories-link"
                  title={t("tag_categories")}
                  iconLeft={<Folder size={20} color={colors.text} />}
                  isLink
                  onPress={() => router.push("/tags/categories")}
                />
              </MenuList>
            </View>
          ) : undefined
        }
      />
    </View>
  );
};
