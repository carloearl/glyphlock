import * as THREE from 'three';

// A single circular vertex buffer. Sparks, drifting smoke and falling embers
// share one draw call. Velocity, gravity and fading are evaluated on the GPU.
export class ImpactEffects {
  constructor(scene, mobile) {
    const n = mobile ? 768 : 1536;
    this.n = n;
    this.cursor = 0;
    this.clock = 0;
    const g = new THREE.BufferGeometry();
    for (const [key, count] of Object.entries({ position: 3, kick: 3, tint: 3, birth: 1, kind: 1 })) {
      const buf = new THREE.BufferAttribute(new Float32Array(n * count), count).setUsage(
        THREE.DynamicDrawUsage,
      );
      if (key === 'birth') buf.array.fill(-20);
      g.setAttribute(key, buf);
    }
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock: { value: 0 }, resolution: { value: 360 } },
      vertexShader:
        'attribute vec3 kick,tint; attribute float birth,kind; uniform float clock,resolution; varying vec3 c; varying float fade,smoke; void main(){float t=clock-birth;smoke=step(1.5,kind);float life=mix(.66,1.5,smoke);fade=clamp(1.-t/life,0.,1.); c=tint;vec3 p=position+kick*t;p.y+=mix(-2.8,1.1,smoke)*t*t;vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(resolution*(.075+smoke*.55*t)/max(.1,-v.z),1.,48.);if(t<0.||t>life)gl_Position=vec4(2.,2.,2.,1.);}',
      fragmentShader:
        'varying vec3 c;varying float fade,smoke;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(c,fade*(1.-smoothstep(.15,1.,d))*mix(1.,.26,smoke));}',
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.markMat = new THREE.MeshBasicMaterial({
      color: 0x211b22,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      side: THREE.DoubleSide,
    });
    this.marks = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 9), this.markMat, 64);
    this.marks.count = 0;
    this.marks.frustumCulled = false;
    scene.add(this.marks);
    this.stamp = new THREE.Object3D();
    this.markIndex = 0;
    this.color = new THREE.Color();
  }
  burst(p, hex, n) {
    const a = this.points.geometry.attributes;
    this.color.setHex(hex);
    for (let k = 0; k < n; k++) {
      const i = this.cursor++ % this.n,
        smoke = k % 7 === 0,
        ember = k % 3 === 0;
      a.position.setXYZ(i, p.x, p.y, p.z);
      a.kick.setXYZ(
        i,
        (Math.random() - 0.5) * (smoke ? 1 : 7),
        Math.random() * (smoke ? 1.1 : 5),
        (Math.random() - 0.5) * (smoke ? 1 : 7),
      );
      a.tint.setXYZ(
        i,
        smoke ? 0.3 : this.color.r,
        smoke ? 0.27 : ember ? this.color.g * 0.65 : this.color.g,
        smoke ? 0.28 : this.color.b,
      );
      a.birth.setX(i, this.clock);
      a.kind.setX(i, smoke ? 2 : ember ? 1 : 0);
    }
    for (const b of Object.values(a)) b.needsUpdate = true;
  }
  mark(p, dir) {
    const m = this.stamp;
    m.position.copy(p).addScaledVector(dir, -0.025);
    m.lookAt(p.clone().sub(dir));
    const r = 0.095 + Math.random() * 0.08;
    m.scale.set(r, r * 0.8, 1);
    m.updateMatrix();
    this.marks.setMatrixAt(this.markIndex++ % 64, m.matrix);
    this.marks.count = Math.min(64, this.markIndex);
    this.marks.instanceMatrix.needsUpdate = true;
  }
  update(dt, height) {
    this.clock += dt;
    const u = this.points.material.uniforms;
    u.clock.value = this.clock;
    u.resolution.value = height;
  }
  clear() {
    this.clock += 4;
    this.markIndex = 0;
    this.marks.count = 0;
  }
  dispose() {
    for (const mesh of [this.points, this.marks]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.marks.dispose();
  }
}
