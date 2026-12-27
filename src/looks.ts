export const looks = `
.unshrink-bg canvas{position:absolute;inset:-10% -12%;width:124%;height:120%;filter:blur(48px) saturate(1.5) brightness(.55)}
.unshrink[data-backdrop=light]{--unshrink-color:#17171a;--unshrink-control:rgb(255 255 255/.75);--unshrink-control-hover:#fff;--unshrink-shade:rgb(255 255 255/.8);--unshrink-ring:rgb(0 0 0/.2)}
.unshrink[data-backdrop=light] .unshrink-bg{background:var(--unshrink-background,#faf9f6)}
.unshrink[data-backdrop=blur] .unshrink-bg{background:var(--unshrink-background,rgb(12 12 14/.45));-webkit-backdrop-filter:blur(22px) saturate(1.4);backdrop-filter:blur(22px) saturate(1.4)}
.unshrink[data-backdrop=glass] .unshrink-bg{background:var(--unshrink-background,rgb(34 40 60/.32));-webkit-backdrop-filter:blur(12px) saturate(2.3) brightness(.84);backdrop-filter:blur(12px) saturate(2.3) brightness(.84)}
.unshrink[data-backdrop=glass] .unshrink-ui::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(135deg,rgb(255 255 255/.16),transparent 40%);box-shadow:inset 0 1px 0 rgb(255 255 255/.4)}
.unshrink[data-controls=plain] button{background:none;filter:drop-shadow(0 0 3px rgb(0 0 0/.6))}
.unshrink[data-controls=glass] button{background:linear-gradient(145deg,rgb(255 255 255/.34),rgb(255 255 255/.08));-webkit-backdrop-filter:blur(8px) saturate(1.8);backdrop-filter:blur(8px) saturate(1.8);box-shadow:inset 0 1px 1px rgb(255 255 255/.65),inset 0 -1px 1px rgb(255 255 255/.2),0 2px 10px rgb(0 0 0/.22)}
.unshrink[data-controls=glass].unshrink-refract button{backdrop-filter:url(#unshrink-lens) blur(1.5px) saturate(1.6)}
.unshrink .unshrink-lens{position:absolute;width:0;height:0}
.unshrink-thumbs{position:absolute;right:0;bottom:calc(12px + env(safe-area-inset-bottom));left:0;display:flex;gap:10px;width:max-content;max-width:100%;margin:auto;padding:4px 16px;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;pointer-events:auto;transition:opacity .2s}
.unshrink-zoomed .unshrink-thumbs{opacity:0;pointer-events:none}
.unshrink .unshrink-thumbs button{flex:none;width:48px;height:48px;border-radius:8px;overflow:hidden;opacity:.5;filter:none;box-shadow:none}
.unshrink .unshrink-thumbs button[aria-current=true]{opacity:1;outline:2px solid currentColor;outline-offset:1px}
.unshrink-thumbs img{width:100%;height:100%;object-fit:cover;pointer-events:none}
.unshrink-with-thumbs .unshrink-caption{padding-bottom:calc(80px + env(safe-area-inset-bottom))}
@media (hover:none) and (pointer:coarse){
.unshrink-thumbs{bottom:calc(72px + env(safe-area-inset-bottom))}
.unshrink-with-thumbs .unshrink-caption{padding-bottom:calc(136px + env(safe-area-inset-bottom))}
}
`;
