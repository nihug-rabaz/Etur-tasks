/**
 * Applies the stored design direction before first paint (no flash of the base look).
 * Rendered by the agam layout only when the design preview is on; see ./theme-root.tsx.
 * Runs once on the initial HTML load; client navigation keeps the attribute AgamThemeRoot manages.
 */
const SCRIPT = `(function(){try{var k="agam-theme",ok={base:1,a:1,b:1,c:1,d:1};var p=new URLSearchParams(location.search).get(k);if(p&&ok[p])localStorage.setItem(k,p);var t=localStorage.getItem(k);if(t&&t!=="base"&&ok[t])document.documentElement.setAttribute("data-agam-theme",t);}catch(e){}})();`;

export function AgamThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
