import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	plugins: [sveltekit()],
	test: {
		include: [
			'tests/unit/**/*.{test,spec}.{js,ts}',
			'tests/features/**/*.{test,spec}.{js,ts}',
			'tests/e2e/**/*.{test,spec}.{js,ts}'
		],
		passWithNoTests: true
	}
});
