import {open} from '../src/index.js';

// Cloudflare Pages sends every request here. The files in public/ are only read by the server itself.
export const onRequest = ({request, env}) => open(request, env);
