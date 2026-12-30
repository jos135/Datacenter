import * as THREE from 'three';
import type { Chunk } from './shapes';

/** One set of parts in the batches. */
export interface Placed { move: (at: THREE.Matrix4) => void; remove: () => void }
interface Batch { mesh: THREE.BatchedMesh; geos: Map<THREE.BufferGeometry, { id: number; n: number }>; used: number }

/** Draws everything that shares a material in one call, so that a hall full of racks stays fast. */
export class Batches {
  root = new THREE.Group();
  private all = new Map<string, Batch>();

  private batch(c: Chunk) {
    const key = c.mat.uuid + c.shadow; let b = this.all.get(key);
    if (!b) {
      // A copy, because the same material on a normal mesh needs another shader.
      const mat = c.mat.clone(); mat.onBeforeCompile = c.mat.onBeforeCompile;
      const mesh = new THREE.BatchedMesh(16, Math.max(1024, c.geo.attributes.position.count * 2), 0, mat);
      mesh.castShadow = c.shadow; mesh.receiveShadow = true; mesh.frustumCulled = false;
      this.all.set(key, b = { mesh, geos: new Map(), used: 0 }); this.root.add(mesh);
    }
    return b;
  }

  add(chunks: Chunk[], at: THREE.Matrix4): Placed {
    const parts = chunks.map(c => {
      const b = this.batch(c), { mesh } = b, need = c.geo.attributes.position.count; let g = b.geos.get(c.geo);
      if (!g) {
        if (mesh.unusedVertexCount < need) { mesh.optimize(); if (mesh.unusedVertexCount < need) mesh.setGeometrySize((mesh.geometry.attributes.position?.count ?? 1024) * 2 + need, 0); }
        b.geos.set(c.geo, g = { id: mesh.addGeometry(c.geo), n: 0 });
      }
      if (b.used >= mesh.maxInstanceCount) mesh.setInstanceCount(mesh.maxInstanceCount * 2);
      const id = mesh.addInstance(g.id); g.n++; b.used++; mesh.setMatrixAt(id, at);
      return { b, g, geo: c.geo, id };
    });
    return {
      move: m => { for (const p of parts) p.b.mesh.setMatrixAt(p.id, m); },
      remove: () => { for (const p of parts) { p.b.mesh.deleteInstance(p.id); p.b.used--; if (!--p.g.n) { p.b.mesh.deleteGeometry(p.g.id); p.b.geos.delete(p.geo); } } },
    };
  }
}
