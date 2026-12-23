"use strict";

const squeezeSample = (source, scale) =>
  `if(eq(PLANE,0),${source}0(X,H*(0.5+(Y/H-0.5)/max(0.001,${scale}))),` +
  `if(eq(PLANE,1),${source}1(X,H*(0.5+(Y/H-0.5)/max(0.001,${scale}))),` +
  `${source}2(X,H*(0.5+(Y/H-0.5)/max(0.001,${scale})))))`;

const planeSample = (source, x, y) =>
  `if(eq(PLANE,0),${source}0(clip(${x},0,W-1),${y}),` +
  `if(eq(PLANE,1),${source}1(clip(${x},0,W-1),${y}),` +
  `${source}2(clip(${x},0,W-1),${y})))`;

const hash = (x, y) => {
  const wave = `sin((${x})*12.9898+(${y})*78.233)*43758.5453`;
  return `(${wave}-floor(${wave}))`;
};

const slideOffsets = Array.from({ length: 8 }, (_, index) => index / 7 - 0.5);
const slideSamples = slideOffsets.map((offset) =>
  `if(gte(X/W,ld(3)),${planeSample("b", `X-ld(3)+ld(2)*(${offset})`, "Y")},` +
  `${planeSample("a", `X+ld(0)+ld(2)*(${offset})`, "Y")})`).join("+");
const pixelMix = "clip((P-0.38)/0.24,0,1)";
const pixelX = "(floor(X/W*ld(1))+0.5)*W/ld(1)";
const pixelY = "(floor(Y/H*ld(1))+0.5)*H/ld(1)";
const pixelSample = `${planeSample("a", pixelX, pixelY)}*(1-ld(2))+${planeSample("b", pixelX, pixelY)}*ld(2)`;
const glitchX = "X+ld(2)*W+(1-PLANE)*ld(3)*W";

module.exports = {
  squeezev: `if(eq(PLANE,3),255,if(lt(P,0.5),${squeezeSample("a", "clip(1-2*P,0.001,1)")},${squeezeSample("b", "clip(2*P-1,0.001,1)")}))`,
  glcube: "st(1, 0.7); st(2, 0.3); st(3, 0.4); st(4, 3); st(0, 1 - ld(0)); st(2, ld(2) * 2 * (0.5 - abs(0.5 - ld(0)))); st(7, X / W * (1 + ld(2)) - ld(2) / 2); st(8, (1 - Y / H) * (1 + ld(2)) - ld(2) / 2); st(2, ld(0) * (1 - ld(1))); st(5, (ld(7) - ld(0)) / (1 - ld(0))); st(6, (ld(8) - ld(2) * ld(5) / 2) / (1 - ld(2) * ld(5))); st(2, 1 - ld(1) - ld(0) * ld(2)); st(1, ld(7) / ld(0)); st(2, (ld(8) - ld(2) * (1 - ld(1)) / 2) / (1 - ld(2) * (1 - ld(1)))); ifnot(st(0, -between(ld(5), 0, 1) * between(ld(6), 0, 1)), ifnot(st(0, between(ld(1), 0, 1) * between(ld(2), 0, 1)), st(2, ld(2) * -1.2 - ld(4) / 100); ifnot(st(0, 2 * between(ld(1), 0, 1) * between(ld(2), 0, 1)), st(6, ld(6) * -1.2 - ld(4) / 100); st(0, -2 * between(ld(5), 0, 1) * between(ld(6), 0, 1)) ) ) ); st(4, 0); st(4, ifnot(PLANE, max(ld(4) * 255, 0), if(3-PLANE, 127, gte(ld(4), 0) * 255))); if(ld(0), if(lt(ld(0), 0), st(1, ld(5)); st(2, ld(6))); st(5, ld(1) * W); st(6, (1 - ld(2)) * H); st(1, if(lt(ld(0), 0), ifnot(PLANE, a0(ld(5),ld(6)), ifnot(1-PLANE, a1(ld(5),ld(6)), ifnot(2-PLANE, a2(ld(5),ld(6)), a3(ld(5),ld(6))))), ifnot(PLANE, b0(ld(5),ld(6)), ifnot(1-PLANE, b1(ld(5),ld(6)), ifnot(2-PLANE, b2(ld(5),ld(6)), b3(ld(5),ld(6))))) )); ifnot(2-abs(ld(0)), st(3, ld(3) * (1 - ld(2))); ld(4) * (1 - ld(3)) + ld(1) * ld(3), ld(1) ), ld(4) )",
  gldoorway: "st(1, 0.4); st(2, 0.4); st(3, 3); st(4, 0); st(0, 1 - ld(0)); st(5, X / W); st(6, 1 - Y / H); st(7, 0); st(8, 2 * abs(ld(5) - 0.5) - ld(0)); if(gt(ld(8), 0), st(8, 1 / (1 + ld(2) * ld(0) * (1 - ld(8)))); st(5, ld(5) + (1 - gt(ld(5), 0.5) * 2) * ld(0) / 2); st(6, (ld(6) + (1 - ld(8)) / 2) * ld(8)); st(7, between(ld(5), 0, 1) * between(ld(6), 0, 1)), st(8, ld(3) * (1 - ld(0)) + ld(0)); st(5, (ld(5) - 0.5) * ld(8) + 0.5); st(6, (ld(6) - 0.5) * ld(8) + 0.5); st(7, 2 * between(ld(5), 0, 1) * between(ld(6), 0, 1)); ifnot(ld(7), st(6, ld(6) * -1.2 - 0.02); st(7, 3 * between(ld(5), 0, 1) * between(ld(6), 0, 1)) ) ); st(4, ifnot(PLANE, max(ld(4) * 255, 0), if(3-PLANE, 127, gte(ld(4), 0) * 255))); if(ld(7), st(2, ld(5) * W); st(3, (1 - ld(6)) * H); ifnot(1-ld(7), ifnot(PLANE, a0(ld(2),ld(3)), ifnot(1-PLANE, a1(ld(2),ld(3)), ifnot(2-PLANE, a2(ld(2),ld(3)), a3(ld(2),ld(3))))), st(3, ifnot(PLANE, b0(ld(2),ld(3)), ifnot(1-PLANE, b1(ld(2),ld(3)), ifnot(2-PLANE, b2(ld(2),ld(3)), b3(ld(2),ld(3)))))); ifnot(2-ld(7), ld(3), st(1, ld(1) * (1 - ld(6))); ld(4) * (1 - ld(1)) + ld(3) * ld(1) ) ), ld(4) )",
  glpagecurl: "st(2, 80); st(1, 0.15); st(2, (ld(2) / 180 - 0.5) * PI); st(3, cos(ld(2)) * W / H); st(4, sin(ld(2))); st(2, hypot(ld(3), ld(4))); st(3, ld(3) / ld(2)); st(4, ld(4) / ld(2)); st(2, (gte(ld(3), 0) - 0.5) * ld(3) + (gte(ld(4), 0) - 0.5) * ld(4)); st(5, ld(3) * ld(2)); st(6, ld(4) * ld(2)); st(7, (ld(3) * ld(1) + ld(5)) * -2); st(8, (ld(4) * ld(1) + ld(6)) * -2); st(2, if(0, 1)); if(0, st(2, bitor(ld(2), 2))); st(0, if(bitand(ld(2), 2), ld(0), 1 - ld(0))); st(5, ld(5) + ld(7) * ld(0)); st(6, ld(6) + ld(8) * ld(0)); st(0, if(0, bitor(ld(2), 4), ld(2))); st(7, X / W - 0.5); st(8, 0.5 - Y / H); st(2, (ld(7) - ld(5)) * ld(3) + (ld(8) - ld(6)) * ld(4)); st(5, ld(7) - ld(3) * ld(2)); st(6, ld(8) - ld(4) * ld(2)); st(7, 0); st(8, if(bitand(ld(0), 2), A, B)); if(lt(ld(2), 0), ifnot(bitand(ld(0), 1), st(7, PI * ld(1) - ld(2)); st(5, ld(5) + ld(3) * ld(7) + 0.5); st(6, ld(6) + ld(4) * ld(7) + 0.5); st(7, 1), if(lt(-ld(2), ld(1)), st(7, (PI + asin(-ld(2) / ld(1))) * ld(1)); st(5, ld(5) + ld(3) * ld(7) + 0.5); st(6, ld(6) + ld(4) * ld(7) + 0.5); st(7, 5) ) ); if(ld(7) * between(ld(5), 0, 1) * between(ld(6), 0, 1), st(7, bitor(ld(7), 2)), st(7, 0); st(8, if(bitand(ld(0), 2), B, A)) ), if(gt(ld(1), 0), st(7, (PI - asin(ld(2) / ld(1))) * ld(1)); st(5, ld(5) + ld(3) * ld(7) + 0.5); st(6, ld(6) + ld(4) * ld(7) + 0.5); if(between(ld(5), 0, 1) * between(ld(6), 0, 1), st(7, 7), st(7, 2 * ld(7) - PI * ld(1)); st(5, ld(5) - ld(3) * ld(7)); st(6, ld(6) - ld(4) * ld(7)); st(7, if(between(ld(5), 0, 1) * between(ld(6), 0, 1), 1, 4)) ) ) ); if(bitand(ld(7), 1), st(5, ld(5) * W); st(6, (1 - ld(6)) * H); st(8, if(bitand(ld(0), 2), ifnot(PLANE, b0(ld(5),ld(6)), ifnot(1-PLANE, b1(ld(5),ld(6)), ifnot(2-PLANE, b2(ld(5),ld(6)), b3(ld(5),ld(6))))), ifnot(PLANE, a0(ld(5),ld(6)), ifnot(1-PLANE, a1(ld(5),ld(6)), ifnot(2-PLANE, a2(ld(5),ld(6)), a3(ld(5),ld(6))))) )) ); if(3-PLANE, if(bitand(ld(7), 2), if(bitand(ld(0), 4), if(PLANE, st(8, 127)) ); st(3, 0.8); ifnot(PLANE, st(8, ld(8) + (255 - ld(8)) * ld(3))) ); if(bitand(ld(7), 4) * gt(ld(1), 0), st(3, 0.2); st(4, ld(2) + if(bitand(ld(7), 1), ld(1), -ld(1))); st(4, pow(clip(abs(ld(4)) / ld(1), 0, 1), ld(3))); ifnot(PLANE, st(8, ld(8) * ld(4))) ) ); ld(8)",
  pixelpulse: `st(0,pow(sin(P*PI),0.7));st(1,460-451*ld(0));st(2,${pixelMix}*${pixelMix}*(3-2*${pixelMix}));` +
    `st(3,max(abs(X/W*ld(1)-floor(X/W*ld(1))-0.5),abs(Y/H*ld(1)-floor(Y/H*ld(1))-0.5))*2);` +
    `st(4,clip((ld(3)-0.84)/0.16,0,1));st(5,1-ld(0)*0.2*(ld(4)*ld(4)*(3-2*ld(4))));` +
    `if(eq(PLANE,3),255,(${pixelSample})*ld(5))`,
  motionslide: `st(0,P*P*(3-2*P));st(1,4*ld(0)*(1-ld(0)));st(2,ld(1)*0.03);st(3,1-ld(0));` +
    `st(5,clip(abs(X/W-ld(3))/(0.006+ld(2)),0,1));st(4,1-ld(5)*ld(5)*(3-2*ld(5)));` +
    `if(eq(PLANE,3),255,clip((${slideSamples})/8+ld(4)*0.35*ld(1)*if(eq(PLANE,0),198.9,if(eq(PLANE,1),224.4,255)),0,255))`,
  signalglitch: `st(0,sin(P*PI)*0.08);st(1,floor(Y/H*24)/24);st(2,(${hash("ld(1)", "P")}-0.5)*ld(0)*W);` +
    `st(3,ld(0)*0.5);st(4,${hash("X/W*P", "Y/H*P")}*ld(0)*2*255);` +
    `if(eq(PLANE,3),255,clip(${planeSample("a", glitchX, "Y")}*(1-P)+${planeSample("b", glitchX, "Y")}*P+ld(4),0,255))`,
};
