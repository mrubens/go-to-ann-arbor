// An editable, local landmark in the triangle at Hill & Washtenaw.
import * as THREE from 'three/webgpu';
import { MOBILE } from './device-tier.js';
import { groundHeight } from './terrain.js';
import { ROCK, boulder, makeApron, rockCollider } from './rock-surface.js';
import { PaintLayers } from './rock-paint.js';

export class PaintedRock {
  constructor(scene) {
    this.scene = scene;
    this.ground = groundHeight(ROCK.x, ROCK.z);
    this.colliders = [rockCollider(this.ground)];
    this.studio = null;
  }
  get active() {
    return !!this.studio;
  }
  near({ x, y, z }) {
    return Math.abs(x - ROCK.x) < 5 && (x - ROCK.x) ** 2 + (z - ROCK.z) ** 2 <= 4.75 ** 2 && Math.abs(y - this.ground) < 0.72;
  }
  show(pos) {
    // Leave the texture, geometry and any local paint history out of startup.
    const near = Math.abs(pos.x - ROCK.x) < 185 && Math.abs(pos.z - ROCK.z) < 185;
    if (!near && !this.group) return;
    if (near && !this.group) this.build();
    this.group.visible = near;
  }
  build() {
    const art = document.createElement('canvas');
    art.width = MOBILE ? 1024 : 1536;
    art.height = art.width / 2;
    const coat = new THREE.CanvasTexture(art);
    coat.colorSpace = THREE.SRGBColorSpace;
    coat.wrapS = THREE.RepeatWrapping;
    coat.anisotropy = 4;
    this.layers = new PaintLayers(art, () => {
      coat.needsUpdate = true;
    });
    this.rock = new THREE.Mesh(
      MOBILE ? boulder(70, 34) : boulder(),
      new THREE.MeshStandardNodeMaterial({ vertexColors: true, map: coat, roughness: 0.69 })
    );
    this.rock.name = 'The Rock';
    this.rock.castShadow = this.rock.receiveShadow = true;
    const skirt = new THREE.Mesh(makeApron(), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 1 }));
    skirt.receiveShadow = true;
    const group = (this.group = new THREE.Group());
    group.name = 'George Washington Park';
    group.position.set(ROCK.x, this.ground, ROCK.z);
    group.rotation.y = ROCK.yaw;
    group.add(this.rock, skirt);
    group.updateMatrixWorld(true);
    this.scene.add(group);
  }
  dispose() {
    this.studio?.close();
    if (!this.group) return;
    this.scene.remove(this.group);
    for (const m of this.group.children) {
      m.material.map?.dispose();
      m.material.dispose();
      m.geometry.dispose();
    }
    this.group = this.rock = this.layers = null;
  }
}
