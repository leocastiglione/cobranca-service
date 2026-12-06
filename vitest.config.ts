import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    root: './',
    environment: 'node',
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
  },
  // O SWC emite os metadados dos decorators, que o Nest usa para injeção de dependência e validação.
  plugins: [swc.vite({ module: { type: 'es6' } })],
});