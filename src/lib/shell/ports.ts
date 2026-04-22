export interface ClaudeRunner {
  run(prompt: string): Promise<string>;
}
