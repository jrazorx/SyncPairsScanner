// The page's own script. It runs before the reader and the data have arrived.
import { mount } from 'svelte';
import App from './App.svelte';
import './page.css';

mount(App, { target: document.getElementById('app')! });
// Last, because an older browser may stop anywhere before.
document.getElementById('old')!.remove();
