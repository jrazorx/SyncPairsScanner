// The page's own script. It runs before the reader and the data have arrived.
import { mount } from 'svelte';
import App from './App.svelte';
import './page.css';

mount(App, { target: document.getElementById('app')! });
// Takes away the message for older browsers. Last, because one of them may stop anywhere before.
document.documentElement.classList.add('started');
