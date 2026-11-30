import { NativeModule } from "expo-modules-core";
import type {
  ExpoSpeechTranscriberModuleEvents,
  MicrophonePermissionTypes,
  PermissionTypes,
} from "expo-speech-transcriber";

/** Scripted speech with the people and tags of the `recap-story` fixture. */
const SCRIPTS = {
  short: "Feeling good. A bit tired after work.",
  medium:
    "Today was very good. I went swimming at Kaifu-Bad with Ada this morning and she finally jumped from the three meter board. I felt so proud of her. After that we took Chuky for a long walk along the canal, which was chaotic but fun. In the afternoon the handover with Tobi was a bit tense and I felt anxious for a while. Then Jen called and we talked for an hour, that really helped. Tonight I am tired but grateful.",
  long: "Today was very good. I went swimming at Kaifu-Bad with Ada this morning and she finally jumped from the three meter board. I felt so proud of her. After that we took Chuky for a long walk along the canal, which was chaotic but fun. In the afternoon the handover with Tobi was a bit tense and I felt anxious for a while. Then Jen called and we talked for an hour, that really helped. Tonight I am tired but grateful. I keep thinking about Oma Hilde and her health. She wrote me a letter last week and I still have not answered, so tomorrow I want to sit down and write back, maybe with a drawing from Ada. Work was quiet today, only four patients, and one of them told me she can climb stairs again without pain, which made me really happy. I noticed that I sleep better on the days I swim, even when the evening is stressful. Yesterday was different, I skipped the pool, had too much coffee and felt worried and sad at night for no clear reason. I want to remember that the pool helps. This weekend Ada is with Tobi, so I will have time for myself. I plan a long walk with Chuky on Saturday, then dinner with Jen. On Sunday I want to do nothing at all and feel calm about it. One more thing I want to note is the handover. It went better when I kept it short and did not start a discussion at the door. Next time I will try the same. I am relieved that this week is almost over and a little proud that I kept my routine. That is enough for today.",
};

/** Scripts of {@link createFakeSpeech}. */
export type FakeSpeechScript = keyof typeof SCRIPTS;

/** True for a script name of {@link createFakeSpeech}. */
export const isFakeSpeechScript = (value: unknown): value is FakeSpeechScript =>
  typeof value === "string" && value in SCRIPTS;

const LEVEL_MS = 80;
const WORD_MS = 370;
const SETUP_MS = 600;
const SENTENCE_PAUSE_MS = 900;
// Raw levels: the hook maps 0.12 to 0.45 onto the display range.
const SILENCE_LEVEL = 0.05;

const allowSpeech = () => Promise.resolve<PermissionTypes>("authorized");
const allowMicrophone = () =>
  Promise.resolve<MicrophonePermissionTypes>("granted");

class FakeSpeech extends NativeModule<ExpoSpeechTranscriberModuleEvents> {
  private readonly words: string[];
  private next = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private levels: ReturnType<typeof setInterval> | undefined;
  private isSpeaking = false;

  constructor(script: FakeSpeechScript) {
    super();
    this.words = SCRIPTS[script].split(" ");
  }

  recordRealTimeAndTranscribe = () => {
    this.stopListening();
    this.levels = setInterval(() => {
      this.emit("onAudioLevel", {
        level: this.isSpeaking ? 0.2 + Math.random() * 0.25 : SILENCE_LEVEL,
      });
    }, LEVEL_MS);
    this.timers.push(setTimeout(() => this.speak([]), SETUP_MS));
    return Promise.resolve();
  };

  /** One burst of 1 to 4 words, like a recognizer partial. */
  private speak(segment: string[]) {
    if (this.next >= this.words.length) {
      this.isSpeaking = false;
      return;
    }
    this.isSpeaking = true;
    const burst = 1 + Math.floor(Math.random() * 4);
    let isSentenceEnd = false;
    for (let count = 0; count < burst && !isSentenceEnd; count += 1) {
      const word = this.words[this.next];
      if (word === undefined) {
        break;
      }
      segment.push(word);
      this.next += 1;
      isSentenceEnd = /[.!?]$/u.test(word);
    }
    this.emit("onTranscriptionProgress", {
      text: segment.join(" "),
      isFinal: isSentenceEnd,
      endsSession: false,
    });
    const wait = burst * WORD_MS;
    if (isSentenceEnd) {
      this.timers.push(
        setTimeout(() => {
          this.isSpeaking = false;
        }, wait)
      );
    }
    this.timers.push(
      setTimeout(
        () => this.speak(isSentenceEnd ? [] : segment),
        wait + (isSentenceEnd ? SENTENCE_PAUSE_MS : 0)
      )
    );
  }

  stopListening = () => {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers = [];
    clearInterval(this.levels);
    this.isSpeaking = false;
  };

  requestPermissions = allowSpeech;

  requestMicrophonePermissions = allowMicrophone;
}

/**
 * Speech module that speaks a script instead of using the microphone, for
 * simulators and e2e. Sends word bursts, sentence pauses, and input levels
 * like the recognizer. Pause and resume continue the script.
 */
export const createFakeSpeech = (script: FakeSpeechScript = "medium") =>
  new FakeSpeech(script);
