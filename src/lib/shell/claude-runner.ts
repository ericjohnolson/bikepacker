import { spawn } from 'child_process';
import type { ClaudeRunner } from '$lib/shell/ports';

const TIMEOUT_MS = 120_000;
const MAX_STDOUT_BYTES = 8 * 1024 * 1024;

function spawnError(err: NodeJS.ErrnoException): Error {
  if (err.code === 'ENOENT') return new Error('Claude CLI not found in PATH');
  return new Error(`Claude runner failed: ${err.message}`);
}

export const claudeRunner: ClaudeRunner = {
  run(prompt: string): Promise<string> {
    return new Promise((resolve, reject) => {
      let proc: ReturnType<typeof spawn>;

      try {
        proc = spawn('claude', ['-p', prompt], { stdio: ['ignore', 'pipe', 'pipe'] });
      } catch (err) {
        reject(spawnError(err as NodeJS.ErrnoException));
        return;
      }

      const stdoutChunks: Buffer[] = [];
      const stderrChunks: Buffer[] = [];
      let stdoutBytes = 0;
      let settled = false;

      const timer = setTimeout(() => {
        proc.kill();
        settle(new Error(`Claude runner timeout after ${TIMEOUT_MS / 1000}s`));
      }, TIMEOUT_MS);

      function settle(err?: Error, value?: string): void {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) reject(err);
        else resolve(value ?? '');
      }

      proc.stdout?.on('data', (chunk: Buffer) => {
        if (settled) return;
        stdoutBytes += chunk.length;
        if (stdoutBytes > MAX_STDOUT_BYTES) {
          proc.kill();
          settle(new Error(`Claude runner output exceeded ${MAX_STDOUT_BYTES} bytes`));
          return;
        }
        stdoutChunks.push(chunk);
      });

      proc.stderr?.on('data', (chunk: Buffer) => {
        stderrChunks.push(chunk);
      });

      proc.on('error', (err: NodeJS.ErrnoException) => {
        settle(spawnError(err));
      });

      proc.on('close', (code: number | null) => {
        if (code === 0) {
          settle(undefined, Buffer.concat(stdoutChunks).toString('utf-8'));
        } else {
          const stderr = Buffer.concat(stderrChunks).toString('utf-8').slice(0, 500);
          settle(new Error(`Claude runner failed with exit code ${code}: ${stderr}`));
        }
      });
    });
  },
};
