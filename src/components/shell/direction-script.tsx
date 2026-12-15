/** Applies the stored design direction before first paint (server-rendered inline script); see ./direction.tsx. */
const KEY = "vision-direction";
const SCRIPT = `(function(){try{var k="${KEY}";var p=new URLSearchParams(location.search).get("direction");if(p==="c"||p==="d")localStorage.setItem(k,p);var t=localStorage.getItem(k);document.documentElement.setAttribute("data-agam-theme",t==="c"?"c":"d");}catch(e){document.documentElement.setAttribute("data-agam-theme","d");}})();`;

export function DirectionScript() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
