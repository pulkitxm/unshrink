const css = `
.unshrink{position:fixed;inset:0;box-sizing:border-box;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;outline:0;background:none;color:var(--unshrink-color,#fff);font:500 14px/1.4 var(--unshrink-font,system-ui,sans-serif);overflow:visible;direction:ltr;touch-action:none;overscroll-behavior:contain;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.unshrink::backdrop{background:none}
.unshrink *{box-sizing:border-box}
.unshrink-bg{position:absolute;inset:-160px 0;overflow:hidden;background:var(--unshrink-background,#0b0b0c);opacity:0}
.unshrink-bg canvas{position:absolute;inset:-10% -12%;width:124%;height:120%;filter:blur(48px) saturate(1.5) brightness(.55)}
.unshrink[data-backdrop=light]{--unshrink-color:#17171a;--unshrink-control:rgb(255 255 255/.75);--unshrink-control-hover:#fff;--unshrink-shade:rgb(255 255 255/.8);--unshrink-ring:rgb(0 0 0/.2)}
.unshrink[data-backdrop=light] .unshrink-bg{background:var(--unshrink-background,#faf9f6)}
.unshrink[data-backdrop=blur] .unshrink-bg{background:var(--unshrink-background,rgb(12 12 14/.45));-webkit-backdrop-filter:blur(22px) saturate(1.4);backdrop-filter:blur(22px) saturate(1.4)}
.unshrink[data-backdrop=glass] .unshrink-bg{background:var(--unshrink-background,rgb(34 40 60/.32));-webkit-backdrop-filter:blur(12px) saturate(2.3) brightness(.84);backdrop-filter:blur(12px) saturate(2.3) brightness(.84)}
.unshrink[data-backdrop=glass] .unshrink-ui::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(135deg,rgb(255 255 255/.16),transparent 40%);box-shadow:inset 0 1px 0 rgb(255 255 255/.4)}
.unshrink-stage{position:absolute;inset:0;overflow:hidden}
.unshrink-strip{position:absolute;inset:0}
.unshrink-moving .unshrink-strip{will-change:transform}
.unshrink-frame{position:absolute;transform-origin:50% 50%;cursor:zoom-in;backface-visibility:hidden}
.unshrink-moving .unshrink-frame{will-change:transform}
.unshrink-zoomed .unshrink-frame{cursor:grab}
.unshrink-grabbing .unshrink-frame{cursor:grabbing}
.unshrink-frame>img{position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;object-fit:cover;pointer-events:none}
.unshrink-content{cursor:default}
.unshrink-content>*{width:100%;height:100%}
.unshrink-error{position:absolute;inset:0;display:grid;place-items:center;text-align:center}
.unshrink-ui{position:absolute;inset:0;padding-bottom:env(safe-area-inset-bottom);pointer-events:none;opacity:0;transition:opacity .2s}
.unshrink-on .unshrink-ui{opacity:1}
.unshrink-on.unshrink-bare .unshrink-ui,.unshrink-on.unshrink-idle .unshrink-ui,.unshrink-on.unshrink-dragging .unshrink-ui{opacity:0}
.unshrink button{all:unset;box-sizing:border-box;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--unshrink-control,rgb(20 20 22/.6));color:inherit;cursor:pointer;touch-action:manipulation;transition:background .15s,opacity .15s,transform .15s;-webkit-tap-highlight-color:transparent}
.unshrink-on:not(.unshrink-bare) button{pointer-events:auto}
.unshrink[data-controls=plain] button{background:none;filter:drop-shadow(0 0 3px rgb(0 0 0/.6))}
.unshrink[data-controls=glass] button{background:linear-gradient(145deg,rgb(255 255 255/.34),rgb(255 255 255/.08));-webkit-backdrop-filter:blur(8px) saturate(1.8);backdrop-filter:blur(8px) saturate(1.8);box-shadow:inset 0 1px 1px rgb(255 255 255/.65),inset 0 -1px 1px rgb(255 255 255/.2),0 2px 10px rgb(0 0 0/.22)}
.unshrink[data-controls=glass].unshrink-refract button{backdrop-filter:url(#unshrink-lens) blur(1.5px) saturate(1.6)}
.unshrink .unshrink-lens{position:absolute;width:0;height:0}
.unshrink button:active{transform:scale(.92)}
.unshrink button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.unshrink button[aria-disabled=true]{opacity:.35;cursor:default}
.unshrink button[hidden]{display:none}
.unshrink svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.unshrink-count{position:absolute;top:calc(12px + env(safe-area-inset-top));left:calc(16px + env(safe-area-inset-left));line-height:44px;font-variant-numeric:tabular-nums;text-shadow:0 0 6px var(--unshrink-shade,rgb(0 0 0/.6))}
.unshrink-tools{position:absolute;top:calc(12px + env(safe-area-inset-top));right:calc(68px + env(safe-area-inset-right));display:flex;gap:8px}
.unshrink .unshrink-close{position:absolute;top:calc(12px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right))}
.unshrink .unshrink-previous,.unshrink .unshrink-next{position:absolute;top:calc(50% - 22px)}
.unshrink .unshrink-previous{left:calc(12px + env(safe-area-inset-left))}
.unshrink .unshrink-next{right:calc(12px + env(safe-area-inset-right))}
.unshrink-caption{position:absolute;inset:auto 0 0;max-height:30%;overflow:auto;padding:32px max(16px,calc(50% - 34em)) calc(16px + env(safe-area-inset-bottom));text-align:center;background:linear-gradient(transparent,var(--unshrink-shade,rgb(0 0 0/.65)))}
.unshrink-caption:empty{display:none}
.unshrink-on:not(.unshrink-bare) .unshrink-caption a{pointer-events:auto;color:inherit}
.unshrink-busy{position:absolute;top:calc(50% - 14px);left:calc(50% - 14px);width:28px;height:28px;border:3px solid var(--unshrink-ring,rgb(255 255 255/.3));border-top-color:currentColor;border-radius:50%;opacity:0;pointer-events:none;transition:opacity .2s}
.unshrink-loading .unshrink-busy{opacity:1;transition-delay:.4s;animation:unshrink-spin .8s linear infinite}
.unshrink-thumbs{position:absolute;right:0;bottom:calc(12px + env(safe-area-inset-bottom));left:0;display:flex;gap:10px;width:max-content;max-width:100%;margin:auto;padding:4px 16px;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;pointer-events:auto;transition:opacity .2s}
.unshrink-zoomed .unshrink-thumbs{opacity:0;pointer-events:none}
.unshrink .unshrink-thumbs button{flex:none;width:48px;height:48px;border-radius:8px;overflow:hidden;opacity:.5;filter:none;box-shadow:none}
.unshrink .unshrink-thumbs button[aria-current=true]{opacity:1;outline:2px solid currentColor;outline-offset:1px}
.unshrink-thumbs img{width:100%;height:100%;object-fit:cover;pointer-events:none}
.unshrink-with-thumbs .unshrink-caption{padding-bottom:calc(80px + env(safe-area-inset-bottom))}
@keyframes unshrink-spin{to{rotate:1turn}}
@media (hover:none) and (pointer:coarse){
.unshrink button{width:48px;height:48px}
.unshrink-count{line-height:48px}
.unshrink-tools{top:auto;right:0;left:0;bottom:calc(12px + env(safe-area-inset-bottom));justify-content:center;gap:12px}
.unshrink .unshrink-previous,.unshrink .unshrink-next{top:auto;bottom:calc(12px + env(safe-area-inset-bottom))}
.unshrink-caption{padding-bottom:calc(72px + env(safe-area-inset-bottom))}
.unshrink-thumbs{bottom:calc(72px + env(safe-area-inset-bottom))}
.unshrink-with-thumbs .unshrink-caption{padding-bottom:calc(136px + env(safe-area-inset-bottom))}
}
@media (hover:hover){.unshrink button:hover{background:var(--unshrink-control-hover,rgb(60 60 64/.8))}}
@media (prefers-reduced-motion:reduce){.unshrink-busy{animation-duration:3s!important}}
@media (prefers-reduced-transparency:reduce){.unshrink[data-backdrop] .unshrink-bg{-webkit-backdrop-filter:none;backdrop-filter:none;background:#0b0b0c}}
@media (forced-colors:active){.unshrink button{border:1px solid}}
`;

let injected = false;

export function injectStyles(): void {
  if (injected) {
    return;
  }
  injected = true;
  if ("adoptedStyleSheets" in document) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return;
  }
  const style = Object.assign((document as Document).createElement("style"), { textContent: css });
  (document as Document).head.append(style);
}
