import * as THREE from 'three';
export const BOTTOMS = ['joggers', 'shorts', 'pyjama'];
// kind numbers select seams, ribs, pockets and plackets in the shader
export const ITEMS = { tee: [['tee', 1]], polo: [['tee', 8], ['collar', 9]], hoodie: [['hoodie', 2]], longtop: [['longtop', 3]], dress: [['dress', 4]], joggers: [['joggers', 5]], shorts: [['shorts', 6]], pyjama: [['pyjama', 7]] };
export const LOGO = { tee: [0, 1.245, .21, .105], hoodie: [0, 1.255, .2, .1], polo: [.08, 1.295, .078, .039], longtop: [.066, 1.27, .066, .033], dress: [0, 1.255, .16, .08] };
export const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;

// Joints shared by the mannequin and whatever it wears, so cloth and body always move together.
const POSE = `
uniform vec4 uLeg, uArm; uniform float uTwist, uSplit, uBind; uniform vec3 uJoint;
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(v.x * c + v.y * s, v.y * c - v.x * s); }
float armSide(vec3 p) { return (abs(p.x) - uJoint.x - .011) * .927 + (p.y - 1.262) * .375; }
void pose(vec3 r, float k, inout vec3 p, inout vec3 n) {
  float s = r.x < 0. ? -1. : 1., side = armSide(r), wa = smoothstep(-.05, .10, side) * k * (1. - smoothstep(1.47, 1.52, r.y)), lg = r.y > .7 ? 1. - smoothstep(0., .04, side) : 1.;
  float L = smoothstep(-uSplit, uSplit, r.x), th = mix(uLeg.y, uLeg.x, L) * lg, sh = mix(uLeg.w, uLeg.z, L) * lg;
  float wf = (1. - smoothstep(.07, .12, p.y)) * -(th + sh) * .85, wk = (1. - smoothstep(.41, .56, p.y)) * sh, wt = (1. - smoothstep(.76, .96, p.y)) * th;
  p.yz = rot(p.yz - vec2(.085, -.02), wf) + vec2(.085, -.02); n.yz = rot(n.yz, wf);
  p.yz = rot(p.yz - vec2(.485, .01), wk) + vec2(.485, .01); n.yz = rot(n.yz, wk);
  p.yz = rot(p.yz - vec2(.88, 0.), wt) + vec2(.88, 0.); n.yz = rot(n.yz, wt);
  vec2 d = rot(vec2(.6429, -.7660), uBind), e = vec2(-d.y, d.x), q = vec2(p.x * s, p.y) - uJoint.xy;
  float al = dot(q, d), ac = dot(q, e), we = wa * smoothstep(uJoint.z - .07, uJoint.z + .08, al) * uArm.w;
  vec2 b = rot(vec2(al - uJoint.z, p.z), -we); p.z = b.y; q = d * (b.x + uJoint.z) + e * ac;
  vec2 m = vec2(n.x * s, n.y); float ml = dot(m, d), mc = dot(m, e); b = rot(vec2(ml, n.z), -we); n.z = b.y; m = d * b.x + e * mc;
  float lo = wa * (uArm.x - uBind), sw = wa * (s > 0. ? uArm.y : uArm.z);
  q = rot(q, lo); m = rot(m, lo); vec2 yz = rot(vec2(q.y, p.z), sw), nz = rot(vec2(m.y, n.z), sw);
  p = vec3((q.x + uJoint.x) * s, yz.x + uJoint.y, yz.y); n = vec3(m.x * s, nz);
  float tw = uTwist * smoothstep(.85, 1.4, r.y) * k; p.xz = rot(p.xz, tw); n.xz = rot(n.xz, tw);
}`;
const WEAR = `
uniform float uP, uT, uWind, uBottom, uTuck; uniform vec2 uY;
attribute vec3 aRest; attribute vec2 aEdge; attribute float aCav, aMat; varying vec3 vRest; varying vec2 vEdge; varying float vCav, vMat, vWorldY;
void place(inout vec3 p, inout vec3 n) {
  vec3 r = aRest; float h = (r.y - uY.x) / (uY.y - uY.x), k = 1.;
  if (uBottom > .5) {                      // trousers: gathered at the ankles, then pulled up
    float e = smoothstep(0., 1., clamp(uP * 1.25 - (1. - h) * .1, 0., 1.)), g = (1. - e) * smoothstep(0., .2, uP);
    p.y = mix(.02 + h * .12, p.y, e) - .22 * (1. - smoothstep(0., .18, uP));
    p += normalize(vec3(n.x, .0001, n.z)) * g * (.03 + .009 * sin(h * 30. + r.x * 24. + 2. * sin(r.z * 20.)));
    p -= n * uTuck * .013 * smoothstep(.80, .86, r.y);
  } else {                                 // tops: hem leads over the head, collar settles last
    float e = clamp(uP * 1.55 - h * .55, 0., 1.); e = 1. - pow(1. - e, 2.6); float f = sin(e * 3.14159);
    p.y = mix(2.62 + h * .3, p.y, e); p.xz *= 1. + .5 * f; p += n * f * .02 * sin(r.x * 14. + r.y * 17. + uP * 16.); k = e * e;
  }
  float stride = max(0., max(abs(uLeg.x), abs(uLeg.y)) - .04), loose = 1. - smoothstep(0., .75, h);
  if (uWind > 1.) p += vec3(n.x, 0., n.z) * stride * .26 * (1. - smoothstep(.45, .98, r.y)); // a stride pushes the skirt outward
  float air = uWind * loose * (1. - uBottom) * (1. + stride * 3.);
  p.x += air * .009 * sin(uT * 1.5 + r.y * 7. + r.z * 5.); p.z += air * .011 * sin(uT * 1.2 + r.y * 6. + r.x * 6.);
  vRest = r; vEdge = aEdge; vCav = aCav; vMat = aMat; pose(r, k, p, n); vWorldY = p.y;
}`;
const BARE = `attribute float aMat; varying vec3 vRest; varying float vMat;
void place(inout vec3 p, inout vec3 n) { vRest = position; vMat = aMat; pose(position, 1., p, n); }`;

// Swap in our own vertex placement, for the visible pass and the shadow pass alike.
export function rig(mat, uniforms, vertex, { frag, head = '', key }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms); const depth = mat.isMeshDepthMaterial;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vertex);
    if (!depth) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 sp = position, sn = normal; place(sp, sn); vec3 objectNormal = sn;').replace('#include <begin_vertex>', 'vec3 transformed = sp;');
    else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 sp = position, sn = normal; place(sp, sn); vec3 transformed = sp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + head).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (mat.userData.clip || ''));
    if (!depth && frag) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + frag).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dFdx(height) * r1 + dFdy(height) * r2)); }`);
  };
  mat.customProgramCacheKey = () => key + (mat.isMeshDepthMaterial ? 'd' : ''); return mat;
}
const depthMat = () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });

const NOISE = `float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
export const CLOTH_HEAD = NOISE + `
uniform float uStripe, uKind, uFuzz; uniform vec3 uInk; uniform sampler2D uLogo; uniform vec4 uLogoBox; varying vec3 vRest; varying vec2 vEdge; varying float vCav, vMat, vWorldY;`;
// Seams, hems, ribs, knit, pocket and placket are drawn from each point's position on the cut garment, so they follow the folds.
export const CLOTH = `
  float height = 0.; vec3 R = vRest; bool top = uKind < 4.5 || uKind > 7.5;
  float seamX = uKind == 3. || uKind == 4. ? .158 : .182, up = R.y - 1.262, arm = up > 0. ? abs(R.x) - seamX + up * .05 : (abs(R.x) - seamX) * .927 + up * .375, pxl = length(fwidth(R)) * .7;
  #define LINE(d, w) (1. - smoothstep((w) - pxl, (w) + pxl, abs(d)))
  float sleeve = top && R.y > .8 ? step(0., arm) : 0.; vec2 aq = vec2(abs(R.x) - .165, R.y - 1.375); float along = aq.x * .643 - aq.y * .766, across = aq.x * .766 + aq.y * .643;
  float run = mix(R.y, along + .02, sleeve), round_ = top ? mix(atan(R.x / .2, R.z / .135) * .17, atan(R.z, across) * .065, sleeve) : atan(R.z, abs(R.x) - .1) * .085;
  float hem = vEdge.x * .08, nk = vEdge.y * .08, dark = 0., ribbed = 0.;
  if (uKind == 2. || uKind == 5.) ribbed = 1. - smoothstep(.054, .058, hem);
  if (uKind == 1. || uKind == 3. || uKind == 4.) { float nb = 1. - smoothstep(.016, .018, nk); ribbed = max(ribbed, nb); if (nb > .5) round_ = atan(R.x, R.z - .012) * .1; }
  if (uKind == 9.) { ribbed = .6; round_ = atan(R.x, R.z) * .1; }
  if (uKind == 5. || uKind == 7. || uKind == 6.) { float wb = 1. - smoothstep(.034, .036, nk); ribbed = max(ribbed, wb); if (wb > .5) round_ = atan(R.x / .18, R.z / .13) * .16; }
  float bar = 1. - smoothstep(.0068 - pxl, .0068 + pxl, abs(fract(run / .05) - .5) * .05);
  diffuseColor.rgb = mix(diffuseColor.rgb, uInk, uStripe * bar * (1. - ribbed));
  if (uLogoBox.z > 0. && R.z > 0. && sleeve < .5) { vec2 uv = (R.xy - uLogoBox.xy) / uLogoBox.zw + .5; if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) { vec4 t = texture2D(uLogo, uv); diffuseColor.rgb = mix(diffuseColor.rgb, t.rgb, t.a * .96); } }
  // knit structure: ribs and stitches fade out before they are too small to draw cleanly
  height += ribbed * .0011 * sin(round_ * 6.2832 / .0056) * (1. - smoothstep(.0009, .0024, pxl));
  { vec2 k = vec2(round_ / .0022, run / .0019); float side = fract(k.x) - .5; height += (1. - ribbed) * .00022 * (cos(side * 6.2832) + .6 * sin((k.y + abs(side) * 1.3) * 6.2832)) * (1. - smoothstep(.0003, .001, pxl)); }
  float yarn = vnoise(vec2(round_ * 520., run * 46.)) - .5, speck = vnoise(vec2(round_, run) * 900.) - .5;
  diffuseColor.rgb *= 1. + (.05 + uFuzz * .22) * yarn * (1. - smoothstep(.001, .004, pxl) * .7) + uFuzz * .16 * speck;
  if (uKind == 2. || uKind == 5.) dark = max(dark, LINE(hem - .056, .0011)); else if (uKind != 9.) dark = max(dark, .6 * max(LINE(hem - .019, .0006), LINE(hem - .024, .0006)));
  if (uKind == 1. || uKind == 3. || uKind == 4.) dark = max(dark, LINE(nk - .017, .001));
  if (uKind == 9.) dark = max(dark, .5 * LINE(nk - .009, .0007));
  if (uKind == 5. || uKind == 6. || uKind == 7.) dark = max(dark, .8 * LINE(nk - .035, .0008));
  if (top && uKind != 9. && R.y > 1.2) dark = max(dark, .8 * LINE(arm, .001));
  if (uKind == 2. && R.z > 0.) { float x = abs(R.x), y = R.y, sl = (x - .135) * .88 + (y - .95) * .47, in_ = max(max(y - 1.065, .889 - y), max(x - .135, sl)); dark = max(dark, max(LINE(in_, .0011), .55 * LINE(in_ + .007, .0006))); height += .0016 * (1. - smoothstep(-.002, .002, in_)); }
  if ((uKind == 3. || uKind == 8.) && R.z > 0. && R.y > 1.25) { float low = uKind == 8. ? 1.292 : 1.262, bx = max(abs(R.x) - .0155, low - R.y); dark = max(dark, max(LINE(bx, .0008), .5 * LINE(bx + .004, .0005))); height += .0009 * (1. - smoothstep(-.001, .001, bx));
    vec2 c = vec2(R.x, mod(R.y - low - .022, .046) - .023); float b = length(c), on = (1. - smoothstep(.0054 - pxl, .0054 + pxl, b)) * step(R.y, 1.425) * step(low, R.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .88, .83) * (1. - .35 * LINE(b - .0026, .0006)), on); height += .0014 * on; }
  if (!top && abs(R.z) > .03 && R.y > .8) dark = max(dark, .8 * LINE(R.x, .0009));
  if (uKind == 5. && R.y < .93 && R.y > .77) dark = max(dark, .9 * LINE((abs(R.x) - .165) * .97 - (.93 - R.y) * .24 + (R.z < 0. ? 1. : 0.), .0011)); // slant pocket
  diffuseColor.rgb = mix(diffuseColor.rgb, uInk * .92, step(.5, vMat)); if (vMat > .5) dark = 0.;
  height -= dark * .0009; diffuseColor.rgb *= 1. - .34 * dark; diffuseColor.rgb *= 1. - .06 * ribbed;
  diffuseColor.rgb *= 1. - .42 * max(0., vCav) + .12 * max(0., -vCav); // folds: deep valleys, lifted ridges
  if (!gl_FrontFacing) diffuseColor.rgb *= .5;`;
export function cloth(geo, kind, shared, look) {
  const u = { ...shared, ...look, uKind: { value: kind } }, opt = { head: CLOTH_HEAD, key: 'cloth' };
  const mat = new THREE.MeshPhysicalMaterial({ roughness: .94, side: THREE.DoubleSide, sheen: .35, sheenRoughness: .45 }), dm = depthMat(); mat.userData.clip = dm.userData.clip = 'if (vWorldY < -.004) discard;';
  rig(mat, u, POSE + WEAR, { ...opt, frag: CLOTH }); const mesh = new THREE.Mesh(geo, mat); mesh.customDepthMaterial = rig(dm, u, POSE + WEAR, opt); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}
// Mannequin: plaster skin, sculpted hair, a painted base layer so it is never bare, and sneakers.
const BODY_HEAD = NOISE + 'uniform vec3 uJoint, uFoot; uniform float uChop; varying vec3 vRest; varying float vMat;';
const BODY = `
  float height = 0.; vec3 R = vRest; float arm = (abs(R.x) - uJoint.x + .026) * .927 + (R.y - 1.262) * .375, neck = .098 - length(vec2(R.x, (R.y - 1.475) * .9)), d = max(max(max(arm, neck), .62 - R.y), R.y - 1.45), pxl = length(fwidth(R)) * .7;
  #define LINE(d, w) (1. - smoothstep((w) - pxl, (w) + pxl, abs(d)))
  if (vMat < .5) { float on = 1. - smoothstep(-pxl, pxl, d); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .125, .17), on); diffuseColor.rgb *= 1. - .3 * on * LINE(d + .012, .0008); }
  else if (vMat < 1.5) { float s = atan(R.x, R.z + .02); diffuseColor.rgb = diffuseColor.rgb * vec3(.80, .79, .78); height = .0011 * (sin(s * 52. + R.y * 34. + 1.5 * sin(R.y * 70.)) + .5 * sin(s * 97. - R.y * 40.)) * (1. - smoothstep(.0009, .003, pxl)); }
  else { float X = abs(R.x) - uFoot.x - .09 * R.z, y = R.y; diffuseColor.rgb = vec3(.86, .855, .83); if (y < .0255) diffuseColor.rgb = vec3(.74, .72, .67); float k = LINE(y - .0265, .0011);
    if (abs(X) < .019 && R.z > .012 && R.z < .098 && y > .045) { float f = fract(R.z / .0145) - .5; height = .002 * (1. - smoothstep(.2, .3, abs(f))); k = max(k, .5 * smoothstep(.24, .34, abs(f))); }
    float w = R.z - .02 - (y - .05) * .9; if (y > .03 && y < .078 && abs(X) > .022) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .17, .26), LINE(w, .0065)); diffuseColor.rgb *= 1. - .45 * k; }`;
export function flesh(geo, u, chop) {
  const uu = { ...u, uBind: { value: 0 }, uSplit: { value: .035 }, uChop: { value: chop ? 1 : 0 } }, opt = { head: BODY_HEAD, key: 'body' }, mat = new THREE.MeshPhysicalMaterial({ color: '#cfc9c2', roughness: .55, clearcoat: .12, clearcoatRoughness: .5 }), dm = depthMat(); mat.userData.clip = dm.userData.clip = 'if (uChop > .5 && vRest.y > 1.5125) discard;';
  rig(mat, uu, POSE + BARE, { ...opt, frag: BODY }); const mesh = new THREE.Mesh(geo, mat); mesh.customDepthMaterial = rig(dm, uu, POSE + BARE, opt); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}
