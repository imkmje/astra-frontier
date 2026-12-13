import fs from 'fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
globalThis.self = globalThis;
const f = process.argv[2];
const buf = fs.readFileSync(f);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
new GLTFLoader().parse(ab, '', (g) => {
  const meshes = []; g.scene.traverse(o => { if (o.isMesh) meshes.push([o.name, o.isSkinnedMesh, o.geometry.attributes.position.count, o.geometry.index?.count/3, (Array.isArray(o.material)?o.material.map(m=>m.name):[o.material.name]).join('|'), Object.keys(o.geometry.attributes).join(',')]); });
  console.log(meshes);
  const box = new THREE.Box3().setFromObject(g.scene); console.log('box', box.min, box.max);
  const bones=[]; g.scene.traverse(o=>{if(o.isBone)bones.push(o.name)}); console.log(bones.join(' '));
  console.log(g.animations.map(a=>a.name+':'+a.duration.toFixed(2)).join('  '));
}, e => console.error('ERR', e));
