// Three.js 3D WebGL Renderer with UnrealBloomPass, Beveled Neon Blocks,
// Reactive 3D Camera, Shockwaves, Laser Sweeps & 3D Shatter Particles

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLS, VISIBLE_ROWS, BUFFER_ROWS } from './tetris.js';

const CELL = 1.0;
const BOARD_W = COLS * CELL;
const BOARD_H = VISIBLE_ROWS * CELL;

export class Renderer3D {
  constructor(container, theme) {
    this.container = container;
    this.theme = theme;
    this.time = 0;

    // Camera dynamics
    this.shake = 0;
    this.dropKick = 0;
    this.bloomBoost = 0;
    this.comboEnergy = 0;
    this.targetCamX = 0;

    // Active animations
    this.particles = [];
    this.shockwaves = [];
    this.laserBeams = [];
    this.dropFlashes = [];

    this._initScene();
    this._initLighting();
    this._initBackground();
    this._initArena();
    this._initBlockPools();
    this._initPostProcessing();
    this.applyTheme(theme, true);

    window.addEventListener('resize', () => this.resize());
  }

  _initScene() {
    const w = this.container.clientWidth || 540;
    const h = this.container.clientHeight || 960;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(this.theme.fogColor, 0.018);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 160);
    this.camera.position.set(0, 0.2, 39.5);
    this.camera.lookAt(0, -0.5, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.container.appendChild(this.renderer.domElement);
  }

  _initPostProcessing() {
    const w = this.container.clientWidth || 540;
    const h = this.container.clientHeight || 960;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      this.theme.bloomStrength || 0.95,
      0.55,
      0.22
    );
    this.composer.addPass(this.bloomPass);
  }

  _initLighting() {
    this.ambientLight = new THREE.AmbientLight(this.theme.ambientLight, 1.35);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x0b0b1e, 0.7);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.PointLight(this.theme.keyLight, 45, 55, 1.4);
    this.keyLight.position.set(9, 10, 14);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.PointLight(this.theme.rimLight, 42, 55, 1.4);
    this.rimLight.position.set(-10, -8, 12);
    this.scene.add(this.rimLight);

    this.topLight = new THREE.DirectionalLight(0xffffff, 0.85);
    this.topLight.position.set(2, 16, 12);
    this.scene.add(this.topLight);
  }

  _initBackground() {
    // 3D Starfield / Aurora Dust
    const starCount = 360;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const c1 = new THREE.Color(this.theme.keyLight);
    const c2 = new THREE.Color(this.theme.rimLight);

    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 48;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 62;
      positions[i * 3 + 2] = -6 - Math.random() * 34;

      const mix = c1.clone().lerp(c2, Math.random());
      colors[i * 3] = mix.r;
      colors[i * 3 + 1] = mix.g;
      colors[i * 3 + 2] = mix.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.starMat = new THREE.PointsMaterial({
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.starField = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.starField);

    // 3D Geometric Energy Rings behind the Tetris board
    this.bgGroup = new THREE.Group();
    this.bgGroup.position.set(0, 0, -10);
    this.scene.add(this.bgGroup);

    const ringGeo1 = new THREE.TorusGeometry(11.5, 0.06, 12, 64);
    this.ringMat1 = new THREE.MeshBasicMaterial({
      color: this.theme.keyLight,
      transparent: true,
      opacity: 0.35,
    });
    this.ring1 = new THREE.Mesh(ringGeo1, this.ringMat1);
    this.bgGroup.add(this.ring1);

    const ringGeo2 = new THREE.TorusGeometry(15.2, 0.05, 10, 6);
    this.ringMat2 = new THREE.MeshBasicMaterial({
      color: this.theme.rimLight,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
    });
    this.ring2 = new THREE.Mesh(ringGeo2, this.ringMat2);
    this.bgGroup.add(this.ring2);

    const ringGeo3 = new THREE.IcosahedronGeometry(18.5, 1);
    this.ringMat3 = new THREE.MeshBasicMaterial({
      color: this.theme.gridColor,
      transparent: true,
      opacity: 0.14,
      wireframe: true,
    });
    this.ring3 = new THREE.Mesh(ringGeo3, this.ringMat3);
    this.bgGroup.add(this.ring3);
  }

  _initArena() {
    this.arenaGroup = new THREE.Group();
    this.arenaGroup.position.set(0, -1.2, 0);
    this.scene.add(this.arenaGroup);

    // Dark matte-obsidian backplate (no harsh specular hotspot blob!)
    const backGeo = new THREE.PlaneGeometry(BOARD_W + 0.3, BOARD_H + 0.3);
    this.backMat = new THREE.MeshStandardMaterial({
      color: 0x050816,
      roughness: 0.9,
      metalness: 0.08,
      transparent: true,
      opacity: 0.86,
    });
    const backMesh = new THREE.Mesh(backGeo, this.backMat);
    backMesh.position.set(0, 0, -0.58);
    this.arenaGroup.add(backMesh);

    // Subtle 3D grid lines inside the well
    const gridPoints = [];
    const halfW = BOARD_W / 2;
    const halfH = BOARD_H / 2;

    for (let x = 0; x <= COLS; x++) {
      const px = -halfW + x * CELL;
      gridPoints.push(px, -halfH, -0.52, px, halfH, -0.52);
    }
    for (let y = 0; y <= VISIBLE_ROWS; y++) {
      const py = -halfH + y * CELL;
      gridPoints.push(-halfW, py, -0.52, halfW, py, -0.52);
    }

    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPoints, 3));
    this.gridMat = new THREE.LineBasicMaterial({
      color: this.theme.gridColor,
      transparent: true,
      opacity: 0.42,
    });
    this.gridLines = new THREE.LineSegments(gridGeo, this.gridMat);
    this.arenaGroup.add(this.gridLines);

    // Glowing 3D Neon Frame around the board
    this.frameMat = new THREE.MeshStandardMaterial({
      color: this.theme.frameColor,
      emissive: this.theme.frameColor,
      emissiveIntensity: 1.35,
      roughness: 0.15,
      metalness: 0.8,
    });

    const barThick = 0.18;
    const barDepth = 1.25;

    const leftBar = new THREE.Mesh(
      new THREE.BoxGeometry(barThick, BOARD_H + barThick * 2, barDepth),
      this.frameMat
    );
    leftBar.position.set(-halfW - barThick / 2, 0, 0);

    const rightBar = new THREE.Mesh(
      new THREE.BoxGeometry(barThick, BOARD_H + barThick * 2, barDepth),
      this.frameMat
    );
    rightBar.position.set(halfW + barThick / 2, 0, 0);

    const bottomBar = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_W + barThick * 2, barThick * 1.4, barDepth + 0.15),
      this.frameMat
    );
    bottomBar.position.set(0, -halfH - barThick * 0.7, 0);

    // Open-top U-shaped neon well (cleaner drop entry, no clipping through a top bar)
    this.arenaGroup.add(leftBar, rightBar, bottomBar);

    // Reflective floor platform beneath the arena
    const floorGeo = new THREE.BoxGeometry(BOARD_W + 2.8, 0.35, 3.6);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f24,
      roughness: 0.2,
      metalness: 0.85,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -halfH - 0.35, -0.2);
    this.arenaGroup.add(floor);
  }

  _initBlockPools() {
    this.blockGeo = new RoundedBoxGeometry(0.92, 0.92, 0.92, 3, 0.14);
    this.particleGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    this.materialCache = {};

    // Pre-allocate 200 board meshes (10x20 visible) for zero-GC 60fps
    this.boardMeshes = [];
    for (let r = 0; r < VISIBLE_ROWS; r++) {
      const rowMeshes = [];
      for (let c = 0; c < COLS; c++) {
        const mesh = new THREE.Mesh(this.blockGeo, this._getPieceMaterial('I'));
        mesh.visible = false;
        const pos = this.gridToWorld(c, r + BUFFER_ROWS);
        mesh.position.set(pos.x, pos.y, 0);
        this.arenaGroup.add(mesh);
        rowMeshes.push(mesh);
      }
      this.boardMeshes.push(rowMeshes);
    }

    // Active piece (4 blocks)
    this.activeMeshes = [];
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(this.blockGeo, this._getPieceMaterial('I'));
      mesh.visible = false;
      this.arenaGroup.add(mesh);
      this.activeMeshes.push(mesh);
    }

    // Ghost piece (4 translucent wireframe/hologram blocks)
    this.ghostMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      wireframe: false,
    });
    this.ghostEdgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.92, 0.92, 0.92));
    this.ghostEdgeMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
    });

    this.ghostMeshes = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const fill = new THREE.Mesh(this.blockGeo, this.ghostMat);
      const edge = new THREE.LineSegments(this.ghostEdgeGeo, this.ghostEdgeMat);
      g.add(fill, edge);
      g.visible = false;
      this.arenaGroup.add(g);
      this.ghostMeshes.push(g);
    }
  }

  _getPieceMaterial(type) {
    if (!this.materialCache[type]) {
      const hex = this.theme.pieces[type] || 0x00f5ff;
      this.materialCache[type] = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: type === 'G' ? 0.18 : 0.62,
        roughness: 0.16,
        metalness: 0.28,
      });
    }
    return this.materialCache[type];
  }

  applyTheme(theme, immediate = false) {
    this.theme = theme;
    this.scene.fog.color.setHex(theme.fogColor);
    this.ambientLight.color.setHex(theme.ambientLight);
    this.keyLight.color.setHex(theme.keyLight);
    this.rimLight.color.setHex(theme.rimLight);
    this.gridMat.color.setHex(theme.gridColor);
    this.frameMat.color.setHex(theme.frameColor);
    this.frameMat.emissive.setHex(theme.frameColor);
    this.ringMat1.color.setHex(theme.keyLight);
    this.ringMat2.color.setHex(theme.rimLight);
    this.ringMat3.color.setHex(theme.gridColor);

    if (this.bloomPass) {
      this.bloomPass.strength = theme.bloomStrength || 0.95;
    }

    // Update all cached piece materials
    for (const [type, hex] of Object.entries(theme.pieces)) {
      const mat = this._getPieceMaterial(type);
      mat.color.setHex(hex);
      mat.emissive.setHex(hex);
    }

    if (!immediate) {
      this.bloomBoost = 0.65;
      this.shake = Math.max(this.shake, 0.22);
    }
  }

  gridToWorld(col, row) {
    const visRow = row - BUFFER_ROWS;
    const x = (col - COLS / 2 + 0.5) * CELL;
    const y = (VISIBLE_ROWS / 2 - visRow - 0.5) * CELL;
    return { x, y };
  }

  // Triggered on hard drop for juicy impact feel
  spawnHardDropEffect(type, cells, distance) {
    const hex = this.theme.pieces[type] || 0x00f5ff;
    this.dropKick = Math.min(0.45, 0.14 + distance * 0.015);
    this.shake = Math.max(this.shake, 0.12);

    // Find center & bottom of landed cells
    let sumX = 0;
    let maxRow = 0;
    for (const [cx, cy] of cells) {
      sumX += cx;
      if (cy > maxRow) maxRow = cy;
    }
    const centerPos = this.gridToWorld(sumX / cells.length, maxRow);

    // Expanding shockwave ring
    const ringGeo = new THREE.RingGeometry(0.25, 0.45, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(centerPos.x, centerPos.y - 0.2, 0.55);
    this.arenaGroup.add(ring);
    this.shockwaves.push({ mesh: ring, life: 0, maxLife: 0.35, maxScale: 4.5 });

    // Small impact sparks
    for (const [cx, cy] of cells) {
      const p = this.gridToWorld(cx, cy);
      this._spawnSparks(p.x, p.y, hex, 4, 4.5);
    }
  }

  // Triggered on line clear (huge payoff for 3-4 lines!)
  spawnLineClearEffect({ rows, blocks, count, isTetris }) {
    this.shake = Math.max(this.shake, isTetris ? 0.68 : 0.22 + count * 0.1);
    this.bloomBoost = Math.max(this.bloomBoost, isTetris ? 1.15 : 0.35 + count * 0.12);
    this.comboEnergy = Math.min(1.8, this.comboEnergy + 0.35 * count);

    // Laser sweep across each cleared row
    for (const r of rows) {
      const pos = this.gridToWorld(COLS / 2 - 0.5, r);
      const beamGeo = new THREE.PlaneGeometry(BOARD_W + 1.4, isTetris ? 1.15 : 0.88);
      const beamMat = new THREE.MeshBasicMaterial({
        color: isTetris ? 0xffffff : this.theme.frameColor,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, pos.y, 0.65);
      this.arenaGroup.add(beam);
      this.laserBeams.push({ mesh: beam, life: 0, maxLife: isTetris ? 0.52 : 0.34 });
    }

    // 3D shatter cubes for every cleared block
    const perBlock = isTetris ? 10 : 6;
    for (const b of blocks) {
      const pos = this.gridToWorld(b.x, b.y);
      const hex = this.theme.pieces[b.type] || 0xffffff;
      this._spawnSparks(pos.x, pos.y, hex, perBlock, isTetris ? 10.5 : 7.0);
    }

    // Extra mega shockwave on TETRIS (4-line clear)
    if (isTetris) {
      const midRow = rows[Math.floor(rows.length / 2)];
      const center = this.gridToWorld(COLS / 2 - 0.5, midRow);
      const ringGeo = new THREE.RingGeometry(0.4, 0.85, 36);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, center.y, 0.8);
      this.arenaGroup.add(ring);
      this.shockwaves.push({ mesh: ring, life: 0, maxLife: 0.65, maxScale: 13.0 });
    }
  }

  _spawnSparks(x, y, hex, count, speed) {
    // Cap active particles for consistent 60fps
    if (this.particles.length > 420) return;

    const mat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 1,
    });

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.7,
        y + (Math.random() - 0.5) * 0.7,
        (Math.random() - 0.5) * 0.6
      );
      const scale = 0.45 + Math.random() * 0.85;
      mesh.scale.setScalar(scale);

      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;

      this.arenaGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd + 2.2,
        vz: (Math.random() - 0.2) * spd * 0.9,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 10,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        baseScale: scale,
      });
    }
  }

  syncGame(game) {
    // Sync locked board blocks
    for (let r = 0; r < VISIBLE_ROWS; r++) {
      const boardRow = game.board[r + BUFFER_ROWS];
      for (let c = 0; c < COLS; c++) {
        const cell = boardRow[c];
        const mesh = this.boardMeshes[r][c];
        if (cell) {
          mesh.visible = true;
          mesh.material = this._getPieceMaterial(cell);
        } else {
          mesh.visible = false;
        }
      }
    }

    // Sync active piece & ghost piece
    if (game.current && !game.gameOver) {
      const p = game.current;
      const cells = game.getCells(p.type, p.rotation, p.x, p.y);
      const ghostY = game.getGhostY();
      const ghostCells = game.getCells(p.type, p.rotation, p.x, ghostY);
      const mat = this._getPieceMaterial(p.type);
      const hex = this.theme.pieces[p.type] || 0xffffff;

      this.ghostMat.color.setHex(hex);
      this.ghostEdgeMat.color.setHex(hex);

      let avgX = 0;
      for (let i = 0; i < 4; i++) {
        const [cx, cy] = cells[i];
        const activeMesh = this.activeMeshes[i];
        avgX += cx;
        if (cy >= BUFFER_ROWS) {
          const pos = this.gridToWorld(cx, cy);
          activeMesh.position.set(pos.x, pos.y, 0.06);
          activeMesh.material = mat;
          activeMesh.visible = true;
        } else {
          activeMesh.visible = false;
        }

        const [gx, gy] = ghostCells[i];
        const ghostMesh = this.ghostMeshes[i];
        if (gy >= BUFFER_ROWS && ghostY > p.y) {
          const gpos = this.gridToWorld(gx, gy);
          ghostMesh.position.set(gpos.x, gpos.y, 0);
          ghostMesh.visible = true;
        } else {
          ghostMesh.visible = false;
        }
      }

      // Subtle camera lean toward active piece
      const normX = (avgX / 4 - COLS / 2) / (COLS / 2);
      this.targetCamX = normX * 1.15;
    } else {
      for (let i = 0; i < 4; i++) {
        this.activeMeshes[i].visible = false;
        this.ghostMeshes[i].visible = false;
      }
    }
  }

  render(dtSec) {
    this.time += dtSec;

    // 1. Animate dynamic 3D background
    const spinBoost = 1 + this.comboEnergy * 2.2;
    this.ring1.rotation.z += dtSec * 0.25 * spinBoost;
    this.ring1.rotation.x = Math.sin(this.time * 0.4) * 0.35;

    this.ring2.rotation.z -= dtSec * 0.18 * spinBoost;
    this.ring2.rotation.y = Math.cos(this.time * 0.32) * 0.4;

    this.ring3.rotation.x += dtSec * 0.08 * spinBoost;
    this.ring3.rotation.y += dtSec * 0.11 * spinBoost;

    this.starField.rotation.y = Math.sin(this.time * 0.08) * 0.22;
    this.starField.position.y = Math.sin(this.time * 0.2) * 1.2;

    // Orbit lights gently
    this.keyLight.position.x = Math.cos(this.time * 0.6) * 11;
    this.keyLight.position.y = Math.sin(this.time * 0.45) * 9 + 4;
    this.rimLight.position.x = Math.sin(this.time * 0.5) * -11;
    this.rimLight.position.y = Math.cos(this.time * 0.35) * -8 - 2;

    // 2. Camera breathing + reactive sway + shake + drop kick
    const swayX = Math.sin(this.time * 0.55) * 0.95 + this.targetCamX * 0.75;
    const swayY = Math.cos(this.time * 0.42) * 0.35 + 0.1 - this.dropKick;
    const swayZ = 37.8 + Math.sin(this.time * 0.3) * 0.6 - this.comboEnergy * 0.45;

    const shakeX = (Math.random() - 0.5) * this.shake;
    const shakeY = (Math.random() - 0.5) * this.shake;

    this.camera.position.x += (swayX - this.camera.position.x) * Math.min(1, dtSec * 4.5);
    this.camera.position.y += (swayY - this.camera.position.y) * Math.min(1, dtSec * 5.5);
    this.camera.position.z += (swayZ - this.camera.position.z) * Math.min(1, dtSec * 3.5);
    this.camera.position.x += shakeX;
    this.camera.position.y += shakeY;
    this.camera.lookAt(0, -0.8, 0);

    // Decay impulses
    this.shake = Math.max(0, this.shake - dtSec * 2.4);
    this.dropKick = Math.max(0, this.dropKick - dtSec * 2.8);
    this.comboEnergy = Math.max(0, this.comboEnergy - dtSec * 0.45);
    this.bloomBoost = Math.max(0, this.bloomBoost - dtSec * 2.0);

    this.bloomPass.strength = (this.theme.bloomStrength || 0.95) + this.bloomBoost;

    // 3. Update 3D shatter particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dtSec;
      if (p.life >= p.maxLife) {
        this.arenaGroup.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vy -= 18 * dtSec; // Gravity
      p.mesh.position.x += p.vx * dtSec;
      p.mesh.position.y += p.vy * dtSec;
      p.mesh.position.z += p.vz * dtSec;
      p.mesh.rotation.x += p.rx * dtSec;
      p.mesh.rotation.y += p.ry * dtSec;
      p.mesh.scale.setScalar(p.baseScale * (1 - t));
    }

    // 4. Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life += dtSec;
      if (s.life >= s.maxLife) {
        this.arenaGroup.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = s.life / s.maxLife;
      const ease = 1 - Math.pow(1 - t, 3);
      s.mesh.scale.setScalar(1 + ease * s.maxScale);
      s.mesh.material.opacity = (1 - t) * 0.85;
    }

    // 5. Update laser beams
    for (let i = this.laserBeams.length - 1; i >= 0; i--) {
      const b = this.laserBeams[i];
      b.life += dtSec;
      if (b.life >= b.maxLife) {
        this.arenaGroup.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        this.laserBeams.splice(i, 1);
        continue;
      }
      const t = b.life / b.maxLife;
      b.mesh.scale.y = 1 + t * 1.6;
      b.mesh.material.opacity = (1 - t) * 0.9;
    }

    this.composer.render();
  }

  resize() {
    const w = this.container.clientWidth || 540;
    const h = this.container.clientHeight || 960;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
  }
}
