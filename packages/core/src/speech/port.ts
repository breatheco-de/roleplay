export interface SpeechToTextPort {
  transcribe(input: Blob | ArrayBuffer): Promise<{ text: string }>;
}

export interface TextToSpeechPort {
  synthesize(text: string): Promise<Blob | ArrayBuffer>;
}

export class MockSpeechToText implements SpeechToTextPort {
  async transcribe(_input: Blob | ArrayBuffer): Promise<{ text: string }> {
    return { text: "[transcribed speech]" };
  }
}

export class MockTextToSpeech implements TextToSpeechPort {
  async synthesize(text: string): Promise<ArrayBuffer> {
    return new TextEncoder().encode(text).buffer;
  }
}
