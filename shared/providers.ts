import type {Provider} from './types';
export const PROVIDERS:Provider[]=[
{id:'muse',name:'Muse',kind:'ai',entryUrl:'https://muse.ai/',allowedHosts:['muse.ai','meta.com','meta.ai','facebook.com'],description:'Meta AI workspace'},
{id:'chatgpt',name:'ChatGPT',kind:'ai',entryUrl:'https://chatgpt.com/',allowedHosts:['chatgpt.com','openai.com'],description:'OpenAI ChatGPT'},
{id:'gemini',name:'Gemini',kind:'ai',entryUrl:'https://gemini.google.com/',allowedHosts:['gemini.google.com','google.com'],description:'Google Gemini'},
{id:'grok',name:'Grok',kind:'ai',entryUrl:'https://grok.com/',allowedHosts:['grok.com','x.com'],description:'xAI Grok'},
{id:'whatsapp',name:'WhatsApp Web',kind:'social',entryUrl:'https://web.whatsapp.com/',allowedHosts:['whatsapp.com','whatsapp.net'],description:'Manual WhatsApp Web session'},
{id:'instagram',name:'Instagram',kind:'social',entryUrl:'https://www.instagram.com/',allowedHosts:['instagram.com','facebook.com'],description:'Manual Instagram web session'},
{id:'facebook',name:'Facebook',kind:'social',entryUrl:'https://www.facebook.com/',allowedHosts:['facebook.com','messenger.com','fbcdn.net'],description:'Manual Facebook web session'},
{id:'custom',name:'Custom URL',kind:'custom',entryUrl:'',allowedHosts:[],description:'Any public HTTPS site'}];
export const providerById=(id:string)=>PROVIDERS.find(p=>p.id===id);
export function hostAllowed(hostname:string,allowed:string[]){const h=hostname.toLowerCase();return allowed.some(a=>h===a||h.endsWith('.'+a));}
function privateHost(h:string){h=h.toLowerCase();if(h==='localhost'||h.endsWith('.local')||h.endsWith('.internal'))return true;const p=h.split('.').map(Number);if(p.length===4&&p.every(n=>Number.isInteger(n)&&n>=0&&n<=255)){return p[0]===10||p[0]===127||p[0]===0||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&p[1]===168)||(p[0]===169&&p[1]===254);}return h==='::1'||h.startsWith('fc')||h.startsWith('fd')||h.startsWith('fe80');}
export function validateCustomUrl(raw:unknown):{url:string;host:string}{if(typeof raw!=='string'||!raw.trim())throw new Error('Enter an HTTPS URL');let u:URL;try{u=new URL(raw.trim())}catch{throw new Error('Invalid URL')}if(u.protocol!=='https:')throw new Error('Custom URL must use HTTPS');if(u.username||u.password)throw new Error('URLs with embedded credentials are not allowed');if(privateHost(u.hostname))throw new Error('Local/private network URLs are not allowed');return{url:u.toString(),host:u.hostname.toLowerCase()};}
export function validateNavigationUrl(raw:string,allowed:string[]){let u:URL;try{u=new URL(raw)}catch{return false}return u.protocol==='https:'&&!u.username&&!u.password&&hostAllowed(u.hostname,allowed);}
