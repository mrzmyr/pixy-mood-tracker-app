import { useRouter } from "expo-router";
import { ScrollView } from "react-native";
import MenuList from "@/components/menu-list";
import MenuListItem from "@/components/menu-list-item";
import useColors from "@/hooks/use-colors";

/** Settings > Playground: components in every state, without loading test data. */
export const DevPlaygroundScreen = () => {
  const router = useRouter();
  const colors = useColors();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background, flex: 1, padding: 16 }}
    >
      <MenuList>
        <MenuListItem
          title="Design System"
          onPress={() => router.push("/dev/playground/design-system")}
          testID="playground-design-system"
        />
      </MenuList>
    </ScrollView>
  );
};
