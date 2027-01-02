/** @type {import('@sveltejs/vite-plugin-svelte').SvelteConfig} */
export default {
  compilerOptions: {
    runes: true,
    // Svelte then builds its elements one by one and never writes HTML, so Trusted Types need no policy for it.
    fragments: 'tree',
  },
};
