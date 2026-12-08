import { defineConfig } from 'vitest/config';

// Test files share one emulator project and clear it between tests, so they must not run concurrently.
export default defineConfig({ test: { fileParallelism: false } });
