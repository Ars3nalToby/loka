// Loka · config.js: Brand and site constants.
// Classic script: shares global scope with the other js/ files. Load order is set in index.html.
// ───────── config ─────────
// instagram / threads: Loka's own account handles, without @. Leave empty until the accounts exist;
// the Follow buttons only show when these are filled in.
// contact: an email people can use for privacy requests and complaints. Must be set before launch.
const BRAND={contact:'hello@lokabne.au',instagram:'',threads:'',en:'Loka',zh:'布村生活站',url:(location.host&&!/^(localhost|127\.)/.test(location.host))?location.host:'loka.vercel.app'};
// Accounts (js/auth.js, docs/AUTH.md). url + key come from Loka's own Supabase project:
// Project Settings → API → Project URL and the publishable (anon) key. The publishable key is
// meant to be public; never put a secret or service_role key here.
// phone stays false until an SMS provider is set up in Supabase (it costs money per SMS).
// Loka's own project (Sydney, created 19 Nov 2026). google stays false until a Google OAuth client is
// set up in Supabase → Authentication → Providers.
// Owner's rule (2 Dec 2026): no fake or sample data on the live site. It starts empty and fills with real posts.
// Samples still show on localhost (tests, demos) unless the address has ?nosample.
const AUTH={url:'https://ksnjvgfptqhtydcmmqwm.supabase.co',key:'sb_publishable_JIlgPYIVzeFqupY1WANZxw_J9gomZjO',google:false,email:true,phone:false,
 // captcha: Cloudflare Turnstile SITE key (public, safe here). Empty = no robot check. The SECRET key goes only into
 // Supabase → Authentication → Attack Protection, never into this repo. Fill this in and deploy BEFORE switching
 // the check on in Supabase, or nobody can sign in.
 captcha:'0x4AAAAAAGd3hofkz6ms24fo'};
const NO_SAMPLES=!!AUTH.url&&(!/^(localhost|127\.)/.test(location.hostname)||/[?&]nosample\b/.test(location.search));
// Ask, Squads and Favours still save only on the poster's own phone (no shared table yet), so on the live
// site nobody else would ever see a post. Until each board is shared, posting there is switched off.
const SOON=NO_SAMPLES?new Set(['asknew','askcreate','askreply','new','create','join','newtask','offer','courtsq']):new Set();
if(NO_SAMPLES)document.documentElement.classList.add('soon-ask','soon-play','soon-help');
// A board opens by removing its actions from SOON and its class from <html> (db.js does this for Ask once 013 is live).
const SOON_ASK=['asknew','askcreate','askreply'];
function openBoard(cls,acts){acts.forEach(a=>SOON.delete(a));document.documentElement.classList.remove(cls)}
