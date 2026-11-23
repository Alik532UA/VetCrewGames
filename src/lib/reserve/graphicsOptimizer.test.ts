import { describe, it, expect, vi } from 'vitest';
import { getGraphicsConfig, disposeSceneGraph } from './graphicsOptimizer';
import { Scene, Mesh, BoxGeometry, MeshBasicMaterial, Texture, WebGLRenderer } from 'three';

describe('graphicsOptimizer - 3D Engine & WebGL Performance Optimization', () => {
	it('clamps DPR to [1, 1.5] on standard high-density displays', () => {
		const config = getGraphicsConfig();
		expect(config.dpr).toEqual([1, 1.5]);
		expect(config.renderMode).toBe('on-demand');
		expect(config.rendererParameters.powerPreference).toBe('high-performance');
		expect(config.rendererParameters.stencil).toBe(false);
		expect(config.rendererParameters.alpha).toBe(false);
	});

	it('locks DPR to [1, 1] when reducedMotion or lowPower is enabled', () => {
		const reducedConfig = getGraphicsConfig({ reducedMotion: true });
		expect(reducedConfig.dpr).toEqual([1, 1]);

		const lowPowerConfig = getGraphicsConfig({ lowPower: true });
		expect(lowPowerConfig.dpr).toEqual([1, 1]);
		expect(lowPowerConfig.rendererParameters.antialias).toBe(false);
	});

	it('disposes all geometries, materials, and textures in scene graph without memory leaks', () => {
		const scene = new Scene();
		const geometry = new BoxGeometry(1, 1, 1);
		const material = new MeshBasicMaterial({ color: 0xff0000 });
		const texture = new Texture();

		material.map = texture;

		const geomDisposeSpy = vi.spyOn(geometry, 'dispose');
		const matDisposeSpy = vi.spyOn(material, 'dispose');
		const texDisposeSpy = vi.spyOn(texture, 'dispose');

		const mesh = new Mesh(geometry, material);
		scene.add(mesh);

		const fakeRenderer = {
			dispose: vi.fn()
		} as unknown as WebGLRenderer;

		disposeSceneGraph(scene, fakeRenderer);

		expect(geomDisposeSpy).toHaveBeenCalled();
		expect(matDisposeSpy).toHaveBeenCalled();
		expect(texDisposeSpy).toHaveBeenCalled();
		expect(scene.children.length).toBe(0);
		expect(fakeRenderer.dispose).toHaveBeenCalled();
	});

	it('gracefully handles null or empty scene and renderer', () => {
		expect(() => disposeSceneGraph(null, null)).not.toThrow();
		expect(() => disposeSceneGraph(undefined, undefined)).not.toThrow();
	});
});
