<script lang="ts">
  // Advice for a page opened inside another app, such as Discord, where choosing pictures may fail. An app may hide itself,
  // so the page only speaks on a clear sign, and works on all the same.
  import { texts } from './texts.ts';

  /** Apps that show their own name, even those whose page passes for Safari's. */
  const APPS = /\b(Instagram|Barcelona|FB_IAB|FBA[NV]|MicroMessenger|Twitter|Line\/|musical_ly|Bytedance|Snapchat|LinkedInApp|Reddit\/|WAiOS|WA4A|GSA\/)/i;

  const name = navigator.userAgent;
  const onAndroid = name.includes('; wv)');
  // Every browser on an iPhone ends its name like Safari. A page on the home screen does not, but it is no other app's.
  const onApple = /AppleWebKit(?!.*Safari\/)/.test(name) && !('standalone' in navigator && navigator.standalone);
</script>

{#if onAndroid || onApple || APPS.test(name)}<p class="note">{texts.insideApp}</p>{/if}

<style>
  p {
    margin: 24px var(--side) 0;
  }
</style>
