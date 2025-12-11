// 3D Background with Three.js
// Assumes THREE is loaded globally via CDN

let scene, camera, renderer, particles, lines;
let mouseX = 0, mouseY = 0;

function init3D() {
    const container = document.getElementById('canvas-container');
    if (!container) return;

    // Scene setup
    scene = new THREE.Scene();
    // Fog for depth
    scene.fog = new THREE.FogExp2(0x050a30, 0.002);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 50;

    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    // Particles (Nodes)
    const geometry = new THREE.BufferGeometry();
    const particleCount = 200;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    const color1 = new THREE.Color(0x00D9FF); // Neon Blue
    const color2 = new THREE.Color(0x00FF87); // Success Green

    for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 100;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 100;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 100;

        const mixedColor = color1.clone().lerp(color2, Math.random());
        colors[i * 3] = mixedColor.r;
        colors[i * 3 + 1] = mixedColor.g;
        colors[i * 3 + 2] = mixedColor.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
        size: 0.8,
        vertexColors: true,
        transparent: true,
        opacity: 0.8
    });

    particles = new THREE.Points(geometry, material);
    scene.add(particles);

    // Lines (Connections)
    const lineMaterial = new THREE.LineBasicMaterial({
        color: 0x00D9FF,
        transparent: true,
        opacity: 0.15
    });

    // We'll use a BufferGeometry for lines to update them dynamically
    // Max connections estimate: particleCount * 5 (optimization)
    const maxConnections = particleCount * 10;
    const linePositions = new Float32Array(maxConnections * 6); // 2 points * 3 coords
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));

    lines = new THREE.LineSegments(lineGeometry, lineMaterial);
    scene.add(lines);

    // Add a wireframe sphere to represent the "Core"
    const sphereGeo = new THREE.IcosahedronGeometry(15, 2);
    const sphereMat = new THREE.MeshBasicMaterial({
        color: 0x000C66,
        wireframe: true,
        transparent: true,
        opacity: 0.1 // Reduced opacity significantly
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    sphere.position.set(35, 0, -20); // Moved further right and back
    scene.add(sphere);
    window.sphereMesh = sphere;

    // Add inner glowing core
    const coreGeo = new THREE.IcosahedronGeometry(8, 4);
    const coreMat = new THREE.MeshBasicMaterial({
        color: 0x00D9FF,
        transparent: true,
        opacity: 0.1, // Reduced opacity significantly
        blending: THREE.AdditiveBlending
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(35, 0, -20); // Match sphere position
    scene.add(core);
    window.coreMesh = core;

    // Event Listeners
    document.addEventListener('mousemove', onDocumentMouseMove, false);
    window.addEventListener('resize', onWindowResize, false);

    animate();
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function onDocumentMouseMove(event) {
    mouseX = (event.clientX - window.innerWidth / 2) * 0.05;
    mouseY = (event.clientY - window.innerHeight / 2) * 0.05;
}

function animate() {
    requestAnimationFrame(animate);

    const positions = particles.geometry.attributes.position.array;
    const particleCount = positions.length / 3;

    // Rotate particles slightly
    particles.rotation.y += 0.001;
    particles.rotation.x += 0.0005;

    // Rotate sphere and core
    if (window.sphereMesh) {
        window.sphereMesh.rotation.y -= 0.002;
        window.sphereMesh.rotation.z += 0.001;
    }
    if (window.coreMesh) {
        window.coreMesh.rotation.y += 0.005;
        window.coreMesh.rotation.x -= 0.005;
        const scale = 1 + Math.sin(Date.now() * 0.002) * 0.1;
        window.coreMesh.scale.set(scale, scale, scale);
    }

    // Update lines (Neural Network Effect)
    // We apply the same rotation to lines as particles
    lines.rotation.y = particles.rotation.y;
    lines.rotation.x = particles.rotation.x;

    let lineIndex = 0;
    const connectDistance = 25; // Distance to connect

    for (let i = 0; i < particleCount; i++) {
        const x1 = positions[i * 3];
        const y1 = positions[i * 3 + 1];
        const z1 = positions[i * 3 + 2];

        // Simple optimization: check only next 20 particles to avoid N^2
        // For 200 particles, N^2 is 40000 checks, which is fine for JS.
        for (let j = i + 1; j < particleCount; j++) {
            const x2 = positions[j * 3];
            const y2 = positions[j * 3 + 1];
            const z2 = positions[j * 3 + 2];

            const distSq = (x1 - x2) ** 2 + (y1 - y2) ** 2 + (z1 - z2) ** 2;

            if (distSq < connectDistance * connectDistance) {
                // Add line
                const linePos = lines.geometry.attributes.position.array;
                if (lineIndex < linePos.length - 6) {
                    linePos[lineIndex++] = x1;
                    linePos[lineIndex++] = y1;
                    linePos[lineIndex++] = z1;
                    linePos[lineIndex++] = x2;
                    linePos[lineIndex++] = y2;
                    linePos[lineIndex++] = z2;
                }
            }
        }
    }

    lines.geometry.setDrawRange(0, lineIndex / 3);
    lines.geometry.attributes.position.needsUpdate = true;

    // Mouse interaction parallax
    camera.position.x += (mouseX - camera.position.x) * 0.05;
    camera.position.y += (-mouseY - camera.position.y) * 0.05;
    camera.lookAt(scene.position);

    renderer.render(scene, camera);
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    // Check if THREE is loaded
    if (typeof THREE !== 'undefined') {
        init3D();
    } else {
        console.error('Three.js not loaded');
    }
});
