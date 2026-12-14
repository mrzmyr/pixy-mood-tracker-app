import { act, fireEvent, render } from "@testing-library/react-native";
import { NativeModule } from "expo-modules-core";
import type {
  ExpoSpeechTranscriberModuleEvents,
  MicrophonePermissionTypes,
  PermissionTypes,
} from "expo-speech-transcriber";
import { DefaultTheme, ThemeProvider } from "expo-router";
import { useState } from "react";
import Colors from "@/constants/colors";
import { VoiceNoteButton } from "@/features/voice";
import * as speechModule from "@/features/voice/speech-module";
import Providers from "@/shell/providers";
import { FeatureFlagsContext } from "@/state/feature-flags/context";
import { Note, useNoteVoice } from "../screens/quick-check-in-note";

type Events = ExpoSpeechTranscriberModuleEvents;

// oxlint-disable-next-line anti-slop/no-module-mocking -- expo-superwall is a native module imported transitively by Providers
jest.mock(
  "expo-superwall",
  () => ({
    SuperwallExpoModule: { consume: jest.fn() },
    SuperwallProvider: ({ children }: { children: React.ReactNode }) =>
      children,
    usePlacement: () => ({
      registerPlacement: jest.fn(),
      state: { status: "idle" },
    }),
    useSuperwall: <T,>(
      selector: (state: {
        isConfigured: boolean;
        setEventTrackingBehavior: jest.Mock;
      }) => T
    ) =>
      selector({
        isConfigured: false,
        setEventTrackingBehavior: jest.fn(),
      }),
    useSuperwallEvents: jest.fn(),
  }),
  { virtual: true }
);

// oxlint-disable-next-line anti-slop/no-module-mocking -- react-native-safe-area-context needs native insets that Jest does not provide
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

class FakeSpeech extends NativeModule<Events> {
  recordRealTimeAndTranscribe = jest.fn(() => Promise.resolve());
  stopListening = jest.fn();
  transcribeAudioWithSFRecognizer = jest.fn(() => Promise.resolve(""));
  transcribeAudioWithAnalyzer = jest.fn(() => Promise.resolve(""));
  requestPermissions = jest.fn(() =>
    Promise.resolve<PermissionTypes>("authorized")
  );
  requestMicrophonePermissions = jest.fn(() =>
    Promise.resolve<MicrophonePermissionTypes>("granted")
  );
  isRecording = jest.fn(() => false);
  isAnalyzerAvailable = jest.fn(() => true);
}

const FLAG_ON = { flags: { "voice-mode": true }, isLoading: false };
const FLAG_OFF = { flags: {}, isLoading: false };

// The note part of the quick check-in screen, wired as the screen wires it.
const NoteWithVoice = () => {
  const [message, setMessage] = useState("Tired.");
  const { noteProps, voiceButton } = useNoteVoice({
    message,
    onMessage: setMessage,
  });
  return (
    <>
      <Note message={message} onChange={setMessage} {...noteProps} />
      {voiceButton && <VoiceNoteButton {...voiceButton} />}
    </>
  );
};

const renderNote = (flags: typeof FLAG_ON | typeof FLAG_OFF) =>
  render(
    <ThemeProvider
      value={{
        ...DefaultTheme,
        dark: false,
        colors: { ...DefaultTheme.colors, ...Colors.light },
      }}
    >
      <Providers
        supportClient={{ enabled: false, openSupport: () => Promise.resolve() }}
      >
        <FeatureFlagsContext.Provider value={flags}>
          <NoteWithVoice />
        </FeatureFlagsContext.Provider>
      </Providers>
    </ThemeProvider>
  );

afterEach(() => {
  jest.restoreAllMocks();
});

describe("quick check-in voice note", () => {
  test("spoken words join the typed note; typing waits for the pill", async () => {
    const speech = new FakeSpeech();
    jest.spyOn(speechModule, "getSpeechModule").mockReturnValue(speech);
    const emit = <Name extends keyof Events>(
      name: Name,
      ...payload: Parameters<Events[Name]>
    ) => act(() => speech.emit(name, ...payload));
    const screen = await renderNote(FLAG_ON);

    await fireEvent.press(
      await screen.findByTestId("quick-check-in-voice-note")
    );
    await screen.findByTestId("voice-pause");
    await emit("onAudioLevel", { level: 0.3 });
    await emit("onTranscriptionProgress", {
      text: "Swam with Ada",
      isFinal: false,
    });

    const note = screen.getByTestId("quick-check-in-note");
    expect(note).toHaveDisplayValue("Tired. Swam with Ada");
    expect(note).toHaveProp("editable", false);

    await fireEvent.press(screen.getByTestId("voice-done"));
    expect(note).toHaveDisplayValue("Tired. Swam with Ada");
    expect(note).toHaveProp("editable", true);
  });

  test("no mic while the flag is off", async () => {
    const screen = await renderNote(FLAG_OFF);

    await screen.findByTestId("quick-check-in-note");
    expect(screen.queryByTestId("quick-check-in-voice-note")).toBeNull();
  });
});
