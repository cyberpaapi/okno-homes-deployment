import { describe, expect, it } from "vitest";
import { Box3, MeshBasicMaterial, Vector3, type WebGLRenderer } from "three";
import { createSignatureBackdrop } from "./signatureBackdrop";

describe("Signature customer backdrop isolation", () => {
    it("uses the same screen-space wall when house bounds change", () => {
        const wall = createSignatureBackdrop();
        const shader = wall.mesh.material;
        const vertex = shader.vertexShader;
        const parameters = Object.keys(shader.uniforms);
        wall.fitFloor(new Box3(new Vector3(-2, 0, -4), new Vector3(2, 5, 4)));
        wall.fitFloor(new Box3(new Vector3(-8, 0, -2), new Vector3(8, 3, 2)));
        expect(shader.vertexShader).toBe(vertex);
        expect(vertex).not.toMatch(/projectionMatrix|viewMatrix|modelMatrix/);
        for (const parameter of ["time", "cameraPosition", "houseBounds"]) expect(parameters).not.toContain(parameter);
        expect(wall.mesh.frustumCulled).toBe(false);
        expect(shader.depthWrite).toBe(false);
        expect(shader.depthTest).toBe(false);
    });

    it("reads current output resolution and exposure for ordinary and print renders", () => {
        const wall = createSignatureBackdrop();
        const renderer = {
            toneMappingExposure: .98,
            getDrawingBufferSize: (value: { set: (x: number, y: number) => void }) => value.set(1440, 808),
        };
        // onBeforeRender uses only renderer state; orbit cameras/model transforms
        // cannot move or animate the wall. A resized print buffer follows too.
        const renderWall = wall.mesh.onBeforeRender as (renderer: WebGLRenderer) => void;
        renderWall(renderer as unknown as WebGLRenderer);
        expect(wall.mesh.material.uniforms.wallResolution.value.toArray()).toEqual([1440, 808]);
        expect(wall.mesh.material.uniforms.wallExposure.value).toBe(.98);
        renderer.toneMappingExposure = .92;
        renderer.getDrawingBufferSize = value => value.set(1540, 700);
        renderWall(renderer as unknown as WebGLRenderer);
        expect(wall.mesh.material.uniforms.wallResolution.value.toArray()).toEqual([1540, 700]);
        expect(wall.mesh.material.uniforms.wallExposure.value).toBe(.92);
        expect(wall.mesh.material.toneMapped).toBe(true);
    });

    it("preserves black floor colour/depth and keeps the fade beyond the full contact footprint", () => {
        const wall = createSignatureBackdrop();
        const floor = new MeshBasicMaterial({ color: "#000000", toneMapped: false });
        wall.configureFloor(floor);
        wall.fitFloor(new Box3(new Vector3(-8, 0, -2), new Vector3(8, 3, 2)));
        const shader = {
            uniforms: {} as Record<string, { value: { toArray: () => number[] } }>,
            vertexShader: "#include <begin_vertex>",
            fragmentShader: "#include <opaque_fragment>",
        };
        floor.onBeforeCompile(shader as unknown as Parameters<typeof floor.onBeforeCompile>[0], {} as WebGLRenderer);
        expect(floor.color.getHexString()).toBe("000000");
        expect(floor.toneMapped).toBe(false);
        expect(floor.depthWrite).toBe(true);
        expect(shader.uniforms.signatureFloorBounds.value.toArray()).toEqual([-8, -2, 8, 2]);
        // Floor opacity is exactly one over the entire box and the existing
        // one-metre halo; the only change is a more distant 2–6 m transition.
        expect(shader.fragmentShader).toContain("smoothstep(2., 6., length(outsideFootprint))");
        // A completely dissolved floor must also relinquish depth, otherwise
        // the contact pass darkens the stationary wall at the far-plane edge.
        expect(shader.fragmentShader).toContain("if (floorOpacity <= 0.) discard;");
        expect(shader.fragmentShader.indexOf("discard")).toBeLessThan(shader.fragmentShader.indexOf("#include <opaque_fragment>"));
        expect(shader.fragmentShader).toContain("#include <opaque_fragment>");
        expect(shader.vertexShader).toContain("modelMatrix * vec4(transformed, 1.)");
    });
});
