import { useLocalSearchParams, useRouter } from "expo-router";
import * as Linking from "expo-linking";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import MenuList from "@/components/menu-list";
import MenuListHeadline from "@/components/menu-list-headline";
import MenuListItem from "@/components/menu-list-item";
import TextInfo from "@/components/text-info";
import { Copy } from "@/components/typography";
import { APP_VARIANT } from "@/constants/app-variant";
import useColors from "@/hooks/use-colors";
import pkg from "../../package.json";
import {
  FIXTURES,
  getFixture,
  getStorageFixture,
  STORAGE_FIXTURES,
} from "@/dev/fixtures";
import type { Fixture } from "@/dev/fixtures";

import { setFileTransferOverride } from "@/features/datagate";
import { setPhotoSourceOverride } from "@/features/photos";
import { fakeFileTransfer } from "@/dev/fake-file-transfer";
import {
  createFailOnceFakePeopleSources,
  fakePeopleSources,
} from "@/dev/fake-people-sources";
import { addFakeContacts, removeFakeContacts } from "@/dev/fake-contacts";
import { fakeBackupCloud } from "@/dev/fake-backup-cloud";
import { setBackupCloudOverride } from "@/features/backup";
import { setPeopleSourcesOverride } from "@/features/people";
import { setHealthSourceOverride } from "@/features/health";
import { setSpeechModuleOverride } from "@/features/voice";
import { createFakeSpeech, isFakeSpeechScript } from "@/dev/fake-speech";
import { fakeHealthSource } from "@/dev/fake-health-source";
import { isOverride, setOverrides } from "@/state/feature-flags/overrides";
import { FEATURE_FLAGS, isFeatureFlag } from "@/state/feature-flags/keys";
import { useSettings, useSettingsLoad } from "@/state/settings";
import { fakePhotoSource } from "@/dev/fake-photo-source";
import { useLoadFixture, writeStorageFixture } from "@/dev/use-load-fixture";

export { DevPlaygroundScreen } from "@/dev/playground";
export { DevDesignSystemScreen } from "@/dev/design-system";

// Drops every screen behind the new state, like a fresh app start.
const openApp = (router: ReturnType<typeof useRouter>, fixture: Fixture) => {
  router.dismissAll();
  router.replace(fixture.isFresh ? "/onboarding" : "/calendar");
};

/** Settings > Test data: replace all data with a fixture. */
export const DevFixturesScreen = () => {
  const router = useRouter();
  const colors = useColors();
  const { isReady, load } = useLoadFixture();

  const confirm = (fixture: Fixture) => {
    Alert.alert(
      `Load "${fixture.title}"?`,
      "This replaces all entries, tags, people, and settings.",
      [
        { style: "cancel", text: "Cancel" },
        {
          onPress: () => {
            load(fixture);
            openApp(router, fixture);
          },
          style: "destructive",
          text: "Replace data",
        },
      ]
    );
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background, flex: 1, padding: 16 }}
    >
      <MenuListHeadline style={{ marginTop: 32, marginBottom: 8 }}>
        Fixtures
      </MenuListHeadline>
      <MenuList>
        {FIXTURES.map((fixture) => (
          <MenuListItem
            key={fixture.id}
            title={fixture.title}
            onPress={isReady ? () => confirm(fixture) : undefined}
            testID={`fixture-${fixture.id}`}
          />
        ))}
      </MenuList>
      {FIXTURES.map((fixture) => (
        <TextInfo key={fixture.id} style={{ marginTop: 8 }}>
          {`${fixture.title} (${fixture.id}): ${fixture.description}`}
        </TextInfo>
      ))}
      {STORAGE_FIXTURES.map((fixture) => (
        <TextInfo key={fixture.id} style={{ marginTop: 8 }}>
          {`${fixture.id} (link only, restart after): ${fixture.description}`}
        </TextInfo>
      ))}
      <TextInfo style={{ marginTop: 8 }}>
        {`Tests load a fixture with ${Linking.createURL("dev/fixture")}?id=<id>. Variant ${APP_VARIANT}, version ${pkg.version}.`}
      </TextInfo>
      <View style={{ height: 100 }} />
    </ScrollView>
  );
};

/**
 * Target of `<scheme>://dev/fixture?id=<id>`. Loads the fixture once every
 * store has read storage, then opens the app on the new data. A storage
 * fixture is written to AsyncStorage instead and needs an app restart.
 */
export const DevFixtureLinkScreen = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const { isReady, load } = useLoadFixture();
  const isLoaded = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const fixture = getFixture(id);
  const storageFixture = getStorageFixture(id);

  useEffect(() => {
    if ((!fixture && !storageFixture) || !isReady || isLoaded.current) {
      return;
    }
    isLoaded.current = true;
    if (storageFixture) {
      let isCancelled = false;
      const write = async () => {
        let result: string;
        try {
          await writeStorageFixture(storageFixture);
          result = "Storage written. Restart Pixy to load it.";
        } catch (error) {
          result = [
            "fixture_storage_failed: Could not write storage fixture",
            `why: ${error instanceof Error ? error.message : String(error)}`,
            "fix: Restart Pixy, then open the link again.",
          ].join("\n");
        }
        if (!isCancelled) {
          setMessage(result);
        }
      };
      void write();
      return () => {
        // Rerun writes again; the write is idempotent.
        isCancelled = true;
        isLoaded.current = false;
      };
    }
    if (fixture) {
      load(fixture);
      openApp(router, fixture);
    }
  }, [fixture, storageFixture, isReady, load, router]);

  let text = message;
  if (!text && !fixture && !storageFixture) {
    text = [
      `fixture_unknown: Unknown fixture "${id}"`,
      "why: No fixture in src/dev/fixtures has this ID.",
      "fix: Open Settings > Test data for the list of fixture IDs.",
    ].join("\n");
  }

  return (
    <View
      style={{
        alignItems: "center",
        backgroundColor: colors.background,
        flex: 1,
        justifyContent: "center",
        padding: 24,
      }}
      testID="dev-fixture-link"
    >
      {text ? (
        <Copy size={14} style={{ color: colors.text }}>
          {text}
        </Copy>
      ) : (
        <ActivityIndicator />
      )}
    </View>
  );
};

/**
 * Target of `<scheme>://dev/fake-files`. Swaps the share sheet and document
 * picker for `fakeFileTransfer`, the contact picker and person photo
 * library for `fakePeopleSources`, the photo picker and photo library for
 * `fakePhotoSource`, and Apple Health for `fakeHealthSource`, until the app
 * restarts. Then opens the app. `?contacts=fail-once` makes the first
 * contact read fail.
 */
export const DevFakeFilesLinkScreen = () => {
  const router = useRouter();
  const { contacts, voice } = useLocalSearchParams<{
    contacts?: string;
    voice?: string;
  }>();
  useEffect(() => {
    setFileTransferOverride(fakeFileTransfer);
    setPeopleSourcesOverride(
      contacts === "fail-once"
        ? createFailOnceFakePeopleSources()
        : fakePeopleSources
    );
    setPhotoSourceOverride(fakePhotoSource);
    setHealthSourceOverride(fakeHealthSource);
    setSpeechModuleOverride(
      createFakeSpeech(isFakeSpeechScript(voice) ? voice : undefined)
    );
    router.dismissAll();
    router.replace("/calendar");
  }, [router, contacts, voice]);

  return <ActivityIndicator testID="dev-fake-files-link" />;
};

/**
 * Target of `<scheme>://dev/fake-cloud`. Swaps iCloud and Google Drive for
 * `fakeBackupCloud` until the app restarts, turns backup off so
 * the next switch-on uses the fake, then opens the app.
 */
export const DevFakeCloudLinkScreen = () => {
  const router = useRouter();
  const { setSettings } = useSettings();
  useEffect(() => {
    setBackupCloudOverride(fakeBackupCloud);
    setSettings((current) => ({ ...current, backupProvider: null }));
    router.dismissAll();
    router.replace("/calendar");
  }, [router, setSettings]);

  return <ActivityIndicator testID="dev-fake-cloud-link" />;
};

/** Largest `count` the fake contacts link accepts. */
const MAX_FAKE_CONTACTS = 2000;

/**
 * Target of `<scheme>://dev/fake-contacts?count=<n>`. Writes `n` fake
 * contacts into the real device address book, or with `count=0` deletes
 * every fake contact it wrote before. Shows the result as text.
 */
export const DevFakeContactsLinkScreen = () => {
  const colors = useColors();
  const { count } = useLocalSearchParams<{ count?: string }>();
  const [message, setMessage] = useState<string | null>(null);
  const parsed = Number(count);
  const isValid =
    Number.isInteger(parsed) && parsed >= 0 && parsed <= MAX_FAKE_CONTACTS;

  useEffect(() => {
    if (!isValid) {
      return;
    }
    let isActive = true;
    void (async () => {
      let text: string;
      try {
        text =
          parsed === 0
            ? `Deleted ${await removeFakeContacts()} fake contacts.`
            : `Added ${await addFakeContacts(parsed)} fake contacts.`;
      } catch (error) {
        text = [
          "fake_contacts_failed: Could not change the address book",
          `why: ${error instanceof Error ? error.message : String(error)}`,
          "fix: Allow Contacts for Pixy Preview in the system settings, then open the link again.",
        ].join("\n");
      }
      if (isActive) {
        setMessage(text);
      }
    })();
    return () => {
      isActive = false;
    };
  }, [isValid, parsed]);

  const text = isValid
    ? message
    : [
        `fake_contacts_count_invalid: Count "${count}" is not a number from 0 to ${MAX_FAKE_CONTACTS}`,
        "why: The link needs ?count=<n>; 0 deletes the fake contacts.",
        "fix: Open the link again with a valid count.",
      ].join("\n");

  return (
    <View
      style={{
        alignItems: "center",
        backgroundColor: colors.background,
        flex: 1,
        justifyContent: "center",
        padding: 24,
      }}
      testID="dev-fake-contacts-link"
    >
      {text ? (
        <Copy size={14} style={{ color: colors.text }}>
          {text}
        </Copy>
      ) : (
        <ActivityIndicator />
      )}
    </View>
  );
};

/**
 * Target of `<scheme>://dev/feature-flag?key=<key>&value=on|off|remote`.
 * `key` also takes a comma-separated list. Sets the overrides until the app
 * restarts, then opens the app.
 */
export const DevFeatureFlagLinkScreen = () => {
  const router = useRouter();
  const colors = useColors();
  const { hasActionDone } = useSettings();
  const isSettingsReady = useSettingsLoad().status === "ready";
  const { key, value } = useLocalSearchParams<{
    key: string;
    value: string;
  }>();
  const keys = (key ?? "").split(",");
  const isValid = keys.every(isFeatureFlag) && isOverride(value);
  const isOnboarded = hasActionDone("onboarding");

  // Waits for settings: a cold start through the link has not read them yet.
  useEffect(() => {
    const flags = (key ?? "").split(",");
    if (!flags.every(isFeatureFlag) || !isOverride(value) || !isSettingsReady) {
      return;
    }
    setOverrides({ keys: flags, value });
    router.dismissAll();
    router.replace(isOnboarded ? "/calendar" : "/onboarding");
  }, [key, value, isSettingsReady, isOnboarded, router]);

  if (isValid) {
    return <ActivityIndicator testID="dev-feature-flag-link" />;
  }

  return (
    <View
      style={{
        alignItems: "center",
        backgroundColor: colors.background,
        flex: 1,
        justifyContent: "center",
        padding: 24,
      }}
      testID="dev-feature-flag-link"
    >
      <Copy size={14} style={{ color: colors.text }}>
        {[
          `feature_flag_override_invalid: Cannot override "${key}" with "${value}"`,
          `why: Keys are ${FEATURE_FLAGS.join(", ")}. Values are on, off, remote.`,
          "fix: Open the link with a listed key and value.",
        ].join("\n")}
      </Copy>
    </View>
  );
};
