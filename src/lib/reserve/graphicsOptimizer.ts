import type { Scene, WebGLRenderer, Mesh, Material, Texture, BufferGeometry } from 'three';

export interface GraphicsConfig {
	dpr: [min: number, max: number];
	renderMode: 'always' | 'on-demand';
	rendererParameters: {
		powerPreference: 'high-performance' | 'default' | 'low-power';
		antialias: boolean;
		stencil: boolean;
		alpha: boolean;
		depth: boolean;
		preserveDrawingBuffer: boolean;
	};
}

/**
 * Returns optimized WebGL graphics configuration for Threlte Canvas.
 * Clamps DPR to [1, 1.5] on high-density Retina displays to prevent 9x fill-rate exhaustion,
 * and sets stencil/alpha off to eliminate compositor blending overhead.
 */
export function getGraphicsConfig(options?: { reducedMotion?: boolean; lowPower?: boolean }): GraphicsConfig {
	const isReducedMotion =
		options?.reducedMotion ??
		(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

	const isLowPower = options?.lowPower ?? false;

	// In reduced motion or battery saver mode, lock DPR to 1.0; otherwise clamp max DPR to 1.5
	const dprRange: [min: number, max: number] = isReducedMotion || isLowPower ? [1, 1] : [1, 1.5];

	return {
		dpr: dprRange,
		renderMode: 'on-demand',
		rendererParameters: {
			powerPreference: 'high-performance',
			antialias: !isLowPower,
			stencil: false,
			alpha: false,
			depth: true,
			preserveDrawingBuffer: false
		}
	};
}

/**
 * Traverses Three.js scene graph and thoroughly disposes of all geometries, materials,
 * and attached textures to prevent GPU memory leaks upon route navigation or biome switching.
 */
export function disposeSceneGraph(scene?: Scene | null, renderer?: WebGLRenderer | null): void {
	if (!scene) return;

	scene.traverse((obj) => {
		const mesh = obj as unknown as Mesh;
		if (mesh.geometry) {
			const geom = mesh.geometry as BufferGeometry;
			geom.dispose?.();
		}

		if (mesh.material) {
			const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
			for (const mat of materials) {
				// Dispose standard textures if present
				const matWithTextures = mat as unknown as Record<string, unknown>;
				const textureKeys = ['map', 'lightMap', 'bumpMap', 'normalMap', 'specularMap', 'envMap', 'alphaMap'];
				for (const key of textureKeys) {
					const tex = matWithTextures[key] as Texture | undefined;
					if (tex && typeof tex.dispose === 'function') {
						tex.dispose();
					}
				}
				mat.dispose?.();
			}
		}
	});

	// Remove all children
	while (scene.children.length > 0) {
		scene.remove(scene.children[0]);
	}

	if (renderer) {
		renderer.dispose?.();
	}
}
