const repeat = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join("");
const wrap = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><filter id="grain"><feTurbulence baseFrequency=".64" numOctaves="3" stitchTiles="stitch"/></filter></defs>${body}<rect width="100%" height="100%" opacity=".16" filter="url(#grain)" style="mix-blend-mode:multiply"/></svg>`;
function house(x: number, y: number, n: number, color: string) {
  const w = 46 * n + 12;
  return `<g transform="translate(${x} ${y})"><rect width="${w}" height="240" fill="${color}"/><path d="M-5 0h${w + 10}v7H-5zM0 72h${w}v6H0z" fill="#71362b"/><path d="M-4 0h${w + 8}M0 71h${w}" stroke="#ffe2b8" stroke-width="5"/>
 ${repeat(16, (i) => `<path d="M${(i * 29) % (w - 10)} ${i * 8 + 8}h11" stroke="#893d2f" opacity=".45" stroke-width="3"/>`)}
 ${repeat(n, (i) => `<g transform="translate(${17 + i * 46} 20)">${repeat(2, (j) => `<g transform="translate(0 ${j * 70})"><path d="M0 40V12A12 12 0 0 1 24 12V40Z" fill="#38463e" stroke="#f3cda0" stroke-width="4"/><path d="M12 0v40M1 15h22M-5 41H29" stroke="#ecc390" stroke-width="2"/></g>`)}</g>`)}
 <path d="M4 10V174M${w - 5} 10V174" stroke="#f7c79d" stroke-width="4"/></g>`;
}
function tree(x: number, y: number) {
  return `<g transform="translate(${x} ${y})"><path d="M0 150L3 0M3 73L-28 25M3 87L28 36" fill="none" stroke="#49392a" stroke-width="6"/>${repeat(18, (i) => `<circle cx="${Math.sin(i * 7) * 40}" cy="${Math.cos(i * 11) * 29}" r="${18 + (i % 9)}" fill="${["#485945", "#748054", "#a5a45a", "#485945", "#8d914f"][i % 5]}"/>`)}</g>`;
}
function tent(x: number, y: number, c: string) {
  return `<g transform="translate(${x} ${y})"><path d="M8 35v76M128 35v76" stroke="#4c3526" stroke-width="4"/><rect x="5" y="87" width="126" height="31" fill="${c}"/><path d="M0 86h139" stroke="#ffe4b3" stroke-width="6"/>
 ${repeat(8, (i) => `<path d="M${i * 17} 40l${(4 - i) * 17} -40 0 0 ${(i - 3) * 17} 40v8q-8 12-17 0Z" fill="${i % 2 ? c : "#fff0cc"}"/><rect x="${14 + i * 14}" y="${67 + (i % 3) * 4}" width="10" height="${16 - (i % 3) * 4}" fill="${["#795133", "#e7aa57", "#395348"][i % 3]}"/>`)}</g>`;
}
export const street = wrap(
  760,
  252,
  `<rect width="760" height="252" fill="#f3ddb9"/><circle cx="467" cy="83" r="57" fill="#de6a43"/><path d="M0 123Q150 70 341 120T760 95V252H0" fill="#bab080"/><path d="M0 218H760V252H0" fill="#dbac77"/>${house(-10, 52, 4, "#b6563d")}${house(184, 91, 3, "#ca6844")}${house(325, 128, 2, "#ae4d37")}${house(536, 72, 3, "#bb5135")}${house(680, 20, 3, "#d1714b")}${tree(199, 106)}${tree(550, 144)}${tree(736, 104)}
 <path d="M0 10Q342 177 760 8" fill="none" stroke="#573d30" stroke-width="2"/>${repeat(24, (i) => `<path transform="translate(${i * 32 + 5} ${12 + 166 * (i / 23) * (1 - i / 23) * 2}) rotate(${24 - i * 2})" d="M0 0h15L8 19z" fill="${["#b03e2c", "#fff3cf", "#37574c", "#d99533"][i % 4]}"/>`)}
 ${tent(10, 143, "#385d52")}${tent(244, 153, "#ac3928")}${tent(593, 135, "#b43d2b")}<path d="M385 36l7 4 9-7m-38 13 6 4 9-6" stroke="#433830" fill="none" stroke-width="2"/>`,
);
const ring = `<g transform="rotate(-28 90 78)"><ellipse cx="90" cy="83" rx="52" ry="31" stroke="#61574b" stroke-width="18" fill="none"/><ellipse cx="90" cy="77" rx="52" ry="31" stroke="#e6e0d3" stroke-width="15" fill="none"/><ellipse cx="90" cy="75" rx="52" ry="31" stroke="#fffefa" stroke-width="7" stroke-dasharray="7 6 1 4" fill="none"/><path d="M43 89q41 45 95 0" stroke="#9a9994" stroke-width="5" fill="none"/></g>`;
export function illustration(name: string, i = 0) {
  const c = ["#b95c41", "#497362", "#c98d41"][i % 3];
  let art = ring;
  if (/玫瑰|向日葵|花束|鲜花|康乃馨|郁金香|百合/.test(name)) {
    const warm = name.includes("向日葵");
    art = `<path d="M90 130Q98 92 88 51" fill="none" stroke="#335e42" stroke-width="6"/><path d="M91 118Q52 123 40 87Q81 81 91 118M95 111Q98 76 143 75Q135 108 95 111" fill="#497758"/><g transform="translate(89 54)">${repeat(warm ? 15 : 8, (j) => `<ellipse rx="${warm ? 8 : 17}" ry="23" cy="-19" transform="rotate(${j * (warm ? 24 : 45)})" fill="${warm ? (j % 2 ? "#ffbd33" : "#ffdf67") : j % 2 ? "#d65752" : "#f79381"}" />`)}<circle r="${warm ? 19 : 13}" fill="${warm ? "#6e432c" : "#b43945"}"/><circle r="8" fill="#f7c67a"/></g>`;
  } else if (/耳/.test(name))
    art = repeat(
      2,
      (j) =>
        `<g transform="translate(${j * 58 - 20} 20) scale(.88)"><circle cx="90" cy="80" r="28" fill="none" stroke="#fff6df" stroke-width="9"/><circle cx="90" cy="50" r="9" fill="#b68a4b"/></g>`,
    );
  else if (/坠|链/.test(name))
    art = `<path d="M30 0Q90 165 150 0" fill="none" stroke="#fffdec" stroke-dasharray="4 1" stroke-width="4"/><circle cx="90" cy="99" r="24" fill="#fffaea" stroke="#847565" stroke-width="3"/><path d="M73 103l14-15 19 16h-33" fill="${c}"/>`;
  else if (/茶|萃|乌龙|饮|咖啡/.test(name))
    art = `<path d="M52 40h76l-10 88H62z" fill="${["#d5a542", "#978542", "#b66827"][i % 3]}" stroke="#fff6de" stroke-width="5"/><path d="M49 38h82M98 77l16-65" stroke="#fff6de" stroke-width="8"/><circle cx="90" cy="84" r="20" fill="#ffedc5"/><path d="M80 91q-3-20 23-18-9 23-23 18" fill="#466647"/>`;
  else if (/蜡烛|香薰/.test(name))
    art = `<path d="M50 63h80v56q-40 18-80 0" fill="${c}"/><ellipse cx="90" cy="62" rx="40" ry="11" fill="#fff3db"/><path d="M90 61V42" stroke="#42392f" stroke-width="3"/><path d="M90 50q-18-6 4-36 10 32-4 36" fill="#e07724"/><rect x="69" y="81" width="42" height="30" fill="#f0d9ae"/>`;
  else if (/线香/.test(name))
    art = `<ellipse cx="90" cy="114" rx="64" ry="16" fill="${c}"/><path d="M67 110l50-69" stroke="#5e472b" stroke-width="4"/><path d="M117 41q-25-14 0-36" fill="none" stroke="#fff9eb" stroke-width="5"/>`;
  else if (/包|布|垫/.test(name))
    art = `<path d="M68 65V44a22 22 0 0 1 44 0v21" fill="none" stroke="#66472c" stroke-width="9"/><rect x="40" y="54" width="100" height="74" rx="9" fill="${c}"/>${repeat(5, (j) => `<path d="M${50 + j * 20} 54v74M40 ${60 + j * 15}h100" stroke="#fff0ca" stroke-width="9" opacity=".45"/>`)}`;
  else if (!/戒/.test(name))
    art = `<g transform="rotate(-14 90 75)"><rect x="44" y="16" width="92" height="118" fill="#fff2dc"/><rect x="53" y="26" width="74" height="81" fill="#e6c592"/><circle cx="100" cy="49" r="14" fill="${c}"/><path d="M53 107V63l32-20 9 14v50" fill="#a74a35"/><path d="M64 107V77a9 9 0 0 1 18 0v30" fill="#4c6052"/><path d="M54 118h48" stroke="#92664b" stroke-width="4"/></g>`;
  return wrap(
    180,
    150,
    `<rect width="180" height="150" fill="${["#e7b996", "#92ad99", "#e7cd99"][i % 3]}"/><path d="M0 0h120L0 95zM180 40v110H60z" fill="#fff9e5" opacity=".24"/><ellipse cx="93" cy="122" rx="59" ry="10" fill="#603828" opacity=".18"/>${art}<path d="M30 21l3 10 8 3-8 3-3 10-3-10-8-3 8-3z" fill="#fff5cb"/>`,
  );
}
export const uri = (svg: string) =>
  "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
