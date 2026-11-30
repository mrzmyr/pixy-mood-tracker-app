import { requireOptionalNativeModule } from "expo";
import type { ExpoSpeechTranscriberModule } from "expo-speech-transcriber";

/** Part of the native speech module that voice mode uses. */
export type SpeechModule = Pick<
  typeof ExpoSpeechTranscriberModule,
  | "addListener"
  | "recordRealTimeAndTranscribe"
  | "stopListening"
  | "requestPermissions"
  | "requestMicrophonePermissions"
>;

let override: SpeechModule | null = null;

/**
 * Replace the native speech module, for example with scripted speech on a
 * simulator. `null` restores the native module.
 */
export const setSpeechModuleOverride = (module: SpeechModule | null) => {
  override = module;
};

/**
 * Native speech module, or `null` where it is missing: web, Jest, and dev
 * clients built before voice mode. Loaded lazily, so importing voice mode
 * never throws.
 */
export const getSpeechModule = (): SpeechModule | null =>
  override ??
  requireOptionalNativeModule<typeof ExpoSpeechTranscriberModule>(
    "ExpoSpeechTranscriber"
  );
