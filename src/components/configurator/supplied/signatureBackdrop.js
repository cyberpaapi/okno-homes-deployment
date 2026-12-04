import { Matrix3, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector4 } from "three";

// A single, screen-locked studio wall for every customer model. It is geometry
// only for drawing: it never enters the house's lights, reflections or bounds.
// The muted olive-green peak is sampled from the accepted Forza Signature still.
const vertexShader = `varying vec2 wallUv;
void main() {
    wallUv = uv;
    gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

const fragmentShader = `uniform vec2 wallResolution;
uniform float wallExposure;
uniform mat3 inverseAcesInput, inverseAcesOutput;
varying vec2 wallUv;

vec3 linearFromSrgb(vec3 color) {
    return mix(color / 12.92, pow((color + .055) / 1.055, vec3(2.4)), step(vec3(.04045), color));
}
// Invert Three's RRT/ODT fit so the wall has the same display colour in the
// existing contact-pass path and the direct/snapshot path. Each path still
// performs its original single tone-map/output conversion for the house.
vec3 beforeAces(vec3 displayColor) {
    vec3 y = max(inverseAcesOutput * linearFromSrgb(displayColor), vec3(0.));
    vec3 a = 1. - .983729 * y;
    vec3 b = .0245786 - .4329510 * y;
    vec3 c = -.000090537 - .238081 * y;
    vec3 x = (-b + sqrt(max(b * b - 4. * a * c, vec3(0.)))) / (2. * a);
    return max(inverseAcesInput * x * (.6 / wallExposure), vec3(0.));
}
void main() {
    float aspect = max(.9, wallResolution.x / max(1., wallResolution.y));
    vec2 offset = (wallUv - vec2(.545, .765)) * vec2(aspect, 1.);
    vec2 spread = offset / vec2(.265, .195);
    float halo = exp(-.5 * dot(spread, spread));
    float edges = smoothstep(0., .09, wallUv.x) * smoothstep(0., .09, 1. - wallUv.x);
    float floorFade = smoothstep(.18, .43, wallUv.y);
    vec3 displayColor = vec3(79., 90., 65.) / 255. * halo * edges * floorFade;
    // Sub-half-code-value, stationary quantisation dither prevents visible
    // 8-bit gradient rings. It is not animated grain or a texture bitmap.
    float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) * (.55 / 255.);
    displayColor = max(displayColor + dither, vec3(0.));
    gl_FragColor = vec4(beforeAces(displayColor), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

export function createSignatureBackdrop() {
    const floorBounds = { value: new Vector4(-3, -4, 3, 4) };
    const material = new ShaderMaterial({
        uniforms: {
            wallResolution: { value: new Vector2(1, 1) },
            wallExposure: { value: 1 },
            inverseAcesInput: { value: new Matrix3().set(.59719, .35458, .04823, .07600, .90834, .01566, .02840, .13383, .83777).invert() },
            inverseAcesOutput: { value: new Matrix3().set(1.60475, -.53108, -.07367, -.10208, 1.10813, -.00605, -.00327, -.07276, 1.07602).invert() },
        },
        vertexShader, fragmentShader,
        depthTest: false, depthWrite: false, fog: false,
        toneMapped: true,
    });
    const mesh = new Mesh(new PlaneGeometry(2, 2), material);
    mesh.name = "Signature green studio wall";
    mesh.frustumCulled = false;
    mesh.renderOrder = -1_000_000;
    mesh.onBeforeRender = renderer => {
        renderer.getDrawingBufferSize(material.uniforms.wallResolution.value);
        material.uniforms.wallExposure.value = Math.max(.001, renderer.toneMappingExposure);
    };
    return {
        mesh,
        fitFloor(bounds) {
            floorBounds.value.set(bounds.min.x, bounds.min.z, bounds.max.x, bounds.max.z);
        },
        configureFloor(floorMaterial) {
            // Preserve the existing black floor and its complete 1 m contact
            // halo. Only distant ground (>2 m outside the house) dissolves into
            // the wall; a 1000 m opaque floor otherwise hides every backdrop.
            floorMaterial.transparent = true;
            floorMaterial.depthWrite = true;
            floorMaterial.onBeforeCompile = shader => {
                shader.uniforms.signatureFloorBounds = floorBounds;
                shader.vertexShader = `varying vec2 signatureFloorPosition;\n${shader.vertexShader}`.replace(
                    "#include <begin_vertex>",
                    "#include <begin_vertex>\nsignatureFloorPosition = (modelMatrix * vec4(transformed, 1.)).xz;",
                );
                shader.fragmentShader = `uniform vec4 signatureFloorBounds;\nvarying vec2 signatureFloorPosition;\n${shader.fragmentShader}`.replace(
                    "#include <opaque_fragment>",
                    // Invisible floor must not leave depth behind: the contact
                    // pass would otherwise shade the wall as distant ground,
                    // revealing a hard horizon at the camera's far plane.
                    "vec2 outsideFootprint = max(max(signatureFloorBounds.xy - signatureFloorPosition, signatureFloorPosition - signatureFloorBounds.zw), vec2(0.));\nfloat floorOpacity = 1. - smoothstep(2., 6., length(outsideFootprint));\nif (floorOpacity <= 0.) discard;\ndiffuseColor.a *= floorOpacity;\n#include <opaque_fragment>",
                );
            };
            floorMaterial.customProgramCacheKey = () => "signature-distant-floor-v2";
        },
    };
}
