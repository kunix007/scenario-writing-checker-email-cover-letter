// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#5C1F27;--surface:#35191F;--text:#F6E8CB;--accent:#F6E8CB;--secondary:#E7C9A0;--on-accent:#35191F;--line:#E7C9A0;--radius:10px}html,body{background:var(--background);color:var(--text)}p a{display:inline}a:focus-visible,button:focus-visible{outline:2px solid #F6E8CB;outline-offset:3px}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}";
